"use client";

import { RULES } from "@/game/config";
import { useGame } from "./GameContext";

/** Sits beside the center row: the phase, whose turn it is, and the main buttons. */
export default function TurnPanel({
  onNewGame,
  onOpenData,
}: {
  onNewGame: () => void;
  onOpenData: () => void;
}) {
  const { state, dispatch, viewer } = useGame();
  const primary =
    "rounded-md bg-amber-500 px-4 py-1.5 text-sm font-semibold text-stone-900 shadow hover:bg-amber-400 active:translate-y-px disabled:cursor-not-allowed disabled:bg-stone-600 disabled:text-white/50";

  let body;
  if (state.phase === "loading") {
    body = <span className="text-sm text-white/60">Loading cards…</span>;
  } else if (state.phase === "setup") {
    const placing = state.setup.placing;
    const placed = state.players[placing].front.filter(Boolean).length;
    const ok = placed >= RULES.minStartingWizards && placed <= RULES.maxStartingWizards;
    body = (
      <>
        <span className="text-[10px] uppercase tracking-wider text-emerald-50/60">Setup</span>
        <span className="text-base font-semibold text-amber-200">{state.players[placing].name}</span>
        <span className="max-w-[11rem] text-center text-[11px] leading-snug text-white/60">
          Drag {RULES.minStartingWizards}–{RULES.maxStartingWizards} wizards face down onto your
          front line
        </span>
        <button
          type="button"
          className={primary}
          disabled={!ok || viewer !== placing}
          onClick={() => dispatch({ type: "SETUP_READY", player: placing })}
        >
          Ready ({placed}/{RULES.maxStartingWizards})
        </button>
      </>
    );
  } else {
    const noAttack =
      state.turnNumber === 1 && RULES.firstPlayerCannotAttackTurnOne ? "No attacks on turn 1" : null;
    body = (
      <>
        <span className="text-[10px] uppercase tracking-wider text-emerald-50/60">
          Turn {state.turnNumber}
        </span>
        <span className="text-base font-semibold text-amber-200">
          {state.players[state.activePlayer].name}
        </span>
        {noAttack && <span className="text-[11px] text-rose-200/80">{noAttack}</span>}
        <button
          type="button"
          className={primary}
          disabled={!viewer}
          onClick={() => dispatch({ type: "END_TURN" })}
        >
          End turn
        </button>
      </>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-amber-300/30 bg-black/30 px-4 py-3">
      {body}
      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            if (confirm("Start a new game? Both decks are reshuffled and the board is cleared.")) onNewGame();
          }}
          className="text-[11px] text-white/50 underline-offset-2 hover:text-white hover:underline"
        >
          New game
        </button>
        <button
          type="button"
          onClick={onOpenData}
          className="text-[11px] text-white/50 underline-offset-2 hover:text-white hover:underline"
        >
          Cards &amp; decks
        </button>
      </div>
    </div>
  );
}
