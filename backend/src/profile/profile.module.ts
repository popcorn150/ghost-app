import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileController } from './profile.controller';
import { PayoutReadyGuard } from '../common/guards/payout-ready.guard';
import { AchievementsModule } from '../achievements/achievements.module';

@Module({
  imports: [PrismaModule, AchievementsModule],
  controllers: [ProfileController],
  providers: [ProfileService, PayoutReadyGuard],
  exports: [ProfileService, PayoutReadyGuard],
})
export class ProfileModule {}
