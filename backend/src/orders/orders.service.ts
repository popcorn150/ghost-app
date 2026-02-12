import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { EmailService } from 'src/notifications/email.service';
import { PrismaService } from 'src/prisma/prisma.service';

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
  ) {}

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

    const order = await this.prisma.order.create({
      data: {
        buyerProfileId,
        sellerProfileId: account.ownerId,
        accountId,
        amount: account.price,
        status: 'PENDING_PAYMENT',
      },
    });

    const reference = `ghost_${order.id}_${Date.now()}`;

    const initResponse = await this.callPaystackInitialize({
      email: buyerProfile.email,
      amount: order.amount,
      reference,
      metadata: {
        orderId: order.id,
        accountId,
      },
    });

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

  async handlePaystackWebhook(
    payload: any,
    signature?: string,
    rawBody?: Buffer,
  ) {
    this.verifyPaystackSignature(payload, signature, rawBody);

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

    if (!orderId) {
      return { received: true, ignored: true, reason: 'missing_order_id' };
    }

    return this.prisma.$transaction(async (tx) => {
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
        await tx.escrow.create({
          data: {
            orderId: order.id,
            status: 'IN_ESCROW',
            paymentReference: reference,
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

      return {
        received: true,
        processed: true,
        orderId,
      };
    });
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
}
