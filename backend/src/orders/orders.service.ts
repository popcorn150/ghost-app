import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
import { EmailService } from "src/notifications/email.service";
import { PrismaService } from "src/prisma/prisma.service";


@Injectable()
export class OrdersService {
    constructor(
        private prisma: PrismaService,
        private emailService: EmailService,
    ) { }

    async createOrder(buyerProfileId: string, accountId: string) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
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

        const sellerProfile = await this.prisma.profile.findUnique({
            where: { id: account.ownerId },
        });

        if (!sellerProfile) {
            throw new BadRequestException('Seller profile not found');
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
                            status: 'IN_ESCROW',
                        },
                    },
                },
                include: {
                    escrow: true,
                },
            })

            await tx.account.update({
                where: { id: accountId },
                data: { status: 'IN_ESCROW' },
            });

            await this.emailService.sendSellerPurchaseEmail(
                sellerProfile.email,
                {
                    listingTitle: account.title,
                    orderId: order.id,
                },
            );

            return order;
        });
    };
}
