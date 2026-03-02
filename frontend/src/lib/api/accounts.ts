export type CreateAccountPayload = {
  title: string;
  description: string;
  price: number; // kobo
  genre: string;
  screenshots: string[];
  credentials: Array<{
    label: string;
    value: string;
  }>;
};

export type CreatedAccount = {
  id: string;
  title: string;
  description: string;
  price: number;
  genre: string;
  status: "AVAILABLE" | "IN_ESCROW" | "SOLD" | "SUSPENDED";
  credentials: Array<{
    label: string;
    value: string;
  }>;
  screenshots: string[];
  createdAt: string;
  updatedAt: string;
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function createAccount(
  accessToken: string,
  payload: CreateAccountPayload,
): Promise<CreatedAccount> {
  const baseUrl = apiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/accounts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    let message = `Failed to create listing (${response.status})`;

    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(". ");
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      // Keep default.
    }

    if (response.status === 403) {
      throw new Error(`${message}. Ensure your profile is active before posting.`);
    }

    if (response.status === 413) {
      throw new Error(
        "Upload is too large (413). Reduce screenshot size/count, or increase backend payload limit.",
      );
    }

    throw new Error(message);
  }

  return (await response.json()) as CreatedAccount;
}

export type SellerAccount = CreatedAccount;

export async function fetchMyAccounts(accessToken: string): Promise<SellerAccount[]> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/accounts/mine`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load your listings (${response.status})`);
  }

  return (await response.json()) as SellerAccount[];
}

export async function updateAccount(
  accessToken: string,
  accountId: string,
  payload: Partial<Pick<SellerAccount, "title" | "description" | "price">>,
): Promise<SellerAccount> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/accounts/${accountId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = `Failed to update listing (${response.status})`;
    try {
      const data = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join(". ");
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // keep fallback
    }
    throw new Error(message);
  }

  return (await response.json()) as SellerAccount;
}

export async function deleteAccount(accessToken: string, accountId: string): Promise<void> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/accounts/${accountId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to delete listing (${response.status})`;
    try {
      const data = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join(". ");
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // keep fallback
    }
    throw new Error(message);
  }
}
