import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AchievementsService } from '../achievements/achievements.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

const EDIT_WINDOW_MINUTES = 30;

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly achievementsService: AchievementsService,
  ) {}

  getMine(profileId: string) {
    return this.prisma.account.findMany({
      where: { ownerId: profileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(profileId: string, dto: CreateAccountDto) {
    const account = await this.prisma.account.create({
      data: {
        title: dto.title,
        description: dto.description,
        price: dto.price,
        genre: dto.genre,
        screenshots: dto.screenshots,
        credentials: dto.credentials as unknown as Prisma.InputJsonValue,
        ownerId: profileId,
      },
    });

    await this.achievementsService.refreshEntrepreneur(profileId);
    await this.achievementsService.refreshReadyToGo(profileId);

    return account;
  }

  async update(profileId: string, accountId: string, dto: UpdateAccountDto) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (account.ownerId !== profileId) {
      throw new ForbiddenException('You do not own this account');
    }

    const createdAt = new Date(account.createdAt);
    const now = new Date();

    const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);

    if (diffMinutes > EDIT_WINDOW_MINUTES) {
      throw new ForbiddenException('You can no longer edit this account');
    }

    return this.prisma.account.update({
      where: { id: accountId },
      data: dto,
    });
  }

  async delete(profileId: string, accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account || account.ownerId !== profileId) {
      throw new ForbiddenException('Not allowed');
    }

    return this.prisma.account.delete({ where: { id: accountId } });
  }
}
