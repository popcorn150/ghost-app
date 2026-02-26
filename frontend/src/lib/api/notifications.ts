export type AppNotification = {
  id: string;
  profileId: string;
  type: "MESSAGE_RECEIVED" | "CREDENTIAL_REQUEST_CREATED" | "CREDENTIAL_REQUEST_CLOSED";
  title: string;
  body: string;
  link: string;
  metadata: Record<string, unknown> | null;
  readAt: string | null;
  emailedAt: string | null;
  createdAt: string;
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

export async function fetchUnreadNotificationCount(accessToken: string) {
  const baseUrl = apiBaseUrl();
  const response = await fetch(`${baseUrl}/notifications/unread-count`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load unread count (${response.status})`));
  }

  return (await response.json()) as { unreadCount: number };
}

export async function fetchNotifications(accessToken: string, options?: { limit?: number; cursor?: string }) {
  const baseUrl = apiBaseUrl();
  const params = new URLSearchParams();

  if (options?.limit) {
    params.set("limit", String(options.limit));
  }

  if (options?.cursor) {
    params.set("cursor", options.cursor);
  }

  const query = params.toString();
  const response = await fetch(`${baseUrl}/notifications${query ? `?${query}` : ""}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to load notifications (${response.status})`));
  }

  return (await response.json()) as { items: AppNotification[]; nextCursor: string | null };
}

export async function markNotificationRead(accessToken: string, notificationId: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/notifications/${notificationId}/read`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to mark notification read (${response.status})`));
  }

  return (await response.json()) as AppNotification;
}

export async function markAllNotificationsRead(accessToken: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/notifications/read-all`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(await parseError(response, `Failed to mark all notifications read (${response.status})`));
  }

  return (await response.json()) as { updatedCount: number };
}
