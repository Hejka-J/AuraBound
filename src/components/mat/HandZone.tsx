import type { PlayerState } from "@/game/types";

interface HandZoneProps {
  player: PlayerState;
  isActive: boolean;
}

/** A strip along the player's edge of the table where their hand fans out. */
export default function HandZone({ player, isActive }: HandZoneProps) {
  return (
    <div
      className={`flex h-full items-center gap-3 rounded-lg border px-3 ${
        isActive ? "border-amber-300/50 bg-amber-200/5" : "border-white/10 bg-black/20"
      }`}
    >
      <div className="flex w-28 shrink-0 flex-col">
        <span className={`text-sm font-semibold ${isActive ? "text-amber-200" : "text-white/70"}`}>
          {player.name}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-emerald-50/50">
          Hand · {player.hand.length}
        </span>
      </div>
      <div className="flex flex-1 items-center gap-2 overflow-x-auto">
        {player.hand.length === 0 && (
          <span className="text-xs italic text-white/30">No cards in hand</span>
        )}
      </div>
    </div>
  );
}
