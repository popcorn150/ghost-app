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
  withdrawals: Array<{
    id: string;
    amount: number;
    status: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED";
    reference: string;
    failureReason: string | null;
    processedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
};

export type WalletConfig = {
  platformFeeBps: number;
  platformFeePercent: number;
  minWithdrawalKobo: number;
  withdrawalDelayMinutes: number;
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

export async function fetchWalletConfig(accessToken: string): Promise<WalletConfig> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/wallet/config`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load wallet config (${response.status})`);
  }

  return (await response.json()) as WalletConfig;
}

export async function createWithdrawalRequest(accessToken: string, amount: number) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/wallet/withdrawals`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ amount }),
  });

  if (!response.ok) {
    let message = `Failed to create withdrawal request (${response.status})`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(". ");
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      try {
        const text = await response.text();
        if (text) {
          message = text;
        }
      } catch {
        // keep fallback
      }
    }
    throw new Error(message);
  }

  return (await response.json()) as WalletSnapshot["withdrawals"][number];
}

export async function deleteWalletTransaction(accessToken: string, transactionId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/wallet/transactions/${transactionId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to delete wallet transaction (${response.status})`);
  }
}

export async function clearWalletTransactions(accessToken: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/wallet/transactions`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to clear wallet transactions (${response.status})`);
  }
}
