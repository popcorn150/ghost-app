"use client";

import { useEffect } from "react";
import { resolvePostLoginPath } from "@/features/auth/post-login-path";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const SESSION_WAIT_TIMEOUT_MS = 2500;
const PROFILE_RESOLVE_TIMEOUT_MS = 1500;

function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timeoutId = window.setTimeout(() => resolve(fallback), timeoutMs);
    promise
      .then((value) => {
        window.clearTimeout(timeoutId);
        resolve(value);
      })
      .catch(() => {
        window.clearTimeout(timeoutId);
        resolve(fallback);
      });
  });
}

function waitForSession(timeoutMs: number) {
  return new Promise<string | null>((resolve) => {
    const supabase = getSupabaseClient();
    const startedAt = Date.now();

    const readSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.access_token) {
        resolve(session.access_token);
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        resolve(null);
        return;
      }

      window.setTimeout(readSession, 120);
    };

    readSession().catch(() => resolve(null));
  });
}

export default function AuthCallbackPage() {
  useEffect(() => {
    const finishAuth = async () => {
      const nextPath = new URLSearchParams(window.location.search).get("next");
      // Safer fallback: onboarding can route ACTIVE users to dashboard,
      // while still handling brand-new users correctly.
      const fallbackPath = nextPath && nextPath.startsWith("/") ? nextPath : "/onboarding";

      const accessToken = await waitForSession(SESSION_WAIT_TIMEOUT_MS);
      if (!accessToken) {
        window.location.replace(buildLoginRedirect(fallbackPath));
        return;
      }

      const destination = await raceWithTimeout(
        resolvePostLoginPath({
          accessToken,
          nextPath,
        }),
        PROFILE_RESOLVE_TIMEOUT_MS,
        fallbackPath,
      );

      window.location.replace(destination);
    };

    finishAuth().catch(() => {
      window.location.replace(buildLoginRedirect("/onboarding"));
    });
  }, []);

  return null;
}
