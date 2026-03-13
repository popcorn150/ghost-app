"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FaArrowRight, FaCompass, FaHome } from "react-icons/fa";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function NotFound() {
  const router = useRouter();
  const [destination, setDestination] = useState<"marketplace" | "home" | null>(null);

  useEffect(() => {
    let mounted = true;

    const resolve = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (session?.access_token) {
          setDestination("marketplace");
          router.replace("/marketplace");
        } else {
          setDestination("home");
          router.replace("/");
        }
      } catch {
        if (!mounted) return;
        setDestination("home");
        router.replace("/");
      }
    };

    resolve();

    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-4 py-12 sm:px-10">
      <section className="w-full rounded-3xl border border-white/10 bg-background/60 p-6 text-center shadow-xl shadow-black/30 backdrop-blur-sm sm:p-10">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">404</p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground sm:text-4xl">Page not found</h1>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          We couldn&apos;t find that page. You&apos;ll be redirected automatically.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
          >
            <FaHome className="text-xs" />
            Go to home
          </Link>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
          >
            <FaCompass className="text-xs" />
            Browse marketplace
          </Link>
        </div>

        <div className="mt-6 inline-flex items-center gap-2 text-xs text-muted-foreground">
          <FaArrowRight className="text-[10px]" />
          {destination === "marketplace"
            ? "Authenticated session detected. Redirecting to /marketplace..."
            : destination === "home"
              ? "No active session detected. Redirecting to /..."
              : "Checking your session..."}
        </div>
      </section>
    </main>
  );
}
