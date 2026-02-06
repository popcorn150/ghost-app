import { Subject } from "rxjs";

export function buildFundsReleasedTemplate(payload: {
    listingTitle: string;
    orderId: string;
    recipient: 'BUYER' | 'SELLER';
    releasedBy: 'BUYER' | 'AUTO';
}) {
    const subject =
        payload.recipient === 'SELLER'
            ? 'Ghost — Funds Released from Escrow'
            : 'Ghost — Order Completed';

    const text =
        payload.recipient === 'SELLER'
            ? `
            Your funds for "${payload.listingTitle}" have been released from escrow.

            ${payload.releasedBy === 'AUTO'
                ? 'The escrow timer expired and funds were automatically released.'
                : 'The buyer confirmed the order.'
            }

            Order ID: ${payload.orderId}
            `
            : `
                Your order for "${payload.listingTitle}" is now complete.

                ${payload.releasedBy === 'AUTO'
                ? 'The escrow timer expired and funds were automatically.'
                : 'You have confirmed the account and escrow has been released.'
            }

                Order ID: ${payload.orderId}
                `;

    return { subject, text };
}