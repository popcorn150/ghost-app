import type { Request } from 'express';
import { AccountsService } from './accounts.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
export declare class AccountsController {
    private readonly accountsService;
    constructor(accountsService: AccountsService);
    createAccount(req: Request, dto: CreateAccountDto): import("@prisma/client").Prisma.Prisma__AccountClient<{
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
    update(req: Request, accountId: string, dto: UpdateAccountDto): Promise<{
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
    deleteAccount(req: Request, id: string): Promise<{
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
