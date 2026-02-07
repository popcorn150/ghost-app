import { Body, Controller, Param, Post, Req, UseGuards } from "@nestjs/common";
import { SupabaseAuthGuard } from "src/auth/guards/supabase-auth.guard";
import { CredentialRequestsService } from "./credential-requests.service";

@Controller('credential-requests')
@UseGuards(SupabaseAuthGuard)
export class CredentialRequestsController {
    constructor(
        private readonly credentialRequestsService: CredentialRequestsService,
    ) { }

    // Buyer
    @Post(':orderId/request')
    request(
        @Req() req,
        @Param('orderId') orderId: string,
        @Body('message') message: string,
    ) {
        return this.credentialRequestsService.requestAdditionalCredentials(
            req.profile.id,
            orderId,
            message,
        );
    }

    // Seller
    @Post(':requestId/responded')
    markResponded(
        @Req() req,
        @Param('requestId') requestId: string,
    ) {
        return this.credentialRequestsService.markAsResponded(
            req.profile.id,
            requestId,
        );
    }
}