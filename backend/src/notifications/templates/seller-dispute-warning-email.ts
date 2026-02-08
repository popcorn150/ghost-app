export function buildSellerDisputeWarningTemplate(params: {
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
}) {
    return {
        subject: `Dispute Warning: Order ${params.orderId}`,
        text: `A dispute has been raised for your listing "${params.listingTitle}" (Order ${params.orderId}).

You have 24 hours to respond. The escrow is currently paused pending admin review.`,
    };
}