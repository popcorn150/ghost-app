"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaCheckCircle, FaClock, FaExclamationTriangle } from "react-icons/fa";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function PaymentCompletePage() {
  const router = useRouter();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const hasPaymentReference = Boolean(reference);
  const isSuccess = status === "success" || (hasPaymentReference && status === null);
  const isPending = status === "pending";

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      const supabase = getSupabaseClient();
      const params = new URLSearchParams(window.location.search);
      if (mounted) {
        setReference(
          params.get("reference") || params.get("trxref") || params.get("tx_ref"),
        );
        const paystackStatus = params.get("status");
        setStatus(paystackStatus);
      }

      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      let session = initialSession;
      if (!session) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        session = refreshed.session;
      }

      if (!mounted) {
        return;
      }

      setHasSession(Boolean(session));

      if (session && (isSuccess || isPending || hasPaymentReference)) {
        window.setTimeout(() => {
          window.location.replace("/dashboard");
        }, 900);
        return;
      }

      if (!session && hasPaymentReference) {
        const next = encodeURIComponent(`/payment/complete${window.location.search}`);
        window.setTimeout(() => {
          window.location.replace(`/login?next=${next}`);
        }, 900);
      }
    };

    bootstrap();

    return () => {
      mounted = false;
    };
  }, [hasPaymentReference, isPending, isSuccess, router]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12 sm:px-10">
      <section className="space-y-6 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-8">
        <header className="space-y-3">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Payment Callback</p>
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Payment status received</h1>
        </header>

        <div className="rounded-2xl border border-white/10 bg-background/50 p-5">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs">
            {isSuccess ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-emerald-300">
                <FaCheckCircle /> Success
              </span>
            ) : isPending ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3 py-1 text-amber-300">
                <FaClock /> Pending
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-red-400/15 px-3 py-1 text-red-300">
                <FaExclamationTriangle /> Unconfirmed
              </span>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            We received your return from Paystack. Final order/escrow state is confirmed by webhook.
          </p>

          {hasSession === false ? (
            <p className="mt-3 text-xs text-amber-300">
              Session not found on this browser. Redirecting to login...
            </p>
          ) : null}

          {reference ? (
            <p className="mt-3 text-xs text-foreground/80">
              Reference: <span className="font-mono">{reference}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/marketplace"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm text-foreground hover:bg-white/10"
          >
            Back to Marketplace
          </Link>
        </div>
      </section>
    </main>
  );
}
