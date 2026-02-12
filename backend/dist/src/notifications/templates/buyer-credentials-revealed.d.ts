export declare function buyerCredentialsAvailableEmail(data: {
    listingTitle: string;
    orderId: string;
    expiryHours: number;
}): {
    subject: string;
    text: string;
};
