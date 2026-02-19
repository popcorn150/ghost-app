"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    setIsLoading(true);

    try {
      // Local sign-out avoids network delays and clears session immediately.
      await supabase.auth.signOut({ scope: "local" });
    } finally {
      router.replace("/login");
      window.setTimeout(() => {
        window.location.replace("/login");
      }, 120);
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground/90 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {isLoading ? "Signing out..." : "Logout"}
    </button>
  );
}
