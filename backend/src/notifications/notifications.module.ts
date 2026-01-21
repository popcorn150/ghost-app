import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { TestEmailController } from './test-email.controller';

@Module({
  providers: [EmailService],
  controllers: [TestEmailController],
  exports: [EmailService],
})
export class NotificationsModule {}