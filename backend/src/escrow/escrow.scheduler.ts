import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EscrowScheduler {
  private readonly logger = new Logger(EscrowScheduler.name);

  constructor(private prisma: PrismaService) {}

  // Runs every 5 minutes
  @Cron('*/5 * * * *')
  async autoReleaseExpiredEscrows() {
    const now = new Date();

    const expiredEscrows = await this.prisma.escrow.findMany({
      where: {
        status: 'CREDENTIALS_REVEALED',
        expiresAt: { lte: now },
      },
    });

    for (const escrow of expiredEscrows) {
      await this.prisma.$transaction(async (tx) => {
        // Hard Guard
        const freshEscrow = await tx.escrow.findUnique({
          where: {id: escrow.id},
          include: {order: true},
        });

        if (!freshEscrow) return;

        if (freshEscrow.status !== 'CREDENTIALS_REVEALED') {
          return; // already handled by another cron run
        }

        await tx.escrow.update({
          where: { id: escrow.id },
          data: { status: 'AUTO_RELEASED' },
        });

        await tx.order.update({
          where: { id: freshEscrow.orderId },
          data: { status: 'COMPLETED' },
        });

        await tx.account.update({
          where: { id: freshEscrow.order.accountId },
          data: { status: 'SOLD' },
        });
      });

      this.logger.log(`Auto-released escrow ${escrow.id}`);
    }
  }
}
