import { Body, Post, Controller, Req, UseGuards } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { SupabaseAuthGuard } from "src/auth/guards/supabase-auth.guard";
import { CreateOrderDto } from "./dto/create-order.dto";

@Controller('orders')
@UseGuards(SupabaseAuthGuard)
export class OrdersController {
    constructor(private readonly ordersService: OrdersService) {}

    @Post()
    create(@Req() req, @Body() dto: CreateOrderDto) {
        return this.ordersService.createOrder(req.profile.id, dto.accountId);
    }
}