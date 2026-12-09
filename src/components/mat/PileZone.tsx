"use client";

import { CardBack } from "@/components/cards/CardView";
import DraggableCard from "@/components/cards/DraggableCard";
import type { ListZone, PlayerId } from "@/game/types";
import DropZone, { DROP_RING } from "./DropZone";
import { useGame } from "./GameContext";

/**
 * A stack of cards beside the board.
 * - Main Deck / Resource Pile: face down. Turn draws are automatic; on your
 *   own turn you can also click to draw (for card effects) or ⟳ to shuffle.
 * - Graveyard: face up. The top card can be dragged back out.
 */
export default function PileZone({
  player,
  zone,
  label,
  max,
}: {
  player: PlayerId;
  zone: Exclude<ListZone, "hand">;
  label: string;
  max?: number;
}) {
  const { state, dispatch, viewer } = useGame();
  // Manual draws and shuffles are for card effects, on your own turn only.
  const canUse = viewer === player && state.phase === "playing";
  const cards = state.players[player][zone];
  const count = cards.length;
  const isDrawPile = zone === "mainDeck" || zone === "resourcePile";
  const top = zone === "graveyard" ? cards[count - 1] : undefined;
  // Draw a few offset layers so a pile looks thicker as it fills up.
  const layers = count > 0 ? Math.min(3, Math.ceil(count / 10)) : 0;

  const draw = () => isDrawPile && dispatch({ type: "DRAW", player, pile: zone });
  const shuffle = () =>
    isDrawPile && dispatch({ type: "SHUFFLE", player, pile: zone, seed: Math.random() });

  return (
    <div className="flex flex-col items-center gap-1">
      <DropZone target={{ zone, player }}>
        {(drop) => (
          <div
            className={`group relative rounded-lg transition ${DROP_RING[drop]}`}
            style={{ width: "var(--card-w)", height: "var(--card-h)" }}
          >
            {count === 0 && (
              <div className="absolute inset-0 rounded-lg border-2 border-dashed border-emerald-100/20 bg-black/20" />
            )}

            {isDrawPile &&
              Array.from({ length: layers }).map((_, i) => (
                <div
                  key={i}
                  className="absolute inset-0"
                  style={{ transform: `translate(${i * 2}px, ${-i * 2}px)` }}
                >
                  <CardBack />
                </div>
              ))}

            {top && (
              <div className="absolute inset-0">
                <DraggableCard key={top.instanceId} card={top} />
              </div>
            )}

            {isDrawPile && canUse && count > 0 && (
              <button
                type="button"
                onClick={draw}
                title={`Draw from ${label} (manual, for card effects)`}
                className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center rounded-lg opacity-0 transition group-hover:opacity-100"
              >
                <span className="rounded bg-amber-400 px-2 py-0.5 text-xs font-bold text-stone-900 shadow">
                  Draw
                </span>
              </button>
            )}

            <span className="pointer-events-none absolute bottom-1 left-1/2 z-20 -translate-x-1/2 rounded bg-black/70 px-1.5 py-0.5 text-xs font-semibold tabular-nums">
              {count}
              {max !== undefined && <span className="text-[10px] text-white/50">/{max}</span>}
            </span>

            {isDrawPile && canUse && count > 1 && (
              <button
                type="button"
                onClick={shuffle}
                title={`Shuffle ${label}`}
                className="absolute -right-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-white/30 bg-stone-800 text-sm text-white/80 shadow hover:bg-stone-700 hover:text-white active:rotate-180"
              >
                ⟳
              </button>
            )}
          </div>
        )}
      </DropZone>
      <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-50/60">
        {label}
      </span>
    </div>
  );
}
