export type ProfileStatus = "INCOMPLETE" | "ACTIVE" | "SUSPENDED";

export type ProfileMe = {
  id: string;
  supabaseId: string;
  email: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  socials: Array<{ label: string; url: string }> | null;
  payoutBankName: string | null;
  payoutBankCode: string | null;
  payoutAccountNumber: string | null;
  payoutAccountName: string | null;
  payoutUpdatedAt: string | null;
  status: ProfileStatus;
  riskLevel: string;
  disputeCount: number;
  achievementsCount?: number;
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

export async function fetchMyProfile(accessToken: string): Promise<ProfileMe> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/profile/me`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server and verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(
        `Profile check failed with 404 at ${endpoint}. Confirm NEXT_PUBLIC_API_BASE_URL points to your backend server.`,
      );
    }

    throw new Error(`Profile check failed with status ${response.status}`);
  }

  return (await response.json()) as ProfileMe;
}

export async function completeMyProfile(accessToken: string, username: string) {
  const baseUrl = apiBaseUrl();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/profile/complete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ username }),
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server and verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    let message = `Profile completion failed with status ${response.status}`;

    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(". ");
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      // Keep fallback message.
    }

    throw new Error(message);
  }

  return (await response.json()) as ProfileMe;
}

export async function updateMyProfileSettings(
  accessToken: string,
  payload: {
    bio?: string;
    avatarUrl?: string;
    socials?: Array<{ label: string; url: string }>;
  },
) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/settings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = `Profile update failed with status ${response.status}`;

    try {
      const errorPayload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(". ");
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as ProfileMe;
}

export async function updateMyPayoutSettings(
  accessToken: string,
  payload: {
    bankName: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
  },
) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/payout-settings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = `Payout settings update failed with status ${response.status}`;

    try {
      const errorPayload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(". ");
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as ProfileMe;
}

export type NigerianBank = {
  id: number;
  name: string;
  code: string;
};

export type PayoutReadiness = {
  isReady: boolean;
  missingFields: string[];
  message: string;
  updatedAt: string | null;
};

export async function fetchNigerianBanks(accessToken?: string): Promise<NigerianBank[]> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/payout-settings/banks`, {
    ...(accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : {}),
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Failed to load bank list (${response.status})`;

    try {
      const errorPayload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(". ");
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as NigerianBank[];
}

export async function resolveNigerianAccount(
  accessToken: string | undefined,
  payload: { bankCode: string; accountNumber: string },
) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/payout-settings/resolve-account`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = `Failed to resolve account (${response.status})`;

    try {
      const errorPayload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(". ");
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }
    } catch {
      // keep fallback
    }

    throw new Error(message);
  }

  return (await response.json()) as {
    accountNumber: string;
    accountName: string;
    bankId: string;
  };
}

export async function fetchPayoutReadiness(accessToken: string): Promise<PayoutReadiness> {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/payout-readiness`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load payout readiness (${response.status})`);
  }

  return (await response.json()) as PayoutReadiness;
}

export async function deleteMyAccount(accessToken: string, reason: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/delete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ reason }),
  });

  if (!response.ok) {
    let message = `Account deletion failed (${response.status})`;
    try {
      const errorPayload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorPayload.message)) {
        message = errorPayload.message.join(". ");
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }
    } catch {
      // keep fallback
    }
    throw new Error(message);
  }

  return (await response.json()) as { success: boolean };
}
