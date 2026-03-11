import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('owned')
  getOwned(@Req() req: Request) {
    return this.ordersService.getOwnedAccounts(req.profile!.id);
  }

  @Post()
  create(@Req() req: Request, @Body() dto: CreateOrderDto) {
    return this.ordersService.initializePayment(req.profile!.id, dto.accountId);
  }

  @Get(':orderId/status')
  status(@Req() req: Request, @Param('orderId') orderId: string) {
    return this.ordersService.getOrderStatus(req.profile!.id, orderId);
  }

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, max: 30 })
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
