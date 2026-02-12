import { EmailService } from 'src/notifications/email.service';
import { PrismaService } from 'src/prisma/prisma.service';
export declare class EscrowScheduler {
    private readonly prisma;
    private readonly emailService;
    private readonly logger;
    constructor(prisma: PrismaService, emailService: EmailService);
    autoReleaseExpiredEscrows(): Promise<void>;
}
