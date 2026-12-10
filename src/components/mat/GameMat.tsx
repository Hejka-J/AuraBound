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
import DataPanel from "@/components/data/DataPanel";
import { loadAllData } from "@/game/cardData";
import type { LoadedData } from "@/game/cardData";
import { RULES } from "@/game/config";
import { createEmptyState, currentActor, findCard, gameReducer } from "@/game/engine";
import { attackLanes, checkEvanish, effectiveRange, inMoveRange, ownSlots } from "@/game/range";
import type { BoardRef } from "@/game/range";
import type { GameAction } from "@/game/engine";
import type { CardDef, CardInstance, GameState, PlayerId, ZoneRef } from "@/game/types";
import ActionLog from "./ActionLog";
import CardSlot from "./CardSlot";
import DrawAnimation from "./DrawAnimation";
import DefeatedCounter from "./DefeatedCounter";
import { zoneKey } from "./DropZone";
import { GameContext, useGame } from "./GameContext";
import type { DragData, Highlight } from "./GameContext";
import HandoffCurtain from "./HandoffCurtain";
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

const EMPTY_POOL = new Map<string, CardDef>();
const NONE = new Set<string>();

/**
 * Where the selected wizard could Evanish to (its own empty slots in range)
 * and which enemy front slots it threatens.
 */
function computeHighlights(
  state: GameState,
  defs: Map<string, CardDef>,
  selected: string | null,
): Map<string, Highlight> {
  const out = new Map<string, Highlight>();
  if (!selected || state.phase !== "playing") return out;
  const found = findCard(state, selected);
  if (!found || (found.at.zone !== "front" && found.at.zone !== "bench")) return out;
  const def = defs.get(found.card.cardId);
  if (def?.type !== "Wizard") return out;
  const from = found.at as BoardRef;
  const range = effectiveRange(def, found.card);

  for (const to of ownSlots(found.card.owner)) {
    if (state.players[to.player][to.zone][to.index] || !inMoveRange(from, to, range)) continue;
    const check = checkEvanish(state, defs, found.card, from, to);
    out.set(zoneKey(to), { kind: "move", ok: check.ok, cost: check.cost, reason: check.reason });
  }
  const enemy: PlayerId = found.card.owner === "p1" ? "p2" : "p1";
  for (const index of attackLanes(from, range)) {
    out.set(zoneKey({ zone: "front", player: enemy, index }), { kind: "attack" });
  }
  return out;
}

/** Is this card's face visible to the player currently at the device? */
function isVisible(state: GameState, card: CardInstance, viewer: PlayerId | null): boolean {
  const at = findCard(state, card.instanceId)?.at;
  if (!at) return false;
  if (at.zone === "hand" || card.faceDown) return card.owner === viewer;
  return at.zone !== "mainDeck" && at.zone !== "resourcePile";
}

