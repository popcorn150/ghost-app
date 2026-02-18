import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  RATE_LIMIT_KEY,
  RateLimitConfig,
} from '../decorators/rate-limit.decorator';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private static readonly store = new Map<string, number[]>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const config = this.reflector.getAllAndOverride<RateLimitConfig>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!config) {
      return true;
    }

    const req = context.switchToHttp().getRequest();
    const routeKey = `${req.method}:${req.route?.path ?? req.path}`;
    const clientKey = this.getClientKey(req);
    const key = `${routeKey}:${clientKey}`;

    const now = Date.now();
    const cutoff = now - config.windowMs;

    const existing = RateLimitGuard.store.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= config.max) {
      throw new HttpException('Rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }

    recent.push(now);
    RateLimitGuard.store.set(key, recent);

    return true;
  }

  private getClientKey(req: any) {
    const forwardedFor = req.headers['x-forwarded-for'];
    if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
      return forwardedFor.split(',')[0].trim();
    }

    return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
  }
}
