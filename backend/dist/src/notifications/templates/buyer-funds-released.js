"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buyerFundsReleasedTemplate = buyerFundsReleasedTemplate;
function buyerFundsReleasedTemplate(data) {
    return {
        subject: 'Funds released from escrow',
        text: `Hello,
        
        The escrow for "${data.listingTitle}" has been completed.
        
        ${data.autoReleased
            ? 'The review period expired and funds were automatically released to the seller.'
            : 'You confirmed the order and funds have been released to the seller.'}

        For security reasons, Ghost does not share sensitive information via email.
        
        — Ghost Marketplace 👻
        Secure. Automated. Trustless.
        `,
    };
}
//# sourceMappingURL=buyer-funds-released.js.map