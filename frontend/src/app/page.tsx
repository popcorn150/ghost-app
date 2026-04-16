"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaBalanceScale,
  FaBan,
  FaBars,
  FaClock,
  FaComments,
  FaLightbulb,
  FaLock,
  FaMoneyBillWave,
  FaShieldAlt,
  FaTimes,
  FaTwitter,
  FaUserCheck,
  FaUserShield,
} from "react-icons/fa";
import type { IconType } from "react-icons";
import { toast } from "sonner";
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

type ProtectionItem = {
  title: string;
  icon: IconType;
  description: string;
  image: string;
  alt: string;
};

const protectionItems: ProtectionItem[] = [
  {
    title: "Secure Credential Handling",
    icon: FaLock,
    description:
      "Account credentials are securely stored and only revealed after payment is confirmed. No early access. No guesswork. No manipulation.",
    image: "/landingpage/credHandling.webp",
    alt: "Cyber security lock interface",
  },
  {
    title: "Timed Security Window",
    icon: FaClock,
    description:
      "Once credentials are revealed, a security timer begins. Buyers must secure the account within this window before funds are released.",
    image: "/landingpage/timeWindow.webp",
    alt: "Countdown timer on digital dashboard",
  },
  {
    title: "Automated Escrow System",
    icon: FaMoneyBillWave,
    description:
      "Payments are held securely and released only when conditions are met: buyer confirms or timer expires. No delays. No human bias. No uncertainty.",
    image: "/landingpage/escrowSystem.webp",
    alt: "Digital payment and escrow concept",
  },
  {
    title: "Transaction-Locked Messaging",
    icon: FaComments,
    description:
      "Communication is only enabled within active transactions. This prevents off-platform scams and keeps everything accountable.",
    image: "/landingpage/lockedMessaging.webp",
    alt: "Secure in-app chat interface",
  },
  {
    title: "Limited Dispute Protection",
    icon: FaBalanceScale,
    description:
      "If something goes wrong, buyers can raise a dispute before the timer expires. Ghost reviews evidence and takes action where necessary.",
    image: "/landingpage/dispute.webp",
    alt: "Justice scale with legal documents",
  },
];

const nonInterventionPoints = [
  "We do not own or verify listed accounts.",
  "We do not guarantee account history or origin.",
  "We do not intervene after transactions are completed.",
  "We do not reverse automated outcomes outside valid disputes.",
];

const buyerPoints = [
  "Secure the account immediately after access.",
  "Verify all details within the timer.",
  "Raise disputes early if needed.",
];

const sellerPoints = [
  "Provide accurate and valid credentials.",
  "Do not attempt to recover accounts after sale.",
];

const protectionCardClasses = [
  "md:translate-y-0 xl:col-span-1",
  "md:-translate-y-4 xl:col-span-1",
  "md:translate-y-3 xl:col-span-1",
  "md:-translate-y-2 xl:col-span-2",
  "md:translate-y-2 xl:col-span-1",
];

