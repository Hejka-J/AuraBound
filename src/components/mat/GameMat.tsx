"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { createInitialState } from "@/game/initialState";
import { MAIN_DECK_SIZE, RESOURCE_PILE_SIZE } from "@/game/constants";
import type { GameState, PlayerState } from "@/game/types";
import CardSlot from "./CardSlot";
import DefeatedCounter from "./DefeatedCounter";
import HandZone from "./HandZone";
import PileZone from "./PileZone";
import TurnPanel from "./TurnPanel";

/*
 * The mat is one CSS grid so every zone lines up exactly.
 *
 *   columns: [row label] [Front 1..5] [spacer] [side panel]
 *   rows:    P2 hand · P2 bench · P2 front · center · P1 front · P1 bench · P1 hand
 *
 * Front N sits in grid column N+1 for both players, so it faces the
 * opponent's Front N. Bench 1–3 sit in columns 3–5, behind Front 2–4.
 */
const COL = {
  label: 1,
  front: (i: number) => i + 2, // i = 0..4
  bench: (i: number) => i + 3, // i = 0..2
  side: 8,
};

const ROW = {
  p2: { hand: 1, bench: 2, front: 3 },
  center: 4,
  p1: { front: 5, bench: 6, hand: 7 },
};

const at = (row: number | string, col: number | string): CSSProperties => ({
  gridRow: row,
  gridColumn: col,
});

export default function GameMat() {
  const [state, setState] = useState<GameState>(createInitialState);

  const endTurn = () =>
    setState((s) => ({
      ...s,
      activePlayer: s.activePlayer === "p1" ? "p2" : "p1",
      turnNumber: s.turnNumber + 1,
    }));

  const p1 = state.players.p1;
  const p2 = state.players.p2;

  return (
    <main className="flex h-full w-full items-center justify-center p-3">
      <div
        className="grid items-center"
        style={{
          gridTemplateColumns: "auto repeat(5, var(--card-w)) 1.5rem auto",
          gridTemplateRows: "minmax(52px, 7.5vh) auto auto auto auto auto minmax(52px, 7.5vh)",
          gap: "var(--gap)",
        }}
      >
        {/* Glow behind the half of the table whose turn it is. */}
        <div
          className="pointer-events-none -m-1.5 self-stretch rounded-xl bg-amber-200/[0.04] ring-1 ring-amber-300/25 transition-all"
          style={at(state.activePlayer === "p1" ? "5 / 8" : "1 / 4", "1 / -1")}
        />

        {/* ---------- Player 2 (top, mirrored) ---------- */}
        <div style={at(ROW.p2.hand, "1 / -1")} className="h-full">
          <HandZone player={p2} isActive={state.activePlayer === "p2"} />
        </div>
        <RowLabel row={ROW.p2.bench} text="Bench" />
        <RowLabel row={ROW.p2.front} text="Front" />
        <PlayerSlots player={p2} rows={ROW.p2} />
        <SidePanel player={p2} pilesRow={ROW.p2.bench} counterRow={ROW.p2.front} />

        {/* ---------- Center row ---------- */}
        <RowLabel row={ROW.center} text="Field" />
        <div
          className="flex items-center justify-center py-1"
          style={{ ...at(ROW.center, "2 / 7"), gap: "calc(var(--card-w) * 0.45)" }}
        >
          <CardSlot label="Landscape L" tone="center" />
          <CardSlot label="Realm" size="realm" tone="center" />
          <CardSlot label="Landscape R" tone="center" />
        </div>
        <div style={at(ROW.center, COL.side)} className="flex justify-center">
          <TurnPanel
            activeName={state.players[state.activePlayer].name}
            turnNumber={state.turnNumber}
            onEndTurn={endTurn}
          />
        </div>

        {/* ---------- Player 1 (bottom) ---------- */}
        <RowLabel row={ROW.p1.front} text="Front" />
        <RowLabel row={ROW.p1.bench} text="Bench" />
        <PlayerSlots player={p1} rows={ROW.p1} />
        <SidePanel player={p1} pilesRow={ROW.p1.bench} counterRow={ROW.p1.front} />
        <div style={at(ROW.p1.hand, "1 / -1")} className="h-full">
          <HandZone player={p1} isActive={state.activePlayer === "p1"} />
        </div>
      </div>
    </main>
  );
}

/** One player's 5 front slots and 3 bench slots. */
function PlayerSlots({
  player,
  rows,
}: {
  player: PlayerState;
  rows: { front: number; bench: number };
}) {
  const tag = player.id;
  return (
    <>
      {player.front.map((_, i) => (
        <div key={`${tag}-front-${i}`} style={at(rows.front, COL.front(i))}>
          <CardSlot label={`Front ${i + 1}`} />
        </div>
      ))}
      {player.bench.map((_, i) => (
        <div key={`${tag}-bench-${i}`} style={at(rows.bench, COL.bench(i))}>
          <CardSlot label={`Bench ${i + 1}`} />
        </div>
      ))}
    </>
  );
}

/** Piles sit on the outer row (beside the bench); the counter sits nearer the center. */
function SidePanel({
  player,
  pilesRow,
  counterRow,
}: {
  player: PlayerState;
  pilesRow: number;
  counterRow: number;
}) {
  return (
    <>
      <div style={at(pilesRow, COL.side)} className="flex gap-3">
        <PileZone label="Main Deck" count={player.mainDeck.length} max={MAIN_DECK_SIZE} />
        <PileZone
          label="Resources"
          count={player.resourcePile.length}
          max={RESOURCE_PILE_SIZE}
        />
        <PileZone label="Graveyard" count={player.graveyard.length} faceDown={false} />
      </div>
      <div style={at(counterRow, COL.side)} className="flex justify-center">
        <DefeatedCounter count={player.defeatedWizards} />
      </div>
    </>
  );
}

function RowLabel({ row, text }: { row: number; text: string }) {
  return (
    <div style={at(row, COL.label)} className="flex h-full items-center pr-1">
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-50/35 [writing-mode:vertical-rl] rotate-180">
        {text}
      </span>
    </div>
  );
}
