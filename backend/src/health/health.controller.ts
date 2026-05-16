import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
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
