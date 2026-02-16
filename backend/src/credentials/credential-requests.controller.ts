import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { RequestCredentialsDto } from './dto/request-credentials.dto';
import { CredentialRequestsService } from './credential-requests.service';

@Controller('credential-requests')
@UseGuards(SupabaseAuthGuard)
export class CredentialRequestsController {
  constructor(
    private readonly credentialRequestsService: CredentialRequestsService,
  ) {}

    // Buyer
    @Post(':orderId/request')
  request(
    @Req() req: Request,
    @Param('orderId') orderId: string,
    @Body() dto: RequestCredentialsDto,
  ) {
    return this.credentialRequestsService.requestAdditionalCredentials(
      req.profile!.id,
      orderId,
      dto.message,
    );
  }

    // Seller
    @Post(':requestId/responded')
  markResponded(
    @Req() req: Request,
    @Param('requestId') requestId: string,
  ) {
    return this.credentialRequestsService.markAsResponded(
      req.profile!.id,
      requestId,
    );
  }
}