export default function GameMat() {
  const [data, setData] = useState<LoadedData | null>(null);
  const [showData, setShowData] = useState(false);
  const defs = data?.pool ?? EMPTY_POOL;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // The start-of-turn draw animation: which turn's draw has been shown, and
  // which of its cards have already landed in the hand.
  const [shownDraw, setShownDraw] = useState<string | null>(null);
  const [landed, setLanded] = useState<string[]>([]);

  // The reducer needs the card list to check drop rules.
  const reducer = useCallback(
    (s: GameState, a: GameAction) => gameReducer(s, a, defs),
    [defs],
  );
  const [state, dispatch] = useReducer(reducer, undefined, createEmptyState);

  // Load the card files and deck lists. If both decks pass the deck rules,
  // deal a game straight away; otherwise open the Cards & decks panel.
  const reload = useCallback(async () => {
    try {
      const loaded = await loadAllData();
      setData(loaded);
      setLoadError(null);
      return loaded;
    } catch (e) {
      setLoadError((e as Error).message);
      return null;
    }
  }, []);

  useEffect(() => {
    loadAllData()
      .then((loaded) => {
        setData(loaded);
        const { p1, p2 } = loaded.decks;
        if (p1.deck && p2.deck) {
          dispatch({ type: "NEW_GAME", decks: { p1: p1.deck, p2: p2.deck }, seed: Math.random() });
        } else {
          setShowData(true);
        }
      })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  const newGame = () => {
    const p1 = data?.decks.p1.deck;
    const p2 = data?.decks.p2.deck;
    if (!p1 || !p2) {
      setShowData(true);
      return;
    }
    setInspected(null);
    setSelected(null);
    setShownDraw(null);
    setLanded([]);
    dispatch({ type: "NEW_GAME", decks: { p1, p2 }, seed: Math.random() });
  };

  // A small move threshold lets a plain click (e.g. on a pile) stay a click.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragStart = (e: DragStartEvent) => {
    const id = (e.active.data.current as DragData).instanceId;
    setDragging(id);
    setInspected(id);
    setSelected(null);
  };
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const to = e.over?.data.current?.to as ZoneRef | undefined;
    if (to) dispatch({ type: "MOVE", instanceId: e.active.id as string, to, seed: Math.random() });
  };

  // Escape clears the selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const viewer = currentActor(state);

  // Play the draw once the drawing player has the device (never to the opponent).
  const draw = state.lastDraw;
  const drawKey = draw ? `${draw.turn}:${draw.player}` : null;
  const playDraw = !!draw && draw.cards.length > 0 && viewer === draw.player && drawKey !== shownDraw;
  const arriving = useMemo(
    () =>
      playDraw && draw
        ? new Set(draw.cards.map((c) => c.instanceId).filter((id) => !landed.includes(id)))
        : NONE,
    [playDraw, draw, landed],
  );

  // The selection only counts while a hand-off isn't hiding the table.
  const activeSelection = viewer ? selected : null;
  const highlights = useMemo(
    () => computeHighlights(state, defs, activeSelection),
    [state, defs, activeSelection],
  );
  const ctx = useMemo(
    () => ({
      state,
      defs,
      dispatch,
      viewer,
      inspect: setInspected,
      selected: activeSelection,
      select: setSelected,
      highlights,
      arriving,
    }),
    [state, defs, viewer, activeSelection, highlights, arriving],
  );

  // Never show a card the player at the device isn't allowed to see.
  const found = inspected ? findCard(state, inspected)?.card : undefined;
  const inspectedCard = found && isVisible(state, found, viewer) ? found : undefined;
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
        {/* Clicking empty table space clears the selection. */}
        <main
          className="relative flex h-full w-full items-center justify-center p-3"
          onClick={() => setSelected(null)}
        >
          {/* Card inspector, on wide screens. */}
          <aside className="absolute left-4 top-1/2 hidden w-56 -translate-y-1/2 xl:block">
            <CardInspector
              def={inspectedCard && defs.get(inspectedCard.cardId)}
              card={inspectedCard}
            />
          </aside>

          {/* Action log, on wide screens. */}
          <aside className="absolute right-4 top-1/2 hidden w-64 -translate-y-1/2 xl:block">
            <ActionLog />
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
              <TurnPanel onNewGame={newGame} onOpenData={() => setShowData(true)} />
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

        <HandoffCurtain />
        {playDraw && draw && (
          <DrawAnimation
            key={drawKey}
            draw={draw}
            defs={defs}
            onLand={(id) => setLanded((l) => [...l, id])}
            onDone={() => {
              setShownDraw(drawKey);
              setLanded([]);
            }}
          />
        )}
        {showData && (
          <DataPanel
            data={data}
            onReload={async () => {
              await reload();
            }}
            onStart={() => {
              setShowData(false);
              newGame();
            }}
            // Can't close the panel until there's a game to go back to.
            onClose={state.phase === "loading" ? null : () => setShowData(false)}
          />
        )}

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

/** Piles sit on the outer row (beside the bench); the counter sits nearer the center. */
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
        <PileZone player={player} zone="mainDeck" label="Main Deck" max={RULES.mainDeckSize} />
        <PileZone player={player} zone="resourcePile" label="Resources" max={RULES.resourcePileSize} />
        <PileZone player={player} zone="graveyard" label="Graveyard" />
      </div>
      <div style={at(counterRow, COL.side)} className="flex items-center justify-center gap-2">
        <DefeatedCounter count={state.players[player].defeatedWizards} />
      </div>
    </>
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
