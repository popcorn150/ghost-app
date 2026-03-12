import { createHmac } from 'crypto';
import { UnauthorizedException } from '@nestjs/common';
import { OrdersService } from './orders.service';

describe('OrdersService webhook flow', () => {
  const originalSecret = process.env.PAYSTACK_SECRET_KEY;

  beforeEach(() => {
    process.env.PAYSTACK_SECRET_KEY = 'test_paystack_secret';
  });

  afterAll(() => {
    process.env.PAYSTACK_SECRET_KEY = originalSecret;
  });

  function makeSignature(payload: unknown) {
    return createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!)
      .update(Buffer.from(JSON.stringify(payload)))
      .digest('hex');
  }

  it('handles transfer webhooks via wallet service', async () => {
    const payload = {
      event: 'transfer.success',
      data: {
        reference: 'transfer_ref_1',
        status: 'success',
      },
    };
    const signature = makeSignature(payload);

    const prisma = {
      paymentWebhookEvent: {
        create: jest.fn().mockResolvedValue({ id: 'webhook_1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn(),
    } as any;

    const emailService = {
      sendSellerPurchaseEmail: jest.fn(),
    } as any;

    const walletService = {
      handlePaystackTransferWebhook: jest.fn().mockResolvedValue({
        received: true,
        processed: true,
        via: 'wallet',
      }),
    } as any;

    const service = new OrdersService(prisma, emailService, walletService);

    const result = await service.handlePaystackWebhook(payload, signature);

    expect(result).toEqual({
      received: true,
      processed: true,
      via: 'wallet',
    });

    expect(prisma.paymentWebhookEvent.create).toHaveBeenCalled();
    expect(prisma.paymentWebhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'webhook_1' },
        data: expect.objectContaining({ processed: true }),
      }),
    );
    expect(walletService.handlePaystackTransferWebhook).toHaveBeenCalledWith(payload);
  });

  it('audits charge.success with missing order id as ignored', async () => {
    const payload = {
      event: 'charge.success',
      data: {
        status: 'success',
        reference: 'invalid_reference',
        metadata: {},
      },
    };
    const signature = makeSignature(payload);

    const prisma = {
      paymentWebhookEvent: {
        create: jest.fn().mockResolvedValue({ id: 'webhook_1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn(),
    } as any;

    const emailService = {
      sendSellerPurchaseEmail: jest.fn(),
    } as any;

    const walletService = {
      handlePaystackTransferWebhook: jest.fn(),
    } as any;

    const service = new OrdersService(prisma, emailService, walletService);

    const result = await service.handlePaystackWebhook(payload, signature);

    expect(result).toEqual({
      received: true,
      ignored: true,
      reason: 'missing_order_id',
    });

    expect(prisma.paymentWebhookEvent.create).toHaveBeenCalled();
    expect(prisma.paymentWebhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'webhook_1' },
        data: expect.objectContaining({ processed: true }),
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects webhook with invalid signature', async () => {
    const payload = {
      event: 'charge.success',
      data: {
        status: 'success',
        reference: 'ghost_ord_1_123',
        metadata: { orderId: 'ord_1' },
      },
    };

    const prisma = {
      paymentWebhookEvent: {
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    } as any;

    const emailService = {
      sendSellerPurchaseEmail: jest.fn(),
    } as any;

    const walletService = {
      handlePaystackTransferWebhook: jest.fn(),
    } as any;

    const service = new OrdersService(prisma, emailService, walletService);

    await expect(
      service.handlePaystackWebhook(payload, 'invalid_signature'),
    ).rejects.toThrow(UnauthorizedException);

    expect(prisma.paymentWebhookEvent.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
