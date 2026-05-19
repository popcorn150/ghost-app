import { AdminDisputesService } from './admin-disputes.service';
import { AdminDisputeResolution } from './dto/resolve-dispute.dto';

describe('AdminDisputesService.resolveDispute notifications', () => {
  function makeTx(disputeStatus = 'OPEN') {
    return {
      dispute: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'disp_1',
          status: disputeStatus,
          orderId: 'ord_1',
          escrowId: 'esc_1',
          reason: 'test-reason',
          order: {
            id: 'ord_1',
            amount: 500000,
            createdAt: new Date('2026-01-01T00:00:00Z'),
            accountId: 'acc_1',
            buyerProfileId: 'buyer_1',
            sellerProfileId: 'seller_1',
            account: { id: 'acc_1', title: 'Fortnite OG', createdAt: new Date('2025-12-01T00:00:00Z') },
            buyerProfile: { email: 'buyer@test.com' },
            sellerProfile: { email: 'seller@test.com' },
          },
          escrow: { id: 'esc_1' },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      escrow: { update: jest.fn().mockResolvedValue({}) },
      order: { update: jest.fn().mockResolvedValue({}) },
      account: { update: jest.fn().mockResolvedValue({}) },
      profile: { update: jest.fn().mockResolvedValue({}) },
      adminAuditLog: { create: jest.fn().mockResolvedValue({}) },
    };
  }

  it('sends outcome email for BUYER_REFUND', async () => {
    const tx = makeTx();

    const prisma = {
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    } as any;

    const emailService = {
      sendAdminDisputeResolutionEmail: jest.fn().mockResolvedValue(undefined),
    } as any;
    const walletService = {
      creditSellerFromEscrowRelease: jest.fn().mockResolvedValue({}),
    } as any;
    const achievementsService = {
      recordOrderCompleted: jest.fn().mockResolvedValue(undefined),
    } as any;

    const service = new AdminDisputesService(
      prisma,
      emailService,
      walletService,
      achievementsService,
    );

    const result = await service.resolveDispute('disp_1', {
      outcome: AdminDisputeResolution.BUYER_REFUND,
      note: 'refund approved',
    });

    expect(result).toEqual({
      success: true,
      disputeId: 'disp_1',
      outcome: AdminDisputeResolution.BUYER_REFUND,
    });

    expect(emailService.sendAdminDisputeResolutionEmail).toHaveBeenCalledWith({
      buyerEmail: 'buyer@test.com',
      sellerEmail: 'seller@test.com',
      orderId: 'ord_1',
      listingTitle: 'Fortnite OG',
      outcome: AdminDisputeResolution.BUYER_REFUND,
      note: 'refund approved',
    });
  });

  it('sends outcome email for SELLER_RELEASE', async () => {
    const tx = makeTx();

    const prisma = {
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    } as any;

    const emailService = {
      sendAdminDisputeResolutionEmail: jest.fn().mockResolvedValue(undefined),
    } as any;
    const walletService = {
      creditSellerFromEscrowRelease: jest.fn().mockResolvedValue({}),
    } as any;
    const achievementsService = {
      recordOrderCompleted: jest.fn().mockResolvedValue(undefined),
    } as any;

    const service = new AdminDisputesService(
      prisma,
      emailService,
      walletService,
      achievementsService,
    );

    const result = await service.resolveDispute('disp_1', {
      outcome: AdminDisputeResolution.SELLER_RELEASE,
      note: 'release approved',
    });

    expect(result).toEqual({
      success: true,
      disputeId: 'disp_1',
      outcome: AdminDisputeResolution.SELLER_RELEASE,
    });

    expect(emailService.sendAdminDisputeResolutionEmail).toHaveBeenCalledWith({
      buyerEmail: 'buyer@test.com',
      sellerEmail: 'seller@test.com',
      orderId: 'ord_1',
      listingTitle: 'Fortnite OG',
      outcome: AdminDisputeResolution.SELLER_RELEASE,
      note: 'release approved',
    });
  });
});

describe('AdminDisputesService.listAuditLogs', () => {
  it('returns paginated admin audit logs', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'log_1', action: 'DISPUTE_OPENED' },
    ]);
    const count = jest.fn().mockResolvedValue(1);

    const prisma = {
      adminAuditLog: {
        findMany,
        count,
      },
    } as any;

    const service = new AdminDisputesService(prisma, {} as any, {} as any, {} as any);

    const result = await service.listAuditLogs({
      action: 'DISPUTE_OPENED',
      page: 1,
      limit: 20,
    });

    expect(findMany).toHaveBeenCalledWith({
      where: { action: 'DISPUTE_OPENED' },
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 20,
    });
    expect(count).toHaveBeenCalledWith({
      where: { action: 'DISPUTE_OPENED' },
    });
    expect(result).toEqual({
      items: [{ id: 'log_1', action: 'DISPUTE_OPENED' }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    });
  });
});
