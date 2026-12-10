"use client";

import DraggableCard from "@/components/cards/DraggableCard";
import type { PlayerId } from "@/game/types";
import DropZone, { DROP_RING } from "./DropZone";
import { useGame } from "./GameContext";

/**
 * A strip along the player's edge of the table where their hand sits.
 * When the hand gets too wide, cards overlap instead of overflowing.
 */
export default function HandZone({ player }: { player: PlayerId }) {
  const { state, viewer, arriving } = useGame();
  const p = state.players[player];
  const isActive =
    state.phase === "setup" ? state.setup.placing === player : state.activePlayer === player;
  // Hot-seat: a hand is face-up only for the player whose turn it is.
  const hidden = viewer !== player;

  return (
    <DropZone target={{ zone: "hand", player }} className="h-full">
      {(drop) => (
        <div
          className={`flex h-full items-center gap-3 rounded-lg border px-3 transition ${
            isActive ? "border-amber-300/50 bg-amber-200/5" : "border-white/10 bg-black/20"
          } ${DROP_RING[drop]}`}
        >
          <div className="flex w-24 shrink-0 flex-col">
            <span className={`text-sm font-semibold ${isActive ? "text-amber-200" : "text-white/70"}`}>
              {p.name}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-emerald-50/50">
              Hand · {p.hand.length}
            </span>
            {hidden && p.hand.length > 0 && (
              <span className="text-[10px] italic text-white/35">hidden</span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 items-center">
            {p.hand.length === 0 && (
              <span className="text-xs italic text-white/30">No cards in hand</span>
            )}
            {p.hand.map((card) => (
              // Each wrapper can shrink, so cards overlap once space runs out.
              <div
                key={card.instanceId}
                className="relative min-w-3 shrink hover:z-10 last:shrink-0"
                style={{ flexBasis: "calc(var(--hand-w) + 6px)", height: "var(--hand-h)" }}
              >
                <div
                  className="absolute left-0 top-0"
                  data-hand-card={card.instanceId}
                  style={arriving.has(card.instanceId) ? { visibility: "hidden" } : undefined}
                >
                  <DraggableCard card={card} size="hand" hidden={hidden} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </DropZone>
  );
}
