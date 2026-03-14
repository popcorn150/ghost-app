import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileService } from '../profile/profile.service';
import { AdminListWithdrawalsQueryDto } from './dto/admin-list-withdrawals-query.dto';
import {
  AdminUpdateWithdrawalStatusDto,
  AdminWithdrawalStatusUpdate,
} from './dto/admin-update-withdrawal-status.dto';

const DEFAULT_PLATFORM_FEE_BPS = 2000;
const DEFAULT_MIN_WITHDRAWAL_KOBO = 50_000;

type Tx = any;
type JsonObject = Record<string, unknown>;

type PaystackTransferRecipientResponse = {
  status: boolean;
  message: string;
  data?: {
    recipient_code: string;
  };
};

type PaystackInitiateTransferResponse = {
  status: boolean;
  message: string;
  data?: {
    transfer_code?: string;
    reference?: string;
    status?: string;
  };
};

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly profileService: ProfileService,
    private readonly emailService: EmailService,
  ) {}

  getPlatformFeeBps() {
    const raw = process.env.WALLET_PLATFORM_FEE_BPS;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 5000) {
      return DEFAULT_PLATFORM_FEE_BPS;
    }

    return parsed;
  }

  getWalletConfig() {
    const feeBps = this.getPlatformFeeBps();
    return {
      platformFeeBps: feeBps,
      platformFeePercent: feeBps / 100,
      minWithdrawalKobo: this.getMinWithdrawalKobo(),
    };
  }

  getMinWithdrawalKobo() {
    const raw = process.env.WALLET_MIN_WITHDRAWAL_KOBO;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed <= 0) {
      return DEFAULT_MIN_WITHDRAWAL_KOBO;
    }

    return parsed;
  }

  private get withdrawalRequestDelegate() {
    return (
      this.prisma as unknown as {
        withdrawalRequest: {
          findMany: (...args: any[]) => Promise<any>;
        };
      }
    ).withdrawalRequest;
  }

  async getOrCreateWallet(profileId: string, tx?: Tx) {
    const delegate = tx ?? this.prisma;

    const existing = await delegate.wallet.findUnique({
      where: { profileId },
    });

    if (existing) {
      return existing;
    }

    return delegate.wallet.create({
      data: {
        profileId,
      },
    });
  }

  async creditSellerFromEscrowRelease(params: {
    sellerProfileId: string;
    orderId: string;
    grossAmount: number;
    reference: string;
    source: 'BUYER_CONFIRM' | 'AUTO_RELEASE' | 'ADMIN_SELLER_RELEASE';
    tx: Tx;
  }) {
    const wallet = await this.getOrCreateWallet(params.sellerProfileId, params.tx);

    const alreadyCredited = await params.tx.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        type: 'ESCROW_RELEASE_CREDIT',
        reference: params.reference,
      },
      select: { id: true },
    });

    if (alreadyCredited) {
      return {
        netAmount: 0,
        platformFee: 0,
        skipped: true,
      };
    }

    const feeBps = this.getPlatformFeeBps();
    const platformFee = Math.floor((params.grossAmount * feeBps) / 10_000);
    const netAmount = Math.max(0, params.grossAmount - platformFee);

    const balanceBefore = wallet.availableBalance;
    const balanceAfter = balanceBefore + netAmount;

    await params.tx.wallet.update({
      where: { id: wallet.id },
      data: {
        availableBalance: balanceAfter,
      },
    });

    await params.tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: 'ESCROW_RELEASE_CREDIT',
        amount: netAmount,
        balanceBefore,
        balanceAfter,
        reference: params.reference,
        description: `Escrow release credit (${params.source})`,
        metadata: {
          orderId: params.orderId,
          grossAmount: params.grossAmount,
          feeBps,
          platformFee,
          source: params.source,
        },
      },
    });

    if (platformFee > 0) {
      await params.tx.platformLedgerEntry.create({
        data: {
          type: 'FEE_CAPTURE',
          amount: platformFee,
          orderId: params.orderId,
          reference: params.reference,
          description: 'Platform maintenance fee captured from escrow release',
          metadata: {
            sellerProfileId: params.sellerProfileId,
            grossAmount: params.grossAmount,
            feeBps,
            source: params.source,
          },
        },
      });
    }

    return {
      netAmount,
      platformFee,
      skipped: false,
    };
  }

  async createWithdrawalRequest(profileId: string, amount: number) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException('Withdrawal amount must be a positive integer in kobo');
    }

    const minAmount = this.getMinWithdrawalKobo();
    if (amount < minAmount) {
      const minAmountNaira = (minAmount / 100).toFixed(2);
      throw new BadRequestException(`Minimum withdrawal amount is ₦${minAmountNaira} (${minAmount} kobo).`);
    }

    await this.profileService.assertPayoutReady(profileId);

    return this.prisma.$transaction(async (tx: any) => {
      const [wallet, profile] = await Promise.all([
        this.getOrCreateWallet(profileId, tx),
        tx.profile.findUnique({
          where: { id: profileId },
          select: {
            payoutBankName: true,
            payoutBankCode: true,
            payoutAccountNumber: true,
            payoutAccountName: true,
          },
        }),
      ]);

      if (!profile) {
        throw new NotFoundException('Profile not found');
      }

      if (wallet.availableBalance < amount) {
        throw new BadRequestException('Insufficient available balance');
      }

      const availableBefore = wallet.availableBalance;
      const availableAfter = availableBefore - amount;
      const pendingAfter = wallet.pendingBalance + amount;
      const reference = `wd_${wallet.id.slice(-6)}_${Date.now()}`;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          availableBalance: availableAfter,
          pendingBalance: pendingAfter,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'WITHDRAWAL_HOLD',
          amount,
          balanceBefore: availableBefore,
          balanceAfter: availableAfter,
          reference,
          description: 'Withdrawal request hold',
          metadata: {
            profileId,
          },
        },
      });

      const request = await tx.withdrawalRequest.create({
        data: {
          walletId: wallet.id,
          profileId,
          amount,
          reference,
          bankNameSnapshot: profile.payoutBankName!,
          bankCodeSnapshot: profile.payoutBankCode!,
          accountNumberSnapshot: profile.payoutAccountNumber!,
          accountNameSnapshot: profile.payoutAccountName!,
        },
      });

      return request;
    });
  }

  async listMyWithdrawalRequests(profileId: string, limit = 20) {
    return this.withdrawalRequestDelegate.findMany({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
    });
  }

  async listAllWithdrawalRequests(query: AdminListWithdrawalsQueryDto) {
    return this.withdrawalRequestDelegate.findMany({
      where: query.status ? { status: query.status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: Math.min(query.limit ?? 50, 100),
      include: {
        profile: {
          select: {
            id: true,
            email: true,
            username: true,
          },
        },
      },
    });
  }

  async getPlatformFeeSummary(limit = 20) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);

    const [aggregate, entries] = await Promise.all([
      this.prisma.platformLedgerEntry.aggregate({
        _sum: { amount: true },
        _count: { _all: true },
        where: {
          type: 'FEE_CAPTURE',
        },
      }),
      this.prisma.platformLedgerEntry.findMany({
        where: {
          type: 'FEE_CAPTURE',
        },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
        include: {
          order: {
            select: {
              id: true,
              amount: true,
              sellerProfile: {
                select: {
                  id: true,
                  email: true,
                  username: true,
                },
              },
              account: {
                select: {
                  id: true,
                  title: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      totalFeesCapturedKobo: aggregate._sum.amount ?? 0,
      totalFeeEntries: aggregate._count._all ?? 0,
      entries,
    };
  }

  async adminUpdateWithdrawalStatus(
    withdrawalId: string,
    dto: AdminUpdateWithdrawalStatusDto,
  ) {
    return this.prisma.$transaction(async (tx: any) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { id: withdrawalId },
        include: {
          wallet: true,
        },
      });

      if (!request) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (request.status === 'SUCCEEDED' || request.status === 'FAILED') {
        throw new BadRequestException('Withdrawal request is already in terminal status');
      }

      if (dto.status === AdminWithdrawalStatusUpdate.PROCESSING) {
        if (request.status !== 'PENDING') {
          throw new BadRequestException('Only pending withdrawals can move to processing');
        }

        return tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'PROCESSING',
          },
        });
      }

      if (dto.status === AdminWithdrawalStatusUpdate.SUCCEEDED) {
        if (request.wallet.pendingBalance < request.amount) {
          throw new BadRequestException('Invalid pending balance state for this withdrawal');
        }

        await tx.wallet.update({
          where: { id: request.walletId },
          data: {
            pendingBalance: request.wallet.pendingBalance - request.amount,
          },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: 'WITHDRAWAL_RELEASE',
            amount: request.amount,
            balanceBefore: request.wallet.availableBalance,
            balanceAfter: request.wallet.availableBalance,
            reference: request.reference,
            description: 'Withdrawal released to payout provider',
            metadata: {
              withdrawalId: request.id,
            },
          },
        });

        return tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'SUCCEEDED',
            processedAt: new Date(),
            failureReason: null,
          },
        });
      }

      if (request.wallet.pendingBalance < request.amount) {
        throw new BadRequestException('Invalid pending balance state for this withdrawal');
      }

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          pendingBalance: request.wallet.pendingBalance - request.amount,
          availableBalance: request.wallet.availableBalance + request.amount,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_FAILED_ROLLBACK',
          amount: request.amount,
          balanceBefore: request.wallet.availableBalance,
          balanceAfter: request.wallet.availableBalance + request.amount,
          reference: request.reference,
          description: 'Withdrawal failed and funds returned',
          metadata: {
            withdrawalId: request.id,
            reason: dto.failureReason ?? null,
          },
        },
      });

      return tx.withdrawalRequest.update({
        where: { id: withdrawalId },
        data: {
          status: 'FAILED',
          processedAt: new Date(),
          failureReason: dto.failureReason ?? 'Withdrawal failed during processing',
        },
      });
    });
  }

  async executeWithdrawalPayout(withdrawalId: string) {
    const executionState = await this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.withdrawalRequest.findUnique({
        where: { id: withdrawalId },
      });

      if (!existing) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (existing.status === 'SUCCEEDED') {
        throw new BadRequestException('Withdrawal already completed');
      }

      if (existing.status === 'FAILED') {
        throw new BadRequestException('Withdrawal already failed');
      }

      if (existing.status === 'PROCESSING') {
        return { request: existing, startedNow: false };
      }

      const movedToProcessing = await tx.withdrawalRequest.updateMany({
        where: {
          id: existing.id,
          status: 'PENDING',
        },
        data: { status: 'PROCESSING' },
      });

      if (movedToProcessing.count === 0) {
        throw new BadRequestException('Withdrawal is no longer in executable state');
      }

      const request = await tx.withdrawalRequest.findUnique({
        where: { id: existing.id },
      });

      return { request, startedNow: true };
    });

    const { request, startedNow } = executionState;

    if (!request) {
      throw new NotFoundException('Withdrawal request not found');
    }

    if (!startedNow) {
      return {
        withdrawalId: request.id,
        status: 'PROCESSING',
        provider: 'PAYSTACK',
        reference: request.reference,
        alreadyProcessing: true,
      };
    }

    try {
      const recipientCode = await this.createPaystackRecipient({
        accountName: request.accountNameSnapshot,
        accountNumber: request.accountNumberSnapshot,
        bankCode: request.bankCodeSnapshot,
      });

      const transfer = await this.initiatePaystackTransfer({
        amount: request.amount,
        recipientCode,
        reference: request.reference,
        reason: `Ghost payout ${request.reference}`,
      });

      return {
        withdrawalId: request.id,
        status: 'PROCESSING',
        provider: 'PAYSTACK',
        reference: request.reference,
        recipientCode,
        transferCode: transfer.data?.transfer_code ?? null,
        providerReference: transfer.data?.reference ?? request.reference,
        providerStatus: transfer.data?.status ?? null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Payout execution failed';
      await this.finalizeWithdrawalFailure(
        request.reference,
        message,
        { event: 'transfer.execution_error' },
      );

      throw new BadRequestException(message);
    }
  }

  async handlePaystackTransferWebhook(payload: any) {
    const event = payload?.event as string | undefined;
    const reference = payload?.data?.reference as string | undefined;

    if (!event || !reference) {
      return { received: true, ignored: true, reason: 'invalid_transfer_payload' };
    }

    if (event === 'transfer.success') {
      return this.finalizeWithdrawalSuccess(reference, payload);
    }

    if (event === 'transfer.failed' || event === 'transfer.reversed') {
      const reason =
        (payload?.data?.status as string | undefined) ??
        (payload?.data?.reason as string | undefined) ??
        event;
      return this.finalizeWithdrawalFailure(reference, reason, payload);
    }

    return { received: true, ignored: true, reason: 'unsupported_transfer_event' };
  }

  async reconcileProcessingWithdrawals(options?: { olderThanMinutes?: number; limit?: number }) {
    const olderThanMinutes = Math.max(options?.olderThanMinutes ?? 5, 1);
    const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
    const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);

    const processing = await this.prisma.withdrawalRequest.findMany({
      where: {
        status: 'PROCESSING',
        updatedAt: { lte: cutoff },
      },
      orderBy: { updatedAt: 'asc' },
      take: limit,
    });

    if (processing.length === 0) {
      return { scanned: 0, settled: 0, rolledBack: 0, stillProcessing: 0 };
    }

    let settled = 0;
    let rolledBack = 0;
    let stillProcessing = 0;

    for (const item of processing) {
      try {
        const verification = await this.verifyPaystackTransfer(item.reference);
        const status = String(verification.data?.status ?? '').toLowerCase();

        if (status === 'success') {
          await this.finalizeWithdrawalSuccess(item.reference, {
            event: 'transfer.reconcile.success',
            data: verification.data ?? null,
          });
          settled += 1;
          continue;
        }

        if (status === 'failed' || status === 'reversed') {
          await this.finalizeWithdrawalFailure(
            item.reference,
            `Payout ${status} (reconciled)`,
            {
              event: 'transfer.reconcile.failure',
              data: verification.data ?? null,
            },
          );
          rolledBack += 1;
          continue;
        }

        stillProcessing += 1;
      } catch (error) {
        this.logger.error(
          `Failed reconciling withdrawal ${item.id} (${item.reference})`,
          error instanceof Error ? error.stack : String(error),
        );
        stillProcessing += 1;
      }
    }

    return {
      scanned: processing.length,
      settled,
      rolledBack,
      stillProcessing,
    };
  }

  async getWalletSnapshot(profileId: string) {
    const wallet = await this.getOrCreateWallet(profileId);

    const [transactions, withdrawals] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          type: true,
          amount: true,
          balanceBefore: true,
          balanceAfter: true,
          reference: true,
          description: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.withdrawalRequestDelegate.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      wallet: {
        id: wallet.id,
        profileId: wallet.profileId,
        availableBalance: wallet.availableBalance,
        pendingBalance: wallet.pendingBalance,
        currency: wallet.currency,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
      },
      transactions,
      withdrawals,
    };
  }

  private async finalizeWithdrawalSuccess(reference: string, payload: unknown) {
    const result = await this.prisma.$transaction(async (tx: any) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { reference },
        include: {
          wallet: true,
          profile: {
            select: {
              email: true,
            },
          },
        },
      });

      if (!request) {
        return { received: true, ignored: true, reason: 'withdrawal_not_found', reference };
      }

      if (request.status === 'SUCCEEDED') {
        return { received: true, processed: true, alreadyProcessed: true, reference };
      }

      if (request.status === 'FAILED') {
        return { received: true, ignored: true, reason: 'already_failed', reference };
      }

      if (request.wallet.pendingBalance < request.amount) {
        return {
          received: true,
          ignored: true,
          reason: 'invalid_pending_balance',
          reference,
        };
      }

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          pendingBalance: request.wallet.pendingBalance - request.amount,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_RELEASE',
          amount: request.amount,
          balanceBefore: request.wallet.availableBalance,
          balanceAfter: request.wallet.availableBalance,
          reference: request.reference,
          description: 'Withdrawal settled by payout provider',
          metadata: {
            withdrawalId: request.id,
            provider: 'PAYSTACK',
            event: 'transfer.success',
            payload: this.toJsonValue(payload),
          },
        },
      });

      await tx.withdrawalRequest.update({
        where: { id: request.id },
        data: {
          status: 'SUCCEEDED',
          processedAt: new Date(),
          failureReason: null,
        },
      });

      return {
        received: true,
        processed: true,
        reference,
        profileEmail: request.profile.email,
        amount: request.amount,
      };
    });

    if (result.processed && 'profileEmail' in result && result.profileEmail) {
      await this.sendWithdrawalStatusEmail(result.profileEmail, {
        reference,
        amount: result.amount,
        status: 'SUCCEEDED',
      });
    }

    return result;
  }

  private async finalizeWithdrawalFailure(
    reference: string,
    failureReason: string,
    payload: unknown,
  ) {
    const result = await this.prisma.$transaction(async (tx: any) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { reference },
        include: {
          wallet: true,
          profile: {
            select: {
              email: true,
            },
          },
        },
      });

      if (!request) {
        return { received: true, ignored: true, reason: 'withdrawal_not_found', reference };
      }

      if (request.status === 'FAILED') {
        return { received: true, processed: true, alreadyProcessed: true, reference };
      }

      if (request.status === 'SUCCEEDED') {
        return { received: true, ignored: true, reason: 'already_succeeded', reference };
      }

      if (request.wallet.pendingBalance < request.amount) {
        return {
          received: true,
          ignored: true,
          reason: 'invalid_pending_balance',
          reference,
        };
      }

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          pendingBalance: request.wallet.pendingBalance - request.amount,
          availableBalance: request.wallet.availableBalance + request.amount,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_FAILED_ROLLBACK',
          amount: request.amount,
          balanceBefore: request.wallet.availableBalance,
          balanceAfter: request.wallet.availableBalance + request.amount,
          reference: request.reference,
          description: 'Withdrawal failed at payout provider and was rolled back',
          metadata: {
            withdrawalId: request.id,
            provider: 'PAYSTACK',
            event: payload && typeof payload === 'object' ? (payload as any).event : null,
            payload: this.toJsonValue(payload),
            reason: failureReason,
          },
        },
      });

      await tx.withdrawalRequest.update({
        where: { id: request.id },
        data: {
          status: 'FAILED',
          processedAt: new Date(),
          failureReason,
        },
      });

      return {
        received: true,
        processed: true,
        reference,
        profileEmail: request.profile.email,
        amount: request.amount,
      };
    });

    if (result.processed && 'profileEmail' in result && result.profileEmail) {
      await this.sendWithdrawalStatusEmail(result.profileEmail, {
        reference,
        amount: result.amount,
        status: 'FAILED',
        reason: failureReason,
      });
    }

    return result;
  }

  private async createPaystackRecipient(params: {
    accountName: string;
    accountNumber: string;
    bankCode: string;
  }) {
    const payload = await this.callPaystack<PaystackTransferRecipientResponse>(
      'https://api.paystack.co/transferrecipient',
      {
        method: 'POST',
        body: {
          type: 'nuban',
          name: params.accountName,
          account_number: params.accountNumber,
          bank_code: params.bankCode,
          currency: 'NGN',
        },
      },
    );

    if (!payload.status || !payload.data?.recipient_code) {
      throw new BadRequestException(payload.message || 'Failed to create transfer recipient');
    }

    return payload.data.recipient_code;
  }

  private async initiatePaystackTransfer(params: {
    amount: number;
    recipientCode: string;
    reference: string;
    reason: string;
  }) {
    const payload = await this.callPaystack<PaystackInitiateTransferResponse>(
      'https://api.paystack.co/transfer',
      {
        method: 'POST',
        body: {
          source: 'balance',
          amount: params.amount,
          recipient: params.recipientCode,
          reason: params.reason,
          reference: params.reference,
        },
      },
    );

    if (!payload.status) {
      throw new BadRequestException(payload.message || 'Failed to initiate transfer');
    }

    return payload;
  }

  private async verifyPaystackTransfer(reference: string) {
    return this.callPaystack<{
      status: boolean;
      message: string;
      data?: {
        status?: string;
        amount?: number;
        reference?: string;
      };
    }>(`https://api.paystack.co/transfer/verify/${encodeURIComponent(reference)}`, {
      method: 'GET',
    });
  }

  private async callPaystack<T>(
    url: string,
    init: { method: 'POST' | 'GET'; body?: JsonObject },
  ): Promise<T> {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecret) {
      throw new BadRequestException('PAYSTACK_SECRET_KEY is missing');
    }

    const response = await fetch(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        'Content-Type': 'application/json',
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });

    if (!response.ok) {
      throw new BadRequestException(`Paystack request failed (${response.status})`);
    }

    return (await response.json()) as T;
  }

  private toJsonValue(data: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue;
  }

  private async sendWithdrawalStatusEmail(
    to: string,
    params: { reference: string; amount: number; status: 'SUCCEEDED' | 'FAILED'; reason?: string },
  ) {
    const dashboardUrl = new URL(
      '/dashboard',
      process.env.FRONTEND_BASE_URL || 'https://www.ghostplay.store',
    ).toString();

    if (params.status === 'SUCCEEDED') {
      await this.emailService.sendPlainTextEmail(
        to,
        `Ghost: Withdrawal completed (${params.reference})`,
        `Your withdrawal has been completed.\n\nReference: ${params.reference}\nAmount: ${params.amount} kobo\n\nView wallet: ${dashboardUrl}`,
      );
      return;
    }

    await this.emailService.sendPlainTextEmail(
      to,
      `Ghost: Withdrawal failed (${params.reference})`,
      `Your withdrawal could not be completed.\n\nReference: ${params.reference}\nAmount: ${params.amount} kobo\n${params.reason ? `Reason: ${params.reason}\n` : ''}\nFunds were returned to your available balance.\n\nView wallet: ${dashboardUrl}`,
    );
  }
}
