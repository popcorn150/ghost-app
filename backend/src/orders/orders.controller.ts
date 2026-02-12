import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Public } from 'src/auth/decorators/public.decorator';
import { OrdersService } from "./orders.service";
import { SupabaseAuthGuard } from "src/auth/guards/supabase-auth.guard";
import { CreateOrderDto } from "./dto/create-order.dto";

@Controller('orders')
export class OrdersController {
    constructor(private readonly ordersService: OrdersService) {}

    @UseGuards(SupabaseAuthGuard)
    @Post()
    create(@Req() req, @Body() dto: CreateOrderDto) {
        return this.ordersService.initializePayment(req.profile.id, dto.accountId);
    }

    @Public()
    @HttpCode(200)
    @Post('webhook/paystack')
    webhook(
      @Req() req: Request & { rawBody?: Buffer },
      @Headers('x-paystack-signature') signature?: string,
    ) {
      return this.ordersService.handlePaystackWebhook(
        req.body,
        signature,
        req.rawBody,
      );
    }
}
