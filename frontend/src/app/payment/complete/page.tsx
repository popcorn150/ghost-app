"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function PaymentCompletePage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      const params = new URLSearchParams(window.location.search);
      const reference = params.get("reference") || params.get("trxref") || params.get("tx_ref");
      const hasPaymentReference = Boolean(reference);
      const supabase = getSupabaseClient();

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

      if (session) {
        window.location.replace("/dashboard");
        return;
      }

      if (!session && hasPaymentReference) {
        const next = encodeURIComponent(`/payment/complete${window.location.search}`);
        window.location.replace(`/login?next=${next}`);
        return;
      }

      window.location.replace("/login");
    };

    bootstrap().catch((reason) => {
      if (!mounted) {
        return;
      }

      const message = reason instanceof Error ? reason.message : "Failed to complete redirect.";
      setError(message);
    });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center px-3">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-card/70 px-5 py-4 text-center shadow-xl shadow-black/30 backdrop-blur-sm">
        <p className="text-sm text-muted-foreground">Finalizing payment...</p>
        {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
      </section>
    </main>
  );
}
