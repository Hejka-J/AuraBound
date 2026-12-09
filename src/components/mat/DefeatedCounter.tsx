import { RULES } from "@/game/config";

const DEFEATS_TO_LOSE = RULES.defeatsToWin;

interface DefeatedCounterProps {
  count: number;
}

/** One pip per defeated wizard; the opponent wins when all are filled. */
export default function DefeatedCounter({ count }: DefeatedCounterProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg bg-black/25 px-3 py-2">
      <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-50/60">
        Defeated Wizards
      </span>
      <div className="flex gap-1.5">
        {Array.from({ length: DEFEATS_TO_LOSE }).map((_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border ${
              i < count ? "border-rose-300 bg-rose-500" : "border-white/30 bg-transparent"
            }`}
          />
        ))}
      </div>
      <span className="text-xs tabular-nums text-white/70">
        {count} / {DEFEATS_TO_LOSE}
      </span>
    </div>
  );
}
