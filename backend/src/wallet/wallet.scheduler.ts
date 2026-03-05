import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { WalletService } from './wallet.service';

@Injectable()
export class WalletScheduler {
  private readonly logger = new Logger(WalletScheduler.name);

  constructor(private readonly walletService: WalletService) {}

  @Cron('*/5 * * * *')
  async reconcileProcessingWithdrawals() {
    try {
      const olderThanMinutes = Math.max(
        Number(process.env.WALLET_PAYOUT_RECONCILE_DELAY_MINUTES ?? '5'),
        1,
      );

      const result = await this.walletService.reconcileProcessingWithdrawals({
        olderThanMinutes,
        limit: 100,
      });

      if (result.scanned > 0) {
        this.logger.log(
          `Wallet reconciliation scanned=${result.scanned} settled=${result.settled} rolledBack=${result.rolledBack} pending=${result.stillProcessing}`,
        );
      }
    } catch (error) {
      this.logger.error('Wallet payout reconciliation failed', error);
    }
  }
}

