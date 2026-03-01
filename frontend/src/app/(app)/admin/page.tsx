"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchAdminAuditLogs,
  fetchAdminDisputes,
  freezeDispute,
  resolveDispute,
  unfreezeDispute,
  type AdminAuditLogItem,
  type AdminDispute,
} from "@/lib/api/admin-disputes";
import { fetchMyProfile, type ProfileMe } from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.toLowerCase() ?? null;

export default function AdminPage() {
  const [accessReady, setAccessReady] = useState(false);
  const [profile, setProfile] = useState<ProfileMe | null>(null);
  const [adminApiKey, setAdminApiKey] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activeView, setActiveView] = useState<"active" | "closed">("active");
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [logs, setLogs] = useState<AdminAuditLogItem[]>([]);
  const [loadingDisputes, setLoadingDisputes] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<Record<string, string>>({});

  useEffect(() => {
    let mounted = true;

    const boot = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (mounted) {
            setError("Session expired. Sign in again.");
          }
          return;
        }

        const me = await fetchMyProfile(session.access_token);

        if (!mounted) {
          return;
        }

        if (ADMIN_EMAIL && me.email.toLowerCase() !== ADMIN_EMAIL) {
          setError("Unauthorized for admin panel.");
          setAccessReady(true);
          return;
        }

        setProfile(me);
        setAccessReady(true);
      } catch (bootError) {
        if (mounted) {
          setError(bootError instanceof Error ? bootError.message : "Failed to initialize admin panel.");
          setAccessReady(true);
        }
      }
    };

    boot();

    return () => {
      mounted = false;
    };
  }, []);

  const loadAdminData = async (key: string) => {
    setLoadingDisputes(true);
    setLoadingLogs(true);
    setError(null);

    try {
      const [nextDisputes, nextLogs] = await Promise.all([
        fetchAdminDisputes(key),
        fetchAdminAuditLogs(key, { page: 1, limit: 15 }),
      ]);

      setDisputes(nextDisputes);
      setLogs(nextLogs.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load admin data.");
    } finally {
      setLoadingDisputes(false);
      setLoadingLogs(false);
    }
  };

  const handleUnlock = async (event: FormEvent) => {
    event.preventDefault();
    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    setIsUnlocked(true);
    await loadAdminData(adminApiKey.trim());
  };

  const runAction = async (
    disputeId: string,
    fn: (key: string, id: string) => Promise<unknown>,
  ) => {
    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    setActionBusyId(disputeId);
    setError(null);

    try {
      await fn(adminApiKey.trim(), disputeId);
      await loadAdminData(adminApiKey.trim());
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Admin action failed.");
    } finally {
      setActionBusyId(null);
    }
  };

  const visibleDisputes = useMemo(() => {
    const activeStatuses = new Set(["OPEN", "SELLER_WARNED"]);
    const closedStatuses = new Set(["RESOLVED_BUYER_REFUND", "RESOLVED_SELLER_RELEASE", "CLOSED"]);

    return disputes.filter((dispute) =>
      activeView === "active" ? activeStatuses.has(dispute.status) : closedStatuses.has(dispute.status),
    );
  }, [activeView, disputes]);

  if (!accessReady) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-6xl px-6 py-12 sm:px-10">
        <section className="w-full rounded-3xl border border-white/10 bg-card/75 p-6 text-sm text-muted-foreground">
          Checking admin access...
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl px-6 py-12 sm:px-10">
      <section className="w-full space-y-6 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Private Admin</p>
            <h1 className="text-2xl font-semibold text-foreground">Dispute Control Room</h1>
            {profile ? <p className="text-xs text-muted-foreground">Signed in as {profile.email}</p> : null}
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
          >
            Back to Dashboard
          </Link>
        </header>

        {!isUnlocked ? (
          <form onSubmit={handleUnlock} className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
            <p className="text-sm text-muted-foreground">
              Enter admin API key to unlock dispute actions. Key is not stored permanently.
            </p>
            <input
              type="password"
              value={adminApiKey}
              onChange={(event) => setAdminApiKey(event.target.value)}
              placeholder="Enter admin API key"
              className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
            />
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Unlock Admin Panel
            </button>
          </form>
        ) : null}

        {isUnlocked ? (
          <>
            <section className="rounded-2xl border border-white/10 bg-background/50 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveView("active")}
                  className={`rounded-lg px-3 py-1.5 text-xs ${
                    activeView === "active"
                      ? "bg-primary font-medium text-primary-foreground"
                      : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                  }`}
                >
                  Active Disputes
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("closed")}
                  className={`rounded-lg px-3 py-1.5 text-xs ${
                    activeView === "closed"
                      ? "bg-primary font-medium text-primary-foreground"
                      : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                  }`}
                >
                  Closed Disputes
                </button>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
              <h2 className="text-sm font-medium text-foreground">
                {activeView === "active" ? "Active Disputes" : "Closed Disputes"}
              </h2>
              {loadingDisputes ? <p className="text-xs text-muted-foreground">Loading disputes...</p> : null}
              {!loadingDisputes && visibleDisputes.length === 0 ? (
                <p className="text-xs text-muted-foreground">No disputes found.</p>
              ) : null}

              <div className="space-y-3">
                {visibleDisputes.map((dispute) => (
                  <article key={dispute.id} className="rounded-xl border border-white/10 bg-card/70 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">{dispute.order.account.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Dispute: {dispute.id} • Order: {dispute.orderId}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Status: {dispute.status} • Escrow: {dispute.escrow.status} • Order: {dispute.order.status}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Buyer: {dispute.order.buyerProfile.username || dispute.order.buyerProfile.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Seller: {dispute.order.sellerProfile.username || dispute.order.sellerProfile.email}
                        </p>
                      </div>
                    </div>

                    {activeView === "active" ? (
                      <>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          <button
                            type="button"
                            onClick={() => runAction(dispute.id, freezeDispute)}
                            disabled={actionBusyId === dispute.id}
                            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
                          >
                            Freeze
                          </button>
                          <button
                            type="button"
                            onClick={() => runAction(dispute.id, unfreezeDispute)}
                            disabled={actionBusyId === dispute.id}
                            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
                          >
                            Unfreeze
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(dispute.id, (key, id) =>
                                resolveDispute(key, id, "BUYER_REFUND", actionNote[dispute.id]),
                              )
                            }
                            disabled={actionBusyId === dispute.id}
                            className="rounded-lg bg-red-500/85 px-2.5 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
                          >
                            Refund Buyer
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(dispute.id, (key, id) =>
                                resolveDispute(key, id, "SELLER_RELEASE", actionNote[dispute.id]),
                              )
                            }
                            disabled={actionBusyId === dispute.id}
                            className="rounded-lg bg-emerald-500/85 px-2.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
                          >
                            Release Seller
                          </button>
                        </div>

                        <textarea
                          value={actionNote[dispute.id] ?? ""}
                          onChange={(event) =>
                            setActionNote((prev) => ({
                              ...prev,
                              [dispute.id]: event.target.value,
                            }))
                          }
                          placeholder="Optional admin note"
                          className="mt-2 w-full rounded-lg border border-white/15 bg-background/60 px-2.5 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                          rows={2}
                        />
                      </>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>

            <section className="space-y-2 rounded-2xl border border-white/10 bg-background/50 p-4">
              <h2 className="text-sm font-medium text-foreground">Recent Audit Logs</h2>
              {loadingLogs ? <p className="text-xs text-muted-foreground">Loading logs...</p> : null}
              {!loadingLogs && logs.length === 0 ? <p className="text-xs text-muted-foreground">No logs found.</p> : null}
              {logs.map((log) => (
                <article key={log.id} className="rounded-lg border border-white/10 bg-card/70 p-2.5 text-xs">
                  <p className="text-foreground">{log.action}</p>
                  <p className="text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()} • Dispute: {log.disputeId || "-"} • Order: {log.orderId || "-"}
                  </p>
                </article>
              ))}
            </section>
          </>
        ) : null}

        {error ? <p className="text-sm text-red-300">{error}</p> : null}
      </section>
    </main>
  );
}
