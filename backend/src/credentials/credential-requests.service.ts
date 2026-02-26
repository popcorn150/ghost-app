import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { EscrowService } from '../escrow/escrow.service';
import { EmailService } from '../notifications/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CredentialRequestsService {
  constructor(
    private prisma: PrismaService,
    private escrowService: EscrowService,
    private notificationsService: NotificationsService,
    private emailService: EmailService,
  ) {}

  async listForProfile(profileId: string) {
    return this.prisma.credentialRequest.findMany({
      where: {
        OR: [{ buyerId: profileId }, { sellerId: profileId }],
      },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            amount: true,
            createdAt: true,
            account: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
        buyer: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
        seller: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Buyer requests additional credentials
  async requestAdditionalCredentials(
    buyerProfileId: string,
    orderId: string,
    message: string,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        sellerProfile: true,
        buyerProfile: true,
        escrow: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found');

    if (order.buyerProfileId !== buyerProfileId) {
      throw new ForbiddenException('Not your order');
    }

    if (!order.escrow || !order.escrow.credentialsRevealedAt) {
      throw new BadRequestException(
        'Credential requests are available only after credential reveal',
      );
    }

    if (!['PAID', 'DISPUTED'].includes(order.status)) {
      throw new BadRequestException(
        'Credential requests are not available for this order status',
      );
    }

    const cleanedMessage = message.trim();
    if (!cleanedMessage) {
      throw new BadRequestException('Message cannot be empty');
    }

    const pendingRequest = await this.prisma.credentialRequest.findFirst({
      where: {
        orderId,
        status: 'PENDING',
      },
    });

    if (pendingRequest) {
      throw new BadRequestException(
        'You already have a pending credential request for this order',
      );
    }

    const credentialRequest = await this.prisma.$transaction(async (tx) => {
      const credentialRequest = await tx.credentialRequest.create({
        data: {
          orderId,
          buyerId: order.buyerProfileId,
          sellerId: order.sellerProfileId,
          status: 'PENDING',
        },
      });

      await tx.message.create({
        data: {
          orderId,
          senderId: order.buyerProfileId,
          receiverId: order.sellerProfileId,
          type: 'CREDENTIAL_REQUEST',
          content: cleanedMessage,
          credentialRequestId: credentialRequest.id,
        },
      });

      return credentialRequest;
    });

    await this.notificationsService.createNotification({
      recipientProfileId: order.sellerProfileId,
      type: NotificationType.CREDENTIAL_REQUEST_CREATED,
      title: 'Additional credentials requested',
      body: `${order.buyerProfile.username || order.buyerProfile.email} requested additional credentials.`,
      link: `/messages/${orderId}`,
      metadata: { orderId, credentialRequestId: credentialRequest.id },
    });

    const messageUrl = this.notificationsService.buildAbsoluteLink(`/messages/${orderId}`);
    await this.emailService.sendTemplateEmail(order.sellerProfile.email, {
      subject: 'Ghost: Additional credentials requested',
      text: `${order.buyerProfile.username || order.buyerProfile.email} requested additional credentials for "${orderId}".\n\nOpen conversation: ${messageUrl}\n`,
    });

    return credentialRequest;
  }

  // Buyer closes request after seller has provided additional credentials
  async closeByBuyer(
    buyerProfileId: string,
    credentialRequestId: string,
  ) {
    const request = await this.prisma.credentialRequest.findUnique({
      where: { id: credentialRequestId },
      include: {
        order: {
          include: { escrow: true },
        },
      },
    });

    if (!request) throw new NotFoundException('Request not found');

    if (request.buyerId !== buyerProfileId) {
      throw new ForbiddenException('Not your request');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('Request is not pending');
    }

    if (
      !request.order.escrow ||
      !request.order.escrow.credentialsRevealedAt ||
      !['PAID', 'DISPUTED'].includes(request.order.status)
    ) {
      throw new BadRequestException('Order is not in a closeable state');
    }

    // Closing a request should end escrow review and release funds.
    await this.escrowService.confirmOrder(request.orderId, request.buyerId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.credentialRequest.update({
        where: { id: credentialRequestId },
        data: {
          status: 'RESOLVED',
        },
      });

      await tx.message.create({
        data: {
          orderId: request.orderId,
          senderId: request.buyerId,
          receiverId: request.sellerId,
          type: 'SYSTEM',
          content: 'Buyer closed this request and released funds to seller.',
          credentialRequestId: request.id,
        },
      });

      return updated;
    });

    await this.notificationsService.createNotification({
      recipientProfileId: request.sellerId,
      type: NotificationType.CREDENTIAL_REQUEST_CLOSED,
      title: 'Credential request closed',
      body: `${request.buyerId === buyerProfileId ? 'Buyer' : 'User'} closed the request and released funds.`,
      link: '/requests',
      metadata: { orderId: request.orderId, credentialRequestId: request.id },
    });

    return updated;
  }
}
