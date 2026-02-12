import { PrismaService } from "src/prisma/prisma.service";
export declare class CredentialRequestsService {
    private prisma;
    constructor(prisma: PrismaService);
    requestAdditionalCredentials(buyerProfileId: string, orderId: string, message: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.CredentialRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        orderId: string;
        buyerId: string;
        sellerId: string;
    }>;
    markAsResponded(sellerProfileId: string, credentialRequestId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.CredentialRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        orderId: string;
        buyerId: string;
        sellerId: string;
    }>;
}
