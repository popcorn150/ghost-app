import { Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@Req() req: Request, @Query() query: ListNotificationsQueryDto) {
    return this.notificationsService.listForProfile(req.profile!.id, query);
  }

  @Get('unread-count')
  unreadCount(@Req() req: Request) {
    return this.notificationsService.unreadCount(req.profile!.id);
  }

  @Post(':id/read')
  markRead(@Req() req: Request, @Param('id') id: string) {
    return this.notificationsService.markRead(req.profile!.id, id);
  }

  @Post('read-all')
  markAllRead(@Req() req: Request) {
    return this.notificationsService.markAllRead(req.profile!.id);
  }
}
