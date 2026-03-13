export type Listing = {
  id: string;
  title: string;
  description: string;
  price: number;
  genre: string;
  screenshots: string[];
  credentials: Array<{
    label: string;
    value: string;
  }>;
  createdAt: string;
  owner: {
    username: string | null;
    riskLevel?: string | null;
  };
};

export type ListingsResponse = {
  total: number;
  items: Listing[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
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

export async function fetchListings(
  accessToken: string,
  options?: { page?: number; limit?: number; search?: string; genre?: string },
): Promise<ListingsResponse> {
  const baseUrl = apiBaseUrl();
  const params = new URLSearchParams();
  if (options?.page) params.set("page", String(options.page));
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.search) params.set("search", options.search);
  if (options?.genre) params.set("genre", options.genre);
  const query = params.toString();
  const endpoint = `${baseUrl}/listings${query ? `?${query}` : ""}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: authHeaders(accessToken),
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("Unauthorized listings request (403). Please sign in again.");
    }
    throw new Error(`Failed to load listings (${response.status})`);
  }

  return (await response.json()) as ListingsResponse;
}

export async function fetchListingById(id: string, accessToken: string): Promise<Listing> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/listings/${id}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: authHeaders(accessToken),
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("Unauthorized listing request (403). Please sign in again.");
    }
    if (response.status === 404) {
      throw new Error("Listing not found.");
    }

    throw new Error(`Failed to load listing (${response.status})`);
  }

  return (await response.json()) as Listing;
}

export async function fetchPublicListingById(id: string): Promise<Listing> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/listings/public/${id}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Listing not found.");
    }

    throw new Error(`Failed to load listing (${response.status})`);
  }

  return (await response.json()) as Listing;
}

export function formatListingPrice(priceInKobo: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(priceInKobo / 100);
}
