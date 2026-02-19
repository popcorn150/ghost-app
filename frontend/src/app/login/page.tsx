"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { FaDiscord, FaGithub } from "react-icons/fa";
import { GoogleLoginButton } from "@/features/auth/google-login-button";
import { resolvePostLoginPath } from "@/features/auth/post-login-path";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const router = useRouter();
  const nextPath = useMemo(() => {
    if (typeof window === "undefined") {
      return "/dashboard";
    }

    return new URLSearchParams(window.location.search).get("next") || "/dashboard";
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.access_token) {
        const destination = await resolvePostLoginPath({
          accessToken: session.access_token,
          nextPath,
        });
        router.replace(destination);
      }
    };

    checkSession();
  }, [nextPath, router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl items-center px-6 py-14 sm:px-10">
      <section className="w-full rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-10">
        <div className="mb-8 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs tracking-wide text-foreground/85 uppercase">
          <FaGithub className="text-base text-foreground/80" />
          <span>x</span>
          <FaDiscord className="text-base text-blue-300" />
          <span>ghost auth</span>
        </div>

        <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">Sign in to Ghost</h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
          Google OAuth only. No email/password flow. Session stays active so testing remains fast.
        </p>

        <div className="mt-8 max-w-sm">
          <GoogleLoginButton nextPath={nextPath} />
        </div>

        <p className="mt-8 text-sm text-muted-foreground">
          Want to review the theme first? <Link className="text-blue-300 hover:text-blue-200" href="/">Go back home</Link>
        </p>
      </section>
    </main>
  );
}
