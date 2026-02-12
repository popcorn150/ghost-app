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
exports.CredentialRequestsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let CredentialRequestsService = class CredentialRequestsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async requestAdditionalCredentials(buyerProfileId, orderId, message) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: {
                sellerProfile: true,
                buyerProfile: true,
            },
        });
        if (!order)
            throw new common_1.NotFoundException('Order not found');
        if (order.buyerProfileId !== buyerProfileId) {
            throw new common_1.ForbiddenException('Not your order');
        }
        return this.prisma.$transaction(async (tx) => {
            const credentialRequest = await tx.credentialRequest.create({
                data: {
                    orderId,
                    buyerId: order.buyerProfileId,
                    sellerId: order.sellerProfileId,
                    status: 'PENDING',
                },
            });
            await tx.message.create({
                data: {
                    orderId,
                    senderId: order.buyerProfileId,
                    receiverId: order.sellerProfileId,
                    type: 'CREDENTIAL_REQUEST',
                    content: message,
                    credentialRequestId: credentialRequest.id,
                },
            });
            return credentialRequest;
        });
    }
    async markAsResponded(sellerProfileId, credentialRequestId) {
        const request = await this.prisma.credentialRequest.findUnique({
            where: { id: credentialRequestId },
        });
        if (!request)
            throw new common_1.NotFoundException('Request not found');
        if (request.sellerId !== sellerProfileId) {
            throw new common_1.ForbiddenException('Not your request');
        }
        return this.prisma.credentialRequest.update({
            where: { id: credentialRequestId },
            data: {
                status: 'RESPONDED',
            },
        });
    }
};
exports.CredentialRequestsService = CredentialRequestsService;
exports.CredentialRequestsService = CredentialRequestsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CredentialRequestsService);
//# sourceMappingURL=credential-requests.service.js.map