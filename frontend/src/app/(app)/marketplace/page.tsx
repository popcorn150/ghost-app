"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FaCompass, FaGamepad, FaSearch, FaTag } from "react-icons/fa";
import { toast } from "sonner";
import { fetchListings, formatListingPrice, type Listing } from "@/lib/api/listings";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

export default function MarketplacePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace("/login");
          return;
        }

        const data = await fetchListings(session.access_token);

        if (mounted) {
          setListings(data);
        }
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load listings");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [router]);

  const genres = useMemo(() => {
    const values = new Set(listings.map((item) => item.genre).filter(Boolean));
    return ["all", ...Array.from(values).sort((a, b) => a.localeCompare(b))];
  }, [listings]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return listings.filter((item) => {
      const matchesGenre = genre === "all" || item.genre === genre;
      const matchesSearch =
        keyword.length === 0 ||
        item.title.toLowerCase().includes(keyword) ||
        item.description.toLowerCase().includes(keyword) ||
        item.owner.username?.toLowerCase().includes(keyword);

      return matchesGenre && matchesSearch;
    });
  }, [genre, listings, search]);

  useEffect(() => {
    if (error) {
      toast.error(error, {
        description: "Unable to load marketplace listings.",
      });
    }
  }, [error]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-6 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs tracking-wide text-foreground/80 uppercase">
              <FaCompass className="text-blue-300" />
              public marketplace
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-foreground sm:text-4xl">Browse Listings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Discover uploaded gaming accounts, compare prices, and open full listing details.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/sell"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
            >
              Sell Account
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
            >
              Dashboard
            </Link>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <label className="relative block">
            <FaSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, seller, or description"
              className="w-full rounded-xl border border-white/15 bg-background/55 py-2.5 pr-3 pl-9 text-sm text-foreground outline-none focus:border-blue-300/50"
            />
          </label>

          <select
            value={genre}
            onChange={(event) => setGenre(event.target.value)}
            className="rounded-xl border border-white/15 bg-background/55 px-3 py-2.5 text-sm text-foreground outline-none focus:border-blue-300/50"
          >
            {genres.map((item) => (
              <option key={item} value={item}>
                {item === "all" ? "All genres" : item}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="steam-panel ghost-skeleton h-28" />
            ))}
          </div>
        ) : null}

        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        {!isLoading && !error && filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-background/50 p-8 text-center">
            <p className="text-sm text-muted-foreground">No listings match your filters yet.</p>
          </div>
        ) : null}

        {!isLoading && !error && filtered.length > 0 ? (
          <div className="steam-panel overflow-hidden rounded-2xl">
            {filtered.map((listing, idx) => {
              const cover = listing.screenshots[0];
              return (
                <motion.article
                  key={listing.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.18), duration: 0.2 }}
                  className="steam-divider group grid gap-3 px-3 py-3 md:grid-cols-[150px_1fr_auto] md:items-center md:px-4"
                >
                  <div className="overflow-hidden rounded-lg border border-white/10 bg-black/20">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cover}
                        alt={listing.title}
                        className="h-24 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-24 w-full items-center justify-center text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold text-foreground">{listing.title}</h2>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-muted-foreground">
                        <FaGamepad className="text-[9px]" />
                        {listing.genre}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{listing.description}</p>
                    <p className="text-xs text-muted-foreground">
                      Seller:{" "}
                      {listing.owner.username ? (
                        <Link
                          href={`/u/${encodeURIComponent(listing.owner.username)}`}
                          className="text-foreground hover:text-blue-200 hover:underline"
                        >
                          @{listing.owner.username}
                        </Link>
                      ) : (
                        "unknown"
                      )}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 md:block md:text-right">
                    <p className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-300 md:justify-end">
                      <FaTag className="text-[10px]" />
                      {formatListingPrice(listing.price)}
                    </p>
                    <Link
                      href={`/marketplace/${listing.id}`}
                      className="mt-2 inline-flex items-center justify-center rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110"
                    >
                      View
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        ) : null}
      </section>
    </main>
  );
}
