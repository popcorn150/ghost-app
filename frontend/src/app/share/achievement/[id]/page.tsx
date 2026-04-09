import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

type ShareAchievementPageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ u?: string }>;
};

const ACHIEVEMENT_SHARE_CONTENT: Record<
  string,
  { title: string; description: string; image: string }
> = {
  "ready-to-go": {
    title: "Ready To Go",
    description: "Ghost profile fully set up.",
    image: "/achievements/ready-to-go-colord.png",
  },
  "first-trade": {
    title: "First Trade",
    description: "First successful sold account (as a seller).",
    image: "/achievements/first-trade-colord.png",
  },
  "safe-trader": {
    title: "Safe Trader",
    description: "First sold account without disputes or admin involvement.",
    image: "/achievements/safe-trader-colord.png",
  },
  entrepreneur: {
    title: "Entrepreneur",
    description: "Upload 20 accounts as a seller.",
    image: "/achievements/enterpreneur-colord.png",
  },
  "money-flex": {
    title: "Money Flex",
    description: "Complete 5 purchases in one day.",
    image: "/achievements/money-flex-colord.png",
  },
  "mr-cautious": {
    title: "Mr Cautious",
    description: "Complete 3 purchases from low-risk sellers.",
    image: "/achievements/mr-cautious-colord.png",
  },
  "big-spender": {
    title: "Big Spender",
    description: "Complete one purchase between ₦100,000 and ₦500,000.",
    image: "/achievements/big-spender-colord.png",
  },
  "hawk-eye": {
    title: "Hawk Eye",
    description: "Buy an account within 1 hour of the listing being posted.",
    image: "/achievements/hawk-eye-colord.png",
  },
  "tight-rope": {
    title: "Tight Rope",
    description: "Complete one yellow-risk purchase with no dispute.",
    image: "/achievements/tight-rope-colord.png",
  },
  "well-close": {
    title: "Well That Was Close",
    description: "Complete one red-risk purchase with no dispute.",
    image: "/achievements/twas-close-colord.png",
  },
  "richii-vibez": {
    title: "Richii Vibez",
    description: "Complete 5 purchases between ₦100,000 and ₦500,000.",
    image: "/achievements/richii-vibez-colord.png",
  },
  hustler: {
    title: "Hustler",
    description: "Reach 20 completed sales as a seller.",
    image: "/achievements/hustler-colord.png",
  },
};

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || "https://ghostplay.store";
}

export async function generateMetadata({
  params,
  searchParams,
}: ShareAchievementPageProps): Promise<Metadata> {
  const { id } = await params;
  const { u } = (await searchParams) ?? {};
  const achievement = ACHIEVEMENT_SHARE_CONTENT[id];
  if (!achievement) {
    return {
      title: "GhostPlay Achievement",
      description: "Check out achievements earned on GhostPlay.",
    };
  }

  const username = u?.trim();
  const actor = username ? `@${username}` : "A GhostPlay user";
  const title = `${actor} claimed ${achievement.title} • GhostPlay`;
  const description = `${achievement.description} Join GhostPlay to unlock achievements as you trade.`;
  const image = `${appUrl()}${achievement.image}`;
  const url = `${appUrl()}/share/achievement/${id}${username ? `?u=${encodeURIComponent(username)}` : ""}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: achievement.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ShareAchievementPage({
  params,
  searchParams,
}: ShareAchievementPageProps) {
  const { id } = await params;
  const { u } = (await searchParams) ?? {};
  const achievement = ACHIEVEMENT_SHARE_CONTENT[id];
  if (!achievement) {
    notFound();
  }

  const username = u?.trim();

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-3 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Achievement Shared</p>
          <Link
            href={`/?login=1&next=${encodeURIComponent("/dashboard")}`}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
          >
            Login / Sign up
          </Link>
        </div>

        <article className="grid gap-6 rounded-2xl border border-white/10 bg-background/50 p-5 sm:grid-cols-[220px_1fr]">
          <div className="flex justify-center">
            <Image
              src={achievement.image}
              alt={achievement.title}
              width={220}
              height={220}
              className="h-44 w-44 object-contain sm:h-52 sm:w-52"
              unoptimized
            />
          </div>

          <div className="space-y-3">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              {username ? `Claimed by @${username}` : "Claimed achievement"}
            </p>
            <h1 className="text-2xl font-semibold text-foreground">{achievement.title}</h1>
            <p className="text-sm leading-7 text-muted-foreground">{achievement.description}</p>
            <p className="text-sm text-cyan-200">
              Trade safely on GhostPlay and unlock achievements as you grow.
            </p>
          </div>
        </article>
      </section>
    </main>
  );
}
