import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AchievementsService } from '../achievements/achievements.service';
import { UpdatePayoutSettingsDto } from './dto/update-payout-settings.dto';
import { UpdateProfileSettingsDto } from './dto/update-profile-settings.dto';

type PublicSocial = {
  label: string;
  url: string;
};

type PaystackBankListResponse = {
  status: boolean;
  message: string;
  data?: Array<{
    id: number;
    name: string;
    code: string;
    active: boolean;
  }>;
};

type PaystackResolveAccountResponse = {
  status: boolean;
  message: string;
  data?: {
    account_number: string;
    account_name: string;
    bank_id: number;
  };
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
    { data: { accountNumber: string; accountName: string; bankId: number }; expiresAt: number }
  >();
  private readonly accountResolveCacheTtlMs = 10 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly achievementsService: AchievementsService,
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
    const now = Date.now();
    if (this.bankCache && this.bankCache.expiresAt > now) {
      return this.bankCache.data;
    }

    try {
      const payload = await this.callPaystack<PaystackBankListResponse>(
        'https://api.paystack.co/bank?country=nigeria&use_cursor=false&perPage=100',
      );

      if (!payload.status || !payload.data) {
        throw new BadRequestException(payload.message || 'Failed to fetch banks');
      }

      const banks = payload.data
        .filter((bank) => bank.active)
        .map((bank) => ({
          id: bank.id,
          name: bank.name,
          code: bank.code,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      this.bankCache = {
        data: banks,
        expiresAt: now + this.bankCacheTtlMs,
      };

      return banks;
    } catch (error) {
      // Use stale cache when provider is temporarily unavailable/rate-limited.
      if (this.bankCache?.data?.length) {
        return this.bankCache.data;
      }
      throw error;
    }
  }

  async resolveNigerianAccount(bankCode: string, accountNumber: string) {
    const normalizedBankCode = bankCode.trim();
    const normalizedAccountNumber = accountNumber.trim();

    if (!/^\d{10}$/.test(normalizedAccountNumber)) {
      throw new BadRequestException('Account number must be exactly 10 digits.');
    }

    if (!normalizedBankCode) {
      throw new BadRequestException('Bank code is required.');
    }

    const cacheKey = `${normalizedBankCode}:${normalizedAccountNumber}`;
    const cached = this.accountResolveCache.get(cacheKey);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    const query = new URLSearchParams({
      account_number: normalizedAccountNumber,
      bank_code: normalizedBankCode,
    });

    const payload = await this.callPaystack<PaystackResolveAccountResponse>(
      `https://api.paystack.co/bank/resolve?${query.toString()}`,
    );

    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Failed to resolve account');
    }

    const resolved = {
      accountNumber: payload.data.account_number,
      accountName: payload.data.account_name,
      bankId: payload.data.bank_id,
    };

    this.accountResolveCache.set(cacheKey, {
      data: resolved,
      expiresAt: now + this.accountResolveCacheTtlMs,
    });

    return resolved;
  }

  async getPayoutReadiness(profileId: string) {
    const readiness = await this.computePayoutReadiness(profileId);

    return {
      ...readiness,
      updatedAt: readiness.updatedAt,
    };
  }

  async assertPayoutReady(profileId: string) {
    const readiness = await this.computePayoutReadiness(profileId);

    if (!readiness.isReady) {
      throw new BadRequestException(
        `Payout setup incomplete: ${readiness.missingFields.join(', ')}`,
      );
    }
  }

  private async computePayoutReadiness(
    profileId: string,
  ): Promise<PayoutReadinessResult> {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: {
        payoutBankName: true,
        payoutBankCode: true,
        payoutAccountNumber: true,
        payoutAccountName: true,
        payoutUpdatedAt: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const fields: Record<PayoutFieldKey, string | null> = {
      payoutBankName: profile.payoutBankName,
      payoutBankCode: profile.payoutBankCode,
      payoutAccountNumber: profile.payoutAccountNumber,
      payoutAccountName: profile.payoutAccountName,
    };

    const fieldLabels: Record<PayoutFieldKey, string> = {
      payoutBankName: 'bank name',
      payoutBankCode: 'bank code',
      payoutAccountNumber: 'account number',
      payoutAccountName: 'verified account name',
    };

    const missingFields = (Object.keys(fields) as PayoutFieldKey[]).filter((field) => {
      const value = fields[field];
      return !value || value.trim().length === 0;
    });

    const isReady =
      missingFields.length === 0 && profile.payoutUpdatedAt !== null;

    return {
      isReady,
      missingFields: missingFields.map((field) => fieldLabels[field]),
      message: isReady
        ? 'Payout setup complete. Your account is ready for withdrawals.'
        : 'Complete payout details in Account Settings before withdrawals are enabled.',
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

  private async callPaystack<T>(url: string): Promise<T> {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecret) {
      throw new BadRequestException('PAYSTACK_SECRET_KEY is missing');
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      let detail = '';
      try {
        const payload = (await response.json()) as { message?: string };
        if (payload?.message) {
          detail = payload.message;
        }
      } catch {
        // no-op
      }

      if (response.status === 429) {
        throw new BadRequestException(
          detail || 'Paystack rate limit reached. Please wait a few seconds and try again.',
        );
      }

      throw new BadRequestException(
        detail ? `${detail} (${response.status})` : `Paystack request failed (${response.status})`,
      );
    }

    return (await response.json()) as T;
  }
}
