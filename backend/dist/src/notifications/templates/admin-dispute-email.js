"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildAdminDisputeTemplate = buildAdminDisputeTemplate;
function buildAdminDisputeTemplate(params) {
    return {
        subject: `Dispute Report: Order ${params.orderId}`,
        text: `A dispute has been reported for order ${params.orderId} - "${params.listingTitle}".

Buyer: ${params.buyerEmail}
Seller: ${params.sellerEmail}

The escrow has been paused pending admin review.`,
    };
}
//# sourceMappingURL=admin-dispute-email.js.map