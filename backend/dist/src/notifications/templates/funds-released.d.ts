export declare function buildFundsReleasedTemplate(payload: {
    listingTitle: string;
    orderId: string;
    recipient: 'BUYER' | 'SELLER';
    releasedBy: 'BUYER' | 'AUTO';
}): {
    subject: string;
    text: string;
};
