import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DELETE_ACTION = 'ACCOUNT_DELETED';

type UserListFilters = {
  page: number;
  limit: number;
  status?: 'DELETED' | 'ALL';
};

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers({ page, limit, status }: UserListFilters) {
    const skip = (page - 1) * limit;

    if (status === 'DELETED') {
      const [total, logs] = await Promise.all([
        this.prisma.adminAuditLog.count({
          where: { action: DELETE_ACTION },
        }),
        this.prisma.adminAuditLog.findMany({
          where: { action: DELETE_ACTION },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
          select: {
            id: true,
            createdAt: true,
            details: true,
          },
        }),
      ]);

      const users = logs.map((log) => {
        const details = (log.details as {
          profileId?: string;
          email?: string;
          username?: string | null;
          reason?: string | null;
        } | null) ?? {};

        return {
          id: details.profileId ?? log.id,
          username: details.username ?? null,
          email: details.email ?? null,
          status: 'DELETED' as const,
          reason: details.reason ?? null,
          deletedAt: log.createdAt,
        };
      });

      return {
        total,
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    const [total, users] = await Promise.all([
      this.prisma.profile.count(),
      this.prisma.profile.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          username: true,
          email: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          lastActiveAt: true,
        },
      }),
    ]);

    return {
      total,
      users: users.map((user) => ({
        id: user.id,
        username: user.username,
        email: user.email,
        status: user.status,
        dateJoined: user.createdAt,
        lastActiveAt: user.lastActiveAt ?? user.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
