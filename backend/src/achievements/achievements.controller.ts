import { Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AchievementsService } from './achievements.service';

@Controller('achievements')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get('me')
  async getMine(@Req() req: Request) {
    return this.achievementsService.getForProfile(req.profile!.id);
  }

  @Get('public/:username')
  async getPublic(@Param('username') username: string) {
    return this.achievementsService.getForUsername(username);
  }

  @Post(':key/claim')
  async claim(@Req() req: Request, @Param('key') key: string) {
    return this.achievementsService.claim(req.profile!.id, key);
  }
}
