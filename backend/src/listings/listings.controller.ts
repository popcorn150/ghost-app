import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { ListingIdParamDto } from '../common/dto/id-param.dto';
import { ListingsService } from './listings.service';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Public()
  @Get('public/:id')
  getPublicListing(@Param() params: ListingIdParamDto) {
    return this.listingsService.getOne(params.id);
  }

  @Get()
  getAllListings(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('genre') genre?: string,
  ) {
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const safePage = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const safeLimit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 120) : 60;

    return this.listingsService.getAllAvailable({
      page: safePage,
      limit: safeLimit,
      search,
      genre,
    });
  }

  @Get(':id')
  getListing(@Param() params: ListingIdParamDto) {
    return this.listingsService.getOne(params.id);
  }
}
