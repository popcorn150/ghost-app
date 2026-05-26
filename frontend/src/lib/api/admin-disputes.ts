export type AdminDispute = {
  id: string;
  orderId: string;
  escrowId: string;
  openedById: string;
  reason: string | null;
  status:
    | "OPEN"
    | "SELLER_WARNED"
    | "RESOLVED_BUYER_REFUND"
    | "RESOLVED_SELLER_RELEASE"
    | "CLOSED";
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    status: string;
    amount: number;
    buyerProfile: {
      id: string;
      email: string;
      username: string | null;
    };
    sellerProfile: {
      id: string;
      email: string;
      username: string | null;
      riskLevel?: string;
    };
    account: {
      id: string;
      title: string;
    };
  };
  escrow: {
    id: string;
    status: string;
    paused: boolean;
    pausedAt: string | null;
  };
};

export type AdminAuditLogItem = {
  id: string;
  action: string;
  disputeId: string | null;
  orderId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export type AdminWithdrawal = {
  id: string;
  walletId: string;
  profileId: string;
  amount: number;
  status: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED";
  reference: string;
  bankNameSnapshot: string;
  bankCodeSnapshot: string;
  accountNumberSnapshot: string;
  accountNameSnapshot: string;
  failureReason: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  profile: {
    id: string;
    email: string;
    username: string | null;
  };
};

export type AdminPlatformFeeEntry = {
  id: string;
  type: "FEE_CAPTURE";
  amount: number;
  orderId: string | null;
  reference: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  order: {
    id: string;
    amount: number;
    sellerProfile: {
      id: string;
      email: string;
      username: string | null;
    };
    account: {
      id: string;
      title: string;
    };
  } | null;
};

export type AdminUser = {
  id: string;
  username: string | null;
  email: string;
  status: "INCOMPLETE" | "ACTIVE" | "SUSPENDED";
  dateJoined: string;
  lastActiveAt: string;
};

export type AdminDeletedUser = {
  id: string;
  username: string | null;
  email: string | null;
  status: "DELETED";
  reason: string | null;
  deletedAt: string;
};

export type AdminUsersResponse = {
  total: number;
  users: AdminUser[] | AdminDeletedUser[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type AdminTournamentRegistrant = {
  id: string;
  createdAt: string;
  profile: {
    id: string;
    username: string | null;
    email: string;
  };
};

export type AdminTournament = {
  id: string;
  gameName: string;
  tournamentName: string;
  seasonName: string;
  imageUrl: string;
  entryFeeKobo: number;
  prizePoolText: string;
  startsAt: string;
  status: "UPCOMING" | "LIVE" | "ENDED";
  rules: string[];
  registrations: AdminTournamentRegistrant[];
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

async function parseError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(payload.message)) {
      return payload.message.join(". ");
    }
    if (payload.message) {
      return payload.message;
    }
  } catch {
    // keep fallback
  }
  return fallback;
}

function withAdminHeaders(adminApiKey: string) {
  return {
    "x-admin-key": adminApiKey,
  };
}

export async function fetchAdminDisputes(adminApiKey: string, status?: string) {
  const baseUrl = apiBaseUrl();
  const query = status ? `?status=${encodeURIComponent(status)}` : "";

  const response = await fetch(`${baseUrl}/admin/disputes${query}`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load disputes (${response.status})`));
  }

  return (await response.json()) as AdminDispute[];
}

export async function fetchAdminAuditLogs(
  adminApiKey: string,
  options?: { page?: number; limit?: number; disputeId?: string; orderId?: string },
) {
  const baseUrl = apiBaseUrl();
  const params = new URLSearchParams();
  if (options?.page) params.set("page", String(options.page));
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.disputeId) params.set("disputeId", options.disputeId);
  if (options?.orderId) params.set("orderId", options.orderId);

  const query = params.toString();
  const response = await fetch(`${baseUrl}/admin/disputes/audit-logs${query ? `?${query}` : ""}`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load audit logs (${response.status})`));
  }

  return (await response.json()) as {
    items: AdminAuditLogItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  };
}

export async function openDisputeByOrder(adminApiKey: string, orderId: string, reason: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/disputes/orders/${orderId}/open`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...withAdminHeaders(adminApiKey),
    },
    body: JSON.stringify({ reason }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to open dispute (${response.status})`));
  }

  return (await response.json()) as { status: string; disputeId: string; orderId: string };
}

