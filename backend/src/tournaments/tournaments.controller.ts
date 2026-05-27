import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { Headers, HttpCode, UseGuards } from '@nestjs/common';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { ConfirmTournamentCheckoutDto } from './dto/confirm-tournament-checkout.dto';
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

  @Get('me')
  listMine(@Req() req: Request) {
    return this.tournamentsService.listMyRegistrations(req.profile!.id);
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

  @Post('checkout/confirm')
  confirmCheckout(@Req() req: Request, @Body() dto: ConfirmTournamentCheckoutDto) {
    return this.tournamentsService.confirmTournamentCheckout(req.profile!.id, dto.reference);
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
