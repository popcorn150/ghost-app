import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { OrderIdParamDto, RequestIdParamDto } from '../common/dto/id-param.dto';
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
    @Param() params: OrderIdParamDto,
    @Body() dto: RequestCredentialsDto,
  ) {
    return this.credentialRequestsService.requestAdditionalCredentials(
      req.profile!.id,
      params.id,
      dto.message,
    );
  }

  // Seller
  @Post(':requestId/responded')
  markResponded(
    @Req() req: Request,
    @Param() params: RequestIdParamDto,
  ) {
    return this.credentialRequestsService.markAsResponded(
      req.profile!.id,
      params.id,
    );
  }
}
