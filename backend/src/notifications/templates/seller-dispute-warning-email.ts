export function buildSellerDisputeWarningTemplate(params: {
    sellerEmail: string;
    orderId: string;
    listingTitle: string;
    deadlineHours?: number;
    conversationUrl?: string;
}) {
    const deadlineHours = params.deadlineHours ?? 24;
    const conversationLine = params.conversationUrl
        ? `\nOpen conversation now: ${params.conversationUrl}\n`
        : '';

    return {
        subject: `Dispute Warning: Order ${params.orderId}`,
        text: `A dispute has been raised for your listing "${params.listingTitle}" (Order ${params.orderId}).

You have ${deadlineHours} hours to respond to the buyer and provide any required additional credentials.
Escrow funds are currently frozen under admin review and no automatic release will run while this is open.
${conversationLine}
If no response is received within the deadline, admin may resolve this dispute manually in favor of the buyer and your seller risk may be increased.`,
    };
}
