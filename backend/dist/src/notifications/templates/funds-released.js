"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildFundsReleasedTemplate = buildFundsReleasedTemplate;
function buildFundsReleasedTemplate(payload) {
    const subject = payload.recipient === 'SELLER'
        ? 'Ghost — Funds Released from Escrow'
        : 'Ghost — Order Completed';
    const text = payload.recipient === 'SELLER'
        ? `
            Your funds for "${payload.listingTitle}" have been released from escrow.

            ${payload.releasedBy === 'AUTO'
            ? 'The escrow timer expired and funds were automatically released.'
            : 'The buyer confirmed the order.'}

            Order ID: ${payload.orderId}
            `
        : `
                Your order for "${payload.listingTitle}" is now complete.

                ${payload.releasedBy === 'AUTO'
            ? 'The escrow timer expired and funds were automatically.'
            : 'You have confirmed the account and escrow has been released.'}

                Order ID: ${payload.orderId}
                `;
    return { subject, text };
}
//# sourceMappingURL=funds-released.js.map