export type WalletSnapshot = {
  wallet: {
    id: string;
    profileId: string;
    availableBalance: number;
    pendingBalance: number;
    currency: string;
    createdAt: string;
    updatedAt: string;
  };
  transactions: Array<{
    id: string;
    type: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    reference: string | null;
    description: string | null;
    metadata: unknown;
    createdAt: string;
  }>;
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function fetchMyWallet(accessToken: string): Promise<WalletSnapshot> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/wallet/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load wallet (${response.status})`);
  }

  return (await response.json()) as WalletSnapshot;
}
