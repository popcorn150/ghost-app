export type Listing = {
  id: string;
  title: string;
  description: string;
  price: number;
  genre: string;
  screenshots: string[];
  createdAt: string;
  owner: {
    username: string | null;
  };
};

function apiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("Missing NEXT_PUBLIC_API_BASE_URL");
  }

  return baseUrl;
}

export async function fetchListings(): Promise<Listing[]> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/listings`;

  let response: Response;
  try {
    response = await fetch(endpoint, { cache: "no-store" });
  } catch {
    throw new Error(
      `Cannot reach backend at ${baseUrl}. Start backend server or verify NEXT_PUBLIC_API_BASE_URL.`,
    );
  }

  if (!response.ok) {
    throw new Error(`Failed to load listings (${response.status})`);
  }

  return (await response.json()) as Listing[];
}

export async function fetchListingById(id: string): Promise<Listing> {
  const baseUrl = apiBaseUrl();
  const endpoint = `${baseUrl}/listings/${id}`;

  let response: Response;
  try {
    response = await fetch(endpoint, { cache: "no-store" });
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
