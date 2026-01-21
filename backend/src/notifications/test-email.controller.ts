import { Controller, Post } from '@nestjs/common';
import { EmailService } from './email.service';

@Controller('test-email')
export class TestEmailController {
  constructor(private emailService: EmailService) {}

  @Post()
  async sendTestEmail() {
    await this.emailService.sendPlainTextEmail(
      'hungrymanchannel@gmail.com',
      'Ghost - Email system live',
      'If you received this, Resend is correctly wired into Ghost.',
    );

    return { success: true };
  }
}
