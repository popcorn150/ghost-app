import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { Headers, HttpCode, UseGuards } from '@nestjs/common';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { InitializeTournamentCheckoutDto } from './dto/initialize-tournament-checkout.dto';
import { TournamentsService } from './tournaments.service';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Public()
  @Get()
  listPublic() {
    return this.tournamentsService.listPublicTournaments();
  }

  @Post(':tournamentId/checkout')
  initializeCheckout(
    @Req() req: Request,
    @Param('tournamentId') tournamentId: string,
    @Body() dto: InitializeTournamentCheckoutDto,
  ) {
    return this.tournamentsService.initializeTournamentCheckout(
      req.profile!.id,
      tournamentId,
      dto,
    );
  }

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, max: 30 })
  @HttpCode(200)
  @Post('webhook/korapay')
  webhook(
    @Req() req: Request,
    @Headers('x-korapay-signature') signature?: string,
  ) {
    return this.tournamentsService.handleKorapayTournamentWebhook(req.body, signature);
  }
}
