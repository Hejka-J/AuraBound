"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import type { CSSProperties } from "react";
import CardInspector from "@/components/cards/CardInspector";
import CardView from "@/components/cards/CardView";
import { CARDS_CSV_URL, parseCards } from "@/game/cards";
import { MAIN_DECK_SIZE, RESOURCE_PILE_SIZE } from "@/game/constants";
import { createEmptyState, findCard, gameReducer } from "@/game/engine";
import type { GameAction } from "@/game/engine";
import type { CardDef, GameState, PlayerId, ZoneRef } from "@/game/types";
import CardSlot from "./CardSlot";
import DefeatedCounter from "./DefeatedCounter";
import { GameContext, useGame } from "./GameContext";
import type { DragData } from "./GameContext";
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
  const [cardList, setCardList] = useState<CardDef[]>([]);
  const defs = useMemo(() => new Map(cardList.map((c) => [c.id, c])), [cardList]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  // The reducer needs the card list to check drop rules.
  const reducer = useCallback(
    (s: GameState, a: GameAction) => gameReducer(s, a, defs),
    [defs],
  );
  const [state, dispatch] = useReducer(reducer, undefined, createEmptyState);

  // Load the card spreadsheet, then deal a fresh game.
  useEffect(() => {
    fetch(CARDS_CSV_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`Couldn't load ${CARDS_CSV_URL} (${r.status})`);
        return r.text();
      })
      .then((text) => {
        const cards = parseCards(text);
        setCardList(cards);
        dispatch({ type: "NEW_GAME", defs: cards, seed: Math.random() });
      })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  const newGame = () => dispatch({ type: "NEW_GAME", defs: cardList, seed: Math.random() });

  // A small move threshold lets a plain click (e.g. on a pile) stay a click.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragStart = (e: DragStartEvent) => {
    const id = (e.active.data.current as DragData).instanceId;
    setDragging(id);
    setInspected(id);
  };
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const to = e.over?.data.current?.to as ZoneRef | undefined;
    if (to) dispatch({ type: "MOVE", instanceId: e.active.id as string, to });
  };

  const ctx = useMemo(() => ({ state, defs, dispatch, inspect: setInspected }), [state, defs]);

  const inspectedCard = inspected ? findCard(state, inspected)?.card : undefined;
  const draggingCard = dragging ? findCard(state, dragging)?.card : undefined;
  const draggingDef = draggingCard && defs.get(draggingCard.cardId);

  return (
    <GameContext value={ctx}>
      <DndContext
        id="aurabound-dnd"
        sensors={sensors}
        // The drop target is whatever is under the pointer, not the card's outline.
        collisionDetection={pointerWithin}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <main className="relative flex h-full w-full items-center justify-center p-3">
          {/* Card inspector, on wide screens. */}
          <aside className="absolute left-4 top-1/2 hidden w-56 -translate-y-1/2 xl:block">
            <CardInspector
              def={inspectedCard && defs.get(inspectedCard.cardId)}
              card={inspectedCard}
            />
          </aside>

          {loadError && (
            <div className="absolute top-3 z-50 rounded bg-rose-900/90 px-3 py-2 text-sm">
              {loadError}
            </div>
          )}

          <div
            className="grid items-center"
            style={{
              gridTemplateColumns: "auto repeat(5, var(--card-w)) 1.5rem auto",
              gridTemplateRows: "var(--hand-row) auto auto auto auto auto var(--hand-row)",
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
              <HandZone player="p2" />
            </div>
            <RowLabel row={ROW.p2.bench} text="Bench" />
            <RowLabel row={ROW.p2.front} text="Front" />
            <PlayerSlots player="p2" rows={ROW.p2} />
            <SidePanel player="p2" pilesRow={ROW.p2.bench} counterRow={ROW.p2.front} />

            {/* ---------- Center row ---------- */}
            <RowLabel row={ROW.center} text="Field" />
            <div
              className="flex items-center justify-center py-1"
              style={{ ...at(ROW.center, "2 / 7"), gap: "calc(var(--card-w) * 0.45)" }}
            >
              <CardSlot target={{ zone: "center", slot: "landscapeL" }} label="Landscape L" tone="center" />
              <CardSlot target={{ zone: "center", slot: "realm" }} label="Realm" size="realm" tone="center" />
              <CardSlot target={{ zone: "center", slot: "landscapeR" }} label="Landscape R" tone="center" />
            </div>
            <div style={at(ROW.center, COL.side)} className="flex justify-center">
              <TurnPanel onNewGame={newGame} />
            </div>

            {/* ---------- Player 1 (bottom) ---------- */}
            <RowLabel row={ROW.p1.front} text="Front" />
            <RowLabel row={ROW.p1.bench} text="Bench" />
            <PlayerSlots player="p1" rows={ROW.p1} />
            <SidePanel player="p1" pilesRow={ROW.p1.bench} counterRow={ROW.p1.front} />
            <div style={at(ROW.p1.hand, "1 / -1")} className="h-full">
              <HandZone player="p1" />
            </div>
          </div>
        </main>

        {/* The card that follows the pointer while dragging. */}
        <DragOverlay dropAnimation={null}>
          {draggingDef ? (
            <div className="rotate-3 scale-105 cursor-grabbing drop-shadow-2xl">
              <CardView def={draggingDef} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </GameContext>
  );
}

/** One player's 5 front slots and 3 bench slots. */
function PlayerSlots({ player, rows }: { player: PlayerId; rows: { front: number; bench: number } }) {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={`${player}-front-${i}`} style={at(rows.front, COL.front(i))}>
          <CardSlot target={{ zone: "front", player, index: i }} label={`Front ${i + 1}`} />
        </div>
      ))}
      {[0, 1, 2].map((i) => (
        <div key={`${player}-bench-${i}`} style={at(rows.bench, COL.bench(i))}>
          <CardSlot target={{ zone: "bench", player, index: i }} label={`Bench ${i + 1}`} />
        </div>
      ))}
    </>
  );
}

