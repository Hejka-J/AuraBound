"use client";

import { createContext, useContext } from "react";
import type { Dispatch } from "react";
import type { GameAction } from "@/game/engine";
import type { CardDef, GameState, PlayerId } from "@/game/types";

/** How a slot lights up for the selected wizard. */
export type Highlight =
  | { kind: "move"; ok: boolean; cost: number; reason?: string }
  | { kind: "attack" };

interface GameContextValue {
  state: GameState;
  defs: Map<string, CardDef>;
  dispatch: Dispatch<GameAction>;
  /** The player who may act right now (null while the pass-the-device screen is up). */
  viewer: PlayerId | null;
  /** Show a card in the inspector panel (null clears it). */
  inspect: (instanceId: string | null) => void;
  /** The wizard whose range is shown, if any. */
  selected: string | null;
  select: (instanceId: string | null) => void;
  /** Slot highlights for the selected wizard, keyed by zoneKey(). */
  highlights: Map<string, Highlight>;
  /** Drawn cards still flying to the hand: the hand keeps their spot empty. */
  arriving: Set<string>;
}

export const GameContext = createContext<GameContextValue | null>(null);

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside <GameContext>");
  return ctx;
}

/** What travels with a card while it's being dragged. */
export interface DragData {
  instanceId: string;
}
