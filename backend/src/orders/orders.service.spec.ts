import { UnauthorizedException } from '@nestjs/common';
import { OrdersService } from './orders.service';

describe('OrdersService Korapay webhook flow', () => {
  it('audits charge.success with missing order id as ignored', async () => {
    const payload = {
      event: 'charge.success',
      data: {
        status: 'success',
        reference: 'invalid_reference',
        metadata: {},
      },
    };

    const prisma = {
      paymentWebhookEvent: {
        create: jest.fn().mockResolvedValue({ id: 'webhook_1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn(),
    } as any;

    const emailService = {
      sendSellerPurchaseEmail: jest.fn(),
      sendBuyerCredentialsAvailableEmail: jest.fn(),
    } as any;

    const korapayService = {
      verifyWebhookSignature: jest.fn(),
    } as any;

    const service = new OrdersService(prisma, emailService, korapayService);

    const result = await service.handleKorapayWebhook(payload, 'valid_signature');

    expect(result).toEqual({
      received: true,
      ignored: true,
      reason: 'missing_order_id',
    });

    expect(korapayService.verifyWebhookSignature).toHaveBeenCalledWith(
      payload,
      'valid_signature',
    );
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
      sendBuyerCredentialsAvailableEmail: jest.fn(),
    } as any;

    const korapayService = {
      verifyWebhookSignature: jest.fn(() => {
        throw new UnauthorizedException('Invalid Korapay signature');
      }),
    } as any;

    const service = new OrdersService(prisma, emailService, korapayService);

    await expect(service.handleKorapayWebhook(payload, 'invalid_signature')).rejects.toThrow(
      UnauthorizedException,
    );

    expect(prisma.paymentWebhookEvent.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
