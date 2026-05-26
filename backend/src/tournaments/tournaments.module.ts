import { Module } from '@nestjs/common';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AdminTournamentsController } from './admin-tournaments.controller';
import { TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

@Module({
  controllers: [TournamentsController, AdminTournamentsController],
  providers: [TournamentsService, PrismaService, AdminApiKeyGuard, RateLimitGuard],
  exports: [TournamentsService],
})
export class TournamentsModule {}
