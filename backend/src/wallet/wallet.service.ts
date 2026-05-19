import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { KorapayService } from '../payments/korapay.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileService } from '../profile/profile.service';
import { AdminListWithdrawalsQueryDto } from './dto/admin-list-withdrawals-query.dto';
import {
  AdminUpdateWithdrawalStatusDto,
  AdminWithdrawalStatusUpdate,
} from './dto/admin-update-withdrawal-status.dto';

const DEFAULT_PLATFORM_FEE_BPS = 2000;
const DEFAULT_MIN_WITHDRAWAL_KOBO = 50_000;
const DEFAULT_WITHDRAWAL_DELAY_MINUTES = 0;

type Tx = any;
type JsonObject = Record<string, unknown>;

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly profileService: ProfileService,
    private readonly emailService: EmailService,
    private readonly korapayService: KorapayService,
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
      withdrawalDelayMinutes: this.getWithdrawalDelayMinutes(),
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

  getWithdrawalDelayMinutes() {
    const raw = process.env.WALLET_WITHDRAWAL_DELAY_MINUTES;
    const parsed = Number(raw);

    if (!Number.isInteger(parsed) || parsed < 0) {
      return DEFAULT_WITHDRAWAL_DELAY_MINUTES;
    }

    return parsed;
  }

  private formatDurationMs(ms: number) {
    const clampedMs = Math.max(ms, 0);
    const totalMinutes = Math.ceil(clampedMs / 60_000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours <= 0) {
      return `${totalMinutes} minute${totalMinutes === 1 ? '' : 's'}`;
    }

    if (minutes === 0) {
      return `${hours} hour${hours === 1 ? '' : 's'}`;
    }

    return `${hours} hour${hours === 1 ? '' : 's'} ${minutes} minute${minutes === 1 ? '' : 's'}`;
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
        reference: params.reference,
        type: 'ESCROW_RELEASE_CREDIT',
      },
    });

    if (alreadyCredited) {
      return { netAmount: 0, platformFee: 0, skipped: true };
    }

    const feeBps = this.getPlatformFeeBps();
    const platformFee = Math.round((params.grossAmount * feeBps) / 10_000);
    const netAmount = params.grossAmount - platformFee;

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
        description: 'Escrow release credit',
        metadata: {
          profileId: params.sellerProfileId,
          orderId: params.orderId,
          grossAmount: params.grossAmount,
          platformFee,
          feeBps,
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
          description: 'Marketplace fee on escrow release',
          metadata: {
            profileId: params.sellerProfileId,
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
      throw new BadRequestException(`Minimum withdrawal amount is ₦${minAmountNaira}.`);
    }

    const { request, profile } = await this.prisma.$transaction(async (tx: any) => {
      const [wallet, profileDetails] = await Promise.all([
        this.getOrCreateWallet(profileId, tx),
        tx.profile.findUnique({
          where: { id: profileId },
          select: {
            payoutBankName: true,
            payoutBankCode: true,
            payoutAccountNumber: true,
            payoutAccountName: true,
            username: true,
            email: true,
          },
        }),
      ]);

      if (!profileDetails) {
        throw new NotFoundException('Profile not found');
      }

      if (
        !profileDetails.payoutBankName?.trim() ||
        !profileDetails.payoutAccountNumber?.trim() ||
        !profileDetails.payoutAccountName?.trim()
      ) {
        throw new BadRequestException(
          'Payout details are required before requesting a withdrawal.',
        );
      }

      const existingRequest = await tx.withdrawalRequest.findFirst({
        where: {
          profileId,
          status: { in: ['PENDING', 'PROCESSING'] },
        },
        select: { id: true, status: true },
      });
      if (existingRequest) {
        throw new BadRequestException(
          'You already have a withdrawal in progress. Please wait for it to complete.',
        );
      }

      const withdrawalDelayMinutes = this.getWithdrawalDelayMinutes();
      if (withdrawalDelayMinutes > 0) {
        const lastEscrowReleaseCredit = await tx.walletTransaction.findFirst({
          where: {
            walletId: wallet.id,
            type: 'ESCROW_RELEASE_CREDIT',
          },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        });

        if (lastEscrowReleaseCredit) {
          const unlockAt = new Date(
            lastEscrowReleaseCredit.createdAt.getTime() + withdrawalDelayMinutes * 60_000,
          );
          const now = new Date();

          if (now < unlockAt) {
            const remainingMs = unlockAt.getTime() - now.getTime();
            const waitFor = this.formatDurationMs(remainingMs);
            throw new BadRequestException(
              `Withdrawals are available ${withdrawalDelayMinutes} minute${withdrawalDelayMinutes === 1 ? '' : 's'} after a sale. Please wait ${waitFor}.`,
            );
          }
        }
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
          bankNameSnapshot: profileDetails.payoutBankName,
          bankCodeSnapshot: profileDetails.payoutBankCode || 'MANUAL',
          accountNumberSnapshot: profileDetails.payoutAccountNumber,
          accountNameSnapshot: profileDetails.payoutAccountName,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          action: 'WITHDRAWAL_REQUEST_CREATED',
          details: {
            withdrawalId: request.id,
            profileId,
            email: profileDetails.email,
            username: profileDetails.username ?? null,
            amountKobo: amount,
            reference,
            walletId: wallet.id,
            availableBalanceBefore: availableBefore,
            availableBalanceAfter: availableAfter,
            pendingBalanceAfter: pendingAfter,
          },
        },
      });

      return {
        request,
        profile: profileDetails,
      };
    });

    try {
      await this.emailService.sendAdminWithdrawalRequestEmail({
        username: profile.username ?? null,
        email: profile.email,
        amountKobo: amount,
      });
    } catch (error) {
      this.logger.error(
        'Failed to send admin withdrawal request email',
        error instanceof Error ? error.stack : String(error),
      );
    }

    return request;
  }

  async listMyWithdrawalRequests(profileId: string, limit = 20) {
    return this.withdrawalRequestDelegate.findMany({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
    });
  }

  async deleteWalletTransaction(profileId: string, transactionId: string) {
    const wallet = await this.getOrCreateWallet(profileId);

    const deleted = await this.prisma.walletTransaction.deleteMany({
      where: {
        id: transactionId,
        walletId: wallet.id,
      },
    });

    if (deleted.count === 0) {
      throw new NotFoundException('Wallet transaction not found');
    }

    return {
      deleted: true,
      id: transactionId,
    };
  }

  async clearWalletTransactionHistory(profileId: string) {
    const wallet = await this.getOrCreateWallet(profileId);

    const result = await this.prisma.walletTransaction.deleteMany({
      where: {
        walletId: wallet.id,
        type: {
          in: ['WITHDRAWAL_HOLD', 'WITHDRAWAL_RELEASE', 'WITHDRAWAL_FAILED_ROLLBACK'],
        },
      },
    });

    return {
      deletedCount: result.count,
      scope: 'withdrawal_only',
    };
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
      totalFeeEntries: aggregate._count._all,
      entries,
    };
  }

  async adminUpdateWithdrawalStatus(
    withdrawalId: string,
    dto: AdminUpdateWithdrawalStatusDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { id: withdrawalId },
        include: {
          wallet: true,
          profile: {
            select: {
              id: true,
              email: true,
              username: true,
            },
          },
        },
      });

      if (!request) {
        throw new NotFoundException('Withdrawal request not found');
      }

      if (!['PENDING', 'PROCESSING'].includes(request.status)) {
        throw new BadRequestException('Only pending/processing withdrawals can be updated');
      }

      if (dto.status === AdminWithdrawalStatusUpdate.PROCESSING) {
        if (request.status !== 'PENDING') {
          throw new BadRequestException('Only pending withdrawals can move to processing');
        }
        const updated = await tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'PROCESSING',
            processedAt: new Date(),
          },
        });

        await tx.adminAuditLog.create({
          data: {
            action: 'WITHDRAWAL_STATUS_UPDATED',
            details: {
              withdrawalId: request.id,
              profileId: request.profileId,
              status: 'PROCESSING',
              amountKobo: request.amount,
              reference: request.reference,
              receiptImageUrl: dto.receiptImageUrl ?? null,
              adminNote: dto.adminNote ?? null,
            },
          },
        });

        return updated;
      }

      if (dto.status === AdminWithdrawalStatusUpdate.SUCCEEDED) {
        if (request.amount > request.wallet.pendingBalance) {
          throw new BadRequestException('Invalid pending balance state for this withdrawal');
        }

        const availableBefore = request.wallet.availableBalance;
        const pendingBefore = request.wallet.pendingBalance;
        const pendingAfter = pendingBefore - request.amount;

        const updateWallet = tx.wallet.update({
          where: { id: request.walletId },
          data: {
            pendingBalance: pendingAfter,
          },
        });

        const updateRequest = tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'SUCCEEDED',
            processedAt: new Date(),
            failureReason: null,
          },
        });

        const ledgerEntry = tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: 'WITHDRAWAL_RELEASE',
            amount: request.amount,
            balanceBefore: pendingBefore,
            balanceAfter: pendingAfter,
            reference: request.reference,
            description: 'Withdrawal release',
            metadata: {
              withdrawalId: request.id,
            },
          },
        });

        await Promise.all([updateWallet, updateRequest, ledgerEntry]);

        await tx.adminAuditLog.create({
          data: {
            action: 'WITHDRAWAL_STATUS_UPDATED',
            details: {
              withdrawalId: request.id,
              profileId: request.profileId,
              status: 'SUCCEEDED',
              amountKobo: request.amount,
              reference: request.reference,
              receiptImageUrl: dto.receiptImageUrl ?? null,
              adminNote: dto.adminNote ?? null,
            },
          },
        });

        return {
          success: true,
          status: 'SUCCEEDED' as const,
          profileEmail: request.profile.email,
          profileUsername: request.profile.username ?? null,
          amountKobo: request.amount,
          reference: request.reference,
        };
      }

      if (dto.status === AdminWithdrawalStatusUpdate.FAILED) {
        if (!dto.failureReason?.trim()) {
          throw new BadRequestException('failureReason is required when status is FAILED');
        }
        if (request.amount > request.wallet.pendingBalance) {
          throw new BadRequestException('Invalid pending balance state for this withdrawal');
        }

        const availableBefore = request.wallet.availableBalance;
        const pendingBefore = request.wallet.pendingBalance;
        const availableAfter = availableBefore + request.amount;
        const pendingAfter = pendingBefore - request.amount;

        const updateWallet = tx.wallet.update({
          where: { id: request.walletId },
          data: {
            availableBalance: availableAfter,
            pendingBalance: pendingAfter,
          },
        });

        const updateRequest = tx.withdrawalRequest.update({
          where: { id: withdrawalId },
          data: {
            status: 'FAILED',
            processedAt: new Date(),
            failureReason: dto.failureReason.trim(),
          },
        });

        const ledgerEntry = tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: 'WITHDRAWAL_FAILED_ROLLBACK',
            amount: request.amount,
            balanceBefore: pendingBefore,
            balanceAfter: pendingAfter,
            reference: request.reference,
            description: 'Withdrawal failed rollback',
            metadata: {
              withdrawalId: request.id,
              availableBalanceBefore: availableBefore,
              availableBalanceAfter: availableAfter,
            },
          },
        });

        await Promise.all([updateWallet, updateRequest, ledgerEntry]);

        await tx.adminAuditLog.create({
          data: {
            action: 'WITHDRAWAL_STATUS_UPDATED',
            details: {
              withdrawalId: request.id,
              profileId: request.profileId,
              status: 'FAILED',
              amountKobo: request.amount,
              reference: request.reference,
              failureReason: dto.failureReason.trim(),
              receiptImageUrl: dto.receiptImageUrl ?? null,
              adminNote: dto.adminNote ?? null,
            },
          },
        });

        return {
          success: true,
          status: 'FAILED' as const,
          profileEmail: request.profile.email,
          profileUsername: request.profile.username ?? null,
          amountKobo: request.amount,
          reference: request.reference,
          failureReason: dto.failureReason.trim(),
        };
      }

      return { success: true };
    });

    const emailPayload = result as
      | {
          status?: string;
          profileEmail?: string;
          profileUsername?: string | null;
          amountKobo?: number;
          reference?: string;
          failureReason?: string;
        }
      | undefined;

    if (
      emailPayload?.status === 'SUCCEEDED' &&
      emailPayload.profileEmail &&
      typeof emailPayload.amountKobo === 'number' &&
      emailPayload.reference
    ) {
      await this.sendEmail(emailPayload.profileEmail, {
        subject: 'Withdrawal completed',
        text: [
          `Hi ${emailPayload.profileUsername ? `@${emailPayload.profileUsername}` : 'there'},`,
          '',
          `Your withdrawal of ${emailPayload.amountKobo} kobo from your Ghost wallet was marked as successful.`,
          `Reference: ${emailPayload.reference}`,
          dto.receiptImageUrl ? `Receipt: ${dto.receiptImageUrl}` : '',
          dto.adminNote ? `Note: ${dto.adminNote}` : '',
          '',
          `View wallet: ${this.appUrl('/dashboard')}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
    }

    if (
      emailPayload?.status === 'FAILED' &&
      emailPayload.profileEmail &&
      typeof emailPayload.amountKobo === 'number' &&
      emailPayload.reference
    ) {
      await this.sendEmail(emailPayload.profileEmail, {
        subject: 'Withdrawal update',
        text: [
          `Hi ${emailPayload.profileUsername ? `@${emailPayload.profileUsername}` : 'there'},`,
          '',
          `Your withdrawal of ${emailPayload.amountKobo} kobo from your Ghost wallet could not be completed.`,
          `Reference: ${emailPayload.reference}`,
          `Reason: ${emailPayload.failureReason || 'Not provided'}`,
          dto.receiptImageUrl ? `Receipt/Proof: ${dto.receiptImageUrl}` : '',
          dto.adminNote ? `Note: ${dto.adminNote}` : '',
          '',
          `Funds remain in your wallet. View wallet: ${this.appUrl('/dashboard')}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
    }

    return result;
  }


  async handleKorapayTransferWebhook(payload: unknown, signature?: string) {
    const webhook = payload as {
      event?: string;
      data?: {
        reference?: string;
        status?: string;
        reason?: string;
      };
    };

    this.korapayService.verifyWebhookSignature(webhook, signature);

    const event = webhook?.event;
    const reference = webhook?.data?.reference;

    if (!event || !reference) {
      return { received: true, ignored: true, reason: 'invalid_transfer_payload' };
    }

    if (event === 'transfer.success') {
      return this.finalizeWithdrawalSuccess(reference, payload);
    }

    if (event === 'transfer.failed') {
      const reason =
        (webhook?.data?.reason as string | undefined) ??
        (webhook?.data?.status as string | undefined) ??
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
        const verification = await this.korapayService.queryTransaction(item.reference);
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

  private toJsonValue(data: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue;
  }

  private async finalizeWithdrawalFailure(reference: string, reason: string, payload: any) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { reference },
        include: {
          wallet: true,
          profile: {
            select: {
              id: true,
              email: true,
              username: true,
            },
          },
        },
      });

      if (!request) {
        return { received: true, ignored: true, reason: 'withdrawal_not_found', reference };
      }

      if (request.status !== 'PROCESSING') {
        return { received: true, ignored: true, reason: 'withdrawal_not_processing', reference };
      }

      const moved = await tx.withdrawalRequest.updateMany({
        where: { id: request.id, status: 'PROCESSING' },
        data: {
          status: 'FAILED',
          failureReason: reason,
          processedAt: new Date(),
        },
      });

      if (moved.count === 0) {
        return { received: true, ignored: true, reason: 'withdrawal_not_processing', reference };
      }

      const existingRollback = await tx.walletTransaction.findFirst({
        where: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_FAILED_ROLLBACK',
          reference: request.reference,
        },
        select: { id: true },
      });

      if (existingRollback) {
        return { received: true, ignored: true, reason: 'withdrawal_already_failed', reference };
      }

      const availableBefore = request.wallet.availableBalance;
      const pendingBefore = request.wallet.pendingBalance;
      const availableAfter = availableBefore + request.amount;
      const pendingAfter = pendingBefore - request.amount;

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          availableBalance: availableAfter,
          pendingBalance: pendingAfter,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_FAILED_ROLLBACK',
          amount: request.amount,
          balanceBefore: pendingBefore,
          balanceAfter: pendingAfter,
          reference: request.reference,
          description: 'Withdrawal failed rollback',
          metadata: {
            withdrawalId: request.id,
            availableBalanceBefore: availableBefore,
            availableBalanceAfter: availableAfter,
            reason,
          },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          action: 'WITHDRAWAL_FAILED',
          details: {
            withdrawalId: request.id,
            profileId: request.profileId,
            email: request.profile.email,
            username: request.profile.username ?? null,
            amountKobo: request.amount,
            reference: request.reference,
            reason,
          },
        },
      });

      await this.sendWithdrawalFailedEmail({
        to: request.profile.email,
        amount: request.amount,
        reference: request.reference,
        reason,
      });

      return { received: true, processed: true };
    });
  }

  private async finalizeWithdrawalSuccess(reference: string, payload: any) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.withdrawalRequest.findUnique({
        where: { reference },
        include: {
          wallet: true,
          profile: {
            select: {
              id: true,
              email: true,
              username: true,
            },
          },
        },
      });

      if (!request) {
        return { received: true, ignored: true, reason: 'withdrawal_not_found', reference };
      }

      if (request.status !== 'PROCESSING') {
        return { received: true, ignored: true, reason: 'withdrawal_not_processing', reference };
      }

      const moved = await tx.withdrawalRequest.updateMany({
        where: { id: request.id, status: 'PROCESSING' },
        data: {
          status: 'SUCCEEDED',
          processedAt: new Date(),
          failureReason: null,
        },
      });

      if (moved.count === 0) {
        return { received: true, ignored: true, reason: 'withdrawal_not_processing', reference };
      }

      const existingRelease = await tx.walletTransaction.findFirst({
        where: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_RELEASE',
          reference: request.reference,
        },
        select: { id: true },
      });

      if (existingRelease) {
        return { received: true, ignored: true, reason: 'withdrawal_already_settled', reference };
      }

      const pendingBefore = request.wallet.pendingBalance;
      const pendingAfter = pendingBefore - request.amount;

      await tx.wallet.update({
        where: { id: request.walletId },
        data: {
          pendingBalance: pendingAfter,
        },
      });

      await tx.walletTransaction.create({
        data: {
          walletId: request.walletId,
          type: 'WITHDRAWAL_RELEASE',
          amount: request.amount,
          balanceBefore: pendingBefore,
          balanceAfter: pendingAfter,
          reference: request.reference,
          description: 'Withdrawal release',
          metadata: {
            withdrawalId: request.id,
          },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          action: 'WITHDRAWAL_SETTLED',
          details: {
            withdrawalId: request.id,
            profileId: request.profileId,
            email: request.profile.email,
            username: request.profile.username ?? null,
            amountKobo: request.amount,
            reference: request.reference,
          },
        },
      });

      await this.sendWithdrawalSucceededEmail({
        to: request.profile.email,
        amount: request.amount,
        reference: request.reference,
      });

      return { received: true, processed: true };
    });
  }

  private async sendWithdrawalSucceededEmail(params: {
    to: string;
    amount: number;
    reference: string;
  }) {
    const dashboardUrl = this.appUrl('/dashboard');

    await this.sendEmail(params.to, {
      subject: 'Withdrawal completed',
      text: `Your withdrawal has been completed.\n\nReference: ${params.reference}\nAmount: ${params.amount} kobo\n\nView wallet: ${dashboardUrl}`,
    });
  }

  private async sendWithdrawalFailedEmail(params: {
    to: string;
    amount: number;
    reference: string;
    reason?: string;
  }) {
    const dashboardUrl = this.appUrl('/dashboard');

    await this.sendEmail(params.to, {
      subject: 'Withdrawal failed',
      text: `Your withdrawal could not be completed.\n\nReference: ${params.reference}\nAmount: ${params.amount} kobo\n${params.reason ? `Reason: ${params.reason}\n` : ''}Funds were returned to your available balance.\n\nView wallet: ${dashboardUrl}`,
    });
  }

  private async sendEmail(to: string, payload: { subject: string; text: string }) {
    if (!process.env.RESEND_API_KEY) {
      this.logger.warn('Resend API key not configured. Skipping email.');
      return;
    }

    await this.emailService.sendPlainTextEmail(to, payload.subject, payload.text);
  }

  private appUrl(path: string) {
    const base = (process.env.FRONTEND_BASE_URL || 'https://www.ghostplay.store').replace(
      /\/+$/,
      '',
    );
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${base}${normalizedPath}`;
  }

}
