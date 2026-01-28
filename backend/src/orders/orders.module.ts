import { Module } from "@nestjs/common";
import { PrismaModule } from "src/prisma/prisma.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { ProfileModule } from "src/profile/profile.module";
import { NotificationsModule } from "src/notifications/notifications.module";

@Module({
    imports: [
        PrismaModule,
        ProfileModule,
        NotificationsModule,
    ],
    controllers: [OrdersController],
    providers: [OrdersService],
})
export class OrdersModule {}