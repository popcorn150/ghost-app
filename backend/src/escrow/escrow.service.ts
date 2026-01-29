import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EscrowService {
  constructor(private prisma: PrismaService) {}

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

    if (order.escrow.status !== 'IN_ESCROW') {
      throw new BadRequestException('Escrow not active');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.escrow.update({
        where: { id: order.escrow?.id },
        data: { status: 'CONFIRMED' },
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
