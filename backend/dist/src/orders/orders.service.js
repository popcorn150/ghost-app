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
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const email_service_1 = require("../notifications/email.service");
const prisma_service_1 = require("../prisma/prisma.service");
let OrdersService = class OrdersService {
    prisma;
    emailService;
    constructor(prisma, emailService) {
        this.prisma = prisma;
        this.emailService = emailService;
    }
    async initializePayment(buyerProfileId, accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.BadRequestException('Account not found');
        }
        if (account.status !== 'AVAILABLE') {
            throw new common_1.BadRequestException('Account not available');
        }
        if (account.ownerId === buyerProfileId) {
            throw new common_1.ForbiddenException('You cannot buy your own account');
        }
        const sellerProfile = await this.prisma.profile.findUnique({
            where: { id: account.ownerId },
        });
        if (!sellerProfile) {
            throw new common_1.BadRequestException('Seller profile not found');
        }
        const buyerProfile = await this.prisma.profile.findUnique({
            where: { id: buyerProfileId },
        });
        if (!buyerProfile) {
            throw new common_1.BadRequestException('Buyer profile not found');
        }
        const order = await this.prisma.order.create({
            data: {
                buyerProfileId,
                sellerProfileId: account.ownerId,
                accountId,
                amount: account.price,
                status: 'PENDING_PAYMENT',
            },
        });
        const reference = `ghost_${order.id}_${Date.now()}`;
        const initResponse = await this.callPaystackInitialize({
            email: buyerProfile.email,
            amount: order.amount,
            reference,
            metadata: {
                orderId: order.id,
                accountId,
            },
        });
        return {
            success: true,
            status: 'PENDING_PAYMENT',
            orderId: order.id,
            payment: {
                provider: 'PAYSTACK',
                reference,
                authorizationUrl: initResponse.data.authorization_url,
                accessCode: initResponse.data.access_code,
            },
        };
    }
    async handlePaystackWebhook(payload, signature, rawBody) {
        this.verifyPaystackSignature(payload, signature, rawBody);
        if (payload?.event !== 'charge.success') {
            return { received: true, ignored: true, reason: 'unsupported_event' };
        }
        const paymentData = payload?.data;
        if (!paymentData || paymentData.status !== 'success') {
            return { received: true, ignored: true, reason: 'payment_not_successful' };
        }
        const reference = paymentData.reference;
        const metadataOrderId = paymentData.metadata?.orderId;
        const orderId = metadataOrderId ?? this.extractOrderIdFromReference(reference);
        if (!orderId) {
            return { received: true, ignored: true, reason: 'missing_order_id' };
        }
        return this.prisma.$transaction(async (tx) => {
            const order = await tx.order.findUnique({
                where: { id: orderId },
                include: {
                    account: true,
                    buyerProfile: true,
                    sellerProfile: true,
                    escrow: true,
                },
            });
            if (!order) {
                return { received: true, ignored: true, reason: 'order_not_found' };
            }
            if (order.status === 'PAID' || order.status === 'COMPLETED') {
                return {
                    received: true,
                    processed: true,
                    alreadyProcessed: true,
                    orderId,
                };
            }
            if (order.status !== 'PENDING_PAYMENT') {
                return {
                    received: true,
                    ignored: true,
                    reason: `invalid_order_state_${order.status}`,
                    orderId,
                };
            }
            if (order.account.status !== 'AVAILABLE') {
                await tx.order.update({
                    where: { id: order.id },
                    data: { status: 'CANCELLED' },
                });
                return {
                    received: true,
                    ignored: true,
                    reason: 'account_unavailable',
                    orderId,
                };
            }
            await tx.order.update({
                where: { id: order.id },
                data: {
                    status: 'PAID',
                },
            });
            if (!order.escrow) {
                await tx.escrow.create({
                    data: {
                        orderId: order.id,
                        status: 'IN_ESCROW',
                        paymentReference: reference,
                    },
                });
            }
            await tx.account.update({
                where: { id: order.accountId },
                data: { status: 'IN_ESCROW' },
            });
            await this.emailService.sendSellerPurchaseEmail(order.sellerProfile.email, {
                listingTitle: order.account.title,
                orderId: order.id,
            });
            return {
                received: true,
                processed: true,
                orderId,
            };
        });
    }
    verifyPaystackSignature(payload, signature, rawBody) {
        const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
        if (!paystackSecret) {
            throw new common_1.UnauthorizedException('Payment webhook not configured');
        }
        if (!signature) {
            throw new common_1.UnauthorizedException('Missing Paystack signature');
        }
        const content = rawBody ?? Buffer.from(JSON.stringify(payload));
        const expectedSignature = (0, crypto_1.createHmac)('sha512', paystackSecret)
            .update(content)
            .digest('hex');
        const expectedBuffer = Buffer.from(expectedSignature, 'hex');
        const providedBuffer = Buffer.from(signature, 'hex');
        if (expectedBuffer.length !== providedBuffer.length ||
            !(0, crypto_1.timingSafeEqual)(expectedBuffer, providedBuffer)) {
            throw new common_1.UnauthorizedException('Invalid Paystack signature');
        }
    }
    async callPaystackInitialize(params) {
        const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
        if (!paystackSecret) {
            throw new common_1.BadRequestException('PAYSTACK_SECRET_KEY is missing');
        }
        const callbackUrl = process.env.PAYSTACK_CALLBACK_URL;
        const response = await fetch('https://api.paystack.co/transaction/initialize', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${paystackSecret}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: params.email,
                amount: params.amount,
                reference: params.reference,
                callback_url: callbackUrl,
                metadata: params.metadata,
            }),
        });
        if (!response.ok) {
            throw new common_1.BadRequestException('Failed to initialize payment');
        }
        const payload = (await response.json());
        if (!payload.status || !payload.data) {
            throw new common_1.BadRequestException(payload.message || 'Payment init failed');
        }
        return payload;
    }
    extractOrderIdFromReference(reference) {
        if (!reference)
            return null;
        const parts = reference.split('_');
        if (parts.length < 3 || parts[0] !== 'ghost') {
            return null;
        }
        return parts[1] ?? null;
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        email_service_1.EmailService])
], OrdersService);
//# sourceMappingURL=orders.service.js.map