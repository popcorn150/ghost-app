import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { AccountIdParamDto } from '../common/dto/id-param.dto';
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
    @Param() params: AccountIdParamDto,
    @Body() dto: UpdateAccountDto,
  ) {
    if (!req.profile || req.profile.status !== 'ACTIVE') {
      throw new ForbiddenException('Complete your profile');
    }
    return this.accountsService.update(req.profile.id, params.id, dto);
  }

  @Delete(':id')
  deleteAccount(@Req() req: Request, @Param() params: AccountIdParamDto) {
    if (!req.profile || req.profile.status !== 'ACTIVE') {
      throw new ForbiddenException('Complete your profile');
    }
    return this.accountsService.delete(req.profile.id, params.id);
  }
}
