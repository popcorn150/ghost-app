"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupabaseAuthGuard = void 0;
const common_1 = require("@nestjs/common");
const supabase_js_1 = require("@supabase/supabase-js");
const profile_service_1 = require("../../profile/profile.service");
let SupabaseAuthGuard = class SupabaseAuthGuard {
    profileService;
    supabase;
    constructor(profileService) {
        this.profileService = profileService;
        this.supabase = (0, supabase_js_1.createClient)(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
    }
    async canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const authHeader = req.headers['authorization'];
        if (!authHeader) {
            throw new common_1.ForbiddenException('Missing Authorization header');
        }
        const token = authHeader.split(' ')[1];
        if (!token) {
            throw new common_1.ForbiddenException('Missing Authorization format');
        }
        const { data, error } = await this.supabase.auth.getUser(token);
        if (error || !data.user) {
            throw new common_1.ForbiddenException('Invalid or expired token');
        }
        req.user = {
            id: data.user.id,
            email: data.user.email,
        };
        const profile = await this.profileService.findOrCreateFromSupabase({
            id: req.user.id,
            email: req.user.email,
        });
        if (profile.status === 'SUSPENDED') {
            throw new common_1.ForbiddenException('Account suspended');
        }
        req.profile = profile;
        return true;
    }
};
exports.SupabaseAuthGuard = SupabaseAuthGuard;
exports.SupabaseAuthGuard = SupabaseAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [profile_service_1.ProfileService])
], SupabaseAuthGuard);
//# sourceMappingURL=supabase-auth.guard.js.map