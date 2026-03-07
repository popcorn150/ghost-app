import { cn } from "@/lib/utils";

type RiskBadgeProps = {
  riskLevel?: string | null;
  className?: string;
};

export function RiskBadge({ riskLevel, className }: RiskBadgeProps) {
  if (riskLevel === "YELLOW") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border border-orange-300/35 bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-200",
          className,
        )}
      >
        Warning
      </span>
    );
  }

  if (riskLevel === "RED") {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border border-red-300/35 bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-200",
          className,
        )}
      >
        Avoid
      </span>
    );
  }

  return null;
}
