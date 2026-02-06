export function sellerFundsReleasedTemplate(data: {
    listingTitle: string;
}) {
    return {
        subject: 'Funds released to your wallet',
        text: `Hello,
        
        Funds for "${data.listingTitle}" have been released from escrow.

        The order is now marked as completed in your dashboard.

        — Ghost Marketplace 👻
        Secure. Automated. Trustless.
        `,
    };
}