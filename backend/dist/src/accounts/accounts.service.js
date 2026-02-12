"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const EDIT_WINDOW_MINUTES = 30;
let AccountsService = class AccountsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    create(profileId, dto) {
        return this.prisma.account.create({
            data: {
                ...dto,
                ownerId: profileId,
            },
        });
    }
    async update(profileId, accountId, dto) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        if (account.ownerId !== profileId) {
            throw new common_1.ForbiddenException('You do not own this account');
        }
        const createdAt = new Date(account.createdAt);
        const now = new Date();
        const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);
        if (diffMinutes > EDIT_WINDOW_MINUTES) {
            throw new common_1.ForbiddenException('You can no longer edit this account');
        }
        return this.prisma.account.update({
            where: { id: accountId },
            data: dto,
        });
    }
    async delete(profileId, accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account || account.ownerId !== profileId) {
            throw new common_1.ForbiddenException('Not allowed');
        }
        return this.prisma.account.delete({ where: { id: accountId } });
    }
};
exports.AccountsService = AccountsService;
exports.AccountsService = AccountsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AccountsService);
//# sourceMappingURL=accounts.service.js.map