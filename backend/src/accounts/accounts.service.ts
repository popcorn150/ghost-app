import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateAccountDto } from './dto/create-account.dto';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  create(profileId: string, dto: CreateAccountDto) {
    return this.prisma.account.create({
      data: {
        ...dto,
        ownerId: profileId,
      },
    });
  }

  async delete(profileId: string, accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account || account.ownerId !== profileId) {
      throw new ForbiddenException('Not allowed');
    }

    return this.prisma.account.delete({ where: { id: accountId } });
  }
}
