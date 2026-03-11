import { Controller, Get, NotFoundException, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AchievementsService } from './achievements.service';
import { isAchievementsEnabled } from '../common/feature-flags';

@Controller('achievements')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  private ensureEnabled() {
    if (!isAchievementsEnabled()) {
      throw new NotFoundException('Not found');
    }
  }

  @Get('me')
  async getMine(@Req() req: Request) {
    this.ensureEnabled();
    return this.achievementsService.getForProfile(req.profile!.id);
  }

  @Get('public/:username')
  async getPublic(@Param('username') username: string) {
    this.ensureEnabled();
    return this.achievementsService.getForUsername(username);
  }

  @Post(':key/claim')
  async claim(@Req() req: Request, @Param('key') key: string) {
    this.ensureEnabled();
    return this.achievementsService.claim(req.profile!.id, key);
  }
}
