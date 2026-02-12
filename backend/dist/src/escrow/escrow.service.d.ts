import { EmailService } from 'src/notifications/email.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { RevealCredentialsResponseDto } from './dto/reveal-credentials-response.dto';
export declare class EscrowService {
    private readonly prisma;
    private readonly emailService;
    constructor(prisma: PrismaService, emailService: EmailService);
    revealCredentials(orderId: string, sellerProfileId: string): Promise<RevealCredentialsResponseDto>;
    confirmOrder(orderId: string, buyerProfileId: string): Promise<{
        success: boolean;
        message: string;
    }>;
    contactAdmin(orderId: string, buyerProfileId: string): Promise<{
        status: string;
    }>;
}
