import { EmailService } from 'src/notifications/email.service';
import { PrismaService } from 'src/prisma/prisma.service';
export declare class OrdersService {
    private prisma;
    private emailService;
    constructor(prisma: PrismaService, emailService: EmailService);
    initializePayment(buyerProfileId: string, accountId: string): Promise<{
        success: boolean;
        status: string;
        orderId: string;
        payment: {
            provider: string;
            reference: string;
            authorizationUrl: string;
            accessCode: string;
        };
    }>;
    handlePaystackWebhook(payload: any, signature?: string, rawBody?: Buffer): Promise<{
        received: boolean;
        processed: boolean;
        alreadyProcessed: boolean;
        orderId: string;
        ignored?: undefined;
        reason?: undefined;
    } | {
        received: boolean;
        ignored: boolean;
        reason: string;
        orderId: string;
        processed?: undefined;
        alreadyProcessed?: undefined;
    } | {
        received: boolean;
        processed: boolean;
        orderId: string;
        ignored?: undefined;
        reason?: undefined;
        alreadyProcessed?: undefined;
    } | {
        received: boolean;
        ignored: boolean;
        reason: string;
    }>;
    private verifyPaystackSignature;
    private callPaystackInitialize;
    private extractOrderIdFromReference;
}