/** Piles sit on the outer row (beside the bench); counter and draw buttons sit nearer the center. */
function SidePanel({
  player,
  pilesRow,
  counterRow,
}: {
  player: PlayerId;
  pilesRow: number;
  counterRow: number;
}) {
  const { state } = useGame();
  return (
    <>
      <div style={at(pilesRow, COL.side)} className="flex gap-3">
        <PileZone player={player} zone="mainDeck" label="Main Deck" max={MAIN_DECK_SIZE} />
        <PileZone player={player} zone="resourcePile" label="Resources" max={RESOURCE_PILE_SIZE} />
        <PileZone player={player} zone="graveyard" label="Graveyard" />
      </div>
      <div style={at(counterRow, COL.side)} className="flex items-center justify-center gap-2">
        <DefeatedCounter count={state.players[player].defeatedWizards} />
        <DrawButtons player={player} />
      </div>
    </>
  );
}

function DrawButtons({ player }: { player: PlayerId }) {
  const { state, dispatch } = useGame();
  const p = state.players[player];
  const btn =
    "rounded-md border border-white/20 bg-stone-800/80 px-2.5 py-1.5 text-xs font-semibold hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        className={btn}
        disabled={p.mainDeck.length === 0}
        onClick={() => dispatch({ type: "DRAW", player, pile: "mainDeck" })}
      >
        Draw card
      </button>
      <button
        type="button"
        className={btn}
        disabled={p.resourcePile.length === 0}
        onClick={() => dispatch({ type: "DRAW", player, pile: "resourcePile" })}
      >
        Draw resource
      </button>
    </div>
  );
}

function RowLabel({ row, text }: { row: number; text: string }) {
  return (
    <div style={at(row, COL.label)} className="flex h-full items-center pr-1">
      <span className="rotate-180 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-50/35 [writing-mode:vertical-rl]">
        {text}
      </span>
    </div>
  );
}
