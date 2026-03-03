import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateFromSupabase(user: { id: string; email: string }) {
    const existing = await this.prisma.profile.findUnique({
      where: { supabaseId: user.id },
    });

    if (existing) return existing;

    return this.prisma.profile.create({
      data: {
        supabaseId: user.id,
        email: user.email,
        status: 'INCOMPLETE',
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

    return this.prisma.profile.update({
      where: { id: profileId },
      data: {
        username: normalizedUsername,
        status: 'ACTIVE',
      },
    });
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

    return this.prisma.profile.update({
      where: { id: profileId },
      data: {
        bio: nextBio,
        avatarUrl: nextAvatarUrl,
        ...(nextSocials !== undefined ? { socials: nextSocials } : {}),
      },
    });
  }

  async updatePayoutSettings(profileId: string, dto: UpdatePayoutSettingsDto) {
    const data = {
      payoutBankName: dto.bankName.trim(),
      payoutBankCode: dto.bankCode.trim(),
      payoutAccountNumber: dto.accountNumber.trim(),
      payoutAccountName: dto.accountName.trim(),
      payoutUpdatedAt: new Date(),
    } as Prisma.ProfileUpdateInput;

    return this.prisma.profile.update({
      where: { id: profileId },
      data,
    });
  }

  async getNigerianBanks() {
    const payload = await this.callPaystack<PaystackBankListResponse>(
      'https://api.paystack.co/bank?country=nigeria&use_cursor=false&perPage=100',
    );

    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Failed to fetch banks');
    }

    return payload.data
      .filter((bank) => bank.active)
      .map((bank) => ({
        id: bank.id,
        name: bank.name,
        code: bank.code,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async resolveNigerianAccount(bankCode: string, accountNumber: string) {
    const query = new URLSearchParams({
      account_number: accountNumber.trim(),
      bank_code: bankCode.trim(),
    });

    const payload = await this.callPaystack<PaystackResolveAccountResponse>(
      `https://api.paystack.co/bank/resolve?${query.toString()}`,
    );

    if (!payload.status || !payload.data) {
      throw new BadRequestException(payload.message || 'Failed to resolve account');
    }

    return {
      accountNumber: payload.data.account_number,
      accountName: payload.data.account_name,
      bankId: payload.data.bank_id,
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
        avatarUrl: true,
        bio: true,
        socials: true,
        createdAt: true,
      },
    });

    if (!profile || !profile.username) {
      throw new NotFoundException('Public profile not found');
    }

    const [uploads, soldCount, boughtCount] = await Promise.all([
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
    ]);

    return {
      username: profile.username,
      profilePicUrl: profile.avatarUrl,
      bio: profile.bio,
      socials: this.parsePublicSocials(profile.socials),
      achievementsCount: 0,
      stats: {
        sold: soldCount,
        bought: boughtCount,
        uploads: uploads.length,
      },
      uploads,
      createdAt: profile.createdAt,
    };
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
      throw new BadRequestException(`Paystack request failed (${response.status})`);
    }

    return (await response.json()) as T;
  }
}
