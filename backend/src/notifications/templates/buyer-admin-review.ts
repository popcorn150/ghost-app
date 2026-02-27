export function buildBuyerAdminReviewTemplate(params: {
  orderId: string;
  listingTitle: string;
  sellerResponseHours: number;
}) {
  return {
    subject: `Ghost: Admin review opened for Order ${params.orderId}`,
    text: `We received your admin intervention request for "${params.listingTitle}" (Order ${params.orderId}).

Escrow is now frozen while admin reviews this case.
Seller has been notified and given ${params.sellerResponseHours} hours to respond.

Please wait while we handle this manually.`,
  };
}
