import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DisputeIdParamDto, OrderIdParamDto } from '../common/dto/id-param.dto';
import { Public } from 'src/auth/decorators/public.decorator';
import { AdminApiKeyGuard } from './admin-api-key.guard';
import { AdminDisputesService } from './admin-disputes.service';
import { ListDisputesQueryDto } from './dto/list-disputes-query.dto';
import { OpenDisputeDto } from './dto/open-dispute.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';

@Public()
@Controller('admin/disputes')
@UseGuards(AdminApiKeyGuard)
export class AdminDisputesController {
  constructor(private readonly adminDisputesService: AdminDisputesService) {}

  @Get()
  list(@Query() query: ListDisputesQueryDto) {
    return this.adminDisputesService.listDisputes(query.status);
  }

  @Post('orders/:orderId/open')
  open(@Param() params: OrderIdParamDto, @Body() dto: OpenDisputeDto) {
    return this.adminDisputesService.openDispute(
      params.id,
      dto.openedByProfileId,
      dto.reason,
    );
  }

  @Post(':disputeId/freeze')
  freeze(@Param() params: DisputeIdParamDto) {
    return this.adminDisputesService.freezeDispute(params.id);
  }

  @Post(':disputeId/unfreeze')
  unfreeze(@Param() params: DisputeIdParamDto) {
    return this.adminDisputesService.unfreezeDispute(params.id);
  }

  @Post(':disputeId/resolve')
  resolve(@Param() params: DisputeIdParamDto, @Body() dto: ResolveDisputeDto) {
    return this.adminDisputesService.resolveDispute(params.id, dto);
  }
}
