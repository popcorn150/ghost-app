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

    if (account.status === 'IN_ESCROW') {
      throw new ForbiddenException(
        'You cannot delete this listing while it is in escrow. Complete the order flow first.',
      );
    }

    const activeOrder = await this.prisma.order.findFirst({
      where: {
        accountId,
        status: { in: ['PAID', 'DISPUTED'] },
      },
      select: { id: true },
    });

    if (activeOrder) {
      throw new ForbiddenException(
        'You cannot delete this listing while there is an active purchase in escrow.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const orders = await tx.order.findMany({
          where: { accountId },
          select: { id: true, escrow: { select: { id: true } } },
        });

        const orderIds = orders.map((order) => order.id);
        const escrowIds = orders
          .map((order) => order.escrow?.id ?? null)
          .filter((value): value is string => Boolean(value));

        if (orderIds.length > 0) {
          const disputes = await tx.dispute.findMany({
            where: {
              OR: [{ orderId: { in: orderIds } }, { escrowId: { in: escrowIds } }],
            },
            select: { id: true },
          });

          const disputeIds = disputes.map((dispute) => dispute.id);

          if (disputeIds.length > 0) {
            await tx.adminAuditLog.deleteMany({
              where: { disputeId: { in: disputeIds } },
            });

            await tx.dispute.deleteMany({
              where: { id: { in: disputeIds } },
            });
          }

          await tx.credentialRequest.deleteMany({
            where: { orderId: { in: orderIds } },
          });

          await tx.message.deleteMany({
            where: { orderId: { in: orderIds } },
          });

          await tx.paymentWebhookEvent.deleteMany({
            where: { orderId: { in: orderIds } },
          });

          await tx.platformLedgerEntry.deleteMany({
            where: { orderId: { in: orderIds } },
          });

          await tx.escrow.deleteMany({
            where: { orderId: { in: orderIds } },
          });

          await tx.order.deleteMany({
            where: { id: { in: orderIds } },
          });
        }

        return tx.account.delete({ where: { id: accountId } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ForbiddenException(
          'This listing could not be deleted due to linked records.',
        );
      }
      throw error;
    }
  }
}
