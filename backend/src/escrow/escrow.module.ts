import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileModule } from '../profile/profile.module';
import { EscrowService } from './escrow.service';
import { EscrowController } from './escrow.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { EscrowScheduler } from './escrow.scheduler';
import { PrismaService } from '../prisma/prisma.service';
import { WalletModule } from '../wallet/wallet.module';
import { AchievementsModule } from '../achievements/achievements.module';

@Module({
  imports: [
    NotificationsModule,
    PrismaModule,
    ProfileModule,
    WalletModule,
    ScheduleModule.forRoot(),
    AchievementsModule,
  ],
  controllers: [EscrowController],
  providers: [EscrowService, EscrowScheduler, PrismaService],
  exports: [EscrowService],
})
export class EscrowModule { }
