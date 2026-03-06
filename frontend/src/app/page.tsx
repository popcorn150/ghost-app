"use client";

import Link from "next/link";
import { useState } from "react";
import { FaCheckCircle, FaShieldAlt, FaSteam } from "react-icons/fa";

export const dynamic = "force-dynamic";

const gameVisuals = [
  {
    title: "Call of Duty",
    image:
      "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1400&q=80",
  },
  {
    title: "Fortnite",
    image:
      "https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?auto=format&fit=crop&w=1400&q=80",
  },
  {
    title: "eFootball / PES",
    image:
      "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1400&q=80",
  },
  {
    title: "Apex Legends",
    image:
      "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1400&q=80",
  },
  {
    title: "Valorant",
    image:
      "https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&w=1400&q=80",
  },
];

const trustRows = [
  {
    text: "Millions of accounts are traded every year.",
    image:
      "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1400&q=80",
    alt: "Multiple gaming monitors representing high trading volume",
    imageOnRight: true,
  },
  {
    text: "Most platforms solve disputes after things go wrong.",
    image:
      "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1400&q=80",
    alt: "Warning and code screen representing reactive dispute handling",
    imageOnRight: false,
  },
  {
    text: "Ghost prevents them before they happen.",
    image:
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1400&q=80",
    alt: "Security lock visual representing proactive protection",
    imageOnRight: true,
  },
];

export default function Home() {
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const loopedVisuals = [...gameVisuals, ...gameVisuals];

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1400px] px-3 py-12 sm:px-10">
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
            <Link
              href="/marketplace"
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
            >
              Enter Marketplace
            </Link>
            <Link
              href="/sell"
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-white/10"
            >
              Start Selling
            </Link>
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
              className={`ghost-carousel-track group-hover:[animation-play-state:paused] ${
                isCarouselPaused ? "[animation-play-state:paused]" : ""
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
            <Link
              href="/login"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Create Account
            </Link>
            <Link
              href="/marketplace"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10"
            >
              Browse Listings
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
