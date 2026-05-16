import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { ProfileModule } from '../profile/profile.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { WalletController } from './wallet.controller';
import { AdminWalletController } from './admin-wallet.controller';
import { WalletService } from './wallet.service';
import { WalletScheduler } from './wallet.scheduler';

@Module({
  imports: [PrismaModule, ProfileModule, NotificationsModule, PaymentsModule],
  controllers: [WalletController, AdminWalletController],
  providers: [WalletService, WalletScheduler, AdminApiKeyGuard, RateLimitGuard],
  exports: [WalletService],
})
export class WalletModule {}
