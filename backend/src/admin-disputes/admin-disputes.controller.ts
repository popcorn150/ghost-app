import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesService } from './admin-disputes.service';
import { ListAdminAuditLogsQueryDto } from './dto/list-admin-audit-logs-query.dto';
import { ListDisputesQueryDto } from './dto/list-disputes-query.dto';
import { OpenDisputeDto } from './dto/open-dispute.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';

@Public()
@Controller('admin/disputes')
@UseGuards(RateLimitGuard, AdminApiKeyGuard)
@RateLimit({ windowMs: 60_000, max: 20 })
export class AdminDisputesController {
  constructor(private readonly adminDisputesService: AdminDisputesService) {}

  @Get()
  list(@Query() query: ListDisputesQueryDto) {
    return this.adminDisputesService.listDisputes(query.status);
  }

  @Get('audit-logs')
  listAuditLogs(@Query() query: ListAdminAuditLogsQueryDto) {
    return this.adminDisputesService.listAuditLogs(query);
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
