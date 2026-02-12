"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sellerPurchaseEmail = sellerPurchaseEmail;
function sellerPurchaseEmail(params) {
    const { listingTitle, orderId } = params;
    return {
        subject: 'Ghost — A buyer has paid for your account',
        text: `
        A buyer has successfully paid for your listed account on Ghost.

        Listing: ${listingTitle}
        Order ID ${orderId}

        The funds are now securely held in escrow.

        No action is required from you at this stage.
        You will be notified if the buyer requests additional credentials or once the transaction is completed.

        — Ghost Marketplace 👻
        Secure. Automated. Trustless.
        `,
    };
}
//# sourceMappingURL=seller-purchase.js.map