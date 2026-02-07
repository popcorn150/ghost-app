import {
    ForbiddenException,
    Injectable,
    NotFoundException
} from "@nestjs/common";
import { PrismaService } from "src/prisma/prisma.service";

@Injectable()
export class CredentialRequestsService {
    constructor(private prisma: PrismaService) { }

    // Buyer requests additional credentials
    async requestAdditionalCredentials(
        buyerProfileId: string,
        orderId: string,
        message: string,
    ) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: {
                sellerProfile: true,
                buyerProfile: true,
            },
        });

        if (!order) throw new NotFoundException('Order not found');

        if (order.buyerProfileId !== buyerProfileId) {
            throw new ForbiddenException('Not your order');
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

    // Seller marks request as responded
    async markAsResponded(
        sellerProfileId: string,
        credentialRequestId: string,
    ) {
        const request = await this.prisma.credentialRequest.findUnique({
            where: { id: credentialRequestId },
        });

        if (!request) throw new NotFoundException('Request not found');

        if (request.sellerId !== sellerProfileId) {
            throw new ForbiddenException('Not your request');
        }

        return this.prisma.credentialRequest.update({
            where: { id: credentialRequestId },
            data: {
                status: 'RESPONDED',
            },
        });
    }
}