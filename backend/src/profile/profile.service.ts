import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { Profile } from '@prisma/client';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateFromSupabase(user: { id: string; email: string }) {
    const existing = await this.prisma.profile.findUnique({
      where: { supabaseId: user.id },
    });

    if (existing) return existing;

    return this.prisma.profile.create({
      data: {
        supabaseId: user.id,
        email: user.email,
        status: 'INCOMPLETE',
      },
    });
  }

  async completeProfile(profileId: string, username: string) {
    const usernameTaken = await this.prisma.profile.findUnique({
      where: { username },
    });

    if (usernameTaken) {
      throw new BadRequestException('Username already taken');
    }

    return this.prisma.profile.update({
      where: { id: profileId },
      data: {
        username,
        status: 'ACTIVE',
      },
    });
  }
}
