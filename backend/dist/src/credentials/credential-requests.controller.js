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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CredentialRequestsController = void 0;
const common_1 = require("@nestjs/common");
const supabase_auth_guard_1 = require("../auth/guards/supabase-auth.guard");
const credential_requests_service_1 = require("./credential-requests.service");
let CredentialRequestsController = class CredentialRequestsController {
    credentialRequestsService;
    constructor(credentialRequestsService) {
        this.credentialRequestsService = credentialRequestsService;
    }
    request(req, orderId, message) {
        return this.credentialRequestsService.requestAdditionalCredentials(req.profile.id, orderId, message);
    }
    markResponded(req, requestId) {
        return this.credentialRequestsService.markAsResponded(req.profile.id, requestId);
    }
};
exports.CredentialRequestsController = CredentialRequestsController;
__decorate([
    (0, common_1.Post)(':orderId/request'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('orderId')),
    __param(2, (0, common_1.Body)('message')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], CredentialRequestsController.prototype, "request", null);
__decorate([
    (0, common_1.Post)(':requestId/responded'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('requestId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], CredentialRequestsController.prototype, "markResponded", null);
exports.CredentialRequestsController = CredentialRequestsController = __decorate([
    (0, common_1.Controller)('credential-requests'),
    (0, common_1.UseGuards)(supabase_auth_guard_1.SupabaseAuthGuard),
    __metadata("design:paramtypes", [credential_requests_service_1.CredentialRequestsService])
], CredentialRequestsController);
//# sourceMappingURL=credential-requests.controller.js.map