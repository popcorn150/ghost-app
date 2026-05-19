import { BadRequestException } from '@nestjs/common';
import { EscrowService } from './escrow.service';

describe('EscrowService', () => {
  function buildEscrow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'esc_1',
      orderId: 'ord_1',
      status: 'IN_ESCROW',
      paused: false,
      credentialsRevealedAt: null,
      order: {
        id: 'ord_1',
        amount: 500000,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        accountId: 'acc_1',
        buyerProfileId: 'buyer_1',
        sellerProfileId: 'seller_1',
        buyerProfile: { email: 'buyer@test.com' },
        sellerProfile: { email: 'seller@test.com' },
        account: { id: 'acc_1', title: 'Fortnite OG', createdAt: new Date('2025-12-01T00:00:00Z') },
      },
      ...overrides,
    };
  }

  it('blocks confirm when credentials are not available', async () => {
    const tx = {
      escrow: { findUnique: jest.fn().mockResolvedValue(buildEscrow()) },
      order: { update: jest.fn() },
      account: { update: jest.fn() },
    } as any;

    const prisma = {
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    } as any;

    const emailService = {
      sendFundsReleasedEmail: jest.fn(),
    } as any;
    const walletService = {
      creditSellerFromEscrowRelease: jest.fn(),
    } as any;
    const achievementsService = {
      recordOrderCompleted: jest.fn(),
    } as any;

    const service = new EscrowService(prisma, emailService, walletService, achievementsService);

    await expect(service.confirmOrder('ord_1', 'buyer_1')).rejects.toThrow(
      BadRequestException,
    );

    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.account.update).not.toHaveBeenCalled();
    expect(emailService.sendFundsReleasedEmail).not.toHaveBeenCalled();
  });

  it('confirms and releases funds after credentials are available', async () => {
    const tx = {
      escrow: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            buildEscrow({ credentialsRevealedAt: new Date('2026-01-01T00:00:00Z') }),
          ),
        update: jest.fn().mockResolvedValue({}),
      },
      order: { update: jest.fn().mockResolvedValue({}) },
      account: { update: jest.fn().mockResolvedValue({}) },
    } as any;

    const prisma = {
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    } as any;

    const emailService = {
      sendFundsReleasedEmail: jest.fn().mockResolvedValue(undefined),
    } as any;
    const walletService = {
      creditSellerFromEscrowRelease: jest.fn().mockResolvedValue({}),
    } as any;
    const achievementsService = {
      recordOrderCompleted: jest.fn().mockResolvedValue(undefined),
    } as any;

    const service = new EscrowService(prisma, emailService, walletService, achievementsService);

    const result = await service.confirmOrder('ord_1', 'buyer_1');

    expect(result).toEqual({
      success: true,
      message: 'Escrow confirmed and funds released',
    });

    expect(tx.escrow.update).toHaveBeenCalledWith({
      where: { id: 'esc_1' },
      data: { status: 'CONFIRMED' },
    });

    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: 'ord_1' },
      data: { status: 'COMPLETED' },
    });

    expect(tx.account.update).toHaveBeenCalledWith({
      where: { id: 'acc_1' },
      data: { status: 'SOLD' },
    });
    expect(walletService.creditSellerFromEscrowRelease).toHaveBeenCalled();

    expect(emailService.sendFundsReleasedEmail).toHaveBeenCalledWith({
      buyerEmail: 'buyer@test.com',
      sellerEmail: 'seller@test.com',
      orderId: 'ord_1',
      listingTitle: 'Fortnite OG',
      releasedBy: 'BUYER',
    });
  });
});
