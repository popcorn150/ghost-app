"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchOrderStatus, type OrderStatusResponse } from "@/lib/api/orders";
import { confirmTournamentCheckout } from "@/lib/api/tournaments";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

type PaymentState = "loading" | "pending" | "paid" | "completed" | "disputed" | "cancelled" | "unknown" | "tournament_registered";

function parseOrderId(reference: string | null) {
  if (!reference) return null;
  const parts = reference.split("_");
  if (parts.length < 3 || parts[0] !== "ghost") return null;
  return parts[1] || null;
}

function isTournamentReference(reference: string | null) {
  return !!reference && reference.startsWith("gt_");
}

export default function PaymentCompletePage() {
  const [error, setError] = useState<string | null>(null);
  const [paymentState, setPaymentState] = useState<PaymentState>("loading");
  const [orderInfo, setOrderInfo] = useState<OrderStatusResponse | null>(null);

  const [initialOrderId, setInitialOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") || params.get("trxref") || params.get("tx_ref");
    if (isTournamentReference(ref)) {
      setInitialOrderId(null);
      return;
    }
    const fromReference = parseOrderId(ref);
    if (fromReference) {
      setInitialOrderId(fromReference);
      return;
    }
    if (ref) {
      setInitialOrderId(null);
      return;
    }
    try {
      setInitialOrderId(window.sessionStorage.getItem("ghost:last_order_id"));
    } catch {
      setInitialOrderId(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let pollId: number | null = null;

    const stopPolling = () => {
      if (pollId) window.clearInterval(pollId);
      pollId = null;
    };

    const updateStateFromStatus = (status: string) => {
      switch (status) {
        case "PENDING_PAYMENT":
          return "pending";
        case "PAID":
          return "paid";
        case "COMPLETED":
          return "completed";
        case "DISPUTED":
          return "disputed";
        case "CANCELLED":
          return "cancelled";
        default:
          return "unknown";
      }
    };

    const bootstrap = async () => {
      const supabase = getSupabaseClient();
      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      let session = initialSession;
      if (!session) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        session = refreshed.session;
      }

      if (!mounted) return;

      if (!session?.access_token) {
        const next = `/payment/complete${typeof window !== "undefined" ? window.location.search : ""}`;
        window.location.replace(buildLoginRedirect(next));
        return;
      }

      if (!initialOrderId) {
        const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
        const refFromQuery = params.get("reference") || params.get("trxref") || params.get("tx_ref");
        let tournamentReference = refFromQuery;
        if (!tournamentReference) {
          try {
            tournamentReference = window.sessionStorage.getItem("ghost:last_tournament_payment_ref");
          } catch {
            tournamentReference = null;
          }
        }

        if (isTournamentReference(tournamentReference)) {
          try {
            const result = await confirmTournamentCheckout(session.access_token, tournamentReference as string);
            if (!mounted) return;
            if (result.success) {
              setPaymentState("tournament_registered");
              setError(null);
              return;
            }
            setPaymentState("unknown");
            setError("Tournament payment is not confirmed yet. Please refresh shortly.");
            return;
          } catch (confirmError) {
            if (!mounted) return;
            setPaymentState("unknown");
            setError(confirmError instanceof Error ? confirmError.message : "Failed to confirm tournament payment.");
            return;
          }
        }

        setPaymentState("unknown");
        return;
      }

      const loadStatus = async () => {
        try {
          const status = await fetchOrderStatus(session.access_token, initialOrderId);
          if (!mounted) return;
          setOrderInfo(status);
          setPaymentState(updateStateFromStatus(status.status));
          setError(null);
          if (["PAID", "COMPLETED", "DISPUTED", "CANCELLED"].includes(status.status)) {
            stopPolling();
          }
        } catch (loadError) {
          if (!mounted) return;
          setError(loadError instanceof Error ? loadError.message : "Failed to load order status.");
        }
      };

      await loadStatus();
      pollId = window.setInterval(loadStatus, 6000);
    };

    bootstrap().catch((reason) => {
      if (!mounted) return;
      setError(reason instanceof Error ? reason.message : "Failed to complete redirect.");
    });

    return () => {
      mounted = false;
      stopPolling();
    };
  }, [initialOrderId]);

  const headline = (() => {
    switch (paymentState) {
      case "pending":
        return "Payment pending";
      case "paid":
        return "Payment received";
      case "completed":
        return "Order completed";
      case "tournament_registered":
        return "Tournament registration confirmed";
      case "disputed":
        return "Order disputed";
      case "cancelled":
        return "Payment cancelled";
      case "unknown":
        return "Payment update";
      default:
        return "Finalizing payment...";
    }
  })();

  const detail = (() => {
    switch (paymentState) {
      case "pending":
        return "We are confirming your payment. This can take a minute. You can safely close this page.";
      case "paid":
        return "Protected delivery has started and the relevant details are now available in your dashboard.";
      case "completed":
        return "Escrow has been completed successfully.";
      case "tournament_registered":
        return "Your tournament payment has been confirmed. Your registration pass is now available in your dashboard tournament tab.";
      case "disputed":
        return "This order is under admin review. You can follow the dispute thread in messages.";
      case "cancelled":
        return "We could not confirm payment. If you were charged, contact support.";
      case "unknown":
        return "We could not determine the order status. Please check your dashboard.";
      default:
        return "Finalizing payment...";
    }
  })();

  return (
    <main className="flex min-h-screen items-center justify-center px-3">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-card/70 px-5 py-4 text-center shadow-xl shadow-black/30 backdrop-blur-sm">
        <p className="text-sm font-medium text-foreground">{headline}</p>
        <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
        {orderInfo?.accountTitle ? (
          <p className="mt-3 text-xs text-foreground/80">
            Listing: <span className="font-medium text-foreground">{orderInfo.accountTitle}</span>
          </p>
        ) : null}
        {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110"
          >
            Go to dashboard
          </Link>
          {orderInfo?.orderId ? (
            <Link
              href={`/messages/${orderInfo.orderId}`}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10"
            >
              View order messages
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
