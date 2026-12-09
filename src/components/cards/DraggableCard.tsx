"use client";

import { useDraggable } from "@dnd-kit/core";
import type { CardInstance } from "@/game/types";
import { useGame } from "@/components/mat/GameContext";
import type { DragData } from "@/components/mat/GameContext";
import CardView from "./CardView";
import type { CardSize } from "./CardView";

/** A card that can be picked up and dragged. Hovering shows it in the inspector. */
export default function DraggableCard({
  card,
  size = "board",
}: {
  card: CardInstance;
  size?: CardSize;
}) {
  const { defs, inspect } = useGame();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.instanceId,
    data: { instanceId: card.instanceId } satisfies DragData,
  });
  const def = defs.get(card.cardId);
  if (!def) return null;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onMouseEnter={() => inspect(card.instanceId)}
      className={`cursor-grab touch-none transition-transform active:cursor-grabbing ${
        isDragging ? "opacity-30" : "hover:-translate-y-1"
      }`}
    >
      <CardView def={def} size={size} />
    </div>
  );
}
