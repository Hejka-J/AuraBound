"use client";

import DraggableCard from "@/components/cards/DraggableCard";
import { findCard } from "@/game/engine";
import type { GameState, Slot, ZoneRef } from "@/game/types";
import DropZone, { DROP_RING, zoneKey } from "./DropZone";
import { useGame } from "./GameContext";
import type { Highlight } from "./GameContext";

/** Slot outlines for the selected wizard: where it can move, and what it can hit. */
const HIGHLIGHT_RING = {
  move: "ring-2 ring-sky-300 ring-offset-2 ring-offset-transparent bg-sky-300/10",
  "move-blocked": "ring-2 ring-sky-300/30 ring-offset-2 ring-offset-transparent",
  attack: "ring-2 ring-rose-400 ring-offset-2 ring-offset-transparent",
};
function hlStyle(hl: Highlight): keyof typeof HIGHLIGHT_RING {
  if (hl.kind === "attack") return "attack";
  return hl.ok ? "move" : "move-blocked";
}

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
  const { state, viewer, dispatch, selected, highlights } = useGame();
  const card = slotCard(state, target);
  const hl = highlights.get(zoneKey(target));
  // The selected wizard's owner can click a lit slot to Evanish there.
  const owner = selected ? findCard(state, selected)?.card.owner : undefined;
  const canEvanish = hl?.kind === "move" && hl.ok && !!selected && owner === viewer;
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
          } ${drop !== "idle" ? DROP_RING[drop] : hl ? HIGHLIGHT_RING[hlStyle(hl)] : ""} ${
            canEvanish ? "cursor-pointer hover:bg-sky-300/20" : ""
          }`}
          style={dims}
          title={hl?.kind === "move" ? hl.reason ?? `Evanish here (${hl.cost} aura)` : hl ? "In attack range" : undefined}
          data-slot={zoneKey(target)}
          data-highlight={hl ? hlStyle(hl) : undefined}
          onClick={(e) => {
            if (!canEvanish || !selected) return;
            e.stopPropagation();
            dispatch({ type: "MOVE", instanceId: selected, to: target, seed: Math.random() });
          }}
        >
          {card ? (
            <DraggableCard card={card} size={size === "realm" ? "realm" : "board"} hidden={hidden} />
          ) : hl?.kind === "move" ? (
            <span
              className={`px-1 text-center text-[10px] font-semibold leading-tight ${
                hl.ok ? "text-sky-200" : "text-white/45"
              }`}
            >
              Evanish
              <br />◉{hl.cost}
            </span>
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
