"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { FaCheckCircle, FaGift, FaInfoCircle, FaTimes } from "react-icons/fa";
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
  id:
    | "ready-to-go"
    | "first-trade"
    | "safe-trader"
    | "entrepreneur"
    | "money-flex"
    | "mr-cautious";
  title: string;
  subtitle: string;
  iconPath: string;
  coloredIconPath: string;
  isProgressType: boolean;
};

const MVP_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: "ready-to-go",
    title: "Ready To Go",
    subtitle: "Ghost profile fully set up.",
    iconPath: "/achievements/ready-to-go.png",
    coloredIconPath: "/achievements/ready-to-go-colord.png",
    isProgressType: true,
  },
  {
    id: "first-trade",
    title: "First Trade",
    subtitle: "First successful sold account (as a seller).",
    iconPath: "/achievements/first-trade.png",
    coloredIconPath: "/achievements/first-trade-colord.png",
    isProgressType: false,
  },
  {
    id: "safe-trader",
    title: "Safe Trader",
    subtitle: "First sold account without disputes or admin involvement.",
    iconPath: "/achievements/safe-trader.png",
    coloredIconPath: "/achievements/safe-trader-colord.png",
    isProgressType: false,
  },
  {
    id: "entrepreneur",
    title: "Entrepreneur",
    subtitle: "Upload 20 accounts as a seller.",
    iconPath: "/achievements/enterpreneur.png",
    coloredIconPath: "/achievements/enterpreneur-colord.png",
    isProgressType: true,
  },
  {
    id: "money-flex",
    title: "Money Flex",
    subtitle: "Complete 5 purchases in one day.",
    iconPath: "/achievements/money-flex.png",
    coloredIconPath: "/achievements/money-flex-colord.png",
    isProgressType: true,
  },
  {
    id: "mr-cautious",
    title: "Mr Cautious",
    subtitle: "Complete 3 purchases from low-risk sellers.",
    iconPath: "/achievements/mr-cautious.png",
    coloredIconPath: "/achievements/mr-cautious-colord.png",
    isProgressType: true,
  },
];

type ComputedAchievement = {
  item: AchievementItem;
  progress: number;
  target: number;
  claimed: boolean;
};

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
    const entrepreneurProgress = Math.min(backendMap.get("entrepreneur")?.progress ?? 0, 20);
    const entrepreneurClaimed =
      Boolean(backendMap.get("entrepreneur")?.claimedAt) || localClaimed["entrepreneur"];
    const moneyFlexProgress = Math.min(backendMap.get("money-flex")?.progress ?? 0, 5);
    const moneyFlexClaimed = Boolean(backendMap.get("money-flex")?.claimedAt) || localClaimed["money-flex"];
    const mrCautiousProgress = Math.min(backendMap.get("mr-cautious")?.progress ?? 0, 3);
    const mrCautiousClaimed = Boolean(backendMap.get("mr-cautious")?.claimedAt) || localClaimed["mr-cautious"];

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
      if (item.id === "entrepreneur") {
        return {
          item,
          progress: entrepreneurProgress,
          target: 20,
          claimed: entrepreneurClaimed,
        };
      }
      if (item.id === "money-flex") {
        return {
          item,
          progress: moneyFlexProgress,
          target: 5,
          claimed: moneyFlexClaimed,
        };
      }
      if (item.id === "mr-cautious") {
        return {
          item,
          progress: mrCautiousProgress,
          target: 3,
          claimed: mrCautiousClaimed,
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
      void confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.7 },
      });
      window.setTimeout(() => {
        void confetti({
          particleCount: 80,
          spread: 110,
          startVelocity: 40,
          origin: { y: 0.6 },
        });
      }, 180);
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

      <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
        {computedAchievements.map((entry) => {
          return (
            <article key={entry.item.id} className="space-y-2 p-1 text-center">
              <button
                type="button"
                onClick={() => setSelected(entry)}
                className="flex w-full justify-center"
                aria-label={`Open achievement ${entry.item.title}`}
              >
                <Image
                  src={entry.claimed ? entry.item.coloredIconPath : entry.item.iconPath}
                  alt={`${entry.item.title} achievement icon`}
                  width={112}
                  height={112}
                  className="h-20 w-20 object-contain sm:h-24 sm:w-24 lg:h-28 lg:w-28"
                  unoptimized
                />
              </button>
              <p className="text-sm font-semibold text-foreground">{entry.item.title}</p>
              {entry.item.isProgressType ? (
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
              <Image
                src={selected.claimed ? selected.item.coloredIconPath : selected.item.iconPath}
                alt={`${selected.item.title} achievement icon`}
                width={144}
                height={144}
                className="h-28 w-28 object-contain sm:h-32 sm:w-32"
                unoptimized
              />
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
                {selected.progress >= selected.target && !selected.claimed ? <FaGift className="text-xs" /> : null}
                {selected.claimed ? "Claimed" : claimingId === selected.item.id ? "Claiming..." : "Claim Achievement"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
