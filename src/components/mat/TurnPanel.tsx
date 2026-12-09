interface TurnPanelProps {
  activeName: string;
  turnNumber: number;
  onEndTurn: () => void;
}

/** Sits beside the center row: whose turn it is, plus the End Turn button. */
export default function TurnPanel({ activeName, turnNumber, onEndTurn }: TurnPanelProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-amber-300/30 bg-black/30 px-4 py-3">
      <span className="text-[10px] uppercase tracking-wider text-emerald-50/60">
        Turn {turnNumber}
      </span>
      <span className="text-base font-semibold text-amber-200">{activeName}</span>
      <button
        type="button"
        onClick={onEndTurn}
        className="rounded-md bg-amber-500 px-4 py-1.5 text-sm font-semibold text-stone-900 shadow hover:bg-amber-400 active:translate-y-px"
      >
        End turn
      </button>
    </div>
  );
}
