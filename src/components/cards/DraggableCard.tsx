"use client";

import { useDraggable } from "@dnd-kit/core";
import { SCHOOL_EMBLEMS } from "@/game/constants";
import { canDrag, findCard } from "@/game/engine";
import { attachedAura, wisdomCounts } from "@/game/range";
import type { CardInstance } from "@/game/types";
import { useGame } from "@/components/mat/GameContext";
import type { DragData } from "@/components/mat/GameContext";
import CardView, { CardBack } from "./CardView";
import type { CardSize } from "./CardView";

/**
 * A card on the table. It can be picked up only when the current player is
 * allowed to move it. `hidden` cards show their back and can't be inspected.
 * Wizards in play can be clicked to select them and show their range.
 */
export default function DraggableCard({
  card,
  size = "board",
  hidden = false,
}: {
  card: CardInstance;
  size?: CardSize;
  hidden?: boolean;
}) {
  const { state, defs, inspect, selected, select } = useGame();
  const draggable = !hidden && canDrag(state, card);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.instanceId,
    data: { instanceId: card.instanceId } satisfies DragData,
    disabled: !draggable,
  });
  const def = defs.get(card.cardId);
  if (!def) return null;

  if (hidden) {
    return (
      <div ref={setNodeRef}>
        <CardBack size={size} />
      </div>
    );
  }

  const zone = findCard(state, card.instanceId)?.at.zone;
  const selectable =
    state.phase === "playing" && def.type === "Wizard" && (zone === "front" || zone === "bench");
  const isSelected = selected === card.instanceId;
  const aura = attachedAura(card, defs).length;
  const wisdom = Object.entries(wisdomCounts(card, defs));

  return (
    <div
      ref={setNodeRef}
      {...(draggable ? { ...listeners, ...attributes } : {})}
      onMouseEnter={() => inspect(card.instanceId)}
      onClick={(e) => {
        if (!selectable) return;
        e.stopPropagation();
        select(isSelected ? null : card.instanceId);
        inspect(card.instanceId);
      }}
      className={`relative rounded-lg transition-transform ${
        draggable ? "cursor-grab touch-none active:cursor-grabbing" : selectable ? "cursor-pointer" : "cursor-default"
      } ${isDragging ? "opacity-30" : draggable ? "hover:-translate-y-1" : ""} ${
        isSelected ? "ring-4 ring-amber-300 ring-offset-2 ring-offset-black/40" : ""
      }`}
    >
      <CardView def={def} size={size} hp={def.hp !== undefined ? def.hp - (card.damage ?? 0) : undefined} />
      {card.faceDown && (
        // Only the owner sees this face; everyone else sees a card back.
        <span className="absolute inset-x-1 bottom-1/3 rounded bg-black/75 py-0.5 text-center text-[9px] font-semibold uppercase tracking-wider text-indigo-200">
          Face down
        </span>
      )}
      {(aura > 0 || wisdom.length > 0) && (
        // Attached resources, stacked as tokens down the card's left edge.
        <div className="pointer-events-none absolute left-0.5 top-[30%] flex flex-col items-start gap-0.5">
          {aura > 0 && (
            <span
              title={`${aura} aura attached`}
              className="rounded-full border border-amber-200/70 bg-amber-500 px-1 text-[9px] font-bold leading-[14px] text-stone-900 shadow"
            >
              ◉{aura}
            </span>
          )}
          {wisdom.map(([school, n]) => (
            <span
              key={school}
              title={`${n} ${school} wisdom attached`}
              className="rounded-full border border-indigo-200/60 bg-indigo-700 px-1 text-[9px] font-bold leading-[14px] text-indigo-50 shadow"
            >
              {school === "Colorless" ? "❖" : SCHOOL_EMBLEMS[school as keyof typeof SCHOOL_EMBLEMS]}
              {n}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
