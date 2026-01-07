import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AccountsService } from './accounts.service';
import { AccountsController } from './accounts.controller';

@Module({
  imports: [PrismaModule],
  providers: [AccountsService],
  controllers: [AccountsController],
})
export class AccountsModule {}
