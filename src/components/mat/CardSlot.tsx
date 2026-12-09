"use client";

import DraggableCard from "@/components/cards/DraggableCard";
import type { GameState, Slot, ZoneRef } from "@/game/types";
import DropZone, { DROP_RING } from "./DropZone";
import { useGame } from "./GameContext";

type SlotRef = Extract<ZoneRef, { zone: "front" | "bench" | "center" }>;

function slotCard(state: GameState, ref: SlotRef): Slot {
  if (ref.zone === "center") return state.center[ref.slot];
  return state.players[ref.player][ref.zone][ref.index];
}

/** A card-shaped space on the mat that holds one card. */
export default function CardSlot({
  target,
  label,
  size = "card",
  tone = "default",
}: {
  target: SlotRef;
  label: string;
  /** "realm" slots are drawn larger than standard card slots. */
  size?: "card" | "realm";
  /** Tint for special slots (center row). */
  tone?: "default" | "center";
}) {
  const { state, viewer } = useGame();
  const card = slotCard(state, target);
  // Face-down cards are visible only to their owner, and only on their own turn.
  const hidden = !!card?.faceDown && card.owner !== viewer;
  const dims =
    size === "realm"
      ? { width: "var(--realm-w)", height: "var(--realm-h)" }
      : { width: "var(--card-w)", height: "var(--card-h)" };
  const toneClass =
    tone === "center" ? "border-amber-300/40 bg-amber-200/5" : "border-emerald-100/25 bg-black/15";

  return (
    <DropZone target={target}>
      {(drop) => (
        <div
          className={`relative flex items-center justify-center rounded-lg transition ${
            card ? "" : `border-2 border-dashed ${toneClass}`
          } ${DROP_RING[drop]}`}
          style={dims}
        >
          {card ? (
            <DraggableCard card={card} size={size === "realm" ? "realm" : "board"} hidden={hidden} />
          ) : (
            <span className="px-1 text-center text-[10px] font-medium uppercase tracking-wider text-emerald-50/45">
              {label}
            </span>
          )}
        </div>
      )}
    </DropZone>
  );
}
