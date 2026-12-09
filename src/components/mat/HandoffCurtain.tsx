"use client";

import { useGame } from "./GameContext";

/**
 * Hot-seat privacy screen. Between turns it covers the table so the next
 * player can take the device before their hand is shown.
 */
export default function HandoffCurtain() {
  const { state, dispatch } = useGame();
  if (!state.handoff) return null;
  const name = state.players[state.handoff].name;
  const message =
    state.phase === "setup"
      ? "Place your starting wizards face down on your front line."
      : `Turn ${state.turnNumber} — your draws are done.`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-300/40 bg-stone-900/95 px-10 py-8 text-center shadow-2xl">
        <span className="text-xs uppercase tracking-[0.25em] text-white/50">Pass the device to</span>
        <span className="text-3xl font-bold text-amber-200">{name}</span>
        <span className="max-w-xs text-sm text-white/70">{message}</span>
        <button
          type="button"
          autoFocus
          onClick={() => dispatch({ type: "CONFIRM_HANDOFF" })}
          className="mt-2 rounded-md bg-amber-500 px-5 py-2 font-semibold text-stone-900 shadow hover:bg-amber-400"
        >
          I&apos;m {name} — show my hand
        </button>
      </div>
    </div>
  );
}
