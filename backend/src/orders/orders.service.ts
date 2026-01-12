import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
import { PrismaService } from "src/prisma/prisma.service";

@Injectable()
export class OrdersService {
    constructor(private prisma: PrismaService) {}

    async createOrder(buyerProfileId: string, accountId: string) {
        const account = await this.prisma.account.findUnique({
            where: {id: accountId},
        })

        if (!account) {
            throw new BadRequestException('Account not found')
        }

        if (account.status !== 'AVAILABLE') {
            throw new BadRequestException('Account not available')
        }

        if (account.ownerId === buyerProfileId) {
            throw new ForbiddenException('You cannot buy your own account')
        }

        return this.prisma.$transaction(async (tx) => {
            const order = await tx.order.create({
                data: {
                    buyerProfileId,
                    sellerProfileId: account.ownerId,
                    accountId,
                    amount: account.price,
                    status: 'PAID', // simulated payment (for now - test)
                    escrow: {
                        create: {
                            status: 'FUNDS_HELD',
                        },
                    },
                },
                include: {
                    escrow: true,
                },
            })

            await tx.account.update({
                where: {id: accountId},
                data: {status: 'IN_ESCROW'},
            })

            return order
        })
    } 
}