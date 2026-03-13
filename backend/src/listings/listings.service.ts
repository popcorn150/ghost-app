import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type CredentialPreview = {
  label: string;
  value: string;
};

type ListingsQuery = {
  page: number;
  limit: number;
  search?: string;
  genre?: string;
};

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllAvailable(query: ListingsQuery) {
    const { page, limit, search, genre } = query;
    const skip = (page - 1) * limit;
    const trimmedSearch = search?.trim();
    const normalizedGenre = genre?.trim();

    const where: Prisma.AccountWhereInput = {
      status: 'AVAILABLE',
      ...(normalizedGenre && normalizedGenre !== 'all' ? { genre: normalizedGenre } : {}),
      ...(trimmedSearch
        ? {
            OR: [
              { title: { contains: trimmedSearch, mode: 'insensitive' } },
              { description: { contains: trimmedSearch, mode: 'insensitive' } },
              { owner: { username: { contains: trimmedSearch, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, accounts] = await Promise.all([
      this.prisma.account.count({ where }),
      this.prisma.account.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          description: true,
          price: true,
          genre: true,
          screenshots: true,
          createdAt: true,
          owner: {
            select: {
              username: true,
              riskLevel: true,
            },
          },
        },
      }),
    ]);

    return {
      total,
      items: accounts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOne(id: string) {
    const account = await this.prisma.account.findFirst({
      where: { id, status: 'AVAILABLE' },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        genre: true,
        screenshots: true,
        credentials: true,
        createdAt: true,
        owner: {
          select: {
            username: true,
            riskLevel: true,
          },
        },
      },
    });

    if (!account) throw new NotFoundException('Listing not found');

    return {
      ...account,
      credentials: this.toBlurredCredentials(account.credentials),
    };
  }

  private toBlurredCredentials(payload: Prisma.JsonValue): CredentialPreview[] {
    if (!Array.isArray(payload)) {
      return [];
    }

    return payload
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return null;
        }

        const maybeEntry = entry as { label?: unknown };
        if (typeof maybeEntry.label !== 'string') {
          return null;
        }

        return {
          label: maybeEntry.label,
          value: '••••••••',
        };
      })
      .filter((entry): entry is CredentialPreview => entry !== null);
  }
}
