export function buildSellerDisputeWarningTemplate(params: {
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
    deadlineHours?: number;
}) {
    const deadlineHours = params.deadlineHours ?? 24;

    return {
        subject: `Dispute Warning: Order ${params.orderId}`,
        text: `A dispute has been raised for your listing "${params.listingTitle}" (Order ${params.orderId}).

You have ${deadlineHours} hours to respond. The escrow is currently paused pending admin review.`,
    };
}
