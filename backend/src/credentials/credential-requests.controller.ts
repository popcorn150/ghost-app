import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequestCredentialsDto } from './dto/request-credentials.dto';
import { CredentialRequestsService } from './credential-requests.service';

@Controller('credential-requests')
export class CredentialRequestsController {
  constructor(
    private readonly credentialRequestsService: CredentialRequestsService,
  ) {}

  @Get('mine')
  mine(@Req() req: Request) {
    return this.credentialRequestsService.listForProfile(req.profile!.id);
  }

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
