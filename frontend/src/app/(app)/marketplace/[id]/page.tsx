"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FaArrowLeft, FaShoppingCart } from "react-icons/fa";
import { fetchListingById, formatListingPrice, type Listing } from "@/lib/api/listings";
import { initializeOrder } from "@/lib/api/orders";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

export default function ListingDetailsPage() {
  const params = useParams<{ id: string }>();
  const listingId = params.id;
  const router = useRouter();

  const [listing, setListing] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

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

        const data = await fetchListingById(listingId, session.access_token);

        if (mounted) {
          setListing(data);
          setError(null);
        }
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load listing");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    if (listingId) {
      load();
    }

    return () => {
      mounted = false;
    };
  }, [listingId, router]);

  const handlePurchase = async () => {
    if (!listing) {
      return;
    }

    setPurchaseError(null);
    setIsPurchasing(true);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace("/login");
        return;
      }

      const init = await initializeOrder(session.access_token, listing.id);
      const authUrl = init.payment.authorizationUrl;

      if (!authUrl) {
        throw new Error("Payment initialization succeeded but no payment URL was returned.");
      }

      window.location.assign(authUrl);
    } catch (purchaseInitError) {
      setPurchaseError(
        purchaseInitError instanceof Error
          ? purchaseInitError.message
          : "Failed to initialize purchase.",
      );
      setIsPurchasing(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-10 sm:px-10">
      <section className="space-y-6 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
          >
            <FaArrowLeft className="text-xs" />
            Back to marketplace
          </Link>

          <Link
            href="/dashboard"
            className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
          >
            Dashboard
          </Link>
        </div>

        {isLoading ? <p className="text-sm text-muted-foreground">Loading listing...</p> : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        {!isLoading && !error && listing ? (
          <article className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-background/40">
                {listing.screenshots[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={listing.screenshots[0]}
                    alt={listing.title}
                    className="h-[320px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
                    No screenshot available
                  </div>
                )}
              </div>

              {listing.screenshots.length > 1 ? (
                <div className="grid grid-cols-3 gap-3">
                  {listing.screenshots.slice(1, 4).map((shot, index) => (
                    <div key={`${shot}-${index}`} className="overflow-hidden rounded-xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shot} alt={`${listing.title} screenshot ${index + 2}`} className="h-24 w-full object-cover" />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-5 rounded-2xl border border-white/10 bg-background/45 p-5">
              <div>
                <p className="text-xs tracking-wide text-muted-foreground uppercase">Public Listing</p>
                <h1 className="mt-2 text-2xl font-semibold text-foreground">{listing.title}</h1>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="text-lg font-semibold text-foreground">{formatListingPrice(listing.price)}</p>
                </div>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
                  {listing.genre}
                </span>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Seller</p>
                {listing.owner.username ? (
                  <Link
                    href={`/u/${encodeURIComponent(listing.owner.username)}`}
                    className="mt-1 inline-flex text-sm text-foreground hover:text-blue-200 hover:underline"
                  >
                    @{listing.owner.username}
                  </Link>
                ) : (
                  <p className="mt-1 text-sm text-foreground">unknown</p>
                )}
              </div>

              <p className="text-sm leading-7 text-muted-foreground">{listing.description}</p>

              {listing.credentials.length > 0 ? (
                <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Credentials (blurred preview)
                  </p>
                  <div className="space-y-1">
                    {listing.credentials.map((credential, index) => (
                      <p key={`${credential.label}-${index}`} className="text-xs text-foreground/85">
                        {credential.label}: <span className="font-mono">{credential.value}</span>
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={handlePurchase}
                disabled={isPurchasing}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                <FaShoppingCart className="text-xs" />
                {isPurchasing ? "Redirecting to payment..." : "Buy now"}
              </button>

              {purchaseError ? <p className="text-sm text-red-300">{purchaseError}</p> : null}
            </div>
          </article>
        ) : null}
      </section>
    </main>
  );
}
