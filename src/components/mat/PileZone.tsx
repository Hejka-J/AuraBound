interface PileZoneProps {
  label: string;
  count: number;
  /** Full size of the pile, if it has one (Main Deck 40, Resource Pile 20). */
  max?: number;
  /** Face-down piles show a card back; the graveyard is face-up. */
  faceDown?: boolean;
}

/** A stack of cards beside the board: deck, resource pile or graveyard. */
export default function PileZone({ label, count, max, faceDown = true }: PileZoneProps) {
  const hasCards = count > 0;
  // Draw a few offset layers so a pile looks thicker as it fills up.
  const layers = hasCards ? Math.min(3, Math.ceil(count / 10)) : 0;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: "var(--card-w)", height: "var(--card-h)" }}>
        {hasCards ? (
          Array.from({ length: layers }).map((_, i) => (
            <div
              key={i}
              className={`absolute inset-0 rounded-lg border ${
                faceDown
                  ? "border-indigo-300/50 bg-gradient-to-br from-indigo-900 to-slate-900"
                  : "border-stone-300/40 bg-stone-800"
              }`}
              style={{ transform: `translate(${i * 2}px, ${-i * 2}px)` }}
            />
          ))
        ) : (
          <div className="absolute inset-0 rounded-lg border-2 border-dashed border-emerald-100/20 bg-black/20" />
        )}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="rounded bg-black/50 px-1.5 py-0.5 text-sm font-semibold tabular-nums">
            {count}
            {max !== undefined && <span className="text-xs text-white/50">/{max}</span>}
          </span>
        </div>
      </div>
      <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-50/60">
        {label}
      </span>
    </div>
  );
}
