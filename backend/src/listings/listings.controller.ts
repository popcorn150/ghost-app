import { Controller, Get, Param } from '@nestjs/common';
import { ListingsService } from './listings.service';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  getAllListings() {
    return this.listingsService.getAllAvailable();
  }

  @Get(':id')
  getListing(@Param('id') id: string) {
    return this.listingsService.getOne(id);
  }
}
