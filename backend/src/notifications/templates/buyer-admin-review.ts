export function buildBuyerAdminReviewTemplate(params: {
  orderId: string;
  listingTitle: string;
  sellerResponseHours: number;
  reviewUrl?: string;
}) {
  const reviewLine = params.reviewUrl
    ? `\nTrack updates in Ghost: ${params.reviewUrl}\n`
    : '';

  return {
    subject: `Ghost: Admin review opened for Order ${params.orderId}`,
    text: `We received your admin intervention request for "${params.listingTitle}" (Order ${params.orderId}).

Escrow is now frozen while admin reviews this case.
Seller has been notified and given ${params.sellerResponseHours} hours to respond.
${reviewLine}

Please wait while we handle this manually. We will resolve this case through admin review and notify both sides.`,
  };
}
