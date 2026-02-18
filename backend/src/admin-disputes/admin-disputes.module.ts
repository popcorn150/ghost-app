import { Module } from '@nestjs/common';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesController } from './admin-disputes.controller';
import { AdminDisputesService } from './admin-disputes.service';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [AdminDisputesController],
  providers: [AdminDisputesService, AdminApiKeyGuard, RateLimitGuard],
})
export class AdminDisputesModule {}
