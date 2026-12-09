"use client";

import { useDndContext, useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { canDrop, findCard } from "@/game/engine";
import type { ZoneRef } from "@/game/types";
import { useGame } from "./GameContext";
import type { DragData } from "./GameContext";

export function zoneKey(ref: ZoneRef): string {
  if (ref.zone === "center") return `center:${ref.slot}`;
  if (ref.zone === "front" || ref.zone === "bench") return `${ref.player}:${ref.zone}:${ref.index}`;
  return `${ref.player}:${ref.zone}`;
}

export type DropState = "idle" | "valid" | "over" | "invalid";

/**
 * Wraps any area that accepts cards. While a card is being dragged it reports
 * whether this area is a legal target ("valid"), the one under the pointer
 * ("over"), or not allowed ("invalid"), so the area can light up accordingly.
 */
export default function DropZone({
  target,
  children,
  className,
  style,
}: {
  target: ZoneRef;
  children: (state: DropState) => ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { state, defs } = useGame();
  const { active } = useDndContext();
  const { setNodeRef, isOver } = useDroppable({ id: zoneKey(target), data: { to: target } });

  let dropState: DropState = "idle";
  const dragged = active?.data.current as DragData | undefined;
  if (dragged) {
    const found = findCard(state, dragged.instanceId);
    const def = found && defs.get(found.card.cardId);
    const ok = !!found && !!def && canDrop(state, def, found.card, target);
    dropState = ok ? (isOver ? "over" : "valid") : "invalid";
  }

  return (
    <div ref={setNodeRef} className={className} style={style}>
      {children(dropState)}
    </div>
  );
}

/** Shared outline styles for each drop state. */
export const DROP_RING: Record<DropState, string> = {
  idle: "",
  valid: "ring-2 ring-emerald-300/70 ring-offset-2 ring-offset-transparent",
  over: "ring-4 ring-amber-300 ring-offset-2 ring-offset-transparent scale-[1.03]",
  invalid: "opacity-40",
};
