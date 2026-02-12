import { CanActivate, ExecutionContext } from '@nestjs/common';
import { ProfileService } from 'src/profile/profile.service';
export declare class SupabaseAuthGuard implements CanActivate {
    private readonly profileService;
    private supabase;
    constructor(profileService: ProfileService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
