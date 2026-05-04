"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FaCompass, FaGamepad, FaRedo, FaSearch, FaTag } from "react-icons/fa";
import { toast } from "sonner";
import { RiskBadge } from "@/components/shared/risk-badge";
import { fetchListings, formatListingPrice, type Listing } from "@/lib/api/listings";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

export default function MarketplacePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [genre, setGenre] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [totalListings, setTotalListings] = useState<number | null>(null);
  const router = useRouter();

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [search]);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setIsLoading(true);
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(buildLoginRedirect("/marketplace"));
          return;
        }

        const data = await fetchListings(session.access_token, {
          page,
          limit: 60,
          search: debouncedSearch.length > 0 ? debouncedSearch : undefined,
          genre: genre !== "all" ? genre : undefined,
        });

        if (mounted) {
          setListings(data.items);
          setTotalPages(data.pagination.totalPages);
          setTotalListings(data.total);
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
  }, [debouncedSearch, genre, page, router]);

  const genres = useMemo(() => {
    const values = new Set(listings.map((item) => item.genre).filter(Boolean));
    return ["all", ...Array.from(values).sort((a, b) => a.localeCompare(b))];
  }, [listings]);

  useEffect(() => {
    if (error) {
      toast.error(error, {
        description: "Unable to load the listing catalog.",
      });
    }
  }, [error]);

  const handleRefresh = async () => {
    setError(null);
    setIsLoading(true);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace(buildLoginRedirect("/marketplace"));
        return;
      }

      const data = await fetchListings(session.access_token, {
        page,
        limit: 60,
        search: debouncedSearch.length > 0 ? debouncedSearch : undefined,
        genre: genre !== "all" ? genre : undefined,
      });
      setListings(data.items);
      setTotalPages(data.pagination.totalPages);
      setTotalListings(data.total);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load listings");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-3 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs tracking-wide text-foreground/80 uppercase">
              <FaCompass className="text-blue-300" />
              public listings
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-foreground sm:text-4xl">Browse Listings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Explore published gaming-related listings, compare pricing, and open full listing details.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/sell"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
            >
              Create Listing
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
            onChange={(event) => {
              setGenre(event.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/15 bg-background/55 px-3 py-2.5 text-sm text-foreground outline-none focus:border-blue-300/50"
          >
            {genres.map((item) => (
              <option key={item} value={item}>
                {item === "all" ? "All genres" : item}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-background/50 px-4 py-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {totalListings !== null ? `${totalListings} listings` : ""}
            </span>
            {totalPages ? (
              <span>
                Page {page} of {totalPages}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = Math.max(1, page - 1);
                if (next !== page) setPage(next);
              }}
              disabled={page <= 1 || isLoading}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => {
                if (!totalPages) return;
                const next = Math.min(totalPages, page + 1);
                if (next !== page) setPage(next);
              }}
              disabled={isLoading || (totalPages ? page >= totalPages : false)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
            >
              Next
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
            >
              <FaRedo className="text-[10px]" />
              Refresh
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="steam-panel ghost-skeleton h-28" />
            ))}
          </div>
        ) : null}

        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        {!isLoading && !error && listings.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-background/50 p-8 text-center">
            <p className="text-sm text-muted-foreground">No listings match your filters yet.</p>
          </div>
        ) : null}

        {!isLoading && !error && listings.length > 0 ? (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-3">
            {listings.map((listing, idx) => {
              const cover = listing.screenshots[0];
              return (
                <motion.article
                  key={listing.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.02, 0.16), duration: 0.2 }}
                  className="group overflow-hidden rounded-md border border-white/10 bg-black/20 hover:border-blue-300/35"
                >
                  <div className="relative h-16 w-full bg-gradient-to-br from-blue-500/20 via-cyan-300/8 to-transparent sm:h-24">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cover}
                        alt={listing.title}
                        className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 p-1.5 sm:p-2">
                    <div className="flex items-start justify-between gap-1">
                      <h2 className="line-clamp-2 text-[10px] font-semibold leading-3.5 text-foreground sm:text-xs">
                        {listing.title}
                      </h2>
                      <span className="hidden shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-1.5 py-0.5 text-[9px] text-muted-foreground sm:inline-flex">
                        <FaGamepad className="text-[8px]" />
                        {listing.genre}
                      </span>
                    </div>

                    <p className="line-clamp-1 text-[9px] text-muted-foreground sm:text-[10px]">{listing.description}</p>

                    <div className="flex items-center justify-between gap-1">
                      <div className="flex min-w-0 items-center gap-1">
                        {listing.owner.username ? (
                          <Link
                            href={`/u/${encodeURIComponent(listing.owner.username)}`}
                            className="truncate text-[9px] text-foreground hover:text-blue-200 hover:underline sm:text-[10px]"
                          >
                            @{listing.owner.username}
                          </Link>
                        ) : (
                          <p className="text-[9px] text-foreground sm:text-[10px]">unknown</p>
                        )}
                        <RiskBadge riskLevel={listing.owner.riskLevel} />
                      </div>
                      <p className="inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-300 sm:text-[10px]">
                        <FaTag className="text-[8px]" />
                        {formatListingPrice(listing.price)}
                      </p>
                    </div>

                    <Link
                      href={`/marketplace/${listing.id}`}
                      className="inline-flex w-full items-center justify-center rounded-md bg-primary px-2 py-1 text-[9px] font-medium text-primary-foreground hover:brightness-110 sm:text-[10px]"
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
