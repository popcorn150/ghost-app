import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { PayoutReadyGuard } from '../common/guards/payout-ready.guard';
import type { Request } from 'express';
import { CompleteProfileDto } from './dto/complete-profile.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { ResolvePayoutAccountDto } from './dto/resolve-payout-account.dto';
import { UpdatePayoutSettingsDto } from './dto/update-payout-settings.dto';
import { UpdateProfileSettingsDto } from './dto/update-profile-settings.dto';
import { ProfileService } from './profile.service';

@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  getMe(@Req() req: Request) {
    return this.profileService.getProfileWithAchievements(req.profile!.id);
  }

  @Post('complete')
  completeProfile(@Req() req: Request, @Body() dto: CompleteProfileDto) {
    return this.profileService.completeProfile(req.profile!.id, dto.username);
  }

  @Post('settings')
  updateSettings(@Req() req: Request, @Body() dto: UpdateProfileSettingsDto) {
    return this.profileService.updateProfileSettings(req.profile!.id, dto);
  }

  @Post('delete')
  deleteAccount(@Req() req: Request, @Body() dto: DeleteAccountDto) {
    return this.profileService.deleteAccount(req.profile!.id, dto.reason);
  }

  @Post('payout-settings')
  updatePayoutSettings(@Req() req: Request, @Body() dto: UpdatePayoutSettingsDto) {
    return this.profileService.updatePayoutSettings(req.profile!.id, dto);
  }

  @Public()
  @Get('payout-settings/banks')
  getPayoutBanks() {
    return this.profileService.getNigerianBanks();
  }

  // Backward-compatible alias for older frontend bundles that still call /bank.
  @Public()
  @Get('payout-settings/bank')
  getPayoutBankAlias() {
    return this.profileService.getNigerianBanks();
  }

  @Public()
  @Post('payout-settings/resolve-account')
  resolvePayoutAccount(@Body() dto: ResolvePayoutAccountDto) {
    return this.profileService.resolveNigerianAccount(dto.bankCode, dto.accountNumber);
  }

  @Get('payout-readiness')
  getPayoutReadiness(@Req() req: Request) {
    return this.profileService.getPayoutReadiness(req.profile!.id);
  }

  @UseGuards(PayoutReadyGuard)
  @Get('payout-readiness/preflight')
  payoutReadinessPreflight() {
    return { ok: true };
  }

  @Get('public/:username')
  getPublicProfile(@Param('username') username: string) {
    return this.profileService.getPublicProfileByUsername(username);
  }
}
