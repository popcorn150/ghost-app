import { PrismaService } from 'src/prisma/prisma.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
export declare class AccountsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(profileId: string, dto: CreateAccountDto): import("@prisma/client").Prisma.Prisma__AccountClient<{
        id: string;
        status: import("@prisma/client").$Enums.AccountStatus;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        credentials: import("@prisma/client/runtime/library").JsonValue;
        screenshots: string[];
        ownerId: string;
    }, never, import("@prisma/client/runtime/library").DefaultArgs, import("@prisma/client").Prisma.PrismaClientOptions>;
    update(profileId: string, accountId: string, dto: UpdateAccountDto): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.AccountStatus;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        credentials: import("@prisma/client/runtime/library").JsonValue;
        screenshots: string[];
        ownerId: string;
    }>;
    delete(profileId: string, accountId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.AccountStatus;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        description: string;
        price: number;
        genre: string;
        credentials: import("@prisma/client/runtime/library").JsonValue;
        screenshots: string[];
        ownerId: string;
    }>;
}
