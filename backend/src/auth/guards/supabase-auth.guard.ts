import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ProfileService } from '../../profile/profile.service';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private supabase;

  constructor(
    private readonly profileService: ProfileService,
    private readonly reflector: Reflector,
  ) {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!,
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();

    // Hard bypass for payout setup helper endpoints. These must remain public
    // even if route metadata drifts or stale bundles hit legacy paths.
    const path = (req.path || req.url || '').split('?')[0];
    if (
      path === '/profile/payout-settings/banks' ||
      path === '/profile/payout-settings/bank' ||
      path === '/profile/payout-settings/resolve-account'
    ) {
      return true;
    }

    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      throw new ForbiddenException('Missing Authorization header');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new ForbiddenException('Missing Authorization format');
    }

    const { data, error } = await this.supabase.auth.getUser(token);

    if (error || !data.user) {
      throw new ForbiddenException('Invalid or expired token');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email,
    };

    const profile = await this.profileService.findOrCreateFromSupabase({
      id: req.user.id,
      email: req.user.email,
    });

    if (profile.status === 'SUSPENDED') {
      throw new ForbiddenException('Account suspended');
    }

    req.profile = profile;

    return true;
  }
}
