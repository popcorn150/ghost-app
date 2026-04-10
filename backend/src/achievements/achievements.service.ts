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

    if (params.amount >= 100_000 && params.amount <= 500_000) {
      await this.bumpProgress(params.buyerProfileId, AchievementKey.BIG_SPENDER, 1, tx);
    }

    const highSpenderCount = await client.order.count({
      where: {
        buyerProfileId: params.buyerProfileId,
        status: 'COMPLETED',
        amount: { gte: 100_000, lte: 500_000 },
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
