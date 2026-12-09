"use client";

import { useGame } from "./GameContext";

/** Sits beside the center row: whose turn it is, End turn, and New game. */
export default function TurnPanel({ onNewGame }: { onNewGame: () => void }) {
  const { state, dispatch } = useGame();
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-amber-300/30 bg-black/30 px-4 py-3">
      <span className="text-[10px] uppercase tracking-wider text-emerald-50/60">
        Turn {state.turnNumber}
      </span>
      <span className="text-base font-semibold text-amber-200">
        {state.players[state.activePlayer].name}
      </span>
      <button
        type="button"
        onClick={() => dispatch({ type: "END_TURN" })}
        className="rounded-md bg-amber-500 px-4 py-1.5 text-sm font-semibold text-stone-900 shadow hover:bg-amber-400 active:translate-y-px"
      >
        End turn
      </button>
      <button
        type="button"
        onClick={() => {
          if (confirm("Start a new game? Both decks are reshuffled and the board is cleared.")) onNewGame();
        }}
        className="text-[11px] text-white/50 underline-offset-2 hover:text-white hover:underline"
      >
        New game
      </button>
    </div>
  );
}
