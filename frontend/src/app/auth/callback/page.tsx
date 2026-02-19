"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { resolvePostLoginPath } from "@/features/auth/post-login-path";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const finishAuth = async () => {
      try {
        const supabase = getSupabaseClient();
        const nextPath = new URLSearchParams(window.location.search).get("next");

        // Trigger session detection after OAuth redirect.
        const { data, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        if (!data.session) {
          throw new Error("No session created after OAuth callback.");
        }

        const destination = await resolvePostLoginPath({
          accessToken: data.session.access_token,
          nextPath,
        });
        router.replace(destination);
      } catch (callbackError) {
        if (mounted) {
          const message =
            callbackError instanceof Error
              ? callbackError.message
              : "Authentication callback failed.";
          setError(message);
        }
      }
    };

    finishAuth();

    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-card/75 p-6 text-center shadow-xl shadow-black/30 backdrop-blur-sm">
        <h1 className="text-lg font-medium text-foreground">Completing sign in...</h1>
        {error ? (
          <p className="mt-3 text-sm text-red-300">{error}</p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Please wait a moment.</p>
        )}
      </section>
    </main>
  );
}
