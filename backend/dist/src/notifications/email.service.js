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
var EmailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const common_1 = require("@nestjs/common");
const resend_1 = require("resend");
const seller_purchase_1 = require("./templates/seller-purchase");
const buyer_credentials_revealed_1 = require("./templates/buyer-credentials-revealed");
const funds_released_1 = require("./templates/funds-released");
const admin_dispute_email_1 = require("./templates/admin-dispute-email");
const seller_dispute_warning_email_1 = require("./templates/seller-dispute-warning-email");
let EmailService = EmailService_1 = class EmailService {
    logger = new common_1.Logger(EmailService_1.name);
    resend;
    constructor() {
        this.resend = new resend_1.Resend(process.env.RESEND_API_KEY);
    }
    async sendPlainTextEmail(to, subject, text) {
        try {
            await this.resend.emails.send({
                from: process.env.FROM_EMAIL,
                to,
                subject,
                text,
            });
        }
        catch (error) {
            this.logger.error('Email send failed', error);
        }
    }
    async sendSellerPurchaseEmail(to, params) {
        const { subject, text } = (0, seller_purchase_1.sellerPurchaseEmail)(params);
        await this.sendPlainTextEmail(to, subject, text);
    }
    async sendBuyerCredentialsAvailableEmail(to, data) {
        try {
            const email = (0, buyer_credentials_revealed_1.buyerCredentialsAvailableEmail)(data);
            await this.resend.emails.send({
                from: process.env.FROM_EMAIL,
                to,
                subject: email.subject,
                text: email.text,
            });
        }
        catch (error) {
            this.logger.error('Buyer credentials email failed', error);
        }
    }
    async sendTemplateEmail(to, template) {
        try {
            await this.resend.emails.send({
                from: process.env.FROM_EMAIL,
                to,
                subject: template.subject,
                text: template.text,
            });
        }
        catch (error) {
            this.logger.error('Email send failed', error);
        }
    }
    async sendFundsReleasedEmail(payload) {
        try {
            const buyerTemplate = (0, funds_released_1.buildFundsReleasedTemplate)({
                listingTitle: payload.listingTitle,
                orderId: payload.orderId,
                recipient: 'BUYER',
                releasedBy: payload.releasedBy,
            });
            await this.resend.emails.send({
                from: process.env.FROM_EMAIL,
                to: payload.buyerEmail,
                subject: buyerTemplate.subject,
                text: buyerTemplate.text,
            });
            const sellerTemplate = (0, funds_released_1.buildFundsReleasedTemplate)({
                listingTitle: payload.listingTitle,
                orderId: payload.orderId,
                recipient: 'SELLER',
                releasedBy: payload.releasedBy,
            });
            await this.resend.emails.send({
                from: process.env.FROM_EMAIL,
                to: payload.sellerEmail,
                subject: sellerTemplate.subject,
                text: sellerTemplate.text,
            });
        }
        catch (error) {
            this.logger.error('Funds released email failed', error);
        }
    }
    async sendAdminDisputeEmail(params) {
        const template = (0, admin_dispute_email_1.buildAdminDisputeTemplate)(params);
        await this.sendTemplateEmail(process.env.FROM_EMAIL, template);
    }
    async sendSellerDisputeWarningEmail(params) {
        const template = (0, seller_dispute_warning_email_1.buildSellerDisputeWarningTemplate)(params);
        await this.sendTemplateEmail(params.sellerEmail, template);
    }
};
exports.EmailService = EmailService;
exports.EmailService = EmailService = EmailService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], EmailService);
//# sourceMappingURL=email.service.js.map