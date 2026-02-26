import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type CreateNotificationInput = {
  recipientProfileId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForProfile(profileId: string, options: { limit?: number; cursor?: string }) {
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);

    const items = await this.prisma.notification.findMany({
      where: {
        profileId,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      ...(options.cursor
        ? {
            cursor: { id: options.cursor },
            skip: 1,
          }
        : {}),
    });

    const nextCursor = items.length === limit ? items[items.length - 1].id : null;

    return {
      items,
      nextCursor,
    };
  }

  async unreadCount(profileId: string) {
    const unreadCount = await this.prisma.notification.count({
      where: {
        profileId,
        readAt: null,
      },
    });

    return { unreadCount };
  }

  async markRead(profileId: string, notificationId: string) {
    const existing = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      select: {
        id: true,
        profileId: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    if (existing.profileId !== profileId) {
      throw new ForbiddenException('Not your notification');
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        readAt: new Date(),
      },
    });
  }

  async markAllRead(profileId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        profileId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return { updatedCount: result.count };
  }

  async createNotification(input: CreateNotificationInput) {
    const dedupeSince = new Date(Date.now() - 60_000);

    const duplicate = await this.prisma.notification.findFirst({
      where: {
        profileId: input.recipientProfileId,
        type: input.type,
        link: input.link,
        title: input.title,
        createdAt: { gte: dedupeSince },
      },
      select: { id: true },
    });

    if (duplicate) {
      return null;
    }

    return this.prisma.notification.create({
      data: {
        profileId: input.recipientProfileId,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link,
        metadata: input.metadata,
      },
    });
  }

  async listUnreadForEmailing(olderThanMinutes: number, limit = 100) {
    const olderThan = new Date(Date.now() - olderThanMinutes * 60_000);

    return this.prisma.notification.findMany({
      where: {
        readAt: null,
        emailedAt: null,
        createdAt: { lte: olderThan },
      },
      include: {
        profile: {
          select: {
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: limit,
    });
  }

  async markEmailed(notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        emailedAt: new Date(),
      },
    });
  }

  buildAbsoluteLink(link: string) {
    const base = process.env.FRONTEND_BASE_URL || 'https://www.ghostplay.store';
    return new URL(link, base).toString();
  }
}
