"use client";

import { useDraggable } from "@dnd-kit/core";
import { canDrag } from "@/game/engine";
import type { CardInstance } from "@/game/types";
import { useGame } from "@/components/mat/GameContext";
import type { DragData } from "@/components/mat/GameContext";
import CardView, { CardBack } from "./CardView";
import type { CardSize } from "./CardView";

/**
 * A card on the table. It can be picked up only when the current player is
 * allowed to move it. `hidden` cards show their back and can't be inspected.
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
  const { state, defs, inspect } = useGame();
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

  return (
    <div
      ref={setNodeRef}
      {...(draggable ? { ...listeners, ...attributes } : {})}
      onMouseEnter={() => inspect(card.instanceId)}
      className={`relative transition-transform ${
        draggable ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-default"
      } ${isDragging ? "opacity-30" : draggable ? "hover:-translate-y-1" : ""}`}
    >
      <CardView def={def} size={size} />
      {card.faceDown && (
        // Only the owner sees this face; everyone else sees a card back.
        <span className="absolute inset-x-1 bottom-1/3 rounded bg-black/75 py-0.5 text-center text-[9px] font-semibold uppercase tracking-wider text-indigo-200">
          Face down
        </span>
      )}
    </div>
  );
}
