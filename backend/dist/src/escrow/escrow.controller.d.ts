import type { Request } from 'express';
import { RevealCredentialsResponseDto } from './dto/reveal-credentials-response.dto';
import { EscrowService } from './escrow.service';
export declare class EscrowController {
    private readonly escrowService;
    constructor(escrowService: EscrowService);
    revealCredentials(req: Request, orderId: string): Promise<RevealCredentialsResponseDto>;
    confirm(req: any, orderId: string): Promise<{
        success: boolean;
        message: string;
    }>;
    contactAdmin(req: any, orderId: string): Promise<{
        status: string;
    }>;
}
