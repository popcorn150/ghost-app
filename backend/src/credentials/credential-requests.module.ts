import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CredentialRequestsController } from './credential-requests.controller';
import { CredentialRequestsService } from './credential-requests.service';

@Module({
  imports: [PrismaModule],
  controllers: [CredentialRequestsController],
  providers: [CredentialRequestsService],
})
export class CredentialRequestsModule {}
