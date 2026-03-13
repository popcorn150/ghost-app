import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { AdminApiKeyGuard } from '../admin-disputes/admin-api-key.guard';
import { AdminUsersService } from './admin-users.service';

@Public()
@Controller('admin/users')
@UseGuards(RateLimitGuard, AdminApiKeyGuard)
@RateLimit({ windowMs: 60_000, max: 20 })
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get()
  listUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const safePage = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const safeLimit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 200) : 50;
    const normalizedStatus = status?.toUpperCase() === 'DELETED' ? 'DELETED' : 'ALL';

    return this.adminUsersService.listUsers({
      page: safePage,
      limit: safeLimit,
      status: normalizedStatus,
    });
  }
}
