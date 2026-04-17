import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AchievementKey, Prisma, SellerRiskLevel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type AchievementDefinition = {
  key: AchievementKey;
  id: string;
  target: number;
};

const ACHIEVEMENTS: AchievementDefinition[] = [
  { key: AchievementKey.MONEY_FLEX, id: 'money-flex', target: 5 },
  { key: AchievementKey.ENTERPRENEUR, id: 'entrepreneur', target: 20 },
  { key: AchievementKey.BIG_SPENDER, id: 'big-spender', target: 1 },
  { key: AchievementKey.RICHII_VIBEZ, id: 'richii-vibez', target: 5 },
  { key: AchievementKey.READY_TO_GO, id: 'ready-to-go', target: 1 },
  { key: AchievementKey.HAWK_EYE, id: 'hawk-eye', target: 1 },
  { key: AchievementKey.HUSTLER, id: 'hustler', target: 20 },
  { key: AchievementKey.FIRST_TRADE, id: 'first-trade', target: 1 },
  { key: AchievementKey.SAFE_TRADER, id: 'safe-trader', target: 1 },
  { key: AchievementKey.MR_CAUTIOUS, id: 'mr-cautious', target: 3 },
  { key: AchievementKey.TIGHT_ROPE, id: 'tight-rope', target: 1 },
  { key: AchievementKey.WELL_THAT_WAS_CLOSE, id: 'well-close', target: 1 },
];

// Order amounts are stored in kobo.
const BIG_SPENDER_MIN_AMOUNT_KOBO = 10_000_000; // ₦100,000.00
const BIG_SPENDER_MAX_AMOUNT_KOBO = 50_000_000; // ₦500,000.00

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));
const ACHIEVEMENT_BY_KEY = new Map(ACHIEVEMENTS.map((item) => [item.key, item]));

type AchievementsClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AchievementsService {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: AchievementsClient) {
    return tx ?? this.prisma;
  }

  private async upsertProgress(
    profileId: string,
    key: AchievementKey,
    progress: number,
    tx?: AchievementsClient,
  ) {
    const definition = ACHIEVEMENT_BY_KEY.get(key);
    if (!definition) {
      throw new BadRequestException('Unknown achievement key');
    }

    const target = definition.target;
    const normalized = Math.max(0, Math.min(progress, target));

    const client = this.client(tx);
    const existing = await client.profileAchievement.findUnique({
      where: {
        profileId_key: {
          profileId,
          key,
        },
      },
    });

    if (!existing) {
      return client.profileAchievement.create({
        data: {
          profileId,
          key,
          progress: normalized,
          target,
          unlockedAt: normalized >= target ? new Date() : null,
        },
      });
    }

    const unlockedAt =
      existing.unlockedAt ?? (normalized >= target ? new Date() : null);

    return client.profileAchievement.update({
      where: { id: existing.id },
      data: {
        progress: normalized,
        target,
        unlockedAt,
      },
    });
  }

  private async bumpProgress(
    profileId: string,
    key: AchievementKey,
    nextProgress: number,
    tx?: AchievementsClient,
  ) {
    const definition = ACHIEVEMENT_BY_KEY.get(key);
    if (!definition) {
      throw new BadRequestException('Unknown achievement key');
    }

    const client = this.client(tx);
    const existing = await client.profileAchievement.findUnique({
      where: {
        profileId_key: {
          profileId,
          key,
        },
      },
    });

    const progress = existing ? Math.max(existing.progress, nextProgress) : nextProgress;
    return this.upsertProgress(profileId, key, progress, tx);
  }

  private mapItem(item: { key: AchievementKey; progress: number; target: number; unlockedAt: Date | null; claimedAt: Date | null }) {
    const definition = ACHIEVEMENT_BY_KEY.get(item.key);
    return {
      id: definition?.id ?? item.key,
      key: item.key,
      progress: item.progress,
      target: item.target,
      unlockedAt: item.unlockedAt,
      claimedAt: item.claimedAt,
    };
  }

  async getForProfile(profileId: string) {
    const items = await this.prisma.profileAchievement.findMany({
      where: { profileId },
      orderBy: { createdAt: 'asc' },
    });

    const mapped = items.map((item) =>
      this.mapItem({
        key: item.key,
        progress: item.progress,
        target: item.target,
        unlockedAt: item.unlockedAt,
        claimedAt: item.claimedAt,
      }),
    );

    const unlockedCount = mapped.filter((item) => item.unlockedAt).length;

    return {
      unlockedCount,
      items: mapped,
    };
  }

  async getForUsername(username: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { username: username.trim() },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    return this.getForProfile(profile.id);
  }

  async claim(profileId: string, id: string) {
    const definition = ACHIEVEMENT_BY_ID.get(id);
    if (!definition) {
      throw new BadRequestException('Unknown achievement key');
    }

    // Ensure progress is up to date before claiming.
    await this.refreshAchievementProgress(profileId, definition.key);

    const record = await this.prisma.profileAchievement.findUnique({
      where: {
        profileId_key: {
          profileId,
          key: definition.key,
        },
      },
    });

    if (!record || record.progress < record.target) {
      throw new BadRequestException('Achievement not yet completed');
    }

    if (record.claimedAt) {
      return { status: 'ALREADY_CLAIMED' };
    }

    await this.prisma.profileAchievement.update({
      where: { id: record.id },
      data: { claimedAt: new Date() },
    });

    return { status: 'CLAIMED' };
  }

  async refreshEntrepreneur(profileId: string, tx?: AchievementsClient) {
    const client = this.client(tx);
    const total = await client.account.count({
      where: { ownerId: profileId },
    });

    await this.upsertProgress(profileId, AchievementKey.ENTERPRENEUR, total, tx);
  }

  async refreshHustler(profileId: string, tx?: AchievementsClient) {
    const client = this.client(tx);
    const total = await client.order.count({
      where: { sellerProfileId: profileId, status: 'COMPLETED' },
    });

    await this.upsertProgress(profileId, AchievementKey.HUSTLER, total, tx);
  }

  async refreshFirstTrade(profileId: string, tx?: AchievementsClient) {
    const client = this.client(tx);
    const total = await client.order.count({
      where: { sellerProfileId: profileId, status: 'COMPLETED' },
    });

    await this.upsertProgress(profileId, AchievementKey.FIRST_TRADE, total, tx);
  }

  async refreshSafeTrader(profileId: string, tx?: AchievementsClient) {
    const client = this.client(tx);
    const total = await client.order.count({
      where: {
        sellerProfileId: profileId,
        status: 'COMPLETED',
        disputes: { none: {} },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.SAFE_TRADER, total, tx);
  }

  private async refreshMoneyFlex(profileId: string) {
    const today = new Date();
    const dayStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        updatedAt: {
          gte: dayStart,
          lt: dayEnd,
        },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.MONEY_FLEX, count);
  }

  private async refreshBigSpender(profileId: string) {
    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        amount: { gte: BIG_SPENDER_MIN_AMOUNT_KOBO, lte: BIG_SPENDER_MAX_AMOUNT_KOBO },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.BIG_SPENDER, count);
  }

  private async refreshRichiiVibez(profileId: string) {
    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        amount: { gte: BIG_SPENDER_MIN_AMOUNT_KOBO, lte: BIG_SPENDER_MAX_AMOUNT_KOBO },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.RICHII_VIBEZ, count);
  }

  private async refreshHawkEye(profileId: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
      },
      select: {
        createdAt: true,
        account: {
          select: { createdAt: true },
        },
      },
    });

    const count = orders.filter((order) => {
      const accountCreated = order.account?.createdAt;
      if (!accountCreated) return false;
      return order.createdAt.getTime() - accountCreated.getTime() <= 60 * 60 * 1000;
    }).length;

    await this.upsertProgress(profileId, AchievementKey.HAWK_EYE, count);
  }

  private async refreshMrCautious(profileId: string) {
    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.NONE },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.MR_CAUTIOUS, count);
  }

  private async refreshTightRope(profileId: string) {
    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.YELLOW },
        disputes: { none: {} },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.TIGHT_ROPE, count);
  }

  private async refreshWellThatWasClose(profileId: string) {
    const count = await this.prisma.order.count({
      where: {
        buyerProfileId: profileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.RED },
        disputes: { none: {} },
      },
    });

    await this.upsertProgress(profileId, AchievementKey.WELL_THAT_WAS_CLOSE, count);
  }

  private async refreshAchievementProgress(profileId: string, key: AchievementKey) {
    switch (key) {
      case AchievementKey.READY_TO_GO:
        await this.refreshReadyToGo(profileId);
        break;
      case AchievementKey.ENTERPRENEUR:
        await this.refreshEntrepreneur(profileId);
        break;
      case AchievementKey.HUSTLER:
        await this.refreshHustler(profileId);
        break;
      case AchievementKey.FIRST_TRADE:
        await this.refreshFirstTrade(profileId);
        break;
      case AchievementKey.SAFE_TRADER:
        await this.refreshSafeTrader(profileId);
        break;
      case AchievementKey.MONEY_FLEX:
        await this.refreshMoneyFlex(profileId);
        break;
      case AchievementKey.BIG_SPENDER:
        await this.refreshBigSpender(profileId);
        break;
      case AchievementKey.RICHII_VIBEZ:
        await this.refreshRichiiVibez(profileId);
        break;
      case AchievementKey.HAWK_EYE:
        await this.refreshHawkEye(profileId);
        break;
      case AchievementKey.MR_CAUTIOUS:
        await this.refreshMrCautious(profileId);
        break;
      case AchievementKey.TIGHT_ROPE:
        await this.refreshTightRope(profileId);
        break;
      case AchievementKey.WELL_THAT_WAS_CLOSE:
        await this.refreshWellThatWasClose(profileId);
        break;
      default:
        break;
    }
  }

  async refreshReadyToGo(profileId: string, tx?: AchievementsClient) {
    const client = this.client(tx);
    const profile = await client.profile.findUnique({
      where: { id: profileId },
      select: {
        username: true,
        avatarUrl: true,
        bio: true,
        socials: true,
        payoutBankName: true,
        payoutBankCode: true,
        payoutAccountNumber: true,
        payoutAccountName: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const listingCount = await client.account.count({
      where: { ownerId: profileId },
    });

    const socialsOk =
      Array.isArray(profile.socials) && profile.socials.length > 0;
    const basicsOk =
      !!profile.username &&
      !!profile.avatarUrl &&
      !!profile.bio &&
      socialsOk &&
      !!profile.payoutBankName &&
      !!profile.payoutBankCode &&
      !!profile.payoutAccountNumber &&
      !!profile.payoutAccountName &&
      listingCount > 0;

    await this.upsertProgress(
      profileId,
      AchievementKey.READY_TO_GO,
      basicsOk ? 1 : 0,
      tx,
    );
  }

  async recordOrderCompleted(params: {
    buyerProfileId: string;
    sellerProfileId: string;
    amount: number;
    orderCreatedAt: Date;
    accountCreatedAt: Date;
  }, tx?: AchievementsClient) {
    const client = this.client(tx);

    await this.refreshHustler(params.sellerProfileId, tx);
    await this.refreshFirstTrade(params.sellerProfileId, tx);
    await this.refreshSafeTrader(params.sellerProfileId, tx);

    const today = new Date();
    const dayStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const moneyFlexCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        updatedAt: {
          gte: dayStart,
          lt: dayEnd,
        },
      },
    });
    await this.upsertProgress(
      params.buyerProfileId,
      AchievementKey.MONEY_FLEX,
      moneyFlexCount,
      tx,
    );

    if (
      params.amount >= BIG_SPENDER_MIN_AMOUNT_KOBO &&
      params.amount <= BIG_SPENDER_MAX_AMOUNT_KOBO
    ) {
      await this.bumpProgress(params.buyerProfileId, AchievementKey.BIG_SPENDER, 1, tx);
    }

    const highSpenderCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        amount: { gte: BIG_SPENDER_MIN_AMOUNT_KOBO, lte: BIG_SPENDER_MAX_AMOUNT_KOBO },
      },
    });
    await this.upsertProgress(
      params.buyerProfileId,
      AchievementKey.RICHII_VIBEZ,
      highSpenderCount,
      tx,
    );

    const withinHour =
      params.orderCreatedAt.getTime() - params.accountCreatedAt.getTime() <=
      60 * 60 * 1000;
    if (withinHour) {
      await this.bumpProgress(params.buyerProfileId, AchievementKey.HAWK_EYE, 1, tx);
    }

    const cautiousCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.NONE },
      },
    });
    await this.upsertProgress(
      params.buyerProfileId,
      AchievementKey.MR_CAUTIOUS,
      cautiousCount,
      tx,
    );

    const tightRopeCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.YELLOW },
        disputes: { none: {} },
      },
    });
    await this.upsertProgress(
      params.buyerProfileId,
      AchievementKey.TIGHT_ROPE,
      tightRopeCount,
      tx,
    );

    const closeCallCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        sellerProfile: { riskLevel: SellerRiskLevel.RED },
        disputes: { none: {} },
      },
    });
    await this.upsertProgress(
      params.buyerProfileId,
      AchievementKey.WELL_THAT_WAS_CLOSE,
      closeCallCount,
      tx,
    );
  }
}
