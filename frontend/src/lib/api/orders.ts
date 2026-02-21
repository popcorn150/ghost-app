export type InitializeOrderResponse = {
  success: boolean;
  status: "PENDING_PAYMENT";
  orderId: string;
  payment: {
    provider: "PAYSTACK";
    reference: string;
    authorizationUrl: string;
    accessCode: string;
  };
};

export type OwnedAccountOrder = {
  orderId: string;
  orderStatus: string;
  purchasedAt: string;
  account: {
    id: string;
    title: string;
    description: string;
    genre: string;
    price: number;
    screenshots: string[];
    owner: {
      username: string | null;
    };
    credentials: Array<{
      label: string;
      value: string;
    }>;
  };
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function initializeOrder(accessToken: string, accountId: string) {
  const baseUrl = apiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ accountId }),
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    let message = `Failed to initialize purchase (${response.status})`;

    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(". ");
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as InitializeOrderResponse;
}

export async function fetchOwnedAccounts(accessToken: string) {
  const baseUrl = apiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/orders/owned`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    let message = `Failed to load owned accounts (${response.status})`;

    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(". ");
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as OwnedAccountOrder[];
}
