import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from 'src/auth/guards/supabase-auth.guard';

@Controller('profile')
export class ProfileController {
  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  getMe(@Req() req: Request) {
    return {
      auth: req.user,
      profile: req.profile,
    };
  }
}
