import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

const EXPIRY_HOURS = 0.01; // 24hrs later

@Injectable()
export class EscrowService {
  constructor(private prisma: PrismaService) {}

  // SELLER reveals credentials
  async revealCredentials(orderId: string, sellerProfileId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { escrow: true },
    });

    if (!order || !order.escrow) {
      throw new NotFoundException('Escrow not found');
    }

    if (order.sellerProfileId !== sellerProfileId) {
      throw new ForbiddenException('Not your order');
    }

    if (order.escrow.status !== 'FUNDS_HELD') {
      throw new BadRequestException('Invalid escrow state');
    }

    return this.prisma.escrow.update({
      where: { id: order.escrow.id },
      data: {
        status: 'CREDENTIALS_REVEALED',
        credentialsRevealedAt: new Date(),
        expiresAt: new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000),
      },
    });
  }

  // BUYER confirms everything is good
  async confirmOrder(orderId: string, buyerProfileId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { escrow: true },
    });

    if (!order || !order.escrow) {
      throw new NotFoundException();
    }

    if (order.buyerProfileId !== buyerProfileId) {
      throw new ForbiddenException();
    }

    if (order.escrow.status !== 'CREDENTIALS_REVEALED') {
      throw new BadRequestException('Credentials not revealed yet');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.escrow.update({
        where: { id: order.escrow?.id },
        data: { status: 'RELEASED' },
      });

      await tx.order.update({
        where: { id: orderId },
        data: { status: 'COMPLETED' },
      });

      await tx.account.update({
        where: { id: order.accountId },
        data: { status: 'SOLD' },
      });

      return { success: true };
    });
  }
}
