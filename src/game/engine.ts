import { isResource } from "./cards";
import type {
  CardDef,
  CardInstance,
  GameState,
  PileZone,
  PlayerId,
  PlayerState,
  ZoneRef,
} from "./types";

/* ------------------------------------------------------------------ */
/* Actions: everything a player can do. The reducer turns each into a  */
/* new GameState, which is what will make Undo easy later.             */
/* ------------------------------------------------------------------ */

export type GameAction =
  | { type: "NEW_GAME"; defs: CardDef[]; seed: number }
  | { type: "DRAW"; player: PlayerId; pile: PileZone }
  | { type: "SHUFFLE"; player: PlayerId; pile: PileZone; seed: number }
  | { type: "MOVE"; instanceId: string; to: ZoneRef }
  | { type: "END_TURN" };

/* ---------------------------- Shuffling ---------------------------- */

/**
 * Seeded random numbers (mulberry32). The random seed is picked when the
 * button is clicked, so the reducer itself stays predictable.
 */
function seededRandom(seed: number) {
  let a = Math.floor(seed * 2 ** 32) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle: every order is equally likely. */
export function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  const rand = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* --------------------------- Setting up ---------------------------- */

function emptyPlayer(id: PlayerId, name: string): PlayerState {
  return {
    id,
    name,
    front: [null, null, null, null, null],
    bench: [null, null, null],
    mainDeck: [],
    resourcePile: [],
    hand: [],
    graveyard: [],
    defeatedWizards: 0,
  };
}

export function createEmptyState(): GameState {
  return {
    players: { p1: emptyPlayer("p1", "Player 1"), p2: emptyPlayer("p2", "Player 2") },
    center: { landscapeL: null, realm: null, landscapeR: null },
    activePlayer: "p1",
    turnNumber: 1,
  };
}

/** Makes one copy of each card per its `copies` count, owned by `owner`. */
function buildPile(defs: CardDef[], owner: PlayerId): CardInstance[] {
  return defs.flatMap((def) =>
    Array.from({ length: def.copies }, (_, k) => ({
      instanceId: `${owner}-${def.id}-${k + 1}`,
      cardId: def.id,
      owner,
    })),
  );
}

function newGame(defs: CardDef[], seed: number): GameState {
  const state = createEmptyState();
  const mainDefs = defs.filter((d) => !isResource(d));
  const resourceDefs = defs.filter(isResource);
  (["p1", "p2"] as const).forEach((id, i) => {
    const p = state.players[id];
    // Offset the seed per pile so the four piles shuffle differently.
    p.mainDeck = shuffle(buildPile(mainDefs, id), (seed + i * 0.31) % 1);
    p.resourcePile = shuffle(buildPile(resourceDefs, id), (seed + i * 0.31 + 0.17) % 1);
  });
  return state;
}

/* ------------------------- Finding cards --------------------------- */

/** Where is this card right now? */
export function findCard(
  state: GameState,
  instanceId: string,
): { card: CardInstance; at: ZoneRef } | null {
  for (const pid of ["p1", "p2"] as const) {
    const p = state.players[pid];
    for (const zone of ["hand", "graveyard", "mainDeck", "resourcePile"] as const) {
      const card = p[zone].find((c) => c.instanceId === instanceId);
      if (card) return { card, at: { zone, player: pid } };
    }
    for (const zone of ["front", "bench"] as const) {
      const index = p[zone].findIndex((c) => c?.instanceId === instanceId);
      if (index >= 0) return { card: p[zone][index]!, at: { zone, player: pid, index } };
    }
  }
  for (const slot of ["landscapeL", "realm", "landscapeR"] as const) {
    const card = state.center[slot];
    if (card?.instanceId === instanceId) return { card, at: { zone: "center", slot } };
  }
  return null;
}

/** What's in a single-card slot (null for list zones like hand). */
function slotContents(state: GameState, ref: ZoneRef): CardInstance | null {
  if (ref.zone === "front" || ref.zone === "bench") return state.players[ref.player][ref.zone][ref.index];
  if (ref.zone === "center") return state.center[ref.slot];
  return null;
}

function sameZone(a: ZoneRef, b: ZoneRef): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* ------------------------------ Rules ------------------------------ */

/**
 * Can this card be dropped here? Used both to accept a drop and to
 * light up valid targets while a card is being dragged.
 */
export function canDrop(state: GameState, def: CardDef, card: CardInstance, to: ZoneRef): boolean {
  const from = findCard(state, card.instanceId)?.at;
  if (from && sameZone(from, to)) return false;

  switch (to.zone) {
    case "front":
    case "bench":
      // Wizards only, on your own side, into an empty slot.
      return def.type === "Wizard" && to.player === card.owner && !slotContents(state, to);
    case "center":
      if (slotContents(state, to)) return false;
      return to.slot === "realm" ? def.type === "Realm" : def.type === "Landscape";
    case "hand":
    case "graveyard":
      // Cards always return to their owner's hand or graveyard.
      return to.player === card.owner;
    case "resourcePile":
      // Spent aura and wisdom can go back under the resource pile.
      return to.player === card.owner && isResource(def);
    case "mainDeck":
      return false;
  }
}

/* ----------------------------- Reducer ----------------------------- */

function removeFrom(state: GameState, at: ZoneRef, instanceId: string) {
  if (at.zone === "front" || at.zone === "bench") state.players[at.player][at.zone][at.index] = null;
  else if (at.zone === "center") state.center[at.slot] = null;
  else {
    const list = state.players[at.player][at.zone];
    list.splice(list.findIndex((c) => c.instanceId === instanceId), 1);
  }
}

function placeAt(state: GameState, to: ZoneRef, card: CardInstance) {
  if (to.zone === "front" || to.zone === "bench") state.players[to.player][to.zone][to.index] = card;
  else if (to.zone === "center") state.center[to.slot] = card;
  else if (to.zone === "resourcePile") state.players[to.player].resourcePile.push(card); // bottom
  else state.players[to.player][to.zone].push(card); // hand: rightmost · graveyard: on top
}

export function gameReducer(
  state: GameState,
  action: GameAction,
  defs: Map<string, CardDef>,
): GameState {
  switch (action.type) {
    case "NEW_GAME":
      return newGame(action.defs, action.seed);

    case "DRAW": {
      const pile = state.players[action.player][action.pile];
      if (pile.length === 0) return state;
      const next = structuredClone(state);
      const p = next.players[action.player];
      p.hand.push(p[action.pile].shift()!);
      return next;
    }

    case "SHUFFLE": {
      const next = structuredClone(state);
      const p = next.players[action.player];
      p[action.pile] = shuffle(p[action.pile], action.seed);
      return next;
    }

    case "MOVE": {
      const found = findCard(state, action.instanceId);
      const def = found && defs.get(found.card.cardId);
      if (!found || !def || !canDrop(state, def, found.card, action.to)) return state;
      const next = structuredClone(state);
      removeFrom(next, found.at, action.instanceId);
      placeAt(next, action.to, found.card);
      return next;
    }

    case "END_TURN":
      return {
        ...state,
        activePlayer: state.activePlayer === "p1" ? "p2" : "p1",
        turnNumber: state.turnNumber + 1,
      };
  }
}
