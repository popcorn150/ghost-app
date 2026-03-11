export type AchievementProgress = {
  id: string;
  progress: number;
  target: number;
  unlockedAt: string | null;
  claimedAt: string | null;
};

export type AchievementsResponse = {
  unlockedCount: number;
  items: AchievementProgress[];
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

function authHeaders(accessToken: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export async function fetchMyAchievements(accessToken: string): Promise<AchievementsResponse> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/achievements/me`;

  const response = await fetch(endpoint, {
    headers: authHeaders(accessToken),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load achievements (${response.status})`);
  }

  return (await response.json()) as AchievementsResponse;
}

export async function fetchPublicAchievements(
  username: string,
  accessToken: string,
): Promise<AchievementsResponse> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/achievements/public/${encodeURIComponent(username)}`;

  const response = await fetch(endpoint, {
    headers: authHeaders(accessToken),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load achievements (${response.status})`);
  }

  return (await response.json()) as AchievementsResponse;
}

export async function claimAchievement(accessToken: string, id: string) {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/achievements/${encodeURIComponent(id)}/claim`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: authHeaders(accessToken),
  });

  if (!response.ok) {
    throw new Error(`Failed to claim achievement (${response.status})`);
  }

  return (await response.json()) as { status: string };
}
