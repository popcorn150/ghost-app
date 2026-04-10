"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { FaCheckCircle, FaGift, FaInfoCircle, FaShareAlt, FaTimes } from "react-icons/fa";
import { toast } from "sonner";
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
  claimedOnly?: boolean;
  showClaimedSection?: boolean;
  onReadyToClaimChange?: (payload: {
    count: number;
    items: Array<{ id: string; title: string }>;
  }) => void;
  shareUsername?: string | null;
};

type AchievementItem = {
  id:
    | "ready-to-go"
    | "first-trade"
    | "safe-trader"
    | "entrepreneur"
    | "money-flex"
    | "mr-cautious"
    | "big-spender"
    | "hawk-eye"
    | "tight-rope"
    | "well-close"
    | "richii-vibez"
    | "hustler";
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
    iconPath: "/achievements/ready-to-go.webp",
    coloredIconPath: "/achievements/ready-to-go-colord.webp",
    isProgressType: true,
  },
  {
    id: "first-trade",
    title: "First Trade",
    subtitle: "First successful sold account (as a seller).",
    iconPath: "/achievements/first-trade.webp",
    coloredIconPath: "/achievements/first-trade-colord.webp",
    isProgressType: false,
  },
  {
    id: "safe-trader",
    title: "Safe Trader",
    subtitle: "First sold account without disputes or admin involvement.",
    iconPath: "/achievements/safe-trader.webp",
    coloredIconPath: "/achievements/safe-trader-colord.webp",
    isProgressType: false,
  },
  {
    id: "entrepreneur",
    title: "Entrepreneur",
    subtitle: "Upload 20 accounts as a seller.",
    iconPath: "/achievements/enterpreneur.webp",
    coloredIconPath: "/achievements/enterpreneur-colord.webp",
    isProgressType: true,
  },
  {
    id: "money-flex",
    title: "Money Flex",
    subtitle: "Complete 5 purchases in one day.",
    iconPath: "/achievements/money-flex.webp",
    coloredIconPath: "/achievements/money-flex-colord.webp",
    isProgressType: true,
  },
  {
    id: "mr-cautious",
    title: "Mr Cautious",
    subtitle: "Complete 3 purchases from low-risk sellers.",
    iconPath: "/achievements/mr-cautious.webp",
    coloredIconPath: "/achievements/mr-cautious-colord.webp",
    isProgressType: true,
  },
  {
    id: "big-spender",
    title: "Big Spender",
    subtitle: "Complete one purchase between ₦100,000 and ₦500,000.",
    iconPath: "/achievements/big-spender.webp",
    coloredIconPath: "/achievements/big-spender-colord.webp",
    isProgressType: true,
  },
  {
    id: "hawk-eye",
    title: "Hawk Eye",
    subtitle: "Buy an account within 1 hour of the listing being posted.",
    iconPath: "/achievements/hawk-eye.webp",
    coloredIconPath: "/achievements/hawk-eye-colord.webp",
    isProgressType: true,
  },
  {
    id: "tight-rope",
    title: "Tight Rope",
    subtitle: "Complete one yellow-risk purchase with no dispute.",
    iconPath: "/achievements/tight-rope.webp",
    coloredIconPath: "/achievements/tight-rope-colord.webp",
    isProgressType: true,
  },
  {
    id: "well-close",
    title: "Well That Was Close",
    subtitle: "Complete one red-risk purchase with no dispute.",
    iconPath: "/achievements/twas-close.webp",
    coloredIconPath: "/achievements/twas-close-colord.webp",
    isProgressType: true,
  },
  {
    id: "richii-vibez",
    title: "Richii Vibez",
    subtitle: "Complete 5 purchases between ₦100,000 and ₦500,000.",
    iconPath: "/achievements/richii-vibez.webp",
    coloredIconPath: "/achievements/richii-vibez-colord.webp",
    isProgressType: true,
  },
  {
    id: "hustler",
    title: "Hustler",
    subtitle: "Reach 20 completed sales as a seller.",
    iconPath: "/achievements/hustler.webp",
    coloredIconPath: "/achievements/hustler-colord.webp",
    isProgressType: true,
  },
];