export default function Home() {
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [manualLoginOpen, setManualLoginOpen] = useState(false);
  const [manualNextPath, setManualNextPath] = useState<string>("/dashboard");
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [contactFullName, setContactFullName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [isContactSubmitting, setIsContactSubmitting] = useState(false);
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

  const openLoginModal = () => {
    setManualNextPath("/dashboard");
    setManualLoginOpen(true);
    setIsNavOpen(false);
  };

  const handleContactSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!baseUrl) {
      toast.error("Contact form is temporarily unavailable.");
      return;
    }

    try {
      setIsContactSubmitting(true);
      const response = await fetch(`${baseUrl}/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: contactFullName.trim(),
          email: contactEmail.trim(),
          message: contactMessage.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send contact message.");
      }

      toast.success("Message sent. We will get back to you shortly.");
      setIsContactOpen(false);
      setContactFullName("");
      setContactEmail("");
      setContactMessage("");
    } catch {
      toast.error("Unable to send message right now. Please try again.");
    } finally {
      setIsContactSubmitting(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-350 px-3 py-8 sm:px-10">
      <nav className="relative mb-10 rounded-xl border border-white/10 bg-black/20 px-3 py-3">
        <div className="flex items-center justify-between gap-3">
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

          <div className="ml-auto hidden items-center gap-5 text-sm font-medium text-foreground md:flex">
            <Link href="/gaming-gear" className="hover:text-cyan-300">
              GAMING GEAR
            </Link>
            <Link href="/ghost-academy" className="hover:text-cyan-300">
              GHOST ACADEMY
            </Link>
            <Link href="/ghost-announcements" className="hover:text-cyan-300">
              GHOST ANNOUNCEMENTS
            </Link>
            <button
              type="button"
              onClick={openLoginModal}
              className="rounded-lg bg-primary px-4 py-2 text-primary-foreground hover:brightness-110"
            >
              LOGIN
            </button>
          </div>

          <div className="ml-auto flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={openLoginModal}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              LOGIN
            </button>
            <button
              type="button"
              aria-label={isNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isNavOpen}
              onClick={() => setIsNavOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
            >
              {isNavOpen ? <FaTimes /> : <FaBars />}
            </button>
          </div>
        </div>

        <div
          className={`grid transition-all duration-300 ease-out md:hidden ${
            isNavOpen ? "mt-3 max-h-60 opacity-100" : "max-h-0 opacity-0 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden rounded-lg border border-white/10 bg-black/30">
            <Link
              href="/gaming-gear"
              onClick={() => setIsNavOpen(false)}
              className="block border-b border-white/10 px-3 py-2 text-sm text-foreground hover:bg-white/5"
            >
              GAMING GEAR
            </Link>
            <Link
              href="/ghost-academy"
              onClick={() => setIsNavOpen(false)}
              className="block border-b border-white/10 px-3 py-2 text-sm text-foreground hover:bg-white/5"
            >
              GHOST ACADEMY
            </Link>
            <Link
              href="/ghost-announcements"
              onClick={() => setIsNavOpen(false)}
              className="block px-3 py-2 text-sm text-foreground hover:bg-white/5"
            >
              GHOST ANNOUNCEMENTS
            </Link>
          </div>
        </div>
      </nav>

      <section className="space-y-12">
        <header className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs tracking-wide text-foreground/90 uppercase">
            <FaShieldAlt className="text-cyan-300" />
            built for prevention
          </div>

          <h1 className="max-w-4xl text-3xl leading-tight font-semibold text-foreground sm:text-5xl">
            Built to prevent scams - not just resolve them.
          </h1>
          <p className="max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
            Most platforms step in after things go wrong.
            <br />
            Ghost is designed to make sure they don&apos;t.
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
          <h2 className="text-xl font-semibold text-foreground sm:text-2xl">How Ghost Protects You</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:auto-rows-fr">
            {protectionItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className={`rounded-2xl border border-white/10 bg-black/20 p-4 transition-transform duration-300 ${protectionCardClasses[idx] || ""}`}
                >
                  <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-200">
                    <Icon />
                    {item.title}
                  </div>
                  <p className="mt-3 text-sm leading-7 text-foreground/95">{item.description}</p>
                  <div className="relative mt-4 h-36 overflow-hidden rounded-xl border border-white/10">
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-black/20 p-5">
            <h3 className="inline-flex items-center gap-2 text-sm tracking-wide text-muted-foreground uppercase">
              <FaBan />
              What Ghost Does Not Do
            </h3>
            <p className="mt-3 text-sm leading-7 text-foreground/90">
              Ghost is a platform, not a middleman in your deal.
            </p>
            <ul className="mt-3 space-y-2 text-sm text-foreground/90">
              {nonInterventionPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              Our system is designed to be clear, predictable, and enforced by code.
            </p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-black/20 p-5">
            <h3 className="text-sm tracking-wide text-muted-foreground uppercase">Shared Responsibility</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FaUserCheck className="text-cyan-300" />
                  For Buyers
                </p>
                <ul className="mt-3 space-y-2 text-sm text-foreground/90">
                  {buyerPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FaUserShield className="text-cyan-300" />
                  For Sellers
                </p>
                <ul className="mt-3 space-y-2 text-sm text-foreground/90">
                  {sellerPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/20 p-5">
          <h2 className="inline-flex items-center gap-2 text-xl font-semibold text-foreground">
            <FaShieldAlt className="text-cyan-300" />
            Our Approach
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">
            Ghost is built on one principle:
            <br />
            Trust should be enforced by systems, not dependent on people.
          </p>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-cyan-200">
            <FaLightbulb />
            Thousands of digital accounts are traded every day. Ghost exists to make sure you&apos;re not the one who gets
            burned.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push("/ghost-academy")}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Read Guides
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

      <footer className="mt-14 rounded-xl border border-white/10 bg-black/20 px-4 pt-8 pb-4">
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
            <button
              type="button"
              onClick={() => setIsContactOpen(true)}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Contact Us
            </button>
            <a
              href="https://x.com/ghostplaybot"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow GhostPlay on X"
              className="inline-flex items-center hover:text-cyan-300"
            >
              <FaTwitter />
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Secure escrow marketplace for buying and selling gaming accounts.</p>
          <p>All rights reserved. GhostPlay {new Date().getFullYear()}.</p>
        </div>
      </footer>

      <GoogleLoginModal open={loginOpen} nextPath={loginNextPath} onClose={handleCloseModal} />
      {isContactOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={() => setIsContactOpen(false)}>
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-background p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Contact Us</h2>
              <button
                type="button"
                onClick={() => setIsContactOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                aria-label="Close contact form"
              >
                <FaTimes />
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleContactSubmit}>
              <input
                type="text"
                required
                placeholder="Full name"
                value={contactFullName}
                onChange={(event) => setContactFullName(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <textarea
                required
                rows={5}
                placeholder="Message"
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <button
                type="submit"
                disabled={isContactSubmitting}
                className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                {isContactSubmitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
