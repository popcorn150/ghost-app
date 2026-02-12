import type { Request } from 'express';
import { ProfileService } from './profile.service';
export declare class ProfileController {
    private readonly profileService;
    constructor(profileService: ProfileService);
    getMe(req: Request): {
        id: string;
        supabaseId: string;
        email: string;
        username: string | null;
        status: import("@prisma/client").ProfileStatus;
    } | undefined;
    completeProfile(req: Request, username: string): Promise<{
        id: string;
        supabaseId: string;
        username: string | null;
        email: string;
        status: import("@prisma/client").$Enums.ProfileStatus;
        riskLevel: import("@prisma/client").$Enums.SellerRiskLevel;
        disputeCount: number;
        createdAt: Date;
        updatedAt: Date;
    }>;
}
