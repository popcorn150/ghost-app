import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DisputeStatus, Prisma } from '@prisma/client';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { AchievementsService } from '../achievements/achievements.service';
import { ListAdminAuditLogsQueryDto } from './dto/list-admin-audit-logs-query.dto';
import {
  AdminDisputeResolution,
  ResolveDisputeDto,
} from './dto/resolve-dispute.dto';

@Injectable()
export class AdminDisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly walletService: WalletService,
    private readonly achievementsService: AchievementsService,
  ) {}

  private async createAuditLog(
    tx: unknown,
    data: Prisma.AdminAuditLogUncheckedCreateInput,
  ) {
    const delegate = (
      tx as {
        adminAuditLog: {
          create(args: { data: Prisma.AdminAuditLogUncheckedCreateInput }): Promise<unknown>;
        };
      }
    ).adminAuditLog;
    await delegate.create({ data });
  }

  async listDisputes(status?: DisputeStatus) {
    return this.prisma.dispute.findMany({
      where: status ? { status } : undefined,
      include: {
        order: {
          include: {
            account: true,
            buyerProfile: true,
            sellerProfile: true,
          },
        },
        escrow: true,
        openedBy: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listAuditLogs(query: ListAdminAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.AdminAuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.disputeId ? { disputeId: query.disputeId } : {}),
      ...(query.orderId ? { orderId: query.orderId } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.adminAuditLog.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async openDispute(orderId: string, openedByProfileId?: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { escrow: true, buyerProfile: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (!order.escrow) {
        throw new BadRequestException('Escrow not found for this order');
      }

      const existing = await tx.dispute.findFirst({
        where: {
          orderId,
          status: {
            in: ['OPEN', 'SELLER_WARNED'],
          },
        },
      });

      if (existing) {
        return {
          status: 'ALREADY_OPEN',
          disputeId: existing.id,
          orderId,
        };
      }

      const openerId = openedByProfileId ?? order.buyerProfileId;

      const opener = await tx.profile.findUnique({
        where: { id: openerId },
      });

      if (!opener) {
        throw new NotFoundException('Opened-by profile not found');
      }

      const dispute = await tx.dispute.create({
        data: {
          orderId: order.id,
          escrowId: order.escrow.id,
          openedById: openerId,
          reason,
          status: 'OPEN',
        },
      });

      await tx.escrow.update({
        where: { id: order.escrow.id },
        data: {
          paused: true,
          pausedAt: new Date(),
          status: 'FROZEN',
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: 'DISPUTED' },
      });

      await this.createAuditLog(tx, {
        action: 'DISPUTE_OPENED',
        disputeId: dispute.id,
        orderId: order.id,
        details: {
          openedByProfileId: openerId,
          reason: reason ?? null,
        },
      });

      return {
        status: 'OPEN',
        disputeId: dispute.id,
        orderId: order.id,
      };
    });
  }

  async freezeDispute(disputeId: string) {
    return this.prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.findUnique({
        where: { id: disputeId },
      });

      if (!dispute) {
        throw new NotFoundException('Dispute not found');
      }

      await tx.escrow.update({
        where: { id: dispute.escrowId },
        data: {
          status: 'FROZEN',
          paused: true,
          pausedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: dispute.orderId },
        data: { status: 'DISPUTED' },
      });

      await this.createAuditLog(tx, {
        action: 'DISPUTE_FROZEN',
        disputeId,
        orderId: dispute.orderId,
      });

      return {
        success: true,
        status: 'FROZEN',
        disputeId,
      };
    });
  }

  async unfreezeDispute(disputeId: string) {
    return this.prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.findUnique({
        where: { id: disputeId },
      });

      if (!dispute) {
        throw new NotFoundException('Dispute not found');
      }

      await tx.escrow.update({
        where: { id: dispute.escrowId },
        data: {
          status: 'IN_ESCROW',
          paused: false,
          pausedAt: null,
        },
      });

      await tx.order.update({
        where: { id: dispute.orderId },
        data: { status: 'PAID' },
      });

      await this.createAuditLog(tx, {
        action: 'DISPUTE_UNFROZEN',
        disputeId,
        orderId: dispute.orderId,
      });

      return {
        success: true,
        status: 'UNFROZEN',
        disputeId,
      };
    });
  }

  async resolveDispute(disputeId: string, dto: ResolveDisputeDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.findUnique({
        where: { id: disputeId },
        include: {
          order: {
            include: {
              account: true,
              buyerProfile: true,
              sellerProfile: true,
            },
          },
          escrow: true,
        },
      });

      if (!dispute) {
        throw new NotFoundException('Dispute not found');
      }

      if (
        dispute.status === 'RESOLVED_BUYER_REFUND' ||
        dispute.status === 'RESOLVED_SELLER_RELEASE' ||
        dispute.status === 'CLOSED'
      ) {
        throw new BadRequestException('Dispute already resolved');
      }

      if (dto.outcome === AdminDisputeResolution.BUYER_REFUND) {
        await tx.escrow.update({
          where: { id: dispute.escrowId },
          data: {
            status: 'FROZEN',
            paused: false,
            pausedAt: null,
          },
        });

        await tx.order.update({
          where: { id: dispute.orderId },
          data: { status: 'CANCELLED' },
        });

        await tx.account.update({
          where: { id: dispute.order.accountId },
          data: { status: 'AVAILABLE' },
        });

        await tx.dispute.update({
          where: { id: dispute.id },
          data: {
            status: 'RESOLVED_BUYER_REFUND',
            reason: dto.note ?? dispute.reason,
          },
        });

        await tx.profile.update({
          where: { id: dispute.order.sellerProfileId },
          data: {
            disputeCount: { increment: 1 },
            riskLevel: 'RED',
          },
        });

        await this.createAuditLog(tx, {
          action: 'DISPUTE_RESOLVED_BUYER_REFUND',
          disputeId: dispute.id,
          orderId: dispute.order.id,
          details: {
            note: dto.note ?? null,
            sellerRiskLevel: 'RED',
          },
        });

        return {
          success: true,
          disputeId,
          outcome: dto.outcome,
          orderId: dispute.order.id,
          listingTitle: dispute.order.account.title,
          buyerEmail: dispute.order.buyerProfile.email,
          sellerEmail: dispute.order.sellerProfile.email,
        };
      }

      await tx.escrow.update({
        where: { id: dispute.escrowId },
        data: {
          status: 'CONFIRMED',
          paused: false,
          pausedAt: null,
        },
      });

      await tx.order.update({
        where: { id: dispute.orderId },
        data: { status: 'COMPLETED' },
      });

      await tx.account.update({
        where: { id: dispute.order.accountId },
        data: { status: 'SOLD' },
      });

      await this.walletService.creditSellerFromEscrowRelease({
        sellerProfileId: dispute.order.sellerProfileId,
        orderId: dispute.order.id,
        grossAmount: dispute.order.amount,
        reference: `escrow:${dispute.order.id}:admin_seller_release`,
        source: 'ADMIN_SELLER_RELEASE',
        tx,
      });

      await this.achievementsService.recordOrderCompleted(
        {
          buyerProfileId: dispute.order.buyerProfileId,
          sellerProfileId: dispute.order.sellerProfileId,
          amount: dispute.order.amount,
          orderCreatedAt: dispute.order.createdAt,
          accountCreatedAt: dispute.order.account.createdAt,
        },
        tx,
      );

      await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          status: 'RESOLVED_SELLER_RELEASE',
          reason: dto.note ?? dispute.reason,
        },
      });

      await this.createAuditLog(tx, {
        action: 'DISPUTE_RESOLVED_SELLER_RELEASE',
        disputeId: dispute.id,
        orderId: dispute.order.id,
        details: {
          note: dto.note ?? null,
        },
      });

      return {
        success: true,
        disputeId,
        outcome: dto.outcome,
        orderId: dispute.order.id,
        listingTitle: dispute.order.account.title,
        buyerEmail: dispute.order.buyerProfile.email,
        sellerEmail: dispute.order.sellerProfile.email,
      };
    });

    await this.emailService.sendAdminDisputeResolutionEmail({
      buyerEmail: result.buyerEmail,
      sellerEmail: result.sellerEmail,
      orderId: result.orderId,
      listingTitle: result.listingTitle,
      outcome: result.outcome,
      note: dto.note,
    });

    return {
      success: true,
      disputeId: result.disputeId,
      outcome: result.outcome,
    };
  }
}
