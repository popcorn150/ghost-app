"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FaCheckCircle, FaShieldAlt, FaSteam } from "react-icons/fa";
import { GoogleLoginModal } from "@/features/auth/google-login-modal";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const gameVisuals = [
  {
    title: "Call of Duty",
    image:
      "https://image.api.playstation.com/vulcan/ap/rnd/202503/2819/346190abf755e3883d1353fbc8d8ccb7e1acf076f1138d6b.jpg",
  },
  {
    title: "Fortnite",
    image:
      "https://i.ytimg.com/vi/9zJK2qBcSYs/hq720.jpg?sqp=-oaymwEhCK4FEIIDSFryq4qpAxMIARUAAAAAGAElAADIQj0AgKJD&rs=AOn4CLCN5m1VlQKsNqg6EpcDobzPdFfC_w",
  },
  {
    title: "eFootball / PES",
    image:
      "https://gaming-cdn.com/images/products/14996/orig/efootball-2024-pc-game-steam-cover.jpg?v=1698070162",
  },
  {
    title: "Apex Legends",
    image:
      "https://www.nintendo.com/eu/media/images/assets/nintendo_switch_2_games/apexlegends_1/16x9_ApexLegends_image1600w.jpg",
  },
  {
    title: "Valorant",
    image:
      "https://www.riotgames.com/darkroom/1440/8d5c497da1c2eeec8cffa99b01abc64b:5329ca773963a5b739e98e715957ab39/ps-f2p-val-console-launch-16x9.jpg",
  },
];

const trustRows = [
  {
    text: "Millions of accounts are traded every year.",
    image:
      "https://i.pinimg.com/736x/91/28/8e/91288e3ba0ffb462c073557e4db39c2d.jpg",
    alt: "Multiple gaming monitors representing high trading volume",
    imageOnRight: true,
  },
  {
    text: "Most platforms solve disputes after things go wrong.",
    image:
      "https://i.pinimg.com/736x/05/7f/13/057f13f2db527b735abda049d9d8229e.jpg",
    alt: "Warning and code screen representing reactive dispute handling",
    imageOnRight: false,
  },
  {
    text: "Ghost prevents them before they happen.",
    image:
      "https://i.pinimg.com/1200x/44/50/a5/4450a55190179cdec4d3da6c5ece356e.jpg",
    alt: "Security lock visual representing proactive protection",
    imageOnRight: true,
  },
];

