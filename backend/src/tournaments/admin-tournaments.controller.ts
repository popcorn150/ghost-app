import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { TournamentsService } from './tournaments.service';

@Public()
@Controller('admin/tournaments')
@UseGuards(RateLimitGuard, AdminApiKeyGuard)
@RateLimit({ windowMs: 60_000, max: 40 })
export class AdminTournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Post()
  create(@Body() dto: CreateTournamentDto) {
    return this.tournamentsService.createTournament(dto);
  }

  @Get()
  listWithRegistrants() {
    return this.tournamentsService.listTournamentsWithRegistrants();
  }

  @Patch(':tournamentId')
  update(
    @Param('tournamentId') tournamentId: string,
    @Body() dto: UpdateTournamentDto,
  ) {
    return this.tournamentsService.updateTournament(tournamentId, dto);
  }

  @Delete(':tournamentId')
  remove(@Param('tournamentId') tournamentId: string) {
    return this.tournamentsService.deleteTournament(tournamentId);
  }
}
