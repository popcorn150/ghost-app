import { APP_GUARD } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { HealthController } from './health/health.controller';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { ListingsModule } from './listings/listings.module';
import { AccountsModule } from './accounts/accounts.module';
import { OrdersModule } from './orders/orders.module';
import { SupabaseAuthGuard } from './auth/supabase-auth.guard';
import { EscrowModule } from './escrow/escrow.module';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationsModule } from './notifications/notifications.module';
import { AdminDisputesModule } from './admin-disputes/admin-disputes.module';

@Module({
  imports: [
    AccountsModule,
    PrismaModule,
    AuthModule,
    ProfileModule,
    ListingsModule,
    OrdersModule,
    ScheduleModule.forRoot(),
    EscrowModule,
    NotificationsModule,
    AdminDisputesModule,
  ],
  providers: [
    {
      provide: 'APP_GUARD',
      useClass: SupabaseAuthGuard,
    },
  ],
  controllers: [HealthController],
})
export class AppModule {}
