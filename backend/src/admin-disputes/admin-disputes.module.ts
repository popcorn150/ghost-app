import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesController } from './admin-disputes.controller';
import { AdminDisputesService } from './admin-disputes.service';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [AdminDisputesController],
  providers: [AdminDisputesService, AdminApiKeyGuard],
})
export class AdminDisputesModule {}
