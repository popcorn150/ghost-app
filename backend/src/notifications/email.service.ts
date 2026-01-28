import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';
import { sellerPurchaseEmail } from './templates/seller-purchase';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private resend: Resend;

  constructor() {
    this.resend = new Resend(process.env.RESEND_API_KEY);
  }

  async sendPlainTextEmail(to: string, subject: string, text: string) {
    try {
      await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to,
        subject,
        text,
      });
    } catch (error) {
      // 🔕 Never break business logic because email failed
      this.logger.error('Email send failed', error);
    }
  }

  async sendSellerPurchaseEmail(
    to: string,
    params: { listingTitle: string; orderId: string },
  ) {
    const { subject, text } = sellerPurchaseEmail(params);

    await this.sendPlainTextEmail(to, subject, text);
  }
}
