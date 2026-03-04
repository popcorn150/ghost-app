import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileService } from '../profile/profile.service';
import { AdminListWithdrawalsQueryDto } from './dto/admin-list-withdrawals-query.dto';
import {
  AdminUpdateWithdrawalStatusDto,
  AdminWithdrawalStatusUpdate,
} from './dto/admin-update-withdrawal-status.dto';

const DEFAULT_PLATFORM_FEE_BPS = 2000;
const DEFAULT_MIN_WITHDRAWAL_KOBO = 50_000;

type Tx = any;

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profileService: ProfileService,
  ) {}

  getPlatformFeeBps() {
    const raw = process.env.WALLET_PLATFORM_FEE_BPS;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 5000) {
      return DEFAULT_PLATFORM_FEE_BPS;
    }

    return parsed;
  }

  getMinWithdrawalKobo() {
    const raw = process.env.WALLET_MIN_WITHDRAWAL_KOBO;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed <= 0) {
      return DEFAULT_MIN_WITHDRAWAL_KOBO;
    }

    return parsed;
  }

  private get withdrawalRequestDelegate() {
    return (
      this.prisma as unknown as {
        withdrawalRequest: {
          findMany: (...args: any[]) => Promise<any>;
        };
      }
    ).withdrawalRequest;
  }

  async getOrCreateWallet(profileId: string, tx?: Tx) {
    const delegate = tx ?? this.prisma;

    const existing = await delegate.wallet.findUnique({
      where: { profileId },
    });

    if (existing) {
      return existing;
    }

    return delegate.wallet.create({
      data: {
        profileId,
      },
    });
  }

  async creditSellerFromEscrowRelease(params: {
    sellerProfileId: string;
    orderId: string;
    grossAmount: number;
    reference: string;
    source: 'BUYER_CONFIRM' | 'AUTO_RELEASE' | 'ADMIN_SELLER_RELEASE';
    tx: Tx;
  }) {
    const wallet = await this.getOrCreateWallet(params.sellerProfileId, params.tx);

    const alreadyCredited = await params.tx.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        type: 'ESCROW_RELEASE_CREDIT',
        reference: params.reference,
      },
      select: { id: true },
    });

    if (alreadyCredited) {
      return {
        netAmount: 0,
        platformFee: 0,
        skipped: true,
      };
    }

    const feeBps = this.getPlatformFeeBps();
    const platformFee = Math.floor((params.grossAmount * feeBps) / 10_000);
    const netAmount = Math.max(0, params.grossAmount - platformFee);

    const balanceBefore = wallet.availableBalance;
    const balanceAfter = balanceBefore + netAmount;

    await params.tx.wallet.update({
      where: { id: wallet.id },
      data: {
        availableBalance: balanceAfter,
      },
    });

    await params.tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: 'ESCROW_RELEASE_CREDIT',
        amount: netAmount,
        balanceBefore,
        balanceAfter,
        reference: params.reference,
        description: `Escrow release credit (${params.source})`,
        metadata: {
          orderId: params.orderId,
          grossAmount: params.grossAmount,
          feeBps,
          platformFee,
          source: params.source,
        },
      },
    });

    if (platformFee > 0) {
      await params.tx.platformLedgerEntry.create({
        data: {
          type: 'FEE_CAPTURE',
          amount: platformFee,
          orderId: params.orderId,
          reference: params.reference,
          description: 'Platform maintenance fee captured from escrow release',
          metadata: {
            sellerProfileId: params.sellerProfileId,
            grossAmount: params.grossAmount,
            feeBps,
            source: params.source,
          },
        },
      });
    }

    return {
      netAmount,
      platformFee,
      skipped: false,
    };
  }

  async createWithdrawalRequest(profileId: string, amount: number) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException('Withdrawal amount must be a positive integer in kobo');
    }

    const minAmount = this.getMinWithdrawalKobo();
    if (amount < minAmount) {
      throw new BadRequestException(`Minimum withdrawal amount is ${minAmount} kobo`);
    }

    await this.profileService.assertPayoutReady(profileId);

    return this.prisma.$transaction(async (tx: any) => {
      const [wallet, profile] = await Promise.all([
        this.getOrCreateWallet(profileId, tx),
        tx.profile.findUnique({
          where: { id: profileId },
          select: {
            payoutBankName: true,
            payoutBankCode: true,
            payoutAccountNumber: true,
            payoutAccountName: true,
          },
        }),
      ]);

      if (!profile) {
        throw new NotFoundException('Profile not found');
      }

      if (wallet.availableBalance < amount) {
        throw new BadRequestException('Insufficient available balance');
      }

      const availableBefore = wallet.availableBalance;
      const availableAfter = availableBefore - amount;
      const pendingAfter = wallet.pendingBalance + amount;
      const reference = `wd_${wallet.id.slice(-6)}_${Date.now()}`;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          availableBalance: availableAfter,
          pendingBalance: pendingAfter,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'WITHDRAWAL_HOLD',
          amount,
          balanceBefore: availableBefore,
          balanceAfter: availableAfter,
          reference,
          description: 'Withdrawal request hold',
          metadata: {
            profileId,
          },
        },
      });

      const request = await tx.withdrawalRequest.create({
        data: {
          walletId: wallet.id,
          profileId,
          amount,
          reference,
          bankNameSnapshot: profile.payoutBankName!,
          bankCodeSnapshot: profile.payoutBankCode!,
          accountNumberSnapshot: profile.payoutAccountNumber!,
          accountNameSnapshot: profile.payoutAccountName!,
        },
      });

      return request;
    });
  }

  async listMyWithdrawalRequests(profileId: string, limit = 20) {
    return this.withdrawalRequestDelegate.findMany({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
    });
  }

  async listAllWithdrawalRequests(query: AdminListWithdrawalsQueryDto) {
    return this.withdrawalRequestDelegate.findMany({
      where: query.status ? { status: query.status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: Math.min(query.limit ?? 50, 100),
      include: {
        profile: {
          select: {
            id: true,
            email: true,
            username: true,
          },
        },
      },
    });
  }

  async adminUpdateWithdrawalStatus(
    withdrawalId: string,
    dto: AdminUpdateWithdrawalStatusDto,
  ) {
    return this.prisma.$transaction(async (tx: any) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { id: withdrawalId },
        include: {
          wallet: true,
        },
      });

      if (!request) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (request.status === 'SUCCEEDED' || request.status === 'FAILED') {
        throw new BadRequestException('Withdrawal request is already in terminal status');
      }

      if (dto.status === AdminWithdrawalStatusUpdate.PROCESSING) {
        if (request.status !== 'PENDING') {
          throw new BadRequestException('Only pending withdrawals can move to processing');
        }

        return tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'PROCESSING',
          },
        });
      }

      if (dto.status === AdminWithdrawalStatusUpdate.SUCCEEDED) {
        if (request.wallet.pendingBalance < request.amount) {
          throw new BadRequestException('Invalid pending balance state for this withdrawal');
        }

        await tx.wallet.update({
          where: { id: request.walletId },
          data: {
            pendingBalance: request.wallet.pendingBalance - request.amount,
          },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: 'WITHDRAWAL_RELEASE',
            amount: request.amount,
            balanceBefore: request.wallet.availableBalance,
            balanceAfter: request.wallet.availableBalance,
            reference: request.reference,
            description: 'Withdrawal released to payout provider',
            metadata: {
              withdrawalId: request.id,
            },
          },
        });

        return tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'SUCCEEDED',
            processedAt: new Date(),
            failureReason: null,
          },
        });
      }

      if (request.wallet.pendingBalance < request.amount) {
        throw new BadRequestException('Invalid pending balance state for this withdrawal');
      }

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          pendingBalance: request.wallet.pendingBalance - request.amount,
          availableBalance: request.wallet.availableBalance + request.amount,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_FAILED_ROLLBACK',
          amount: request.amount,
          balanceBefore: request.wallet.availableBalance,
          balanceAfter: request.wallet.availableBalance + request.amount,
          reference: request.reference,
          description: 'Withdrawal failed and funds returned',
          metadata: {
            withdrawalId: request.id,
            reason: dto.failureReason ?? null,
          },
        },
      });

      return tx.withdrawalRequest.update({
        where: { id: withdrawalId },
        data: {
          status: 'FAILED',
          processedAt: new Date(),
          failureReason: dto.failureReason ?? 'Withdrawal failed during processing',
        },
      });
    });
  }

  async getWalletSnapshot(profileId: string) {
    const wallet = await this.getOrCreateWallet(profileId);

    const [transactions, withdrawals] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          type: true,
          amount: true,
          balanceBefore: true,
          balanceAfter: true,
          reference: true,
          description: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.withdrawalRequestDelegate.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      wallet: {
        id: wallet.id,
        profileId: wallet.profileId,
        availableBalance: wallet.availableBalance,
        pendingBalance: wallet.pendingBalance,
        currency: wallet.currency,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
      },
      transactions,
      withdrawals,
    };
  }
}
