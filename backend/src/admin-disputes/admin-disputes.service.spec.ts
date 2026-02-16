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
            accountId: 'acc_1',
            account: { id: 'acc_1', title: 'Fortnite OG' },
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

    const service = new AdminDisputesService(prisma, emailService);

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

    const service = new AdminDisputesService(prisma, emailService);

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
