import { demoListings, demoNotice } from "@/lib/demo-fixtures";

export type InitializeOrderResponse = { success: boolean; status: "PENDING_PAYMENT"; orderId: string; payment: { provider: "DEMO"; reference: string; authorizationUrl: string; accessCode: string } };
export type OwnedAccountOrder = {
  orderId: string; orderStatus: string; purchasedAt: string;
  escrow: { status: string; credentialsRevealedAt: string | null; expiresAt: string | null; paused: boolean; pausedAt: string | null } | null;
  account: { id: string; title: string; description: string; genre: string; price: number; screenshots: string[]; owner: { username: string | null }; credentials: Array<{ label: string; value: string }> };
};
export type OrderStatusResponse = { orderId: string; status: string; accountTitle: string; escrow: OwnedAccountOrder["escrow"] };

export async function initializeOrder(_accessToken: string, _accountId: string): Promise<InitializeOrderResponse> {
  demoNotice("Purchases");
}
export async function fetchOwnedAccounts(_accessToken: string): Promise<OwnedAccountOrder[]> {
  return [{
    orderId: "demo-order-001",
    orderStatus: "PAID",
    purchasedAt: "2026-11-20T12:00:00.000Z",
    escrow: { status: "HELD", credentialsRevealedAt: "2026-11-20T12:05:00.000Z", expiresAt: "2027-01-05T12:00:00.000Z", paused: false, pausedAt: null },
    account: { ...demoListings[0], owner: { username: demoListings[0].owner.username } },
  }];
}
export async function releaseEscrowFunds(_accessToken: string, _orderId: string) {
  demoNotice("Escrow release");
}
export async function requestEscrowAdminIntervention(_accessToken: string, _orderId: string) {
  demoNotice("Dispute and intervention actions");
}
export async function fetchOrderStatus(_accessToken: string, orderId: string): Promise<OrderStatusResponse> {
  const owned = (await fetchOwnedAccounts(""))[0];
  return { orderId, status: owned.orderStatus, accountTitle: owned.account.title, escrow: owned.escrow };
}
export async function requestAdditionalCredentials(_accessToken: string, _orderId: string, _message: string) {
  demoNotice("Credential requests");
}
