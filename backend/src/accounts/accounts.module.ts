import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AccountsService } from './accounts.service';
import { AccountsController } from './accounts.controller';
import { ProfileModule } from 'src/profile/profile.module';

@Module({
  imports: [PrismaModule, ProfileModule],
  providers: [AccountsService],
  controllers: [AccountsController],
})
export class AccountsModule {}
