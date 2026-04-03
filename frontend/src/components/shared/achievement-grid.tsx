"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { FaCheckCircle, FaInfoCircle, FaLock, FaPlus, FaTimes } from "react-icons/fa";
import type { AchievementProgress } from "@/lib/api/achievements";
import { cn } from "@/lib/utils";

type AchievementGridProps = {
  achievementItems?: AchievementProgress[];
  readyToGoStepsCompleted?: number;
  readyToGoStepsTotal?: number;
  soldCount?: number;
  disputeCount?: number | null;
  onClaim?: (id: string) => Promise<void>;
  className?: string;
};

type AchievementItem = {
  id: "ready-to-go" | "first-trade" | "safe-trader";
  title: string;
  subtitle: string;
  shortCode: string;
  iconPath: string;
  isProgressType: boolean;
};

const MVP_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: "ready-to-go",
    title: "Ready To Go",
    subtitle: "Ghost profile fully set up.",
    shortCode: "RG",
    iconPath: "/achievements/ready-to-go.png",
    isProgressType: true,
  },
  {
    id: "first-trade",
    title: "First Trade",
    subtitle: "First successful sold account (as a seller).",
    shortCode: "FT",
    iconPath: "/achievements/first-trade.png",
    isProgressType: false,
  },
  {
    id: "safe-trader",
    title: "Safe Trader",
    subtitle: "First sold account without disputes or admin involvement.",
    shortCode: "ST",
    iconPath: "/achievements/safe-trader.png",
    isProgressType: false,
  },
];

type ComputedAchievement = {
  item: AchievementItem;
  progress: number;
  target: number;
  claimed: boolean;
};

function HexBadge({ item, active }: { item: AchievementItem; active: boolean }) {
  return (
    <div
      className="relative inline-flex h-24 w-22 items-center justify-center text-xs font-black tracking-wide"
      style={{ clipPath: "polygon(25% 6%, 75% 6%, 100% 50%, 75% 94%, 25% 94%, 0 50%)" }}
    >
      <div className={cn("absolute inset-0", active ? "bg-white/90" : "bg-white/65")} />
      <div className="relative z-10 flex h-13 w-13 items-center justify-center overflow-hidden rounded-md border border-black/10 bg-black/5">
        <Image
          src={item.iconPath}
          alt={`${item.title} achievement icon`}
          width={48}
          height={48}
          className="h-full w-full object-cover"
          unoptimized
        />
      </div>
      <span
        className={cn(
          "absolute bottom-1 left-1 rounded px-1 text-[10px] font-semibold",
          active ? "text-black" : "text-black/70",
        )}
      >
        {item.shortCode}
      </span>
      <span className="absolute -bottom-0.5 -right-0.5 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full border border-black/20 bg-white text-[8px] text-black">
        {active ? <FaCheckCircle /> : <FaLock />}
      </span>
    </div>
  );
}

