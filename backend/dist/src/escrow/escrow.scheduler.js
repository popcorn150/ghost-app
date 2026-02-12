"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var EscrowScheduler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EscrowScheduler = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const email_service_1 = require("../notifications/email.service");
const prisma_service_1 = require("../prisma/prisma.service");
let EscrowScheduler = EscrowScheduler_1 = class EscrowScheduler {
    prisma;
    emailService;
    logger = new common_1.Logger(EscrowScheduler_1.name);
    constructor(prisma, emailService) {
        this.prisma = prisma;
        this.emailService = emailService;
    }
    async autoReleaseExpiredEscrows() {
        try {
            const now = new Date();
            const expiredEscrows = await this.prisma.escrow.findMany({
                where: {
                    status: 'IN_ESCROW',
                    paused: false,
                    credentialsRevealedAt: { not: null },
                    expiresAt: { lte: now },
                },
                include: {
                    order: {
                        include: {
                            buyerProfile: true,
                            sellerProfile: true,
                            account: true,
                        },
                    },
                },
            });
            if (expiredEscrows.length === 0)
                return;
            for (const escrow of expiredEscrows) {
                await this.prisma.$transaction(async (tx) => {
                    const freshEscrow = await tx.escrow.findUnique({
                        where: { id: escrow.id },
                        include: {
                            order: {
                                include: {
                                    buyerProfile: true,
                                    sellerProfile: true,
                                    account: true,
                                },
                            },
                        },
                    });
                    if (!freshEscrow)
                        return;
                    if (freshEscrow.status !== 'IN_ESCROW')
                        return;
                    if (freshEscrow.paused)
                        return;
                    if (!freshEscrow.credentialsRevealedAt || !freshEscrow.expiresAt) {
                        return;
                    }
                    await tx.escrow.update({
                        where: { id: freshEscrow.id },
                        data: {
                            status: 'AUTO_RELEASED',
                        },
                    });
                    await tx.order.update({
                        where: { id: freshEscrow.orderId },
                        data: {
                            status: 'COMPLETED',
                        },
                    });
                    await tx.account.update({
                        where: { id: freshEscrow.order.accountId },
                        data: {
                            status: 'SOLD',
                        },
                    });
                    await this.emailService.sendFundsReleasedEmail({
                        buyerEmail: freshEscrow.order.buyerProfile.email,
                        sellerEmail: freshEscrow.order.sellerProfile.email,
                        orderId: freshEscrow.order.id,
                        listingTitle: freshEscrow.order.account.title,
                        releasedBy: 'AUTO',
                    });
                });
                this.logger.log(`Auto-released escrow ${escrow.id}`);
            }
        }
        catch (err) {
            this.logger.error('Escrow auto-release failed', err);
        }
    }
};
exports.EscrowScheduler = EscrowScheduler;
__decorate([
    (0, schedule_1.Cron)('*/5 * * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EscrowScheduler.prototype, "autoReleaseExpiredEscrows", null);
exports.EscrowScheduler = EscrowScheduler = EscrowScheduler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        email_service_1.EmailService])
], EscrowScheduler);
//# sourceMappingURL=escrow.scheduler.js.map