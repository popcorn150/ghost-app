import { APP_GUARD } from '@nestjs/core';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthController } from './health/health.controller';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { ListingsModule } from './listings/listings.module';
import { AccountsModule } from './accounts/accounts.module';
import { OrdersModule } from './orders/orders.module';
import { SupabaseAuthGuard } from './auth/guards/supabase-auth.guard';
import { EscrowModule } from './escrow/escrow.module';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationsModule } from './notifications/notifications.module';
import { AdminDisputesModule } from './admin-disputes/admin-disputes.module';
import { AdminUsersModule } from './admin-users/admin-users.module';
import { MessagesModule } from './messages/messages.module';
import { CredentialRequestsModule } from './credentials/credential-requests.module';
import { validateEnv } from './config/env.validation';
import { RequestLoggingMiddleware } from './common/middleware/request-logging.middleware';
import { WalletModule } from './wallet/wallet.module';
import { AchievementsModule } from './achievements/achievements.module';
import { ContactModule } from './contact/contact.module';
import { TournamentsModule } from './tournaments/tournaments.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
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
    AdminUsersModule,
    MessagesModule,
    CredentialRequestsModule,
    WalletModule,
    AchievementsModule,
    ContactModule,
    TournamentsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: SupabaseAuthGuard,
    },
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggingMiddleware).forRoutes('*');
  }
}