export default function Home() {
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [manualLoginOpen, setManualLoginOpen] = useState(false);
  const [manualNextPath, setManualNextPath] = useState<string>("/dashboard");
  const router = useRouter();
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const loopedVisuals = [...gameVisuals, ...gameVisuals];

  const queryLoginOpen = searchParams?.get("login") === "1";
  const queryNextPath = searchParams?.get("next") || "/dashboard";
  const loginOpen = manualLoginOpen || queryLoginOpen;
  const loginNextPath = queryLoginOpen ? queryNextPath : manualNextPath;

  const handleCloseModal = () => {
    setManualLoginOpen(false);
    router.replace("/");
  };

  const handleProtectedNav = async (path: string) => {
    const supabase = getSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      router.push(path);
      return;
    }

    setManualNextPath(path);
    setManualLoginOpen(true);
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-350 px-3 py-8 sm:px-10">
      <nav className="mb-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <Link href="/" className="inline-flex items-center gap-3">
          <Image
            src="/GHOST.png"
            alt="Ghostplay logo"
            width={42}
            height={42}
            className="h-10 w-10 rounded-lg object-cover"
            priority
          />
          <span className="text-lg font-semibold tracking-wide text-foreground">GHOSTPLAY</span>
        </Link>

        <div className="ml-auto flex items-center gap-4 text-xs font-medium text-foreground sm:text-sm">
          <Link href="/marketplace" className="hover:text-cyan-300">
            STORE
          </Link>
          <Link href="/bible" className="hover:text-cyan-300">
            BIBLE
          </Link>
          <Link
            href="/?login=1"
            className="rounded-lg bg-primary px-3 py-1.5 text-primary-foreground hover:brightness-110 sm:px-4 sm:py-2"
          >
            LOGIN
          </Link>
        </div>
      </nav>

      <section className="space-y-12">
        <header className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs tracking-wide text-foreground/90 uppercase">
            <FaShieldAlt className="text-cyan-300" />
            ghost trust engine
          </div>

          <h1 className="max-w-4xl text-3xl leading-tight font-semibold text-foreground sm:text-5xl">
            Buy and sell game accounts — without getting scammed.
          </h1>
          <p className="max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
            Ghost automates trust where marketplaces rely on hope.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleProtectedNav("/marketplace")}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
            >
              Enter Marketplace
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav("/sell")}
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-white/10"
            >
              Start Selling
            </button>
          </div>
        </header>

        <section className="overflow-hidden rounded-xl border border-white/10 bg-black/20 p-2">
          <div
            className="group overflow-hidden"
            onTouchStart={() => setIsCarouselPaused(true)}
            onTouchEnd={() => setIsCarouselPaused(false)}
            onTouchCancel={() => setIsCarouselPaused(false)}
          >
            <div
              className={`ghost-carousel-track group-hover:paused] ${
                isCarouselPaused ? "paused" : ""
              }`}
            >
              {loopedVisuals.map((item, idx) => (
                <article
                  key={`${item.title}-${idx}`}
                  className="ghost-carousel-item overflow-hidden rounded-lg border border-white/10 bg-black/25"
                >
                  <div className="relative h-24 w-full sm:h-28">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.title}
                      className="h-full w-full object-cover opacity-80 transition-transform duration-300 hover:scale-[1.04]"
                    />
                  </div>
                  <p className="px-2 py-1.5 text-[11px] text-foreground sm:text-xs">{item.title}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-4">
          {trustRows.map((row) => (
            <article
              key={row.text}
              className="grid items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-4 sm:grid-cols-2"
            >
              <div className={`${row.imageOnRight ? "sm:order-1" : "sm:order-2"}`}>
                <p className="text-sm leading-7 text-foreground sm:text-base">{row.text}</p>
              </div>
              <div
                className={`overflow-hidden rounded-xl border border-white/10 ${row.imageOnRight ? "sm:order-2" : "sm:order-1"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={row.image} alt={row.alt} className="h-36 w-full object-cover sm:h-40" />
              </div>
            </article>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-black/15 p-5">
            <h3 className="text-sm tracking-wide text-muted-foreground uppercase">Other marketplaces</h3>
            <ul className="mt-3 space-y-2 text-sm text-foreground/90">
              <li>Manual credential sharing</li>
              <li>Human dispute resolution</li>
              <li>Long wait times</li>
              <li>Inconsistent outcomes</li>
            </ul>
          </article>
          <article className="rounded-2xl border border-cyan-300/30 bg-cyan-300/8 p-5">
            <h3 className="inline-flex items-center gap-2 text-sm tracking-wide text-cyan-200 uppercase">
              <FaCheckCircle />
              Ghost
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-foreground">
              <li>Automated escrow</li>
              <li>Timed credential security window</li>
              <li>Transaction-locked messaging</li>
              <li>Code-enforced fairness</li>
            </ul>
          </article>
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/20 p-5">
          <h2 className="text-xl font-semibold text-foreground">Works for all games</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Works for any game, any platform — PC, mobile, PlayStation, Xbox.
            <br />
            If an account can be secured, Ghost can transfer it safely.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 text-xs text-cyan-200">
            <FaSteam />
            Mobile-first trading flow for modern gamers.
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/20 p-5">
          <h2 className="text-xl font-semibold text-foreground">New to selling game accounts?</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Ghost provides step-by-step, validated guides so sellers do it right — the first time.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleProtectedNav("/dashboard")}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav("/marketplace")}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10"
            >
              Browse Listings
            </button>
          </div>
        </section>
      </section>

      <footer className="mt-14 border-t border-white/10 pt-8 pb-4">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <Link href="/" aria-label="Ghostplay home" className="inline-flex">
            <Image
              src="/GHOST.png"
              alt="Ghostplay logo"
              width={44}
              height={44}
              className="h-11 w-11 rounded-lg object-cover"
            />
          </Link>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground/85">
            <Link href="/terms" className="hover:text-cyan-300">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-cyan-300">
              Privacy Policy
            </Link>
            <Link href="/refund-policy" className="hover:text-cyan-300">
              Refund Policy
            </Link>
            <a href="mailto:support@ghostplay.store" className="hover:text-cyan-300">
              support@ghostplay.store
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Secure escrow marketplace for buying and selling gaming accounts.</p>
          <p>All rights reserved. GhostPlay {new Date().getFullYear()}.</p>
        </div>
      </footer>

      <GoogleLoginModal open={loginOpen} nextPath={loginNextPath} onClose={handleCloseModal} />
    </main>
  );
}
