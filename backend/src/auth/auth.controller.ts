import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  @Get('me')
  me(@CurrentUser() user: any, @Req() req: Request) {
    return {
      id: req.profile?.id ?? user.id,
      email: user.email,
      profileStatus: req.profile?.status ?? null,
    };
  }
}
