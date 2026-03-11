import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { AchievementsService } from '../achievements/achievements.service';

@Injectable()
export class EscrowScheduler {
  private readonly logger = new Logger(EscrowScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly walletService: WalletService,
    private readonly achievementsService: AchievementsService,
  ) { }

  // Runs every 5 minutes
  @Cron('*/5 * * * *')
  async autoReleaseExpiredEscrows() {
    try {
      const now = new Date();

      const expiredEscrows: Prisma.EscrowGetPayload<{
        include: {
          order: {
            include: {
              buyerProfile: true,
              sellerProfile: true,
              account: true,
            };
          };
        };
      }>[] = await this.prisma.escrow.findMany({
        where: {
          status: 'IN_ESCROW',
          paused: false,
          credentialsRevealedAt: { not: null },
          expiresAt: { lte: now },
        },
        include: {
          order: {
            include: {
              buyerProfile: true,
              sellerProfile: true,
              account: true,
            },
          },
        },
      });

      if (expiredEscrows.length === 0) return;

      for (const escrow of expiredEscrows) {
        await this.prisma.$transaction(async (tx) => {
          const freshEscrow = await tx.escrow.findUnique({
            where: { id: escrow.id },
            include: {
              order: {
                include: {
                  buyerProfile: true,
                  sellerProfile: true,
                  account: true,
                },
              },
            },
          });

          if (!freshEscrow) return;
          if (freshEscrow.status !== 'IN_ESCROW') return;
          if (freshEscrow.paused) return; // skip if under admin review
          if (!freshEscrow.credentialsRevealedAt || !freshEscrow.expiresAt) {
            return;
          }

          // 1️⃣ Update escrow
          await tx.escrow.update({
            where: { id: freshEscrow.id },
            data: {
              status: 'AUTO_RELEASED',
            },
          });

          // 2️⃣ Update order
          await tx.order.update({
            where: { id: freshEscrow.orderId },
            data: {
              status: 'COMPLETED',
            },
          });

          // 3️⃣ Update account
          await tx.account.update({
            where: { id: freshEscrow.order.accountId },
            data: {
              status: 'SOLD',
            },
          });

          await this.walletService.creditSellerFromEscrowRelease({
            sellerProfileId: freshEscrow.order.sellerProfileId,
            orderId: freshEscrow.order.id,
            grossAmount: freshEscrow.order.amount,
            reference: `escrow:${freshEscrow.order.id}:auto_release`,
            source: 'AUTO_RELEASE',
            tx,
          });

          await this.achievementsService.recordOrderCompleted(
            {
              buyerProfileId: freshEscrow.order.buyerProfileId,
              sellerProfileId: freshEscrow.order.sellerProfileId,
              amount: freshEscrow.order.amount,
              orderCreatedAt: freshEscrow.order.createdAt,
              accountCreatedAt: freshEscrow.order.account.createdAt,
            },
            tx,
          );

          // 4️⃣ Email both buyer & seller (Email #3 - AUTO)
          await this.emailService.sendFundsReleasedEmail({
            buyerEmail: freshEscrow.order.buyerProfile.email,
            sellerEmail: freshEscrow.order.sellerProfile.email,
            orderId: freshEscrow.order.id,
            listingTitle: freshEscrow.order.account.title,
            releasedBy: 'AUTO',
          });
        });

        this.logger.log(`Auto-released escrow ${escrow.id}`);
      }
    } catch (err) {
      this.logger.error('Escrow auto-release failed', err);
    }
  }
}
