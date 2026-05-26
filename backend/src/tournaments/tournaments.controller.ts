import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { RegisterTournamentDto } from './dto/register-tournament.dto';
import { TournamentsService } from './tournaments.service';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Public()
  @Get()
  listPublic() {
    return this.tournamentsService.listPublicTournaments();
  }

  @Post(':tournamentId/register')
  register(
    @Req() req: Request,
    @Param('tournamentId') tournamentId: string,
    @Body() body: RegisterTournamentDto,
  ) {
    return this.tournamentsService.registerForTournament(
      req.profile!.id,
      tournamentId,
      body,
    );
  }
}
