export function buildAdminDisputeTemplate(params: {
    orderId: string;
    buyerEmail: string;
    sellerEmail: string;
    listingTitle: string;
}) {
    return {
        subject: `Dispute Report: Order ${params.orderId}`,
        text: `A dispute has been reported for order ${params.orderId} - "${params.listingTitle}".

Buyer: ${params.buyerEmail}
Seller: ${params.sellerEmail}

The escrow has been paused pending admin review.`,
    };
}