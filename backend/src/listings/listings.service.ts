import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type CredentialPreview = {
  label: string;
  value: string;
};

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllAvailable() {
    const accounts = await this.prisma.account.findMany({
      where: { status: 'AVAILABLE' },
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
          },
        },
      },
    });

    return accounts.map((account) => ({
      ...account,
      credentials: this.toBlurredCredentials(account.credentials),
    }));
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
