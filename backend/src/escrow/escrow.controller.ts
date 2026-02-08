import { Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from 'src/auth/guards/supabase-auth.guard';
import { EscrowService } from './escrow.service';

@Controller('escrow')
@UseGuards(SupabaseAuthGuard)
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) { }

  // Buyer action
  @Post(':orderId/confirm')
  confirm(@Req() req, @Param('orderId') orderId: string) {
    return this.escrowService.confirmOrder(orderId, req.profile.id);
  }

  @Post(':orderId/contact-admin')
  contactAdmin(@Req() req, @Param('orderId') orderId: string) {
    return this.escrowService.contactAdmin(orderId, req.profile.id);
  }
}
