import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ProfileModule } from 'src/profile/profile.module';
import { EscrowService } from './escrow.service';
import { EscrowController } from './escrow.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { EscrowScheduler } from './escrow.scheduler';
import { PrismaService } from 'src/prisma/prisma.service';

@Module({
  imports: [PrismaModule, ProfileModule, ScheduleModule.forRoot()],
  controllers: [EscrowController],
  providers: [EscrowService, EscrowScheduler, PrismaService],
})
export class EscrowModule {}
