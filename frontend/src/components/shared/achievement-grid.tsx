"use client";

import { useState } from "react";
import { FaBullseye, FaCheckCircle, FaInfoCircle, FaLock, FaTimes } from "react-icons/fa";
import { cn } from "@/lib/utils";

type AchievementGridProps = {
  unlockedCount: number;
  progressById?: Record<string, number>;
  showClaimButton?: boolean;
  className?: string;
};

type AchievementItem = {
  id: string;
  title: string;
  subtitle: string;
  shortCode: string;
  target: number;
};

const GHOST_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: "money-flex",
    title: "Money Flex",
    subtitle: "Purchase up to 5 accounts in a day.",
    shortCode: "MF",
    target: 5,
  },
  {
    id: "entrepreneur",
    title: "Enterpreneur",
    subtitle: "Upload up to 20 accounts for sale.",
    shortCode: "EN",
    target: 20,
  },
  {
    id: "big-spender",
    title: "Big Spender",
    subtitle: "Purchase a high selling account. (accounts ranging from #100k - #500k)",
    shortCode: "BS",
    target: 1,
  },
  {
    id: "richii-vibez",
    title: "Richii Vibez",
    subtitle: "Purchase up to 5 high selling accounts.",
    shortCode: "RV",
    target: 5,
  },
  {
    id: "ready-to-go",
    title: "Ready to Go",
    subtitle:
      "Complete setting up your profile account. (that's uploading a listing, adding socials, bank account, etc etc)",
    shortCode: "RG",
    target: 1,
  },
  {
    id: "hawk-eye",
    title: "Hawk Eye",
    subtitle: "Purchase an account within 60mins of upload.",
    shortCode: "HE",
    target: 1,
  },
  {
    id: "hustler",
    title: "Hustler",
    subtitle: "Sell up to 20 accounts.",
    shortCode: "HU",
    target: 20,
  },
  {
    id: "mr-cautious",
    title: "Mr. Cautious",
    subtitle: "Purchase accounts 3 times from only sellers without warning or danger tag.",
    shortCode: "MC",
    target: 3,
  },
  {
    id: "tight-rope",
    title: "Tight Rope",
    subtitle: "Successfully purchase an account from a seller with a warning tag without issues.",
    shortCode: "TR",
    target: 1,
  },
  {
    id: "well-close",
    title: "Well, That was Close",
    subtitle: "Sucessfully purchase an account from a seller with danger tag without issues.",
    shortCode: "WC",
    target: 1,
  },
];

function HexBadge({
  code,
  active,
  compact = false,
}: {
  code: string;
  active: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center text-xs font-black tracking-wide",
        compact ? "h-16 w-16" : "h-22 w-20",
      )}
      style={{ clipPath: "polygon(25% 6%, 75% 6%, 100% 50%, 75% 94%, 25% 94%, 0 50%)" }}
    >
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center",
          active ? "bg-white/90" : "bg-white/65",
        )}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-md border border-black/10 bg-black/5 text-[9px] font-semibold text-black/60">
          IMAGE
        </div>
      </div>
      <span className={cn("relative z-10 text-[11px] font-semibold", active ? "text-black" : "text-black/70")}>
        {code}
      </span>
      <span className="absolute bottom-[-2px] z-20 inline-flex h-4 w-4 items-center justify-center rounded-full border border-black/20 bg-white text-[8px] text-black">
        {active ? <FaCheckCircle /> : <FaLock />}
      </span>
    </div>
  );
}

