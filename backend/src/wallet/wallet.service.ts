import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_PLATFORM_FEE_BPS = 2000;

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  getPlatformFeeBps() {
    const raw = process.env.WALLET_PLATFORM_FEE_BPS;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 5000) {
      return DEFAULT_PLATFORM_FEE_BPS;
    }

    return parsed;
  }

  async getOrCreateWallet(profileId: string, tx?: any) {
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
    tx: any;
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

  async getWalletSnapshot(profileId: string) {
    const wallet = await this.getOrCreateWallet(profileId);

    const transactions = await this.prisma.walletTransaction.findMany({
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
    });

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
    };
  }
}
