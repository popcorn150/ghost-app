import { Module } from '@nestjs/common';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';

@Module({
  imports: [PrismaModule],
  controllers: [AdminUsersController],
  providers: [AdminUsersService, AdminApiKeyGuard, RateLimitGuard],
})
export class AdminUsersModule {}
