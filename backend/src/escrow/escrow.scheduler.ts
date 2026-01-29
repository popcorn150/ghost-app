import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EscrowScheduler {
  private readonly logger = new Logger(EscrowScheduler.name);

  constructor(private prisma: PrismaService) { }

  // Runs every 5 minutes
  @Cron('*/5 * * * *')
  async autoReleaseExpiredEscrows() {
    try {
      const now = new Date();

      const expiredEscrows = await this.prisma.escrow.findMany({
        where: {
          status: 'IN_ESCROW',
          expiresAt: { lte: now },
        },
      });

      if (expiredEscrows.length === 0) {
        return;
      }

      for (const escrow of expiredEscrows) {
        await this.prisma.$transaction(async (tx) => {
          // Hard Guard: re-fetch inside transaction
          const freshEscrow = await tx.escrow.findUnique({
            where: { id: escrow.id },
            include: { order: true },
          });

          if (!freshEscrow) return;

          if (freshEscrow.status !== 'IN_ESCROW') {
            return; // already handled by another cron run
          }

          await tx.escrow.update({
            where: { id: freshEscrow.id },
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
    } catch (error) {
      /**
       * NEVER let the scheduler crash the app.
       * If DB / pooler / network is down, we skip this cycle safely.
       */
      this.logger.error(
        'Escrow scheduler failed - skippng this run',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}