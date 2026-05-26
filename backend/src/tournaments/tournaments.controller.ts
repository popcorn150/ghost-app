import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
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
    @Body() body: { track?: 'FREELANCE_GAMER' | 'GAMER_GUILD' },
  ) {
    return this.tournamentsService.registerForTournament(
      req.profile!.id,
      tournamentId,
      body.track === 'GAMER_GUILD' ? 'GAMER_GUILD' : 'FREELANCE_GAMER',
    );
  }
}
