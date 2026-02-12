"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buyerCredentialsAvailableEmail = buyerCredentialsAvailableEmail;
function buyerCredentialsAvailableEmail(data) {
    return {
        subject: 'Ghost — Your account credentials are now available',
        text: `
        Hello,

        Your payment for the account #${data.listingTitle}" has been successfully processed.

        The account credentials are now available for you to access securely inside your Ghost dashboard.

        What happens next:
        • You have ${data.expiryHours} hours to review the account and ensure everything is as expected.
        • If the account is satisfactory, please confirm the order inside Ghost.
        • Once confirmed, the seller will be paid and the transaction will be completed.
        • If no action is taken within the escrow period, the funds will be released automatically.

        Important:
        For security reasons, account credentials are never sent via email.
        All sensitive information is only accessible within the Ghost platform.

        If you require additional credentials or experience any issues, you may request assistance directly within the app during the escrow window.

        Thank you for using Ghost!

        — Ghost Marketplace 👻
        Secure. Automated. Trustless.
        `.trim(),
    };
}
//# sourceMappingURL=buyer-credentials-revealed.js.map