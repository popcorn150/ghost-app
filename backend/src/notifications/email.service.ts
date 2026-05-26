import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';
import { sellerPurchaseEmail } from './templates/seller-purchase';
import { buyerCredentialsAvailableEmail } from './templates/buyer-credentials-revealed';
import { buildFundsReleasedTemplate } from './templates/funds-released';
import { buildAdminDisputeTemplate } from './templates/admin-dispute-email';
import { buildSellerDisputeWarningTemplate } from './templates/seller-dispute-warning-email';
import { buildAdminDisputeResolutionTemplate } from './templates/admin-dispute-resolution-email';
import { buildBuyerAdminReviewTemplate } from './templates/buyer-admin-review';
import { buildAdminWithdrawalRequestTemplate } from './templates/admin-withdrawal-request';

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

  async sendBuyerCredentialsAvailableEmail(
    to: string,
    data: {
      listingTitle: string;
      orderId: string;
      expiryHours: number;
    },
  ) {
    try {
      const email = buyerCredentialsAvailableEmail(data);

      await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to,
        subject: email.subject,
        text: email.text,
      });
    } catch (error) {
      this.logger.error('Buyer credentials email failed', error);
    }
  }

  async sendTemplateEmail(
    to: string,
    template: { subject: string; text: string },
  ) {
    try {
      await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to,
        subject: template.subject,
        text: template.text,
      });
    } catch (error) {
      this.logger.error('Email send failed', error);
    }
  }

  async sendFundsReleasedEmail(payload: {
    buyerEmail: string;
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
    releasedBy: 'BUYER' | 'AUTO';
  }) {
    try {
      // Buyer email
      const buyerTemplate = buildFundsReleasedTemplate({
        listingTitle: payload.listingTitle,
        orderId: payload.orderId,
        recipient: 'BUYER',
        releasedBy: payload.releasedBy,
      });

      await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to: payload.buyerEmail,
        subject: buyerTemplate.subject,
        text: buyerTemplate.text,
      });

      // Seller email
      const sellerTemplate = buildFundsReleasedTemplate({
        listingTitle: payload.listingTitle,
        orderId: payload.orderId,
        recipient: 'SELLER',
        releasedBy: payload.releasedBy,
      });

      await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to: payload.sellerEmail,
        subject: sellerTemplate.subject,
        text: sellerTemplate.text,
      });

    } catch (error) {
      // 🔕 Never break escrow flow because email failed
      this.logger.error('Funds released email failed', error);
    }
  }

  async sendAdminDisputeEmail(params: {
    orderId: string;
    buyerEmail: string;
    sellerEmail: string;
    listingTitle: string;
  }) {
    const template = buildAdminDisputeTemplate(params);
    await this.sendTemplateEmail(process.env.ADMIN_EMAIL!, template);
  }

  async sendSellerDisputeWarningEmail(params: {
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
    deadlineHours?: number;
    conversationUrl?: string;
  }) {
    const template = buildSellerDisputeWarningTemplate(params);
    await this.sendTemplateEmail(params.sellerEmail, template);
  }

  async sendBuyerAdminReviewEmail(params: {
    buyerEmail: string;
    orderId: string;
    listingTitle: string;
    sellerResponseHours: number;
    reviewUrl?: string;
  }) {
    const template = buildBuyerAdminReviewTemplate(params);
    await this.sendTemplateEmail(params.buyerEmail, template);
  }


  async sendAdminWithdrawalRequestEmail(params: {
    username: string | null;
    email: string;
    amountKobo: number;
  }) {
    const template = buildAdminWithdrawalRequestTemplate(params);
    await this.sendTemplateEmail(process.env.ADMIN_EMAIL!, template);
  }

  async sendAdminContactFormEmail(params: {
    fullName: string;
    email: string;
    message: string;
  }) {
    const subject = `New Contact Form Message - ${params.fullName}`;
    const text = [
      'A new contact form message was submitted on GhostPlay.',
      '',
      `Full Name: ${params.fullName}`,
      `Email: ${params.email}`,
      '',
      'Message:',
      params.message,
    ].join('\n');

    await this.sendTemplateEmail(process.env.ADMIN_EMAIL!, { subject, text });
  }

  async sendAdminDisputeResolutionEmail(params: {
    buyerEmail: string;
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
    outcome: 'BUYER_REFUND' | 'SELLER_RELEASE';
    note?: string;
  }) {
    const buyerTemplate = buildAdminDisputeResolutionTemplate({
      recipient: 'BUYER',
      outcome: params.outcome,
      orderId: params.orderId,
      listingTitle: params.listingTitle,
      note: params.note,
    });

    const sellerTemplate = buildAdminDisputeResolutionTemplate({
      recipient: 'SELLER',
      outcome: params.outcome,
      orderId: params.orderId,
      listingTitle: params.listingTitle,
      note: params.note,
    });

    await this.sendTemplateEmail(params.buyerEmail, buyerTemplate);
    await this.sendTemplateEmail(params.sellerEmail, sellerTemplate);
  }

  async sendAdminTournamentPaymentEmail(params: {
    username: string | null;
    email: string;
    tournamentName: string;
    track: 'FREELANCE_GAMER' | 'GAMER_GUILD';
    amountKobo: number;
  }) {
    const subject = `Tournament payment received - ${params.tournamentName}`;
    const text = [
      'A tournament registration payment was completed.',
      '',
      `Username: ${params.username || 'N/A'}`,
      `Email: ${params.email}`,
      `Tournament: ${params.tournamentName}`,
      `Track: ${params.track}`,
      `Amount: ${params.amountKobo} kobo`,
    ].join('\n');

    await this.sendTemplateEmail(process.env.ADMIN_EMAIL!, { subject, text });
  }
}
