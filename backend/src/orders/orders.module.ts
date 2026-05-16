import { Module } from "@nestjs/common";
import { RateLimitGuard } from "../common/guards/rate-limit.guard";
import { PrismaModule } from "../prisma/prisma.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { ProfileModule } from "../profile/profile.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PaymentsModule } from "../payments/payments.module";

@Module({
    imports: [
        PrismaModule,
        ProfileModule,
        NotificationsModule,
        PaymentsModule,
    ],
    controllers: [OrdersController],
    providers: [OrdersService, RateLimitGuard],
})
export class OrdersModule {}
