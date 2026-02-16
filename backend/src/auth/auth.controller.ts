import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  @UseGuards(SupabaseAuthGuard)
  @Get('me')
  me(@CurrentUser() user: any, @Req() req: Request) {
    return {
      id: req.profile?.id ?? user.id,
      email: user.email,
      profileStatus: req.profile?.status ?? null,
    };
  }
}
