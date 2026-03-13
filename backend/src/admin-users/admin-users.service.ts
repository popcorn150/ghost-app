import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;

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
