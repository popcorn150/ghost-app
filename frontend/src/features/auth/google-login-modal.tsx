"use client";

import { useEffect } from "react";
import { FaTimes } from "react-icons/fa";
import { GoogleLoginButton } from "./google-login-button";

type GoogleLoginModalProps = {
  open: boolean;
  nextPath?: string;
  onClose: () => void;
};

export function GoogleLoginModal({ open, nextPath, onClose }: GoogleLoginModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
        aria-label="Close login modal"
      />
      <section className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-card/95 p-6 text-center shadow-2xl shadow-black/40">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-foreground hover:bg-white/10"
          aria-label="Close"
        >
          <FaTimes />
        </button>
        <p className="text-xs tracking-wide text-muted-foreground uppercase">Ghost Auth</p>
        <h2 className="mt-2 text-xl font-semibold text-foreground">Continue with Google</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Secured provider powered by Google. We never see your password.
          Sign in to access listings, your dashboard, and publishing tools.
        </p>
        <div className="mt-5">
          <GoogleLoginButton nextPath={nextPath} />
        </div>
      </section>
    </div>
  );
}
