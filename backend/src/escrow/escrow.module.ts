import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileModule } from '../profile/profile.module';
import { EscrowService } from './escrow.service';
import { EscrowController } from './escrow.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { EscrowScheduler } from './escrow.scheduler';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  imports: [NotificationsModule, PrismaModule, ProfileModule, ScheduleModule.forRoot()],
  controllers: [EscrowController],
  providers: [EscrowService, EscrowScheduler, PrismaService],
  exports: [EscrowService],
})
export class EscrowModule { }
