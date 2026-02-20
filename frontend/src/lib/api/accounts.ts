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
  screenshots: string[];
  createdAt: string;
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
