import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileController } from './profile.controller';
import { PayoutReadyGuard } from '../common/guards/payout-ready.guard';
import { AchievementsModule } from '../achievements/achievements.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [PrismaModule, AchievementsModule, PaymentsModule],
  controllers: [ProfileController],
  providers: [ProfileService, PayoutReadyGuard],
  exports: [ProfileService, PayoutReadyGuard],
})
export class ProfileModule {}
