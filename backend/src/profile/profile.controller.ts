import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { ProfileService } from './profile.service';

@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  getMe(@Req() req: Request) {
    return req.profile;
  }

  @Post('complete')
  @UseGuards(SupabaseAuthGuard)
  completeProfile(@Req() req: Request, @Body() dto: CompleteProfileDto) {
    return this.profileService.completeProfile(req.profile!.id, dto.username);
  }
}
