"use client";

import { useEffect, useState } from "react";
import { FaComments, FaGlobe, FaKey, FaPlusSquare, FaShieldAlt, FaUserCog } from "react-icons/fa";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/logout-button";
import { fetchUnreadNotificationCount } from "@/lib/api/notifications";
import { fetchOwnedAccounts, type OwnedAccountOrder } from "@/lib/api/orders";
import { fetchMyProfile, type ProfileMe } from "@/lib/api/profile";
import { formatListingPrice } from "@/lib/api/listings";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

type DashboardTab = "overview" | "owned";

export default function DashboardPage() {
  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.toLowerCase() ?? null;
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [profile, setProfile] = useState<ProfileMe | null>(null);
  const [ownedAccounts, setOwnedAccounts] = useState<OwnedAccountOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ownedError, setOwnedError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOwnedLoading, setIsOwnedLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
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
          if (mounted) {
            setError("No active access token found.");
            setIsLoading(false);
          }
          return;
        }

        const [me, owned] = await Promise.all([
          fetchMyProfile(session.access_token),
          fetchOwnedAccounts(session.access_token),
        ]);

        if (mounted) {
          if (me.status === "INCOMPLETE") {
            router.replace("/onboarding");
            return;
          }

          setProfile(me);
          setOwnedAccounts(owned);
          setError(null);
          setOwnedError(null);
        }

        const notificationSummary = await fetchUnreadNotificationCount(session.access_token);
        if (mounted) {
          setUnreadNotifications(notificationSummary.unreadCount);
        }
      } catch (loadError) {
        if (mounted) {
          const message =
            loadError instanceof Error ? loadError.message : "Failed to verify backend auth.";
          setError(message);
          setOwnedError(message);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
          setIsOwnedLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    let mounted = true;

    const pollUnread = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token || !mounted) {
          return;
        }

        const summary = await fetchUnreadNotificationCount(session.access_token);
        if (mounted) {
          setUnreadNotifications(summary.unreadCount);
        }
      } catch {
        // ignore transient failures and keep previous count
      }
    };

    const intervalId = window.setInterval(pollUnread, 15_000);
    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const canAccessAdmin = Boolean(profile && (!adminEmail || profile.email.toLowerCase() === adminEmail));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl px-6 py-12 sm:px-10">
      <section className="w-full space-y-8 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Private Area</p>
            <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">Dashboard</h1>
          </div>
          <LogoutButton />
        </header>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`rounded-xl px-4 py-2 text-sm ${
              activeTab === "overview"
                ? "bg-primary font-medium text-primary-foreground"
                : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("owned")}
            className={`rounded-xl px-4 py-2 text-sm ${
              activeTab === "owned"
                ? "bg-primary font-medium text-primary-foreground"
                : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
            }`}
          >
            Accounts Owned
          </button>
        </div>

        {activeTab === "overview" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs text-emerald-300">
                  <FaUserCog />
                  Account Controls
                </div>
                <p className="text-sm text-muted-foreground">
                  Manage your personal profile and seller settings here.
                </p>
              </article>

              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-400/15 px-3 py-1 text-xs text-blue-300">
                  <FaShieldAlt />
                  Backend Guard Check
                </div>
                <p className="text-sm text-muted-foreground">
                  `/profile/me` is called with your bearer token to confirm backend auth.
                </p>
              </article>
            </div>

            <section className={`grid gap-4 ${canAccessAdmin ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
                  <FaPlusSquare className="text-blue-300" />
                  Manage Listings
                </div>
                <p className="text-sm text-muted-foreground">
                  Create, edit, and control listing visibility from your private dashboard.
                </p>
                <Link
                  href="/sell"
                  className="mt-4 inline-flex rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                >
                  Create Listing
                </Link>
              </article>

              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
                  <FaGlobe className="text-cyan-300" />
                  Marketplace
                </div>
                <p className="text-sm text-muted-foreground">
                  Browse and buy uploaded accounts from other authenticated users.
                </p>
              </article>

              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <Link
                  href="/marketplace"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
                >
                  Visit Marketplace
                </Link>
              </article>

              <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
                  <FaComments className="text-amber-300" />
                  Escrow Messages
                  {unreadNotifications > 0 ? (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-muted-foreground">
                  View buyer and seller credential-request conversations.
                </p>
                <Link
                  href="/requests"
                  className="mt-4 inline-flex rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                >
                  Open Requests{unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
                </Link>
              </article>

              {canAccessAdmin ? (
                <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
                  <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
                    <FaShieldAlt className="text-red-300" />
                    Admin Control
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Private dispute control room for manual freeze/refund/release decisions.
                  </p>
                  <Link
                    href="/admin"
                    className="mt-4 inline-flex rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                  >
                    Open Admin
                  </Link>
                </article>
              ) : null}
            </section>

            <section className="rounded-2xl border border-white/10 bg-background/55 p-5">
              <h2 className="text-sm font-medium text-foreground">Current User</h2>

              {isLoading ? (
                <p className="mt-3 text-sm text-muted-foreground">Checking backend session...</p>
              ) : null}

              {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

              {profile ? (
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">ID</dt>
                    <dd className="mt-1 break-all text-foreground">{profile.id}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="mt-1 break-all text-foreground">{profile.email}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Profile Status</dt>
                    <dd className="mt-1 text-foreground">{profile.status}</dd>
                  </div>
                </dl>
              ) : null}
            </section>
          </>
        ) : (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="text-lg font-medium text-foreground">Accounts Owned</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Purchased accounts appear here with visible credentials for the buyer.
              </p>
            </header>

            {isOwnedLoading ? (
              <p className="text-sm text-muted-foreground">Loading owned accounts...</p>
            ) : null}

            {ownedError ? <p className="text-sm text-red-300">{ownedError}</p> : null}

            {!isOwnedLoading && !ownedError && ownedAccounts.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-muted-foreground">No purchased accounts yet.</p>
              </div>
            ) : null}

            {!isOwnedLoading && !ownedError && ownedAccounts.length > 0 ? (
              <div className="grid gap-4">
                {ownedAccounts.map((owned) => (
                  <article key={owned.orderId} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-medium text-foreground">{owned.account.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          Order: {owned.orderId} • Status: {owned.orderStatus}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {formatListingPrice(owned.account.price)}
                      </p>
                    </div>

                    <p className="mt-3 text-sm text-muted-foreground">{owned.account.description}</p>

                    <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-background/50 p-3">
                      <p className="inline-flex items-center gap-2 text-xs tracking-wide text-muted-foreground uppercase">
                        <FaKey className="text-blue-300" /> Credentials (buyer visible)
                      </p>
                      {owned.account.credentials.length > 0 ? (
                        <div className="space-y-1.5">
                          {owned.account.credentials.map((credential, index) => (
                            <p key={`${credential.label}-${index}`} className="text-xs text-foreground/90">
                              {credential.label}: <span className="font-mono">{credential.value}</span>
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No credentials attached.</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        )}
      </section>
    </main>
  );
}
