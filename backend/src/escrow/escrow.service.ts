import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmailService } from 'src/notifications/email.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EscrowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) { }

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
    return this.prisma.$transaction(async (tx) => {
      const escrow = await tx.escrow.findUnique({
        where: { orderId },
        include: {
          order: {
            include: {
              buyerProfile: true,
              sellerProfile: true,
            },
          },
        },
      });

      if (!escrow) throw new NotFoundException('Escrow not found');

      if (escrow.order.buyerProfileId !== buyerProfileId) {
        throw new ForbiddenException('Only buyer can contact admin about this order');
      }

      if (escrow.status === 'FROZEN') {
        throw new BadRequestException('Escrow already under admin review');
      }

      // 1️⃣ Freeze escrow
      await tx.escrow.update({
        where: { id: escrow.id },
        data: {
          status: 'FROZEN',
          expiresAt: null, // stop timer completely
        },
      });

      // 2️⃣ Mark latest credential request as disputed
      await tx.credentialRequest.updateMany({
        where: {
          orderId,
          status: 'PENDING',
        },
        data: {
          status: 'DISPUTED',
        },
      });

      // 3️⃣ Create dispute record
      await tx.dispute.create({
        data: {
          orderId,
          escrowId: escrow.id,
          openedById: buyerProfileId,
        },
      });

      // 4️⃣ Notify admin (email)
      await this.emailService.sendDisputeAcknowledgedEmail({
        buyerEmail: escrow.order.buyerProfile.email,
        sellerEmail: escrow.order.sellerProfile.email,
        orderId,
      });

      return { success: true };
    });
  }
}
