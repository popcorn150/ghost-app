"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FaChevronDown, FaChevronUp, FaClock, FaExchangeAlt } from "react-icons/fa";
import {
  fetchOwnedAccounts,
  releaseEscrowFunds,
  requestAdditionalCredentials,
  type OwnedAccountOrder,
} from "@/lib/api/orders";
import { getSupabaseClient } from "@/lib/supabase/client";

function formatRemaining(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function BuyerEscrowWidget() {
  const router = useRouter();
  const [isMinimized, setIsMinimized] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [activeEscrows, setActiveEscrows] = useState<OwnedAccountOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoadingAction, setIsLoadingAction] = useState<"release" | "request" | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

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
            setActiveEscrows([]);
          }
          return;
        }

        const owned = await fetchOwnedAccounts(session.access_token);

        if (!mounted) {
          return;
        }

        const runningEscrows = owned.filter((item) => {
          if (item.orderStatus !== "PAID" || !item.escrow || item.escrow.paused) {
            return false;
          }

          if (!item.escrow.expiresAt) {
            return false;
          }

          return new Date(item.escrow.expiresAt).getTime() > Date.now();
        });

        setActiveEscrows(runningEscrows);

        if (runningEscrows.length === 0) {
          setSelectedOrderId(null);
        } else if (!selectedOrderId || !runningEscrows.find((item) => item.orderId === selectedOrderId)) {
          setSelectedOrderId(runningEscrows[0]?.orderId ?? null);
        }

        setError(null);
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load escrow timers");
        }
      }
    };

    load();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        load();
      }
    }, 20_000);

    return () => {
      mounted = false;
      window.clearInterval(poll);
    };
  }, [selectedOrderId]);

  const selectedEscrow = useMemo(
    () => activeEscrows.find((item) => item.orderId === selectedOrderId) ?? null,
    [activeEscrows, selectedOrderId],
  );

  const remaining = useMemo(() => {
    if (!selectedEscrow?.escrow?.expiresAt) {
      return "00:00:00";
    }

    const expiresAt = new Date(selectedEscrow.escrow.expiresAt).getTime();
    return formatRemaining(expiresAt - now);
  }, [selectedEscrow, now]);

  const runAction = async (action: "release" | "request") => {
    if (!selectedEscrow) {
      return;
    }

    setStatusMessage(null);
    setError(null);
    setIsLoadingAction(action);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      if (action === "release") {
        await releaseEscrowFunds(session.access_token, selectedEscrow.orderId);
        setStatusMessage("Funds released to seller successfully.");
      } else {
        await requestAdditionalCredentials(
          session.access_token,
          selectedEscrow.orderId,
          "I still found linked accounts. Please provide additional credentials for full ownership transfer.",
        );
        setStatusMessage("Additional credentials requested from seller.");
        router.push(`/messages/${selectedEscrow.orderId}`);
      }

      const refreshed = await fetchOwnedAccounts(session.access_token);
      const runningEscrows = refreshed.filter((item) => {
        if (item.orderStatus !== "PAID" || !item.escrow || item.escrow.paused) {
          return false;
        }

        if (!item.escrow.expiresAt) {
          return false;
        }

        return new Date(item.escrow.expiresAt).getTime() > Date.now();
      });

      setActiveEscrows(runningEscrows);
      if (runningEscrows.length > 0 && !runningEscrows.find((item) => item.orderId === selectedEscrow.orderId)) {
        setSelectedOrderId(runningEscrows[0].orderId);
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed.");
    } finally {
      setIsLoadingAction(null);
    }
  };

  if (activeEscrows.length === 0) {
    return null;
  }

  return (
    <aside className="fixed right-4 bottom-4 z-50 w-[330px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-card/95 p-3 shadow-2xl shadow-black/40 backdrop-blur-sm">
      <button
        type="button"
        onClick={() => setIsMinimized((prev) => !prev)}
        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-sm text-foreground hover:bg-white/10"
      >
        <span className="inline-flex items-center gap-2">
          <FaClock className="text-xs text-blue-300" />
          Buyer Escrow Timer
        </span>
        {isMinimized ? <FaChevronUp className="text-xs" /> : <FaChevronDown className="text-xs" />}
      </button>

      {!isMinimized && selectedEscrow ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl border border-white/10 bg-background/55 p-3">
            <p className="text-xs text-muted-foreground">Current order</p>
            <p className="mt-1 text-sm font-medium text-foreground">{selectedEscrow.account.title}</p>
            <p className="mt-2 text-xs text-muted-foreground">Time to auto-release</p>
            <p className="text-lg font-semibold text-foreground">{remaining}</p>
          </div>

          {activeEscrows.length > 1 ? (
            <label className="block space-y-1">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <FaExchangeAlt className="text-[10px]" /> Switch escrow
              </span>
              <select
                value={selectedEscrow.orderId}
                onChange={(event) => setSelectedOrderId(event.target.value)}
                className="w-full rounded-lg border border-white/15 bg-background/55 px-2.5 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
              >
                {activeEscrows.map((item) => (
                  <option key={item.orderId} value={item.orderId}>
                    {item.account.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => runAction("release")}
              disabled={isLoadingAction !== null}
              className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoadingAction === "release" ? "Releasing..." : "Release funds to seller"}
            </button>
            <button
              type="button"
              onClick={() => runAction("request")}
              disabled={isLoadingAction !== null}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoadingAction === "request" ? "Requesting..." : "Request additional creds"}
            </button>
          </div>

          {statusMessage ? <p className="text-xs text-emerald-300">{statusMessage}</p> : null}
          {error ? <p className="text-xs text-red-300">{error}</p> : null}
        </div>
      ) : null}
    </aside>
  );
}
