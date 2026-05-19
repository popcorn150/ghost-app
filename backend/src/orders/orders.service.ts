import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { computeEscrowExpiry, ESCROW_EXPIRY_HOURS } from '../escrow/escrow.constants';
import { KorapayService } from '../payments/korapay.service';

type PaymentWebhookEventDelegate = {
  create(args: { data: Prisma.PaymentWebhookEventCreateInput }): Promise<{
    id: string;
  }>;
  update(args: {
    where: { id: string };
    data: Prisma.PaymentWebhookEventUpdateInput;
  }): Promise<unknown>;
};

type AccountCredential = {
  label: string;
  value: string;
};

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private korapayService: KorapayService,
  ) {}

  private get paymentWebhookEventDelegate(): PaymentWebhookEventDelegate {
    return (this.prisma as unknown as {
      paymentWebhookEvent: PaymentWebhookEventDelegate;
    }).paymentWebhookEvent;
  }

  async initializePayment(buyerProfileId: string, accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new BadRequestException('Account not found');
    }

    if (account.status !== 'AVAILABLE') {
      throw new BadRequestException('Account not available');
    }

    if (account.ownerId === buyerProfileId) {
      throw new ForbiddenException('You cannot buy your own account');
    }

    const existingPending = await this.prisma.order.findFirst({
      where: {
        accountId,
        status: 'PENDING_PAYMENT',
      },
      select: { id: true },
    });

    if (existingPending) {
      throw new ConflictException(
        'Another payment is already pending for this account',
      );
    }

    const sellerProfile = await this.prisma.profile.findUnique({
      where: { id: account.ownerId },
    });

    if (!sellerProfile) {
      throw new BadRequestException('Seller profile not found');
    }

    const buyerProfile = await this.prisma.profile.findUnique({
      where: { id: buyerProfileId },
    });

    if (!buyerProfile) {
      throw new BadRequestException('Buyer profile not found');
    }

    let order;
    try {
      order = await this.prisma.order.create({
        data: {
          buyerProfileId,
          sellerProfileId: account.ownerId,
          accountId,
          amount: account.price,
          status: 'PENDING_PAYMENT',
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Another payment is already pending for this account',
        );
      }
      throw error;
    }

    const reference = `ghost_${order.id}_${Date.now()}`;

    let checkoutUrl: string;
    try {
      checkoutUrl = await this.initializeKorapayCheckout({
        email: buyerProfile.email,
        amount: order.amount,
        reference,
        metadata: {
          orderId: order.id,
          accountId,
        },
      });
    } catch (error) {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED' },
      });
      throw error;
    }

    return {
      success: true,
      status: 'PENDING_PAYMENT',
      orderId: order.id,
      payment: {
        provider: 'KORAPAY',
        reference,
        authorizationUrl: checkoutUrl,
        accessCode: reference,
      },
    };
  }

  async getOwnedAccounts(buyerProfileId: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        buyerProfileId,
        status: {
          in: ['PAID', 'COMPLETED', 'DISPUTED'],
        },
      },
      include: {
        account: {
          select: {
            id: true,
            title: true,
            description: true,
            genre: true,
            price: true,
            screenshots: true,
            credentials: true,
            owner: {
              select: {
                username: true,
              },
            },
          },
        },
        escrow: {
          select: {
            status: true,
            credentialsRevealedAt: true,
            expiresAt: true,
            paused: true,
            pausedAt: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return orders.map((order) => ({
      orderId: order.id,
      orderStatus: order.status,
      purchasedAt: order.createdAt,
      escrow: order.escrow,
      account: {
        id: order.account.id,
        title: order.account.title,
        description: order.account.description,
        genre: order.account.genre,
        price: order.account.price,
        screenshots: order.account.screenshots,
        owner: order.account.owner,
        credentials: this.parseCredentials(order.account.credentials),
      },
    }));
  }

  async handleKorapayWebhook(
    payload: any,
    signature?: string,
  ) {
    this.korapayService.verifyWebhookSignature(payload, signature);

    if (payload?.event !== 'charge.success') {
      return { received: true, ignored: true, reason: 'unsupported_event' };
    }

    const paymentData = payload?.data;
    if (!paymentData) {
      return { received: true, ignored: true, reason: 'payment_not_successful' };
    }

    const paymentStatus = String(paymentData.status ?? '').toLowerCase();
    if (paymentStatus && paymentStatus !== 'success') {
      return { received: true, ignored: true, reason: 'payment_not_successful' };
    }

    const reference = paymentData.reference as string | undefined;
    const metadataOrderId = paymentData.metadata?.orderId as string | undefined;
    const orderId = metadataOrderId ?? this.extractOrderIdFromReference(reference);

    const webhookEvent = await this.paymentWebhookEventDelegate.create({
      data: {
        provider: 'KORAPAY',
        eventType: payload.event,
        reference,
        signature,
        payload,
        ...(orderId ? { order: { connect: { id: orderId } } } : {}),
      },
    });

    if (!orderId) {
      const result = {
        received: true,
        ignored: true,
        reason: 'missing_order_id',
      };
      await this.paymentWebhookEventDelegate.update({
        where: { id: webhookEvent.id },
        data: {
          processed: true,
          processResult: this.toJsonValue(result),
        },
      });
      return result;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          account: true,
          buyerProfile: true,
          sellerProfile: true,
          escrow: true,
        },
      });

      if (!order) {
        return { received: true, ignored: true, reason: 'order_not_found' };
      }

      if (order.status === 'PAID' || order.status === 'COMPLETED') {
        return {
          received: true,
          processed: true,
          alreadyProcessed: true,
          orderId,
        };
      }

      if (order.status !== 'PENDING_PAYMENT') {
        return {
          received: true,
          ignored: true,
          reason: `invalid_order_state_${order.status}`,
          orderId,
        };
      }

      const paidCurrency = String(paymentData.currency ?? '').trim().toUpperCase();
      if (paidCurrency && paidCurrency !== 'NGN') {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.adminAuditLog.create({
          data: {
            action: 'PAYMENT_VALIDATION_FAILED',
            orderId: order.id,
            details: {
              reason: 'currency_mismatch',
              expectedCurrency: 'NGN',
              paidCurrency,
              reference,
              orderAmountKobo: order.amount,
            },
          },
        });
        return {
          received: true,
          ignored: true,
          reason: `currency_mismatch_${paidCurrency}`,
          orderId,
        };
      }

      const paidAmountKobo = this.extractPaidAmountKobo(paymentData);
      if (paidAmountKobo === null) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.adminAuditLog.create({
          data: {
            action: 'PAYMENT_VALIDATION_FAILED',
            orderId: order.id,
            details: {
              reason: 'missing_paid_amount',
              reference,
              currency: paidCurrency || null,
              orderAmountKobo: order.amount,
            },
          },
        });
        return {
          received: true,
          ignored: true,
          reason: 'missing_paid_amount',
          orderId,
        };
      }

      if (paidAmountKobo !== order.amount) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.adminAuditLog.create({
          data: {
            action: 'PAYMENT_VALIDATION_FAILED',
            orderId: order.id,
            details: {
              reason: 'amount_mismatch',
              expectedAmountKobo: order.amount,
              paidAmountKobo,
              reference,
              currency: paidCurrency || 'NGN',
            },
          },
        });
        return {
          received: true,
          ignored: true,
          reason: `amount_mismatch_expected_${order.amount}_got_${paidAmountKobo}`,
          orderId,
        };
      }

      if (order.account.status !== 'AVAILABLE') {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.adminAuditLog.create({
          data: {
            action: 'PAYMENT_VALIDATION_FAILED',
            orderId: order.id,
            details: {
              reason: 'account_unavailable_after_payment',
              accountStatus: order.account.status,
              reference,
              orderAmountKobo: order.amount,
            },
          },
        });

        return {
          received: true,
          ignored: true,
          reason: 'account_unavailable',
          orderId,
        };
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'PAID',
        },
      });

      if (!order.escrow) {
        const revealedAt = new Date();
        await tx.escrow.create({
          data: {
            orderId: order.id,
            status: 'IN_ESCROW',
            paymentReference: reference,
            credentialsRevealedAt: revealedAt,
            expiresAt: computeEscrowExpiry(revealedAt),
          },
        });
      }

      await tx.account.update({
        where: { id: order.accountId },
        data: { status: 'IN_ESCROW' },
      });

      await this.emailService.sendSellerPurchaseEmail(order.sellerProfile.email, {
        listingTitle: order.account.title,
        orderId: order.id,
      });

      await this.emailService.sendBuyerCredentialsAvailableEmail(
        order.buyerProfile.email,
        {
          listingTitle: order.account.title,
          orderId: order.id,
          expiryHours: ESCROW_EXPIRY_HOURS,
        },
      );

      return {
        received: true,
        processed: true,
        orderId,
      };
    });

    await this.paymentWebhookEventDelegate.update({
      where: { id: webhookEvent.id },
      data: {
        processed: true,
        processResult: this.toJsonValue(result),
      },
    });

    return result;
  }

  async getOrderStatus(profileId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        escrow: {
          select: {
            status: true,
            credentialsRevealedAt: true,
            expiresAt: true,
            paused: true,
            pausedAt: true,
          },
        },
        account: {
          select: {
            title: true,
          },
        },
      },
    });

    if (!order) {
      throw new BadRequestException('Order not found');
    }

    if (order.buyerProfileId !== profileId && order.sellerProfileId !== profileId) {
      throw new ForbiddenException('Not allowed to view this order');
    }

    return {
      orderId: order.id,
      status: order.status,
      accountTitle: order.account.title,
      escrow: order.escrow,
    };
  }

  private async initializeKorapayCheckout(params: {
    email: string;
    amount: number;
    reference: string;
    metadata: Record<string, string>;
  }) {
    const korapaySecret = process.env.KORAPAY_SECRET_KEY?.trim().replace(/^['"]|['"]$/g, '');
    if (!korapaySecret) {
      throw new BadRequestException('KORAPAY_SECRET_KEY is missing');
    }

    const callbackBase = process.env.KORAPAY_CALLBACK_URL || process.env.FRONTEND_BASE_URL;
    if (!callbackBase) {
      throw new BadRequestException(
        'KORAPAY_CALLBACK_URL (or FRONTEND_BASE_URL) is required for checkout redirect',
      );
    }
    const callbackUrl = this.normalizeAbsoluteUrl(
      callbackBase.includes('/payment/complete') ? callbackBase : `${callbackBase}/payment/complete`,
      'KORAPAY_CALLBACK_URL',
    );

    const webhookEnv = process.env.KORAPAY_CHECKOUT_WEBHOOK_URL || process.env.BACKEND_BASE_URL;
    const notificationUrl = webhookEnv
      ? this.normalizeAbsoluteUrl(
          webhookEnv.includes('/orders/webhook/korapay')
            ? webhookEnv
            : `${webhookEnv}/orders/webhook/korapay`,
          'KORAPAY_CHECKOUT_WEBHOOK_URL',
        )
      : undefined;

    const response = await fetch('https://api.korapay.com/merchant/api/v1/charges/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${korapaySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // Ghost stores prices in kobo; Korapay checkout expects NGN major units.
        amount: Number((params.amount / 100).toFixed(2)),
        currency: 'NGN',
        reference: params.reference,
        redirect_url: callbackUrl,
        ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        customer: {
          email: params.email,
        },
        metadata: params.metadata,
      }),
    });

    if (!response.ok) {
      throw new BadRequestException(
        await this.readProviderErrorMessage(response, 'Failed to initialize Korapay checkout'),
      );
    }

    const payload = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        checkout_url?: string;
        payment_url?: string;
        authorization_url?: string;
      };
    };

    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Korapay checkout initialization failed');
    }

    const checkoutUrl =
      payload.data.checkout_url || payload.data.payment_url || payload.data.authorization_url;
    if (!checkoutUrl) {
      throw new BadRequestException('Korapay checkout URL missing in response');
    }

    return checkoutUrl;
  }

  private normalizeAbsoluteUrl(value: string, fieldName: string) {
    const trimmed = value.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new BadRequestException(`${fieldName} must be an absolute URL (https://...)`);
    }
    return trimmed;
  }

  private async readProviderErrorMessage(response: Response, fallback: string) {
    try {
      const payload = (await response.json()) as {
        message?: string;
        error?: string;
        errors?: Array<{ message?: string }>;
      };

      if (typeof payload.message === 'string' && payload.message.trim().length > 0) {
        return payload.message;
      }
      if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
        return payload.error;
      }
      const nested = payload.errors?.find(
        (item) => typeof item.message === 'string' && item.message.trim().length > 0,
      )?.message;
      if (nested) {
        return nested;
      }
    } catch {
      // fall through
    }

    try {
      const text = await response.text();
      if (text.trim().length > 0) {
        return text;
      }
    } catch {
      // ignore
    }

    return fallback;
  }

  private extractOrderIdFromReference(reference?: string) {
    if (!reference) return null;

    const parts = reference.split('_');
    if (parts.length < 3 || parts[0] !== 'ghost') {
      return null;
    }

    return parts[1] ?? null;
  }

  private extractPaidAmountKobo(paymentData: Record<string, unknown>): number | null {
    const candidates = [
      paymentData.amount,
      paymentData.amount_paid,
      paymentData.paid_amount,
    ];

    for (const value of candidates) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        continue;
      }
      // Korapay checkout amount is in NGN major units.
      return Math.round(value * 100);
    }

    return null;
  }

  private toJsonValue(data: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue;
  }

  private parseCredentials(payload: Prisma.JsonValue): AccountCredential[] {
    if (!Array.isArray(payload)) {
      return [];
    }

    return payload
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const maybeEntry = entry as { label?: unknown; value?: unknown };
        if (
          typeof maybeEntry.label !== 'string' ||
          typeof maybeEntry.value !== 'string'
        ) {
          return null;
        }

        return {
          label: maybeEntry.label,
          value: maybeEntry.value,
        };
      })
      .filter((entry): entry is AccountCredential => entry !== null);
  }
}
