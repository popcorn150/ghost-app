import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'ghost-api',
      renderServiceId: process.env.RENDER_SERVICE_ID ?? null,
      release: process.env.RELEASE_VERSION ?? null,
      timestamp: new Date().toISOString(),
    };
  }
}
