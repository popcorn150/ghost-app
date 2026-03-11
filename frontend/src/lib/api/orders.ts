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
  escrow: {
    status: string;
    credentialsRevealedAt: string | null;
    expiresAt: string | null;
    paused: boolean;
    pausedAt: string | null;
  } | null;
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

export type OrderStatusResponse = {
  orderId: string;
  status: string;
  accountTitle: string;
  escrow: {
    status: string;
    credentialsRevealedAt: string | null;
    expiresAt: string | null;
    paused: boolean;
    pausedAt: string | null;
  } | null;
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

export async function releaseEscrowFunds(accessToken: string, orderId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/escrow/${orderId}/confirm`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to release funds (${response.status})`;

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

  return (await response.json()) as { success: boolean; message: string };
}

export async function requestEscrowAdminIntervention(accessToken: string, orderId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/escrow/${orderId}/contact-admin`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to request admin intervention (${response.status})`;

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

  return (await response.json()) as {
    status: "ADMIN_CONTACTED";
    disputeId: string | null;
    orderId: string;
  };
}

export async function fetchOrderStatus(accessToken: string, orderId: string) {
  const baseUrl = apiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/orders/${orderId}/status`, {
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
    let message = `Failed to load order status (${response.status})`;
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

  return (await response.json()) as OrderStatusResponse;
}

export async function requestAdditionalCredentials(
  accessToken: string,
  orderId: string,
  message: string,
) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/credential-requests/${orderId}/request`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    let errorMessage = `Failed to request additional credentials (${response.status})`;

    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        errorMessage = payload.message.join(". ");
      } else if (payload.message) {
        errorMessage = payload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(errorMessage);
  }

  return (await response.json()) as { id: string; status: string };
}
