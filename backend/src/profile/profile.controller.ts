import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { ResolvePayoutAccountDto } from './dto/resolve-payout-account.dto';
import { UpdatePayoutSettingsDto } from './dto/update-payout-settings.dto';
import { UpdateProfileSettingsDto } from './dto/update-profile-settings.dto';
import { ProfileService } from './profile.service';

@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  getMe(@Req() req: Request) {
    return req.profile;
  }

  @Post('complete')
  completeProfile(@Req() req: Request, @Body() dto: CompleteProfileDto) {
    return this.profileService.completeProfile(req.profile!.id, dto.username);
  }

  @Post('settings')
  updateSettings(@Req() req: Request, @Body() dto: UpdateProfileSettingsDto) {
    return this.profileService.updateProfileSettings(req.profile!.id, dto);
  }

  @Post('payout-settings')
  updatePayoutSettings(@Req() req: Request, @Body() dto: UpdatePayoutSettingsDto) {
    return this.profileService.updatePayoutSettings(req.profile!.id, dto);
  }

  @Get('payout-settings/banks')
  getPayoutBanks() {
    return this.profileService.getNigerianBanks();
  }

  @Post('payout-settings/resolve-account')
  resolvePayoutAccount(@Body() dto: ResolvePayoutAccountDto) {
    return this.profileService.resolveNigerianAccount(dto.bankCode, dto.accountNumber);
  }

  @Get('public/:username')
  getPublicProfile(@Param('username') username: string) {
    return this.profileService.getPublicProfileByUsername(username);
  }
}
