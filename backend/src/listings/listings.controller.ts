import { Controller, Get, Param } from '@nestjs/common';
import { ListingIdParamDto } from '../common/dto/id-param.dto';
import { ListingsService } from './listings.service';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  getAllListings() {
    return this.listingsService.getAllAvailable();
  }

  @Get(':id')
  getListing(@Param() params: ListingIdParamDto) {
    return this.listingsService.getOne(params.id);
  }
}