type ComputedAchievement = {
  item: AchievementItem;
  progress: number;
  target: number;
  claimed: boolean;
  claimedAt: string | null;
};

export function AchievementGrid({
  achievementItems,
  readyToGoStepsCompleted,
  readyToGoStepsTotal = 10,
  soldCount,
  disputeCount,
  onClaim,
  className,
  claimedOnly = false,
  showClaimedSection = true,
  onReadyToClaimChange,
  shareUsername,
}: AchievementGridProps) {
  const [selected, setSelected] = useState<ComputedAchievement | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [localClaimedAt, setLocalClaimedAt] = useState<Record<string, string>>({});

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

    const readyClaimedAt = readyToGoFromBackend?.claimedAt ?? localClaimedAt["ready-to-go"] ?? null;
    const readyClaimed = Boolean(readyClaimedAt);

    const firstTradeProgress = Math.min(
      soldCount ?? (backendMap.get("first-trade")?.progress ?? 0),
      1,
    );
    const firstTradeClaimedAt =
      backendMap.get("first-trade")?.claimedAt ??
      localClaimedAt["first-trade"] ??
      null;
    const firstTradeClaimed = Boolean(firstTradeClaimedAt);

    const safeTraderProgress = Math.min(
      backendMap.get("safe-trader")?.progress ??
        (soldCount && soldCount > 0 && typeof disputeCount === "number" && disputeCount === 0 ? 1 : 0),
      1,
    );
    const safeTraderClaimedAt = backendMap.get("safe-trader")?.claimedAt ?? localClaimedAt["safe-trader"] ?? null;
    const safeTraderClaimed = Boolean(safeTraderClaimedAt);
    const entrepreneurProgress = Math.min(backendMap.get("entrepreneur")?.progress ?? 0, 20);
    const entrepreneurClaimedAt = backendMap.get("entrepreneur")?.claimedAt ?? localClaimedAt["entrepreneur"] ?? null;
    const entrepreneurClaimed = Boolean(entrepreneurClaimedAt);
    const moneyFlexProgress = Math.min(backendMap.get("money-flex")?.progress ?? 0, 5);
    const moneyFlexClaimedAt = backendMap.get("money-flex")?.claimedAt ?? localClaimedAt["money-flex"] ?? null;
    const moneyFlexClaimed = Boolean(moneyFlexClaimedAt);
    const mrCautiousProgress = Math.min(backendMap.get("mr-cautious")?.progress ?? 0, 3);
    const mrCautiousClaimedAt = backendMap.get("mr-cautious")?.claimedAt ?? localClaimedAt["mr-cautious"] ?? null;
    const mrCautiousClaimed = Boolean(mrCautiousClaimedAt);
    const bigSpenderProgress = Math.min(backendMap.get("big-spender")?.progress ?? 0, 1);
    const bigSpenderClaimedAt = backendMap.get("big-spender")?.claimedAt ?? localClaimedAt["big-spender"] ?? null;
    const bigSpenderClaimed = Boolean(bigSpenderClaimedAt);
    const hawkEyeProgress = Math.min(backendMap.get("hawk-eye")?.progress ?? 0, 1);
    const hawkEyeClaimedAt = backendMap.get("hawk-eye")?.claimedAt ?? localClaimedAt["hawk-eye"] ?? null;
    const hawkEyeClaimed = Boolean(hawkEyeClaimedAt);
    const tightRopeProgress = Math.min(backendMap.get("tight-rope")?.progress ?? 0, 1);
    const tightRopeClaimedAt = backendMap.get("tight-rope")?.claimedAt ?? localClaimedAt["tight-rope"] ?? null;
    const tightRopeClaimed = Boolean(tightRopeClaimedAt);
    const wellCloseProgress = Math.min(backendMap.get("well-close")?.progress ?? 0, 1);
    const wellCloseClaimedAt = backendMap.get("well-close")?.claimedAt ?? localClaimedAt["well-close"] ?? null;
    const wellCloseClaimed = Boolean(wellCloseClaimedAt);
    const richiiVibezProgress = Math.min(backendMap.get("richii-vibez")?.progress ?? 0, 5);
    const richiiVibezClaimedAt = backendMap.get("richii-vibez")?.claimedAt ?? localClaimedAt["richii-vibez"] ?? null;
    const richiiVibezClaimed = Boolean(richiiVibezClaimedAt);
    const hustlerProgress = Math.min(backendMap.get("hustler")?.progress ?? 0, 20);
    const hustlerClaimedAt = backendMap.get("hustler")?.claimedAt ?? localClaimedAt["hustler"] ?? null;
    const hustlerClaimed = Boolean(hustlerClaimedAt);

    return MVP_ACHIEVEMENTS.map((item) => {
      if (item.id === "ready-to-go") {
        return {
          item,
          progress: readyProgress,
          target: readyToGoStepsTotal,
          claimed: readyClaimed,
          claimedAt: readyClaimedAt,
        };
      }
      if (item.id === "first-trade") {
        return {
          item,
          progress: firstTradeProgress,
          target: 1,
          claimed: firstTradeClaimed,
          claimedAt: firstTradeClaimedAt,
        };
      }
      if (item.id === "entrepreneur") {
        return {
          item,
          progress: entrepreneurProgress,
          target: 20,
          claimed: entrepreneurClaimed,
          claimedAt: entrepreneurClaimedAt,
        };
      }
      if (item.id === "money-flex") {
        return {
          item,
          progress: moneyFlexProgress,
          target: 5,
          claimed: moneyFlexClaimed,
          claimedAt: moneyFlexClaimedAt,
        };
      }
      if (item.id === "mr-cautious") {
        return {
          item,
          progress: mrCautiousProgress,
          target: 3,
          claimed: mrCautiousClaimed,
          claimedAt: mrCautiousClaimedAt,
        };
      }
      if (item.id === "big-spender") {
        return {
          item,
          progress: bigSpenderProgress,
          target: 1,
          claimed: bigSpenderClaimed,
          claimedAt: bigSpenderClaimedAt,
        };
      }
      if (item.id === "hawk-eye") {
        return {
          item,
          progress: hawkEyeProgress,
          target: 1,
          claimed: hawkEyeClaimed,
          claimedAt: hawkEyeClaimedAt,
        };
      }
      if (item.id === "tight-rope") {
        return {
          item,
          progress: tightRopeProgress,
          target: 1,
          claimed: tightRopeClaimed,
          claimedAt: tightRopeClaimedAt,
        };
      }
      if (item.id === "well-close") {
        return {
          item,
          progress: wellCloseProgress,
          target: 1,
          claimed: wellCloseClaimed,
          claimedAt: wellCloseClaimedAt,
        };
      }
      if (item.id === "richii-vibez") {
        return {
          item,
          progress: richiiVibezProgress,
          target: 5,
          claimed: richiiVibezClaimed,
          claimedAt: richiiVibezClaimedAt,
        };
      }
      if (item.id === "hustler") {
        return {
          item,
          progress: hustlerProgress,
          target: 20,
          claimed: hustlerClaimed,
          claimedAt: hustlerClaimedAt,
        };
      }
      return {
        item,
        progress: safeTraderProgress,
        target: 1,
        claimed: safeTraderClaimed,
        claimedAt: safeTraderClaimedAt,
      };
    });
  }, [
    backendMap,
    readyToGoStepsCompleted,
    readyToGoStepsTotal,
    soldCount,
    disputeCount,
    localClaimedAt,
  ]);

  const claimedAchievements = computedAchievements.filter((entry) => entry.claimed);
  const readyToClaimAchievements = computedAchievements.filter(
    (entry) => entry.progress >= entry.target && !entry.claimed,
  );

  useEffect(() => {
    onReadyToClaimChange?.({
      count: readyToClaimAchievements.length,
      items: readyToClaimAchievements.map((entry) => ({
        id: entry.item.id,
        title: entry.item.title,
      })),
    });
  }, [onReadyToClaimChange, readyToClaimAchievements]);

  const handleClaim = async (entry: ComputedAchievement) => {
    if (!onClaim || entry.progress < entry.target || entry.claimed) return;

    setClaimingId(entry.item.id);
    try {
      await onClaim(entry.item.id);
      const claimedAt = new Date().toISOString();
      setLocalClaimedAt((prev) => ({ ...prev, [entry.item.id]: claimedAt }));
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
      setSelected((prev) => (prev ? { ...prev, claimed: true, claimedAt } : prev));
    } finally {
      setClaimingId(null);
    }
  };

  const handleShareClaimedAchievement = async (entry: ComputedAchievement) => {
    const actor = shareUsername ? `@${shareUsername}` : "I";
    const shareText = `${actor} just claimed the "${entry.item.title}" achievement on GhostPlay!`;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/share/achievement/${entry.item.id}${
            shareUsername ? `?u=${encodeURIComponent(shareUsername)}` : ""
          }`
        : "";

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "GhostPlay Achievement",
          text: shareText,
          url: shareUrl,
        });
        toast.success("Achievement shared.");
        return;
      } catch {
        // fallback to clipboard below
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`.trim());
        toast.success("Share text copied to clipboard.");
      } catch {
        toast.error("Unable to copy share text.");
      }
    }
  };

  return (
    <section className={cn("space-y-5", className)}>
      {!claimedOnly ? (
        <>
          <div className="flex items-center justify-between">
            <p className="text-base font-semibold text-foreground">Your achievements</p>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <FaInfoCircle className="text-[10px]" />
              {claimedAchievements.length}/{MVP_ACHIEVEMENTS.length}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
            {computedAchievements.map((entry) => {
              const isReadyToClaim = entry.progress >= entry.target && !entry.claimed;

              return (
                <article key={entry.item.id} className="space-y-2 p-1 text-center">
                  <button
                    type="button"
                    onClick={() => setSelected(entry)}
                    className="relative flex w-full justify-center"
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
                    {isReadyToClaim ? (
                      <span
                        aria-hidden
                        className="absolute top-0 right-2 inline-flex h-3 w-3 rounded-full bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.25)] animate-pulse"
                      />
                    ) : null}
                  </button>
                  <p className="text-sm font-semibold text-foreground">{entry.item.title}</p>
                  {entry.item.isProgressType && !entry.claimed ? (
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
        </>
      ) : (
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
          {claimedAchievements.map((entry) => (
            <article key={entry.item.id} className="p-1 text-center">
              <button
                type="button"
                onClick={() => setSelected(entry)}
                className="relative flex w-full justify-center"
                aria-label={`Open achievement ${entry.item.title}`}
              >
                <Image
                  src={entry.item.coloredIconPath}
                  alt={`${entry.item.title} achievement icon`}
                  width={112}
                  height={112}
                  className="h-20 w-20 object-contain sm:h-24 sm:w-24 lg:h-28 lg:w-28"
                  unoptimized
                />
              </button>
            </article>
          ))}
        </div>
      )}

      {showClaimedSection ? (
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
      ) : null}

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

            {selected.item.isProgressType && !selected.claimed ? (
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

            {selected.claimed && selected.claimedAt ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Claimed on {new Date(selected.claimedAt).toLocaleDateString()}
                </p>
                {onClaim ? (
                  <button
                    type="button"
                    onClick={() => handleShareClaimedAchievement(selected)}
                    className="mx-auto inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-foreground hover:bg-white/10"
                    aria-label={`Share ${selected.item.title} achievement`}
                  >
                    <FaShareAlt className="text-[10px]" />
                    Share
                  </button>
                ) : null}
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