export function AchievementGrid({
  achievementItems,
  readyToGoStepsCompleted,
  readyToGoStepsTotal = 10,
  soldCount,
  disputeCount,
  onClaim,
  className,
}: AchievementGridProps) {
  const [selected, setSelected] = useState<ComputedAchievement | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [localClaimed, setLocalClaimed] = useState<Record<string, boolean>>({});
  const [showConfetti, setShowConfetti] = useState(false);

  const backendMap = useMemo(() => {
    const map = new Map<string, AchievementProgress>();
    (achievementItems ?? []).forEach((entry) => {
      map.set(entry.id, entry);
    });
    return map;
  }, [achievementItems]);

  const computedAchievements = useMemo<ComputedAchievement[]>(() => {
    const readyToGoFromBackend = backendMap.get("ready-to-go");
    const readyProgress =
      typeof readyToGoStepsCompleted === "number"
        ? Math.max(0, Math.min(readyToGoStepsCompleted, readyToGoStepsTotal))
        : Math.min(readyToGoFromBackend?.progress ?? 0, readyToGoStepsTotal);

    const readyClaimed = Boolean(readyToGoFromBackend?.claimedAt) || localClaimed["ready-to-go"];

    const firstTradeProgress = Math.min(
      soldCount ?? (backendMap.get("first-trade")?.progress ?? backendMap.get("hustler")?.progress ?? 0),
      1,
    );
    const firstTradeClaimed = Boolean(backendMap.get("first-trade")?.claimedAt) || localClaimed["first-trade"];

    const safeTraderProgress =
      soldCount && soldCount > 0 && typeof disputeCount === "number" && disputeCount === 0 ? 1 : 0;
    const safeTraderClaimed = Boolean(backendMap.get("safe-trader")?.claimedAt) || localClaimed["safe-trader"];

    return MVP_ACHIEVEMENTS.map((item) => {
      if (item.id === "ready-to-go") {
        return {
          item,
          progress: readyProgress,
          target: readyToGoStepsTotal,
          claimed: readyClaimed,
        };
      }
      if (item.id === "first-trade") {
        return {
          item,
          progress: firstTradeProgress,
          target: 1,
          claimed: firstTradeClaimed,
        };
      }
      return {
        item,
        progress: safeTraderProgress,
        target: 1,
        claimed: safeTraderClaimed,
      };
    });
  }, [
    backendMap,
    readyToGoStepsCompleted,
    readyToGoStepsTotal,
    soldCount,
    disputeCount,
    localClaimed,
  ]);

  const claimedAchievements = computedAchievements.filter((entry) => entry.claimed);

  const handleClaim = async (entry: ComputedAchievement) => {
    if (!onClaim || entry.progress < entry.target || entry.claimed) return;

    setClaimingId(entry.item.id);
    try {
      await onClaim(entry.item.id);
      setLocalClaimed((prev) => ({ ...prev, [entry.item.id]: true }));
      setShowConfetti(true);
      window.setTimeout(() => setShowConfetti(false), 1800);
      setSelected((prev) => (prev ? { ...prev, claimed: true } : prev));
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <section className={cn("space-y-5", className)}>
      <div className="flex items-center justify-between">
        <p className="text-base font-semibold text-foreground">Your achievements</p>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <FaInfoCircle className="text-[10px]" />
          {claimedAchievements.length}/{MVP_ACHIEVEMENTS.length}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {computedAchievements.map((entry) => {
          const completed = entry.progress >= entry.target;

          return (
            <article key={entry.item.id} className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
              <button
                type="button"
                onClick={() => setSelected(entry)}
                className="flex w-full justify-center"
                aria-label={`Open achievement ${entry.item.title}`}
              >
                <HexBadge item={entry.item} active={entry.claimed || completed} />
              </button>
              <p className="text-sm font-semibold text-foreground">{entry.item.title}</p>
              {entry.item.id === "ready-to-go" ? (
                <p className="text-xs text-muted-foreground">
                  {entry.progress}/{entry.target}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">{entry.claimed ? "Claimed" : "Not claimed"}</p>
              )}
            </article>
          );
        })}
      </div>

      <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold text-foreground">Claimed achievements</h3>
        {claimedAchievements.length === 0 ? (
          <p className="text-xs text-muted-foreground">No claimed achievements yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {claimedAchievements.map((entry) => (
              <div
                key={`claimed-${entry.item.id}`}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300"
              >
                <FaCheckCircle className="text-[10px]" />
                {entry.item.title}
              </div>
            ))}
          </div>
        )}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={() => setSelected(null)}>
          <div
            className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-zinc-900 p-5 text-center"
            onClick={(event) => event.stopPropagation()}
          >
            {showConfetti ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {Array.from({ length: 28 }).map((_, idx) => (
                  <span
                    key={`confetti-${idx}`}
                    className="absolute confetti-piece"
                    style={{
                      left: `${(idx * 17) % 100}%`,
                      animationDelay: `${(idx % 7) * 40}ms`,
                    }}
                  />
                ))}
              </div>
            ) : null}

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
              <HexBadge item={selected.item} active={selected.claimed || selected.progress >= selected.target} />
            </div>
            <h3 className="mt-3 text-lg font-semibold text-foreground">{selected.item.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{selected.item.subtitle}</p>

            {selected.item.isProgressType ? (
              <div className="mt-4 space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-400/80 transition-all"
                    style={{ width: `${Math.round((selected.progress / selected.target) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {selected.progress}/{selected.target}
                </p>
              </div>
            ) : null}

            {onClaim ? (
              <button
                type="button"
                onClick={() => handleClaim(selected)}
                disabled={selected.progress < selected.target || selected.claimed || claimingId === selected.item.id}
                className={cn(
                  "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60",
                  selected.progress >= selected.target && !selected.claimed
                    ? "bg-primary animate-pulse hover:brightness-110"
                    : "bg-primary/80",
                )}
              >
                {selected.progress >= selected.target && !selected.claimed ? <FaPlus className="text-xs" /> : null}
                {selected.claimed ? "Claimed" : claimingId === selected.item.id ? "Claiming..." : "Claim Achievement"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <style jsx>{`
        .confetti-piece {
          top: -10px;
          width: 6px;
          height: 10px;
          background: linear-gradient(180deg, #22d3ee, #a78bfa);
          opacity: 0.9;
          transform: rotate(8deg);
          animation: confetti-fall 900ms ease-out forwards;
        }

        @keyframes confetti-fall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(220px) rotate(240deg);
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}
