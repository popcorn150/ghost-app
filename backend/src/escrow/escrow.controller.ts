import { Controller, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { EscrowService } from './escrow.service';

@Controller('escrow')
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) { }

  @Post(':orderId/confirm')
  confirm(@Req() req: Request, @Param('orderId') orderId: string) {
    return this.escrowService.confirmOrder(orderId, req.profile!.id);
  }

  @Post(':orderId/contact-admin')
  contactAdmin(@Req() req: Request, @Param('orderId') orderId: string) {
    return this.escrowService.contactAdmin(orderId, req.profile!.id);
  }
}
