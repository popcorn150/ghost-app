import { Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { OrderIdParamDto } from '../common/dto/id-param.dto';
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
    @Param() params: OrderIdParamDto,
  ): Promise<RevealCredentialsResponseDto> {
    return this.escrowService.revealCredentials(params.id, req.profile!.id);
  }

  // Buyer action
  @Post(':orderId/confirm')
  confirm(@Req() req: Request, @Param() params: OrderIdParamDto) {
    return this.escrowService.confirmOrder(params.id, req.profile!.id);
  }

  @Post(':orderId/contact-admin')
  contactAdmin(@Req() req: Request, @Param() params: OrderIdParamDto) {
    return this.escrowService.contactAdmin(params.id, req.profile!.id);
  }
}
