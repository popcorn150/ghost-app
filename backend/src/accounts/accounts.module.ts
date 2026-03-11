import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AccountsService } from './accounts.service';
import { AccountsController } from './accounts.controller';
import { ProfileModule } from '../profile/profile.module';
import { AchievementsModule } from '../achievements/achievements.module';

@Module({
  imports: [PrismaModule, ProfileModule, AchievementsModule],
  providers: [AccountsService],
  controllers: [AccountsController],
})
export class AccountsModule {}
