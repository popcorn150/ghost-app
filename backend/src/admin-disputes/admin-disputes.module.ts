import { Module } from '@nestjs/common';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesController } from './admin-disputes.controller';
import { AdminDisputesService } from './admin-disputes.service';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [AdminDisputesController],
  providers: [AdminDisputesService, AdminApiKeyGuard],
})
export class AdminDisputesModule {}
