import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ProfileModule } from 'src/profile/profile.module';
import { EscrowService } from './escrow.service';
import { EscrowController } from './escrow.controller';

@Module({
  imports: [PrismaModule, ProfileModule],
  controllers: [EscrowController],
  providers: [EscrowService],
})
export class EscrowModule {}
