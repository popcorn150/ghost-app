import { Module } from '@nestjs/common';
import { EscrowModule } from '../escrow/escrow.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CredentialRequestsController } from './credential-requests.controller';
import { CredentialRequestsService } from './credential-requests.service';

@Module({
  imports: [PrismaModule, EscrowModule],
  controllers: [CredentialRequestsController],
  providers: [CredentialRequestsService],
})
export class CredentialRequestsModule {}