export async function freezeDispute(adminApiKey: string, disputeId: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/disputes/${disputeId}/freeze`, {
    method: "POST",
    headers: withAdminHeaders(adminApiKey),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to freeze dispute (${response.status})`));
  }

  return (await response.json()) as { success: boolean; status: string; disputeId: string };
}

export async function unfreezeDispute(adminApiKey: string, disputeId: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/disputes/${disputeId}/unfreeze`, {
    method: "POST",
    headers: withAdminHeaders(adminApiKey),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to unfreeze dispute (${response.status})`));
  }

  return (await response.json()) as { success: boolean; status: string; disputeId: string };
}

export async function resolveDispute(
  adminApiKey: string,
  disputeId: string,
  outcome: "BUYER_REFUND" | "SELLER_RELEASE",
  note?: string,
) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/disputes/${disputeId}/resolve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...withAdminHeaders(adminApiKey),
    },
    body: JSON.stringify({ outcome, note }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to resolve dispute (${response.status})`));
  }

  return (await response.json()) as { success: boolean; disputeId: string; outcome: string };
}

export async function fetchAdminWithdrawals(
  adminApiKey: string,
  options?: { status?: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED"; limit?: number },
) {
  const baseUrl = apiBaseUrl();
  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.limit) params.set("limit", String(options.limit));
  const query = params.toString();

  const response = await fetch(`${baseUrl}/admin/wallet/withdrawals${query ? `?${query}` : ""}`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load withdrawals (${response.status})`));
  }

  return (await response.json()) as AdminWithdrawal[];
}

export async function updateAdminWithdrawalStatus(
  adminApiKey: string,
  withdrawalId: string,
  payload: {
    status: "PROCESSING" | "SUCCEEDED" | "FAILED";
    failureReason?: string;
    receiptImageUrl?: string;
    adminNote?: string;
  },
) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/wallet/withdrawals/${withdrawalId}/status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...withAdminHeaders(adminApiKey),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to update withdrawal status (${response.status})`));
  }

  return (await response.json()) as { success: boolean; status?: string };
}

export async function fetchAdminPlatformFeeLedger(adminApiKey: string, limit = 20) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/wallet/platform-ledger?limit=${limit}`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load platform ledger (${response.status})`));
  }

  return (await response.json()) as {
    totalFeesCapturedKobo: number;
    totalFeeEntries: number;
    entries: AdminPlatformFeeEntry[];
  };
}

export async function fetchAdminUsers(
  adminApiKey: string,
  options?: { page?: number; limit?: number; status?: "DELETED" },
) {
  const baseUrl = apiBaseUrl();
  const params = new URLSearchParams();
  if (options?.page) params.set("page", String(options.page));
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.status) params.set("status", options.status);
  const query = params.toString();

  const response = await fetch(`${baseUrl}/admin/users${query ? `?${query}` : ""}`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load users (${response.status})`));
  }

  return (await response.json()) as AdminUsersResponse;
}

export async function createAdminTournament(
  adminApiKey: string,
  payload: {
    gameName: string;
    tournamentName: string;
    seasonName: string;
    imageUrl: string;
    entryFeeKobo: number;
    prizePoolText: string;
    startsAt: string;
    status: "UPCOMING" | "LIVE" | "ENDED";
    rules: string[];
  },
) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/tournaments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...withAdminHeaders(adminApiKey),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to create tournament (${response.status})`));
  }

  return (await response.json()) as AdminTournament;
}

export async function fetchAdminTournaments(adminApiKey: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/tournaments`, {
    headers: withAdminHeaders(adminApiKey),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load tournaments (${response.status})`));
  }

  return (await response.json()) as AdminTournament[];
}

export async function updateAdminTournament(
  adminApiKey: string,
  tournamentId: string,
  payload: Partial<{
    gameName: string;
    tournamentName: string;
    seasonName: string;
    imageUrl: string;
    entryFeeKobo: number;
    prizePoolText: string;
    startsAt: string;
    status: "UPCOMING" | "LIVE" | "ENDED";
    rules: string[];
  }>,
) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/tournaments/${tournamentId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...withAdminHeaders(adminApiKey),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to update tournament (${response.status})`));
  }

  return (await response.json()) as AdminTournament;
}

export async function deleteAdminTournament(adminApiKey: string, tournamentId: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/admin/tournaments/${tournamentId}`, {
    method: "DELETE",
    headers: withAdminHeaders(adminApiKey),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to delete tournament (${response.status})`));
  }

  return (await response.json()) as { success: boolean };
}
