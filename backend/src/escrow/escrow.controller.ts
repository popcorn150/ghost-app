import { Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from 'src/auth/guards/supabase-auth.guard';
import { RevealCredentialsResponseDto } from './dto/reveal-credentials-response.dto';
import { EscrowService } from './escrow.service';

@Controller('escrow')
@UseGuards(SupabaseAuthGuard)
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) { }

  // Seller action
  @Post(':orderId/reveal-credentials')
  revealCredentials(
    @Req() req: Request,
    @Param('orderId') orderId: string,
  ): Promise<RevealCredentialsResponseDto> {
    return this.escrowService.revealCredentials(orderId, req.profile!.id);
  }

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
