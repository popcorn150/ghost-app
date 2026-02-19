"use client";

import { useState } from "react";
import { FaGoogle } from "react-icons/fa";
import { getSupabaseClient } from "@/lib/supabase/client";

type GoogleLoginButtonProps = {
  nextPath?: string;
};

export function GoogleLoginButton({ nextPath = "/dashboard" }: GoogleLoginButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    const supabase = getSupabaseClient();
    setIsLoading(true);
    setError(null);

    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (signInError) {
      setError(signInError.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={isLoading}
        className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <FaGoogle className="text-sm" />
        {isLoading ? "Redirecting..." : "Continue with Google"}
      </button>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}
    </div>
  );
}
