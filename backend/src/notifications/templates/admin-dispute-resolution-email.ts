export function buildAdminDisputeResolutionTemplate(params: {
  recipient: 'BUYER' | 'SELLER';
  outcome: 'BUYER_REFUND' | 'SELLER_RELEASE';
  orderId: string;
  listingTitle: string;
  note?: string;
}) {
  const subject =
    params.outcome === 'BUYER_REFUND'
      ? 'Ghost — Dispute Resolved (Buyer Refund)'
      : 'Ghost — Dispute Resolved (Seller Release)';

  const buyerMessage =
    params.outcome === 'BUYER_REFUND'
      ? `Your dispute for "${params.listingTitle}" has been resolved in your favor. The order has been cancelled and refund processing should proceed according to your payment provider timelines.`
      : `The dispute for "${params.listingTitle}" has been resolved in favor of the seller. The order is now marked as completed.`;

  const sellerMessage =
    params.outcome === 'BUYER_REFUND'
      ? `The dispute for "${params.listingTitle}" has been resolved in favor of the buyer. The order has been cancelled and the account has been relisted as available.`
      : `The dispute for "${params.listingTitle}" has been resolved in your favor. The order is now completed and funds are released.`;

  const message = params.recipient === 'BUYER' ? buyerMessage : sellerMessage;

  const noteText = params.note ? `\nAdmin note: ${params.note}` : '';

  return {
    subject,
    text: `${message}\n\nOrder ID: ${params.orderId}${noteText}\n`,
  };
}
