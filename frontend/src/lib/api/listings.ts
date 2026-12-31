import { demoListings } from "@/lib/demo-fixtures";

export type Listing = (typeof demoListings)[number];
export type ListingsResponse = {
  total: number;
  items: Listing[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export async function fetchListings(
  _accessToken: string,
  options?: { page?: number; limit?: number; search?: string; genre?: string },
): Promise<ListingsResponse> {
  const search = options?.search?.toLowerCase();
  const genre = options?.genre?.toLowerCase();
  let items = demoListings.filter((item) =>
    (!search || `${item.title} ${item.description} ${item.owner.username}`.toLowerCase().includes(search)) &&
    (!genre || item.genre.toLowerCase() === genre),
  );
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 60;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  items = items.slice((page - 1) * limit, page * limit);
  return { total, items, pagination: { page, limit, total, totalPages } };
}

export async function fetchListingById(id: string, _accessToken: string): Promise<Listing> {
  const listing = demoListings.find((item) => item.id === id);
  if (!listing) throw new Error("Listing not found.");
  return listing;
}

export async function fetchPublicListingById(id: string): Promise<Listing> {
  return fetchListingById(id, "");
}

export function formatListingPrice(priceInKobo: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(priceInKobo / 100);
}
