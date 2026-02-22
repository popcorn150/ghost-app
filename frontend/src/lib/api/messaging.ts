export type CredentialRequestSummary = {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  status: "PENDING" | "RESPONDED" | "RESOLVED" | "DISPUTED" | "IGNORED";
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    status: string;
    amount: number;
    createdAt: string;
    account: {
      id: string;
      title: string;
    };
  };
  buyer: {
    id: string;
    username: string | null;
    email: string;
  };
  seller: {
    id: string;
    username: string | null;
    email: string;
  };
};

export type OrderMessage = {
  id: string;
  orderId: string;
  senderId: string;
  receiverId: string;
  type: "TEXT" | "CREDENTIAL_REQUEST" | "SYSTEM";
  content: string;
  credentialRequestId: string | null;
  createdAt: string;
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function fetchMyCredentialRequests(accessToken: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/credential-requests/mine`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let errorMessage = `Failed to load credential requests (${response.status})`;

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

  return (await response.json()) as CredentialRequestSummary[];
}

export async function markCredentialRequestResponded(accessToken: string, requestId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/credential-requests/${requestId}/responded`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let errorMessage = `Failed to mark request as responded (${response.status})`;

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

  return (await response.json()) as {
    id: string;
    status: "RESPONDED";
    updatedAt: string;
  };
}

export async function fetchOrderMessages(accessToken: string, orderId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/messages/${orderId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let errorMessage = `Failed to load messages (${response.status})`;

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

  return (await response.json()) as OrderMessage[];
}

export async function sendOrderMessage(accessToken: string, orderId: string, content: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/messages/${orderId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ content }),
  });

  if (!response.ok) {
    let errorMessage = `Failed to send message (${response.status})`;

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

  return (await response.json()) as OrderMessage;
}
