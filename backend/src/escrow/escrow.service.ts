import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { AchievementsService } from '../achievements/achievements.service';

const SELLER_WARNING_HOURS = 12;
const DEFAULT_FRONTEND_BASE_URL = 'https://www.ghostplay.store';

@Injectable()
export class EscrowService {
  private readonly logger = new Logger(EscrowService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly walletService: WalletService,
    private readonly achievementsService: AchievementsService,
  ) { }

  private appUrl(path: string) {
    const base = (process.env.FRONTEND_BASE_URL || DEFAULT_FRONTEND_BASE_URL).replace(/\/+$/, '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${base}${normalizedPath}`;
  }

  // BUYER confirms everything is good
  async confirmOrder(orderId: string, buyerProfileId: string) {
    const completedOrder = await this.prisma.$transaction(async (tx) => {
      const escrow = await tx.escrow.findUnique({
        where: { orderId },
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

      if (!escrow) {
        throw new NotFoundException('Escrow not found');
      }

      if (escrow.order.buyerProfileId !== buyerProfileId) {
        throw new ForbiddenException('Only buyer can confirm this order');
      }

      if (escrow.status !== 'IN_ESCROW') {
        throw new BadRequestException(
          'Escrow is not in a confirmable state',
        );
      }

      if (escrow.paused) {
        throw new BadRequestException('Escrow is paused under admin review');
      }

      if (!escrow.credentialsRevealedAt) {
        throw new BadRequestException(
          'Credentials are not available yet for this order',
        );
      }

      // 1️⃣ Update escrow
      await tx.escrow.update({
        where: { id: escrow.id },
        data: {
          status: 'CONFIRMED',
        },
      });

      // 2️⃣ Update order
      await tx.order.update({
        where: { id: escrow.orderId },
        data: {
          status: 'COMPLETED',
        },
      });

      // 3️⃣ Update account
      await tx.account.update({
        where: { id: escrow.order.accountId },
        data: {
          status: 'SOLD',
        },
      });

      await this.walletService.creditSellerFromEscrowRelease({
        sellerProfileId: escrow.order.sellerProfileId,
        orderId: escrow.order.id,
        grossAmount: escrow.order.amount,
        reference: `escrow:${escrow.order.id}:buyer_confirm`,
        source: 'BUYER_CONFIRM',
        tx,
      });

      return {
        buyerProfileId: escrow.order.buyerProfileId,
        sellerProfileId: escrow.order.sellerProfileId,
        amount: escrow.order.amount,
        orderCreatedAt: escrow.order.createdAt,
        accountCreatedAt: escrow.order.account.createdAt,
        buyerEmail: escrow.order.buyerProfile.email,
        sellerEmail: escrow.order.sellerProfile.email,
        orderId: escrow.order.id,
        listingTitle: escrow.order.account.title,
      };
    });

    // Non-critical side effects: do not block escrow confirmation or wallet release.
    try {
      await this.achievementsService.recordOrderCompleted({
        buyerProfileId: completedOrder.buyerProfileId,
        sellerProfileId: completedOrder.sellerProfileId,
        amount: completedOrder.amount,
        orderCreatedAt: completedOrder.orderCreatedAt,
        accountCreatedAt: completedOrder.accountCreatedAt,
      });
    } catch (error) {
      this.logger.error(
        `Failed to update achievements after escrow confirmation for order ${completedOrder.orderId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    await this.emailService.sendFundsReleasedEmail({
      buyerEmail: completedOrder.buyerEmail,
      sellerEmail: completedOrder.sellerEmail,
      orderId: completedOrder.orderId,
      listingTitle: completedOrder.listingTitle,
      releasedBy: 'BUYER',
    });

    return {
      success: true,
      message: 'Escrow confirmed and funds released',
    };
  }

  async contactAdmin(orderId: string, buyerProfileId: string) {
    const intervention = await this.prisma.$transaction(async (tx) => {
      const escrow = await tx.escrow.findUnique({
        where: { orderId },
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

      if (!escrow) {
        throw new NotFoundException('Escrow not found');
      }

      if (escrow.order.buyerProfileId !== buyerProfileId) {
        throw new ForbiddenException('Only buyer can contact admin about this order');
      }

      const conversationUrl = this.appUrl(`/messages/${escrow.order.id}`);
      const reviewUrl = this.appUrl(`/requests`);

      const existingDispute = await tx.dispute.findFirst({
        where: {
          orderId: escrow.order.id,
          status: {
            in: ['OPEN', 'SELLER_WARNED'],
          },
        },
      });

      const dispute =
        existingDispute ??
        (await tx.dispute.create({
          data: {
            orderId: escrow.order.id,
            escrowId: escrow.id,
            openedById: buyerProfileId,
            reason: 'Buyer requested admin intervention for additional credentials.',
            status: 'OPEN',
          },
        }));

      // If already paused from older flow, normalize state to expected dispute state.
      if (escrow.paused) {
        if (escrow.status !== 'FROZEN' || escrow.order.status !== 'DISPUTED') {
          await tx.escrow.update({
            where: { id: escrow.id },
            data: {
              status: 'FROZEN',
              paused: true,
              pausedAt: escrow.pausedAt ?? new Date(),
            },
          });

          await tx.order.update({
            where: { id: escrow.order.id },
            data: { status: 'DISPUTED' },
          });
        }

        return {
          status: 'ADMIN_CONTACTED',
          disputeId: dispute.id,
          orderId: escrow.order.id,
          buyerEmail: escrow.order.buyerProfile.email,
          sellerEmail: escrow.order.sellerProfile.email,
          listingTitle: escrow.order.account.title,
          conversationUrl,
          reviewUrl,
          notifyAdmin: false,
        };
      }

      if (escrow.status !== 'IN_ESCROW') {
        throw new BadRequestException('Escrow is not in a state that can be escalated');
      }

      // ⛔ FREEZE escrow and mark order disputed
      await tx.escrow.update({
        where: { id: escrow.id },
        data: {
          status: 'FROZEN',
          paused: true,
          pausedAt: new Date(),
        },
      });
      await tx.order.update({
        where: { id: escrow.order.id },
        data: { status: 'DISPUTED' },
      });

      return {
        status: 'ADMIN_CONTACTED',
        disputeId: dispute.id,
        orderId: escrow.order.id,
        buyerEmail: escrow.order.buyerProfile.email,
        sellerEmail: escrow.order.sellerProfile.email,
        listingTitle: escrow.order.account.title,
        conversationUrl,
        reviewUrl,
        notifyAdmin: true,
      };
    });

    if (intervention.notifyAdmin) {
      await this.emailService.sendAdminDisputeEmail({
        orderId: intervention.orderId,
        buyerEmail: intervention.buyerEmail,
        sellerEmail: intervention.sellerEmail,
        listingTitle: intervention.listingTitle,
      });
    }

    await this.emailService.sendSellerDisputeWarningEmail({
      sellerEmail: intervention.sellerEmail,
      orderId: intervention.orderId,
      listingTitle: intervention.listingTitle,
      deadlineHours: SELLER_WARNING_HOURS,
      conversationUrl: intervention.conversationUrl,
    });

    await this.emailService.sendBuyerAdminReviewEmail({
      buyerEmail: intervention.buyerEmail,
      orderId: intervention.orderId,
      listingTitle: intervention.listingTitle,
      sellerResponseHours: SELLER_WARNING_HOURS,
      reviewUrl: intervention.reviewUrl,
    });

    return {
      status: intervention.status,
      disputeId: intervention.disputeId,
      orderId: intervention.orderId,
    };
  }
}
