import { Controller, Get, Param } from '@nestjs/common';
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
  getAllListings() {
    return this.listingsService.getAllAvailable();
  }

  @Get(':id')
  getListing(@Param() params: ListingIdParamDto) {
    return this.listingsService.getOne(params.id);
  }
}
