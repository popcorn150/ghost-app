import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';

@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get(':orderId')
  list(@Req() req: Request, @Param('orderId') orderId: string) {
    return this.messagesService.listMessages(req.profile!.id, orderId);
  }

  @Post(':orderId')
  send(
    @Req() req: Request,
    @Param('orderId') orderId: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messagesService.sendMessage(req.profile!.id, orderId, dto.content);
  }
}
