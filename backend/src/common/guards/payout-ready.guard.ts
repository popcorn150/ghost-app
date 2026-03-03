import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ProfileService } from '../../profile/profile.service';

@Injectable()
export class PayoutReadyGuard implements CanActivate {
  constructor(private readonly profileService: ProfileService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    await this.profileService.assertPayoutReady(req.profile!.id);
    return true;
  }
}
