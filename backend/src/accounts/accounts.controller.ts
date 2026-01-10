import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Param,
  Post,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from 'src/auth/guards/supabase-auth.guard';
import { AccountsService } from './accounts.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Controller('accounts')
@UseGuards(SupabaseAuthGuard)
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  createAccount(@Req() req: Request, @Body() dto: CreateAccountDto) {
    if (!req.profile || req.profile.status !== 'ACTIVE') {
      throw new ForbiddenException('Complete your profile');
    }

    return this.accountsService.create(req.profile.id, dto);
  }

  @Patch(':id')
  update(
    @Req() req: Request,
    @Param('id') accountId: string,
    @Body() dto: UpdateAccountDto,
  ) {
    if (!req.profile) {
      throw new ForbiddenException('Profile not found');
    }
    return this.accountsService.update(req.profile.id, accountId, dto);
  }

  @Delete(':id')
  deleteAccount(@Req() req: Request, @Param('id') id: string) {
    if (!req.profile) {
      throw new ForbiddenException('Profile not found');
    }
    return this.accountsService.delete(req.profile.id, id);
  }
}
