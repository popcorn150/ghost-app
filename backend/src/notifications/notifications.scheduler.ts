import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EmailService } from './email.service';
import { buildNewMessageNotificationEmail } from './templates/new-message-notification-email';
import { NotificationsService } from './notifications.service';

const UNREAD_EMAIL_DELAY_MINUTES = 10;

@Injectable()
export class NotificationsScheduler {
  private readonly logger = new Logger(NotificationsScheduler.name);

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
  ) {}

  @Cron('*/5 * * * *')
  async sendUnreadNotificationEmails() {
    try {
      const notifications = await this.notificationsService.listUnreadForEmailing(
        UNREAD_EMAIL_DELAY_MINUTES,
        100,
      );

      for (const notification of notifications) {
        const ctaUrl = this.notificationsService.buildAbsoluteLink(notification.link);

        await this.emailService.sendTemplateEmail(
          notification.profile.email,
          buildNewMessageNotificationEmail({
            title: notification.title,
            body: notification.body,
            ctaUrl,
          }),
        );

        await this.notificationsService.markEmailed(notification.id);
      }
    } catch (error) {
      this.logger.error('Notification email scheduler failed', error);
    }
  }
}
