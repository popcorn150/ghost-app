import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AchievementsService } from '../achievements/achievements.service';
import { KorapayService } from '../payments/korapay.service';
import { UpdatePayoutSettingsDto } from './dto/update-payout-settings.dto';
import { UpdateProfileSettingsDto } from './dto/update-profile-settings.dto';

type PublicSocial = {
  label: string;
  url: string;
};

type PayoutFieldKey =
  | 'payoutBankName'
  | 'payoutBankCode'
  | 'payoutAccountNumber'
  | 'payoutAccountName';

type PayoutReadinessResult = {
  isReady: boolean;
  missingFields: string[];
  message: string;
  updatedAt: Date | null;
};

@Injectable()
export class ProfileService {
  private bankCache: { data: Array<{ id: number; name: string; code: string }>; expiresAt: number } | null = null;
  private readonly bankCacheTtlMs = 12 * 60 * 60 * 1000;
  private readonly accountResolveCache = new Map<
    string,
    { data: { accountNumber: string; accountName: string; bankId: string }; expiresAt: number }
  >();
  private readonly accountResolveCacheTtlMs = 10 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly achievementsService: AchievementsService,
    private readonly korapayService: KorapayService,
  ) {}

  async findOrCreateFromSupabase(user: { id: string; email: string }) {
    const existing = await this.prisma.profile.findUnique({
      where: { supabaseId: user.id },
    });

    if (existing) {
      const now = Date.now();
      const lastActiveAt = existing.lastActiveAt?.getTime() ?? 0;
      const fiveMinutesMs = 5 * 60 * 1000;

      if (now - lastActiveAt > fiveMinutesMs) {
        return this.prisma.profile.update({
          where: { id: existing.id },
          data: { lastActiveAt: new Date(now) },
        });
      }

      return existing;
    }

    return this.prisma.profile.create({
      data: {
        supabaseId: user.id,
        email: user.email,
        status: 'INCOMPLETE',
        lastActiveAt: new Date(),
      },
    });
  }

  async completeProfile(profileId: string, username: string) {
    const normalizedUsername = username.trim();

    const usernameTaken = await this.prisma.profile.findUnique({
      where: { username: normalizedUsername },
    });

    if (usernameTaken) {
      throw new BadRequestException('Username already taken');
    }

    const updated = await this.prisma.profile.update({
      where: { id: profileId },
      data: {
        username: normalizedUsername,
        status: 'ACTIVE',
      },
    });

    await this.achievementsService.refreshReadyToGo(profileId);

    return updated;
  }

  async updateProfileSettings(profileId: string, dto: UpdateProfileSettingsDto) {
    const nextBio = dto.bio?.trim() || null;
    const nextAvatarUrl = dto.avatarUrl?.trim() || null;
    const nextSocials: Prisma.InputJsonValue | undefined = dto.socials
      ? dto.socials
          .map((entry) => ({
            label: entry.label.trim(),
            url: entry.url.trim(),
          }))
          .filter((entry) => entry.label.length > 0 && entry.url.length > 0)
      : undefined;

    const updated = await this.prisma.profile.update({
      where: { id: profileId },
      data: {
        bio: nextBio,
        avatarUrl: nextAvatarUrl,
        ...(nextSocials !== undefined ? { socials: nextSocials } : {}),
      },
    });

    await this.achievementsService.refreshReadyToGo(profileId);

    return updated;
  }

  async updatePayoutSettings(profileId: string, dto: UpdatePayoutSettingsDto) {
    const data = {
      payoutBankName: dto.bankName.trim(),
      payoutBankCode: dto.bankCode.trim(),
      payoutAccountNumber: dto.accountNumber.trim(),
      payoutAccountName: dto.accountName.trim(),
      payoutUpdatedAt: new Date(),
    } as Prisma.ProfileUpdateInput;

    const updated = await this.prisma.profile.update({
      where: { id: profileId },
      data,
    });

    await this.achievementsService.refreshReadyToGo(profileId);

    return updated;
  }

  async getProfileWithAchievements(profileId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const unlockedCount = await this.prisma.profileAchievement.count({
      where: {
        profileId,
        unlockedAt: { not: null },
      },
    });

    return {
      ...profile,
      achievementsCount: unlockedCount,
    };
  }

  async getNigerianBanks() {
    return [];
  }

  async resolveNigerianAccount(bankCode: string, accountNumber: string) {
    void bankCode;
    void accountNumber;
    throw new BadRequestException('Bank setup is temporarily disabled.');
  }

  async getPayoutReadiness(profileId: string) {
    const readiness = await this.computePayoutReadiness(profileId);

    return {
      ...readiness,
      updatedAt: readiness.updatedAt,
    };
  }

  async assertPayoutReady(profileId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
  }

  private async computePayoutReadiness(
    profileId: string,
  ): Promise<PayoutReadinessResult> {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: {
        payoutUpdatedAt: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const missingFields: string[] = [];
    const isReady = true;

    return {
      isReady: true,
      missingFields,
      message: 'Payout readiness checks are temporarily disabled.',
      updatedAt: profile.payoutUpdatedAt,
    };
  }

  async getPublicProfileByUsername(username: string) {
    const normalizedUsername = username.trim();

    const profile = await this.prisma.profile.findFirst({
      where: {
        username: normalizedUsername,
      },
      select: {
        id: true,
        username: true,
        riskLevel: true,
        avatarUrl: true,
        bio: true,
        socials: true,
        createdAt: true,
      },
    });

    if (!profile || !profile.username) {
      throw new NotFoundException('Public profile not found');
    }

    const achievementsCountPromise = this.prisma.profileAchievement.count({
      where: {
        profileId: profile.id,
        unlockedAt: { not: null },
      },
    });

    const [uploads, soldCount, boughtCount, achievementsCount] = await Promise.all([
      this.prisma.account.findMany({
        where: {
          ownerId: profile.id,
        },
        select: {
          id: true,
          title: true,
          description: true,
          genre: true,
          price: true,
          status: true,
          screenshots: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({
        where: {
          sellerProfileId: profile.id,
          status: 'COMPLETED',
        },
      }),
      this.prisma.order.count({
        where: {
          buyerProfileId: profile.id,
          status: 'COMPLETED',
        },
      }),
      achievementsCountPromise,
    ]);

    return {
      username: profile.username,
      riskLevel: profile.riskLevel,
      profilePicUrl: profile.avatarUrl,
      bio: profile.bio,
      socials: this.parsePublicSocials(profile.socials),
      achievementsCount,
      stats: {
        sold: soldCount,
        bought: boughtCount,
        uploads: uploads.length,
      },
      uploads,
      createdAt: profile.createdAt,
    };
  }

  async deleteAccount(profileId: string, reason: string) {
    const deleted = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.profile.findUnique({
        where: { id: profileId },
        select: { id: true, email: true, username: true, supabaseId: true },
      });

      if (!profile) {
        throw new NotFoundException('Profile not found');
      }

      const orders = await tx.order.findMany({
        where: {
          OR: [{ buyerProfileId: profileId }, { sellerProfileId: profileId }],
        },
        select: { id: true },
      });
      const orderIds = orders.map((order) => order.id);

      const disputes = await tx.dispute.findMany({
        where: {
          OR: [
            { openedById: profileId },
            ...(orderIds.length > 0 ? [{ orderId: { in: orderIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const disputeIds = disputes.map((dispute) => dispute.id);

      if (disputeIds.length > 0) {
        await tx.adminAuditLog.deleteMany({
          where: { disputeId: { in: disputeIds } },
        });
      }

      await tx.message.deleteMany({
        where: {
          OR: [
            { senderId: profileId },
            { receiverId: profileId },
            ...(orderIds.length > 0 ? [{ orderId: { in: orderIds } }] : []),
          ],
        },
      });

      await tx.credentialRequest.deleteMany({
        where: {
          OR: [
            { buyerId: profileId },
            { sellerId: profileId },
            ...(orderIds.length > 0 ? [{ orderId: { in: orderIds } }] : []),
          ],
        },
      });

      await tx.notification.deleteMany({ where: { profileId } });
      await tx.profileAchievement.deleteMany({ where: { profileId } });

      if (disputeIds.length > 0) {
        await tx.dispute.deleteMany({ where: { id: { in: disputeIds } } });
      }

      if (orderIds.length > 0) {
        await tx.escrow.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.paymentWebhookEvent.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.platformLedgerEntry.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.order.deleteMany({ where: { id: { in: orderIds } } });
      }

      await tx.account.deleteMany({ where: { ownerId: profileId } });

      const wallet = await tx.wallet.findUnique({
        where: { profileId },
        select: { id: true },
      });
      if (wallet) {
        await tx.walletTransaction.deleteMany({ where: { walletId: wallet.id } });
        await tx.withdrawalRequest.deleteMany({ where: { walletId: wallet.id } });
        await tx.wallet.delete({ where: { id: wallet.id } });
      } else {
        await tx.withdrawalRequest.deleteMany({ where: { profileId } });
      }

      await tx.adminAuditLog.create({
        data: {
          action: 'ACCOUNT_DELETED',
          details: {
            profileId,
            email: profile.email,
            username: profile.username ?? null,
            reason,
          },
        },
      });

      await tx.profile.delete({ where: { id: profileId } });

      return { success: true, supabaseId: profile.supabaseId };
    });

    // Finalize deletion by removing the auth identity as well.
    // This ensures the same email can sign up again as a brand-new user.
    await this.deleteSupabaseAuthUser(deleted.supabaseId);

    return { success: true };
  }

  private async deleteSupabaseAuthUser(supabaseId: string) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      throw new BadRequestException(
        'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing for account deletion.',
      );
    }

    const endpoint = `${supabaseUrl.replace(/\/$/, '')}/auth/v1/admin/users/${encodeURIComponent(supabaseId)}`;
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
      },
    });

    // User may already be removed in Supabase Auth; treat as success.
    if (response.status === 404) {
      return;
    }

    if (!response.ok) {
      let detail = '';
      try {
        const payload = (await response.json()) as { msg?: string; message?: string; error_description?: string };
        detail = payload.message ?? payload.msg ?? payload.error_description ?? '';
      } catch {
        // ignore parse failure and throw fallback message below
      }
      throw new BadRequestException(
        detail
          ? `Failed to delete auth user: ${detail}`
          : `Failed to delete auth user (${response.status})`,
      );
    }
  }

  private parsePublicSocials(payload: Prisma.JsonValue | null): PublicSocial[] {
    if (!Array.isArray(payload)) {
      return [];
    }

    return payload
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const maybeLink = entry as { label?: unknown; url?: unknown };
        if (typeof maybeLink.label !== 'string' || typeof maybeLink.url !== 'string') {
          return null;
        }

        return {
          label: maybeLink.label,
          url: maybeLink.url,
        };
      })
      .filter((entry): entry is PublicSocial => entry !== null);
  }

}
