import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DisputeStatus } from '@prisma/client';
import { Public } from 'src/auth/decorators/public.decorator';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesService } from './admin-disputes.service';
import { OpenDisputeDto } from './dto/open-dispute.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';

@Public()
@Controller('admin/disputes')
@UseGuards(AdminApiKeyGuard)
export class AdminDisputesController {
  constructor(private readonly adminDisputesService: AdminDisputesService) {}

  @Get()
  list(@Query('status') status?: DisputeStatus) {
    return this.adminDisputesService.listDisputes(status);
  }

  @Post('orders/:orderId/open')
  open(@Param('orderId') orderId: string, @Body() dto: OpenDisputeDto) {
    return this.adminDisputesService.openDispute(
      orderId,
      dto.openedByProfileId,
      dto.reason,
    );
  }

  @Post(':disputeId/freeze')
  freeze(@Param('disputeId') disputeId: string) {
    return this.adminDisputesService.freezeDispute(disputeId);
  }

  @Post(':disputeId/unfreeze')
  unfreeze(@Param('disputeId') disputeId: string) {
    return this.adminDisputesService.unfreezeDispute(disputeId);
  }

  @Post(':disputeId/resolve')
  resolve(@Param('disputeId') disputeId: string, @Body() dto: ResolveDisputeDto) {
    return this.adminDisputesService.resolveDispute(disputeId, dto);
  }
}
