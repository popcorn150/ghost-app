"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FaComments } from "react-icons/fa";
import { fetchMyCredentialRequests, type CredentialRequestSummary } from "@/lib/api/messaging";
import { fetchMyProfile } from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function RequestsPage() {
  const [requests, setRequests] = useState<CredentialRequestSummary[]>([]);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          throw new Error("Session expired. Please sign in again.");
        }

        const [profile, rows] = await Promise.all([
          fetchMyProfile(session.access_token),
          fetchMyCredentialRequests(session.access_token),
        ]);

        if (!mounted) {
          return;
        }

        setMyProfileId(profile.id);
        setRequests(rows);
        setError(null);
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load requests.");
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
  }, []);

  const sortedRequests = useMemo(
    () =>
      [...requests]
        .filter((request) => (showResolved ? true : request.status === "PENDING"))
        .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
    [requests, showResolved],
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl px-3 py-12 sm:px-10">
      <section className="w-full space-y-5 py-1 sm:py-2">
        <header className="space-y-2">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Escrow Support</p>
          <h1 className="text-2xl font-semibold text-foreground">Delivery Detail Requests</h1>
          <p className="text-sm text-muted-foreground">
            Requests for additional delivery details are managed here.
          </p>
          <label className="inline-flex items-center gap-2 pt-1 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(event) => setShowResolved(event.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/20 bg-background/70"
            />
            Show resolved requests
          </label>
        </header>

        {isLoading ? (
          <div className="space-y-3">
            <div className="ghost-skeleton h-20" />
            <div className="ghost-skeleton h-20" />
            <div className="ghost-skeleton h-20" />
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        {!isLoading && !error && sortedRequests.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-background/55 p-5 text-sm text-muted-foreground">
            No {showResolved ? "" : "active "}credential requests yet.
          </div>
        ) : null}

        {!isLoading && !error && sortedRequests.length > 0 ? (
          <div className="grid gap-3">
            {sortedRequests.map((request) => {
              const isBuyer = request.buyerId === myProfileId;
              const counterpart = isBuyer ? request.seller : request.buyer;

              return (
                <article
                  key={request.id}
                  className="rounded-2xl border border-white/10 bg-background/55 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-medium text-foreground">{request.order.account.title}</h2>
                      <p className="text-xs text-muted-foreground">
                        Order: {request.orderId} • Request: {request.status}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        You are {isBuyer ? "buyer" : "seller"}. With: {counterpart.username || counterpart.email}
                      </p>
                    </div>

                    <Link
                      href={`/messages/${request.orderId}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                    >
                      <FaComments />
                      Open chat
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </main>
  );
}
