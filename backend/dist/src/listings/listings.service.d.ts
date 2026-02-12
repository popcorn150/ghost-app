import { PrismaService } from 'src/prisma/prisma.service';
export declare class ListingsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getAllAvailable(): Promise<{
        id: string;
        createdAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        screenshots: string[];
        owner: {
            username: string | null;
        };
    }[]>;
    getOne(id: string): Promise<{
        id: string;
        createdAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        screenshots: string[];
        owner: {
            username: string | null;
        };
    }>;
}
