import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicTournaments() {
    return this.prisma.tournament.findMany({
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
      include: {
        _count: {
          select: {
            registrations: true,
          },
        },
      },
    });
  }

  async registerForTournament(profileId: string, tournamentId: string, track: 'FREELANCE_GAMER' | 'GAMER_GUILD') {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true, status: true },
    });

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (tournament.status === 'ENDED') {
      throw new BadRequestException('Tournament registration is closed');
    }

    await this.prisma.tournamentRegistration.upsert({
      where: {
        tournamentId_profileId: {
          tournamentId,
          profileId,
        },
      },
      create: {
        tournamentId,
        profileId,
      },
      update: {},
    });

    await this.prisma.adminAuditLog.create({
      data: {
        action: 'TOURNAMENT_REGISTERED',
        details: {
          tournamentId,
          profileId,
          track,
        },
      },
    });

    return { success: true };
  }

  async createTournament(dto: CreateTournamentDto) {
    return this.prisma.tournament.create({
      data: {
        gameName: dto.gameName.trim(),
        tournamentName: dto.tournamentName.trim(),
        seasonName: dto.seasonName.trim(),
        imageUrl: dto.imageUrl.trim(),
        entryFeeKobo: dto.entryFeeKobo,
        prizePoolText: dto.prizePoolText.trim(),
        startsAt: new Date(dto.startsAt),
        status: dto.status,
        rules: dto.rules.map((item) => item.trim()).filter(Boolean),
      },
    });
  }

  async listTournamentsWithRegistrants() {
    return this.prisma.tournament.findMany({
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
      include: {
        registrations: {
          orderBy: { createdAt: 'desc' },
          include: {
            profile: {
              select: {
                id: true,
                username: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }
}
