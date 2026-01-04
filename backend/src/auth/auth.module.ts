import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { ProfileModule } from "src/profile/profile.module";
import { SupabaseAuthGuard } from "./guards/supabase-auth.guard";

@Module({
    imports: [ProfileModule],
    providers: [SupabaseAuthGuard],
    controllers: [AuthController],
})
export class AuthModule {}