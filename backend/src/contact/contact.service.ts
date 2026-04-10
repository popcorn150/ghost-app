import { Injectable } from '@nestjs/common';
import { EmailService } from '../notifications/email.service';
import { ContactFormDto } from './dto/contact-form.dto';

@Injectable()
export class ContactService {
  constructor(private readonly emailService: EmailService) {}

  async submitContactForm(dto: ContactFormDto) {
    await this.emailService.sendAdminContactFormEmail({
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      message: dto.message.trim(),
    });

    return { success: true };
  }
}

