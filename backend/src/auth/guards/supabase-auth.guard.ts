import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { ProfileService } from 'src/profile/profile.service';

declare global {
  namespace Express {
    interface Request {
      profile?: any;
    }
  }
}

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly profileService: ProfileService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();

    if (!req.user) {
      return false;
    }

    const profile = await this.profileService.findOrCreateFromSupabase({
      id: (req.user as any).id,
      email: (req.user as any).email,
    });

    req.profile = profile;

    return true;
  }
}