export function AchievementGrid({
  unlockedCount,
  progressById,
  showClaimButton = false,
  className,
}: AchievementGridProps) {
  const unlockedSafe = Math.max(0, Math.min(unlockedCount, GHOST_ACHIEVEMENTS.length));
  const unlocked = GHOST_ACHIEVEMENTS.slice(0, unlockedSafe);
  const locked = GHOST_ACHIEVEMENTS.slice(unlockedSafe);
  const progress = progressById ?? {};
  const fallbackAchievement =
    GHOST_ACHIEVEMENTS.find((item) => item.id === "ready-to-go") ?? GHOST_ACHIEVEMENTS[0];
  const topCandidate =
    GHOST_ACHIEVEMENTS.reduce<AchievementItem | null>((best, item) => {
      const current = Math.max(0, Math.min(progress[item.id] ?? 0, item.target));
      if (!best) return item;
      const bestProgress = Math.max(0, Math.min(progress[best.id] ?? 0, best.target));
      if (current > bestProgress) return item;
      return best;
    }, null) ?? fallbackAchievement;
  const topCandidateProgress = Math.max(
    0,
    Math.min(progress[topCandidate.id] ?? 0, topCandidate.target),
  );
  const topAchievement = topCandidateProgress === 0 ? fallbackAchievement : topCandidate;
  const topProgress = Math.max(0, Math.min(progress[topAchievement.id] ?? 0, topAchievement.target));
  const topPercent =
    topAchievement.target > 0 ? Math.round((topProgress / topAchievement.target) * 100) : 0;
  const [selected, setSelected] = useState<AchievementItem | null>(null);

  const challengeTarget = GHOST_ACHIEVEMENTS.length;
  const challengeProgress = unlockedSafe;
  const challengePercent = Math.min(100, Math.round((challengeProgress / challengeTarget) * 100));

  return (
    <section className={cn("space-y-5", className)}>
      <div className="flex items-center justify-between">
        <p className="text-base font-semibold text-foreground">Your achievements</p>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <FaInfoCircle className="text-[10px]" />
          {unlockedSafe}/{challengeTarget}
        </span>
      </div>

      {unlocked.length > 0 ? (
        <div className="grid grid-cols-3 gap-3">
          {unlocked.slice(0, 3).map((item, index) => (
            <article key={item.id} className="space-y-1 text-center">
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="flex justify-center"
                aria-label={`Open achievement ${item.title}`}
              >
                <HexBadge code={item.shortCode} active />
              </button>
              <p className="mt-1 line-clamp-1 text-[11px] font-medium text-foreground">{item.title}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No achievements unlocked yet.</p>
      )}

      <div className="space-y-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
        <p className="text-base font-semibold text-foreground">Challenges</p>
        <div className="flex items-center gap-3">
          <HexBadge code={topAchievement.shortCode} active={topProgress >= 1} compact />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-foreground">{topAchievement.title}</p>
            <p className="text-xs leading-5 text-muted-foreground">{topAchievement.subtitle}</p>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-cyan-500 transition-all" style={{ width: `${topPercent}%` }} />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <p>
            {topProgress}/{topAchievement.target} completed
          </p>
          <p>{Math.max(0, 100 - topPercent)}% to go</p>
        </div>
        <button
          type="button"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-sky-50 hover:bg-sky-400"
        >
          <FaBullseye className="text-xs" />
          Track challenge
        </button>
      </div>

      <div className="space-y-3">
        <p className="text-base font-semibold text-foreground">Achievements to earn</p>
        {locked.length === 0 ? (
          <p className="text-xs text-emerald-300">All achievements unlocked.</p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {locked.map((item) => {
              const current = Math.max(0, Math.min(progress[item.id] ?? 0, item.target));
              const percent = item.target > 0 ? Math.round((current / item.target) * 100) : 0;

              return (
              <article key={item.id} className="space-y-1 text-center">
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="flex justify-center"
                  aria-label={`Open achievement ${item.title}`}
                >
                  <HexBadge code={item.shortCode} active={false} />
                </button>
                <p className="mt-1 line-clamp-2 text-[11px] font-medium text-foreground">{item.title}</p>
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-amber-400/70 transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">{current}/{item.target}</p>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Logic hook-up comes next. This screen is UI-first, based on your references.
      </p>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-zinc-900 p-5 text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div />
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-sm text-foreground hover:bg-white/10"
                aria-label="Close achievement"
              >
                <FaTimes />
              </button>
            </div>
            <div className="mt-2 flex justify-center">
              <HexBadge code={selected.shortCode} active />
            </div>
            <h3 className="mt-3 text-lg font-semibold text-foreground">{selected.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{selected.subtitle}</p>
            <div className="mt-4 space-y-2">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-400/80 transition-all"
                  style={{
                    width: `${Math.round(
                      (Math.max(0, Math.min(progress[selected.id] ?? 0, selected.target)) / selected.target) *
                        100,
                    )}%`,
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {Math.max(0, Math.min(progress[selected.id] ?? 0, selected.target))}/{selected.target}
              </p>
            </div>
            {showClaimButton ? (
              <button
                type="button"
                disabled={(progress[selected.id] ?? 0) < selected.target}
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Claim Achievement
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
