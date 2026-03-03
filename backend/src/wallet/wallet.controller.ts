import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { WalletService } from './wallet.service';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  getMyWallet(@Req() req: Request) {
    return this.walletService.getWalletSnapshot(req.profile!.id);
  }
}
