import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllAvailable() {
    return this.prisma.account.findMany({
      where: { status: 'AVAILABLE' },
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
          },
        },
      },
    });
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
        createdAt: true,
        owner: {
          select: {
            username: true,
          },
        },
      },
    });

    if (!account) throw new NotFoundException('Listing not found');

    return account;
  }
}
