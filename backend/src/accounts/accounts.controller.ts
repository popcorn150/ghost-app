import { Body, Controller, Delete, ForbiddenException, Param, Post, Req, UseGuards } from "@nestjs/common";
import { SupabaseAuthGuard } from "src/auth/guards/supabase-auth.guard";
import { AccountsService } from "./accounts.service";
import { CreateAccountDto } from "./dto/create-account.dto";

@Controller('accounts')
@UseGuards(SupabaseAuthGuard)
export class AccountsController {
    constructor(private readonly accountsService: AccountsService) {}

    @Post()
    createAccount(@Req() req: Request, @Body() dto: CreateAccountDto) {
        if (req.profile.status !== 'ACTIVE') {
            throw new ForbiddenException('Complete your profile')
        }

        return this.accountsService.create(req.profile.id, dto)
    }

    @Delete(':id')
    deleteAccount(@Req() req: Request, @Param('id') id: string) {
        return this.accountsService.delete(req.profile.id, id)
    }
}