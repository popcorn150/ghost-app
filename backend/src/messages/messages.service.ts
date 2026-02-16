import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async listMessages(profileId: string, orderId: string) {
    const order = await this.ensureMessagingAccess(orderId, profileId);

    return this.prisma.message.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(profileId: string, orderId: string, content: string) {
    const order = await this.ensureMessagingAccess(orderId, profileId);

    const cleaned = content.trim();
    if (!cleaned) {
      throw new BadRequestException('Message cannot be empty');
    }

    let receiverId: string;
    if (profileId === order.buyerProfileId) {
      receiverId = order.sellerProfileId;
    } else if (profileId === order.sellerProfileId) {
      receiverId = order.buyerProfileId;
    } else {
      throw new ForbiddenException('Not your order');
    }

    return this.prisma.message.create({
      data: {
        orderId: order.id,
        senderId: profileId,
        receiverId,
        type: 'TEXT',
        content: cleaned,
      },
    });
  }

  private async ensureMessagingAccess(orderId: string, profileId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        escrow: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (profileId !== order.buyerProfileId && profileId !== order.sellerProfileId) {
      throw new ForbiddenException('Not your order');
    }

    if (!order.escrow) {
      throw new BadRequestException('Escrow not found for this order');
    }

    if (!order.escrow.credentialsRevealedAt) {
      throw new BadRequestException('Messaging opens only after credentials are revealed');
    }

    if (order.status === 'PENDING_PAYMENT' || order.status === 'CANCELLED') {
      throw new BadRequestException('Messaging is not available for this order status');
    }

    return order;
  }
}
