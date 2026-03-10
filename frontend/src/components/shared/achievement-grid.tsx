import { FaBullseye, FaCheckCircle, FaInfoCircle, FaLock } from "react-icons/fa";
import { cn } from "@/lib/utils";

type AchievementGridProps = {
  unlockedCount: number;
  progressById?: Record<string, number>;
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
          "absolute inset-0",
          active
            ? "bg-gradient-to-br from-yellow-300 via-orange-400 to-pink-500"
            : "bg-gradient-to-br from-zinc-300 via-zinc-400 to-zinc-500 opacity-75",
        )}
      />
      <span className={cn("relative z-10 text-sm", active ? "text-black" : "text-zinc-900/80")}>{code}</span>
      <span className="absolute bottom-[-2px] z-20 inline-flex h-4 w-4 items-center justify-center rounded-full border border-black/20 bg-white text-[8px] text-black">
        {active ? <FaCheckCircle /> : <FaLock />}
      </span>
    </div>
  );
}

function renderDate(index: number) {
  const sampleDates = ["Jul 7", "May 3", "Mar 29"];
  return sampleDates[index] || "—";
}

export function AchievementGrid({ unlockedCount, progressById, className }: AchievementGridProps) {
  const unlockedSafe = Math.max(0, Math.min(unlockedCount, GHOST_ACHIEVEMENTS.length));
  const unlocked = GHOST_ACHIEVEMENTS.slice(0, unlockedSafe);
  const locked = GHOST_ACHIEVEMENTS.slice(unlockedSafe);
  const progress = progressById ?? {};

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
              <div className="flex justify-center">
                <HexBadge code={item.shortCode} active />
              </div>
              <p className="line-clamp-1 text-[11px] font-medium text-foreground">{item.title}</p>
              <p className="text-[10px] text-muted-foreground">{renderDate(index)}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No achievements unlocked yet.</p>
      )}

      <div className="space-y-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
        <p className="text-base font-semibold text-foreground">Challenges</p>
        <div className="flex items-center gap-3">
          <HexBadge code="GO" active={unlockedSafe > 0} compact />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-foreground">Ghost grind challenge</p>
            <p className="text-xs leading-5 text-muted-foreground">
              Unlock achievements across trading, selling, and trust milestones.
            </p>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-cyan-500 transition-all" style={{ width: `${challengePercent}%` }} />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <p>
            {challengeProgress}/{challengeTarget} completed
          </p>
          <p>{100 - challengePercent}% to go</p>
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
                <div className="flex justify-center">
                  <HexBadge code={item.shortCode} active={false} />
                </div>
                <p className="line-clamp-2 text-[11px] font-medium text-foreground">{item.title}</p>
                <p className="line-clamp-2 text-[10px] text-muted-foreground">{item.subtitle}</p>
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
    </section>
  );
}
