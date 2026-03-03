import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import {
  computeEscrowExpiry,
  ESCROW_EXPIRY_HOURS,
} from './escrow.constants';
import { RevealCredentialsResponseDto } from './dto/reveal-credentials-response.dto';

const SELLER_WARNING_HOURS = 12;
const DEFAULT_FRONTEND_BASE_URL = 'https://www.ghostplay.store';

@Injectable()
export class EscrowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly walletService: WalletService,
  ) { }

  private appUrl(path: string) {
    const base = (process.env.FRONTEND_BASE_URL || DEFAULT_FRONTEND_BASE_URL).replace(/\/+$/, '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${base}${normalizedPath}`;
  }

  // SELLER reveals credentials and starts buyer review window
  async revealCredentials(
    orderId: string,
    sellerProfileId: string,
  ): Promise<RevealCredentialsResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const escrow = await tx.escrow.findUnique({
        where: { orderId },
        include: {
          order: {
            include: {
              buyerProfile: true,
              account: true,
            },
          },
        },
      });

      if (!escrow) {
        throw new NotFoundException('Escrow not found');
      }

      if (escrow.order.sellerProfileId !== sellerProfileId) {
        throw new ForbiddenException(
          'Only seller can reveal credentials for this order',
        );
      }

      if (escrow.status !== 'IN_ESCROW') {
        throw new BadRequestException('Escrow is not in a revealable state');
      }

      if (escrow.paused) {
        throw new BadRequestException('Escrow is paused under admin review');
      }

      if (escrow.credentialsRevealedAt || escrow.expiresAt) {
        throw new BadRequestException('Credentials already revealed');
      }

      const revealedAt = new Date();
      const expiresAt = computeEscrowExpiry(revealedAt);

      await tx.escrow.update({
        where: { id: escrow.id },
        data: {
          credentialsRevealedAt: revealedAt,
          expiresAt,
        },
      });

      await this.emailService.sendBuyerCredentialsAvailableEmail(
        escrow.order.buyerProfile.email,
        {
          listingTitle: escrow.order.account.title,
          orderId: escrow.order.id,
          expiryHours: ESCROW_EXPIRY_HOURS,
        },
      );

      return {
        success: true,
        status: 'CREDENTIALS_REVEALED',
        message: 'Credentials revealed and escrow timer started',
        orderId: escrow.order.id,
        revealedAt,
        expiresAt,
      };
    });
  }

  // BUYER confirms everything is good
  async confirmOrder(orderId: string, buyerProfileId: string) {
    return this.prisma.$transaction(async (tx) => {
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
          'Seller must reveal credentials before confirmation',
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

      // 4️⃣ Email both buyer & seller (Email #3)
      await this.emailService.sendFundsReleasedEmail({
        buyerEmail: escrow.order.buyerProfile.email,
        sellerEmail: escrow.order.sellerProfile.email,
        orderId: escrow.order.id,
        listingTitle: escrow.order.account.title,
        releasedBy: 'BUYER',
      });

      return {
        success: true,
        message: 'Escrow confirmed and funds released',
      };
    });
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
