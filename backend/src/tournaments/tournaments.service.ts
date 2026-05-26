import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';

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

  async registerForTournament(profileId: string, tournamentId: string, dto: RegisterTournamentDto) {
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

    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: { id: true, username: true, avatarUrl: true },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const track = dto.track === 'GAMER_GUILD' ? 'GAMER_GUILD' : 'FREELANCE_GAMER';
    let playerName: string;
    let guildName: string | null = null;
    let representativeName: string | null = null;

    if (track === 'FREELANCE_GAMER') {
      if (dto.useGhostUsername !== false) {
        if (!profile.username?.trim()) {
          throw new BadRequestException('No Ghost username found. Use a unique tournament name.');
        }
        playerName = profile.username.trim();
      } else {
        const providedName = dto.playerName?.trim();
        if (!providedName) {
          throw new BadRequestException('Tournament player name is required.');
        }
        playerName = providedName;
      }
    } else {
      if (dto.useDefaultGuildName !== false) {
        if (!profile.username?.trim()) {
          throw new BadRequestException('No default username found. Enter a guild name manually.');
        }
        guildName = profile.username.trim();
      } else {
        const providedGuildName = dto.guildName?.trim();
        if (!providedGuildName) {
          throw new BadRequestException('Guild name is required.');
        }
        guildName = providedGuildName;
      }

      const representative = dto.representativeName?.trim();
      if (!representative) {
        throw new BadRequestException('Representative player name is required.');
      }
      representativeName = representative;
      playerName = representative;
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
        track,
        playerName,
        guildName,
        representativeName,
        avatarUrlSnapshot: profile.avatarUrl ?? null,
      },
      update: {
        track,
        playerName,
        guildName,
        representativeName,
        avatarUrlSnapshot: profile.avatarUrl ?? null,
      },
    });

    await this.prisma.adminAuditLog.create({
      data: {
        action: 'TOURNAMENT_REGISTERED',
        details: {
          tournamentId,
          profileId,
          track,
          playerName,
          guildName,
          representativeName,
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
