export declare class EmailService {
    private readonly logger;
    private resend;
    constructor();
    sendPlainTextEmail(to: string, subject: string, text: string): Promise<void>;
    sendSellerPurchaseEmail(to: string, params: {
        listingTitle: string;
        orderId: string;
    }): Promise<void>;
    sendBuyerCredentialsAvailableEmail(to: string, data: {
        listingTitle: string;
        orderId: string;
        expiryHours: number;
    }): Promise<void>;
    sendTemplateEmail(to: string, template: {
        subject: string;
        text: string;
    }): Promise<void>;
    sendFundsReleasedEmail(payload: {
        buyerEmail: string;
        sellerEmail: string;
        orderId: string;
        listingTitle: string;
        releasedBy: 'BUYER' | 'AUTO';
    }): Promise<void>;
    sendAdminDisputeEmail(params: {
        orderId: string;
        buyerEmail: string;
        sellerEmail: string;
        listingTitle: string;
    }): Promise<void>;
    sendSellerDisputeWarningEmail(params: {
        sellerEmail: string;
        orderId: string;
        listingTitle: string;
    }): Promise<void>;
}
