import { PrismaService } from 'src/prisma/prisma.service';
export declare class ProfileService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findOrCreateFromSupabase(user: {
        id: string;
        email: string;
    }): Promise<{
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
    completeProfile(profileId: string, username: string): Promise<{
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
