"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { buildLoginRedirect } from "@/features/auth/login-redirect";

type AuthGateProps = {
  children: React.ReactNode;
};

export function AuthGate({ children }: AuthGateProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let mounted = true;
    const supabase = getSupabaseClient();
    const loginUrl = buildLoginRedirect(pathname || "/dashboard");

    const redirectToLogin = () => {
      router.replace(loginUrl);
      // Fallback in case client router navigation gets stuck.
      window.setTimeout(() => {
        window.location.replace(loginUrl);
      }, 120);
    };

    const bootstrap = async () => {
      const { data } = await supabase.auth.getSession();

      if (!mounted) {
        return;
      }

      setSession(data.session);
      setIsLoading(false);

      if (!data.session) {
        redirectToLogin();
      }
    };

    bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);

      if (event === "SIGNED_OUT") {
        redirectToLogin();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="rounded-2xl border border-white/10 bg-card/70 px-5 py-3 text-sm text-muted-foreground">
          Checking session...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="rounded-2xl border border-white/10 bg-card/70 px-5 py-3 text-sm text-muted-foreground">
          Redirecting to login...
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
