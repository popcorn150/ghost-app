export type BackendMe = {
  id: string;
  email: string;
  profileStatus: string | null;
};

export async function fetchBackendMe(accessToken: string): Promise<BackendMe> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  const response = await fetch(`${baseUrl}/auth/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Auth check failed with status ${response.status}`);
  }

  return (await response.json()) as BackendMe;
}
