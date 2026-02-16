import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { OrderIdParamDto } from '../common/dto/id-param.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';

@Controller('messages')
@UseGuards(SupabaseAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get(':orderId')
  list(@Req() req: Request, @Param() params: OrderIdParamDto) {
    return this.messagesService.listMessages(req.profile!.id, params.id);
  }

  @Post(':orderId')
  send(
    @Req() req: Request,
    @Param() params: OrderIdParamDto,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messagesService.sendMessage(req.profile!.id, params.id, dto.content);
  }
}
