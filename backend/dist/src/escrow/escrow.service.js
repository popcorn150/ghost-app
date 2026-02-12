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
Object.defineProperty(exports, "__esModule", { value: true });
exports.EscrowService = void 0;
const common_1 = require("@nestjs/common");
const email_service_1 = require("../notifications/email.service");
const prisma_service_1 = require("../prisma/prisma.service");
const escrow_constants_1 = require("./escrow.constants");
let EscrowService = class EscrowService {
    prisma;
    emailService;
    constructor(prisma, emailService) {
        this.prisma = prisma;
        this.emailService = emailService;
    }
    async revealCredentials(orderId, sellerProfileId) {
        return this.prisma.$transaction(async (tx) => {
            const escrow = await tx.escrow.findUnique({
                where: { orderId },
                include: {
                    order: {
                        include: {
                            buyerProfile: true,
                            account: true,
                        },
                    },
                },
            });
            if (!escrow) {
                throw new common_1.NotFoundException('Escrow not found');
            }
            if (escrow.order.sellerProfileId !== sellerProfileId) {
                throw new common_1.ForbiddenException('Only seller can reveal credentials for this order');
            }
            if (escrow.status !== 'IN_ESCROW') {
                throw new common_1.BadRequestException('Escrow is not in a revealable state');
            }
            if (escrow.paused) {
                throw new common_1.BadRequestException('Escrow is paused under admin review');
            }
            if (escrow.credentialsRevealedAt || escrow.expiresAt) {
                throw new common_1.BadRequestException('Credentials already revealed');
            }
            const revealedAt = new Date();
            const expiresAt = (0, escrow_constants_1.computeEscrowExpiry)(revealedAt);
            await tx.escrow.update({
                where: { id: escrow.id },
                data: {
                    credentialsRevealedAt: revealedAt,
                    expiresAt,
                },
            });
            await this.emailService.sendBuyerCredentialsAvailableEmail(escrow.order.buyerProfile.email, {
                listingTitle: escrow.order.account.title,
                orderId: escrow.order.id,
                expiryHours: escrow_constants_1.ESCROW_EXPIRY_HOURS,
            });
            return {
                success: true,
                status: 'CREDENTIALS_REVEALED',
                message: 'Credentials revealed and escrow timer started',
                orderId: escrow.order.id,
                revealedAt,
                expiresAt,
            };
        });
    }
    async confirmOrder(orderId, buyerProfileId) {
        return this.prisma.$transaction(async (tx) => {
            const escrow = await tx.escrow.findUnique({
                where: { orderId },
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
            if (!escrow) {
                throw new common_1.NotFoundException('Escrow not found');
            }
            if (escrow.order.buyerProfileId !== buyerProfileId) {
                throw new common_1.ForbiddenException('Only buyer can confirm this order');
            }
            if (escrow.status !== 'IN_ESCROW') {
                throw new common_1.BadRequestException('Escrow is not in a confirmable state');
            }
            if (escrow.paused) {
                throw new common_1.BadRequestException('Escrow is paused under admin review');
            }
            if (!escrow.credentialsRevealedAt) {
                throw new common_1.BadRequestException('Seller must reveal credentials before confirmation');
            }
            await tx.escrow.update({
                where: { id: escrow.id },
                data: {
                    status: 'CONFIRMED',
                },
            });
            await tx.order.update({
                where: { id: escrow.orderId },
                data: {
                    status: 'COMPLETED',
                },
            });
            await tx.account.update({
                where: { id: escrow.order.accountId },
                data: {
                    status: 'SOLD',
                },
            });
            await this.emailService.sendFundsReleasedEmail({
                buyerEmail: escrow.order.buyerProfile.email,
                sellerEmail: escrow.order.sellerProfile.email,
                orderId: escrow.order.id,
                listingTitle: escrow.order.account.title,
                releasedBy: 'BUYER',
            });
            return {
                success: true,
                message: 'Escrow confirmed and funds released',
            };
        });
    }
    async contactAdmin(orderId, buyerProfileId) {
        return this.prisma.$transaction(async (tx) => {
            const escrow = await tx.escrow.findUnique({
                where: { orderId },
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
            if (!escrow) {
                throw new common_1.NotFoundException('Escrow not found');
            }
            if (escrow.order.buyerProfileId !== buyerProfileId) {
                throw new common_1.ForbiddenException('Only buyer can contact admin about this order');
            }
            if (escrow.paused) {
                throw new common_1.BadRequestException('Escrow already under admin review');
            }
            await tx.escrow.update({
                where: { id: escrow.id },
                data: {
                    paused: true,
                    pausedAt: new Date(),
                },
            });
            await this.emailService.sendAdminDisputeEmail({
                orderId: escrow.order.id,
                buyerEmail: escrow.order.buyerProfile.email,
                sellerEmail: escrow.order.sellerProfile.email,
                listingTitle: escrow.order.account.title,
            });
            await this.emailService.sendSellerDisputeWarningEmail({
                sellerEmail: escrow.order.sellerProfile.email,
                orderId: escrow.order.id,
                listingTitle: escrow.order.account.title,
            });
            await this.emailService.sendBuyerCredentialsAvailableEmail(escrow.order.buyerProfile.email, {
                listingTitle: escrow.order.account.title,
                orderId: escrow.order.id,
                expiryHours: escrow_constants_1.ESCROW_EXPIRY_HOURS,
            });
            return { status: 'ADMIN_CONTACTED' };
        });
    }
};
exports.EscrowService = EscrowService;
exports.EscrowService = EscrowService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        email_service_1.EmailService])
], EscrowService);
//# sourceMappingURL=escrow.service.js.map