"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSellerDisputeWarningTemplate = buildSellerDisputeWarningTemplate;
function buildSellerDisputeWarningTemplate(params) {
    return {
        subject: `Dispute Warning: Order ${params.orderId}`,
        text: `A dispute has been raised for your listing "${params.listingTitle}" (Order ${params.orderId}).

You have 24 hours to respond. The escrow is currently paused pending admin review.`,
    };
}
//# sourceMappingURL=seller-dispute-warning-email.js.map