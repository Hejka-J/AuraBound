"use client";

import { createContext, useContext } from "react";
import type { Dispatch } from "react";
import type { GameAction } from "@/game/engine";
import type { CardDef, GameState, PlayerId } from "@/game/types";

interface GameContextValue {
  state: GameState;
  defs: Map<string, CardDef>;
  dispatch: Dispatch<GameAction>;
  /** The player who may act right now (null while the pass-the-device screen is up). */
  viewer: PlayerId | null;
  /** Show a card in the inspector panel (null clears it). */
  inspect: (instanceId: string | null) => void;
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
