import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { WalletService } from './wallet.service';
import { AdminListWithdrawalsQueryDto } from './dto/admin-list-withdrawals-query.dto';
import { AdminUpdateWithdrawalStatusDto } from './dto/admin-update-withdrawal-status.dto';
import { AdminFinalizeWithdrawalOtpDto } from './dto/admin-finalize-withdrawal-otp.dto';

@Public()
@Controller('admin/wallet')
@UseGuards(RateLimitGuard, AdminApiKeyGuard)
@RateLimit({ windowMs: 60_000, max: 40 })
export class AdminWalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('withdrawals')
  listWithdrawals(@Query() query: AdminListWithdrawalsQueryDto) {
    return this.walletService.listAllWithdrawalRequests(query);
  }

  @Post('withdrawals/:withdrawalId/status')
  updateWithdrawalStatus(
    @Param('withdrawalId') withdrawalId: string,
    @Body() dto: AdminUpdateWithdrawalStatusDto,
  ) {
    return this.walletService.adminUpdateWithdrawalStatus(withdrawalId, dto);
  }

  @Post('withdrawals/:withdrawalId/execute')
  executeWithdrawal(@Param('withdrawalId') withdrawalId: string) {
    return this.walletService.executeWithdrawalPayout(withdrawalId);
  }

  @Post('withdrawals/:withdrawalId/finalize-otp')
  finalizeWithdrawalOtp(
    @Param('withdrawalId') withdrawalId: string,
    @Body() dto: AdminFinalizeWithdrawalOtpDto,
  ) {
    return this.walletService.finalizeWithdrawalOtp(withdrawalId, dto.otp);
  }

  @Post('withdrawals/:withdrawalId/resend-otp')
  resendWithdrawalOtp(@Param('withdrawalId') withdrawalId: string) {
    return this.walletService.resendWithdrawalOtp(withdrawalId);
  }

  @Get('platform-ledger')
  getPlatformLedger(@Query('limit') limit?: string) {
    const parsed = Number(limit);
    return this.walletService.getPlatformFeeSummary(
      Number.isInteger(parsed) && parsed > 0 ? parsed : 20,
    );
  }
}
