export type PublicUpload = {
  id: string;
  title: string;
  description: string;
  genre: string;
  price: number;
  status: "AVAILABLE" | "IN_ESCROW" | "SOLD" | "SUSPENDED";
  screenshots: string[];
  createdAt: string;
};

export type PublicProfile = {
  username: string;
  riskLevel: string;
  profilePicUrl: string | null;
  bio: string | null;
  socials: Array<{ label: string; url: string }>;
  achievementsCount: number;
  stats: {
    sold: number;
    bought: number;
    uploads: number;
  };
  uploads: PublicUpload[];
  createdAt: string;
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function fetchPublicProfileByUsername(username: string, accessToken: string) {
  const baseUrl = apiBaseUrl();

  const response = await fetch(`${baseUrl}/profile/public/${encodeURIComponent(username)}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Profile not found.");
    }

    throw new Error(`Failed to load profile (${response.status})`);
  }

  return (await response.json()) as PublicProfile;
}
