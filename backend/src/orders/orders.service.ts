import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { computeEscrowExpiry, ESCROW_EXPIRY_HOURS } from '../escrow/escrow.constants';
import { WalletService } from '../wallet/wallet.service';

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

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
    private walletService: WalletService,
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

    let initResponse: PaystackInitializeResponse;
    try {
      initResponse = await this.callPaystackInitialize({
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
        provider: 'PAYSTACK',
        reference,
        authorizationUrl: initResponse.data!.authorization_url,
        accessCode: initResponse.data!.access_code,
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

  async handlePaystackWebhook(
    payload: any,
    signature?: string,
    rawBody?: Buffer,
  ) {
    this.verifyPaystackSignature(payload, signature, rawBody);

    if (
      payload?.event === 'transfer.success' ||
      payload?.event === 'transfer.failed' ||
      payload?.event === 'transfer.reversed'
    ) {
      const reference = payload?.data?.reference as string | undefined;
      const webhookEvent = await this.paymentWebhookEventDelegate.create({
        data: {
          provider: 'PAYSTACK',
          eventType: payload.event,
          reference,
          signature,
          payload,
        },
      });

      const result = await this.walletService.handlePaystackTransferWebhook(payload);

      await this.paymentWebhookEventDelegate.update({
        where: { id: webhookEvent.id },
        data: {
          processed: true,
          processResult: this.toJsonValue(result),
        },
      });

      return result;
    }

    if (payload?.event !== 'charge.success') {
      return { received: true, ignored: true, reason: 'unsupported_event' };
    }

    const paymentData = payload?.data;
    if (!paymentData || paymentData.status !== 'success') {
      return { received: true, ignored: true, reason: 'payment_not_successful' };
    }

    const reference = paymentData.reference as string | undefined;
    const metadataOrderId = paymentData.metadata?.orderId as string | undefined;
    const orderId = metadataOrderId ?? this.extractOrderIdFromReference(reference);

    const webhookEvent = await this.paymentWebhookEventDelegate.create({
      data: {
        provider: 'PAYSTACK',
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

      if (order.account.status !== 'AVAILABLE') {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' },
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

  private verifyPaystackSignature(
    payload: any,
    signature?: string,
    rawBody?: Buffer,
  ) {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    if (!paystackSecret) {
      throw new UnauthorizedException('Payment webhook not configured');
    }

    if (!signature) {
      throw new UnauthorizedException('Missing Paystack signature');
    }

    const content = rawBody ?? Buffer.from(JSON.stringify(payload));
    const expectedSignature = createHmac('sha512', paystackSecret)
      .update(content)
      .digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'hex');
    const providedBuffer = Buffer.from(signature, 'hex');

    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException('Invalid Paystack signature');
    }
  }

  private async callPaystackInitialize(params: {
    email: string;
    amount: number;
    reference: string;
    metadata: Record<string, string>;
  }): Promise<PaystackInitializeResponse> {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    if (!paystackSecret) {
      throw new BadRequestException('PAYSTACK_SECRET_KEY is missing');
    }

    const callbackUrl = process.env.PAYSTACK_CALLBACK_URL;

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amount,
        reference: params.reference,
        callback_url: callbackUrl,
        metadata: params.metadata,
      }),
    });

    if (!response.ok) {
      throw new BadRequestException('Failed to initialize payment');
    }

    const payload = (await response.json()) as PaystackInitializeResponse;

    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Payment init failed');
    }

    return payload;
  }

  private extractOrderIdFromReference(reference?: string) {
    if (!reference) return null;

    const parts = reference.split('_');
    if (parts.length < 3 || parts[0] !== 'ghost') {
      return null;
    }

    return parts[1] ?? null;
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
