import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AccountIdParamDto } from '../common/dto/id-param.dto';
import { AccountsService } from './accounts.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get('mine')
  getMine(@Req() req: Request) {
    if (!req.profile || req.profile.status !== 'ACTIVE') {
      throw new ForbiddenException('Complete your profile');
    }

    return this.accountsService.getMine(req.profile.id);
  }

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
