import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { RequestIdParamDto } from '../common/dto/id-param.dto';
import { PayoutReadyGuard } from '../common/guards/payout-ready.guard';
import { CreateWithdrawalRequestDto } from './dto/create-withdrawal-request.dto';
import { ListWithdrawalsQueryDto } from './dto/list-withdrawals-query.dto';
import { WalletService } from './wallet.service';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  getMyWallet(@Req() req: Request) {
    return this.walletService.getWalletSnapshot(req.profile!.id);
  }

  @Get('config')
  getWalletConfig() {
    return this.walletService.getWalletConfig();
  }

  @UseGuards(PayoutReadyGuard)
  @Post('withdrawals')
  createWithdrawal(@Req() req: Request, @Body() dto: CreateWithdrawalRequestDto) {
    return this.walletService.createWithdrawalRequest(req.profile!.id, dto.amount);
  }

  @Get('withdrawals')
  listMyWithdrawals(@Req() req: Request, @Query() query: ListWithdrawalsQueryDto) {
    return this.walletService.listMyWithdrawalRequests(req.profile!.id, query.limit ?? 20);
  }

  @Delete('transactions/:id')
  deleteTransaction(@Req() req: Request, @Param() params: RequestIdParamDto) {
    return this.walletService.deleteWalletTransaction(req.profile!.id, params.id);
  }

  @Delete('transactions')
  clearTransactionHistory(@Req() req: Request) {
    return this.walletService.clearWalletTransactionHistory(req.profile!.id);
  }
}
