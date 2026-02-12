import { CredentialRequestsService } from "./credential-requests.service";
export declare class CredentialRequestsController {
    private readonly credentialRequestsService;
    constructor(credentialRequestsService: CredentialRequestsService);
    request(req: any, orderId: string, message: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.CredentialRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        orderId: string;
        buyerId: string;
        sellerId: string;
    }>;
    markResponded(req: any, requestId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.CredentialRequestStatus;
        createdAt: Date;
        updatedAt: Date;
        orderId: string;
        buyerId: string;
        sellerId: string;
    }>;
}
