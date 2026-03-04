import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { ProfileModule } from '../profile/profile.module';
import { WalletController } from './wallet.controller';
import { AdminWalletController } from './admin-wallet.controller';
import { WalletService } from './wallet.service';

@Module({
  imports: [PrismaModule, ProfileModule],
  controllers: [WalletController, AdminWalletController],
  providers: [WalletService, AdminApiKeyGuard, RateLimitGuard],
  exports: [WalletService],
})
export class WalletModule {}
