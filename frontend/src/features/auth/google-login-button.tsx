"use client";

import { useState } from "react";
import { FaGoogle } from "react-icons/fa";
import { useRouter } from "next/navigation";

type GoogleLoginButtonProps = {
  nextPath?: string;
};

export function GoogleLoginButton({ nextPath = "/dashboard" }: GoogleLoginButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSignIn = async () => {
    setIsLoading(true);
    router.push(nextPath);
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
        {isLoading ? "Opening demo..." : "Explore Demo"}
      </button>

    </div>
  );
}
