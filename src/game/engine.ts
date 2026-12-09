import { isResource } from "./cardData";
import { OPEN_DECISIONS, RULES } from "./config";
import type {
  CardDef,
  CardInstance,
  DeckList,
  GameState,
  LogEntry,
  PileZone,
  PlayerId,
  PlayerState,
  ZoneRef,
} from "./types";

/* ------------------------------------------------------------------ */
/* Actions: everything a player can do. The reducer turns each into a  */
/* new GameState and writes a line to the log.                         */
/* ------------------------------------------------------------------ */

export type GameAction =
  | { type: "NEW_GAME"; decks: Record<PlayerId, DeckList>; seed: number }
  | { type: "CONFIRM_HANDOFF" }
  | { type: "SETUP_READY"; player: PlayerId }
  | { type: "DRAW"; player: PlayerId; pile: PileZone }
  | { type: "SHUFFLE"; player: PlayerId; pile: PileZone; seed: number }
  | { type: "MOVE"; instanceId: string; to: ZoneRef }
  | { type: "END_TURN" };

type Defs = Map<string, CardDef>;

const PLAYERS: PlayerId[] = ["p1", "p2"];
export const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");

/* ---------------------------- Shuffling ---------------------------- */

/**
 * Seeded random numbers (mulberry32). The random seed is picked when the
 * button is clicked, so the reducer itself stays predictable (and undo-able).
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

/* ----------------------------- Helpers ----------------------------- */

function emptyPlayer(id: PlayerId): PlayerState {
  return {
    id,
    name: id === "p1" ? "Player 1" : "Player 2",
    front: Array(RULES.frontSlots).fill(null),
    bench: Array(RULES.benchSlots).fill(null),
    mainDeck: [],
    resourcePile: [],
    hand: [],
    graveyard: [],
    defeatedWizards: 0,
  };
}

export function createEmptyState(): GameState {
  return {
    phase: "loading",
    players: { p1: emptyPlayer("p1"), p2: emptyPlayer("p2") },
    center: { landscapeL: null, realm: null, landscapeR: null },
    firstPlayer: "p1",
    activePlayer: "p1",
    turnNumber: 0,
    setup: { placing: "p1", ready: { p1: false, p2: false } },
    handoff: null,
    log: [],
  };
}

function log(state: GameState, kind: LogEntry["kind"], text: string, player?: PlayerId) {
  state.log.push({ id: state.log.length + 1, turn: state.turnNumber, kind, text, player });
}

const nameOf = (state: GameState, p: PlayerId) => state.players[p].name;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const isWizard = (defs: Defs, c: CardInstance) => defs.get(c.cardId)?.type === "Wizard";

/** Moves the top `n` cards of a pile into the hand. Returns how many were actually drawn. */
function drawCards(state: GameState, player: PlayerId, pile: PileZone, n: number): number {
  const p = state.players[player];
  const drawn = p[pile].splice(0, n);
  p.hand.push(...drawn);
  return drawn.length;
}

/**
 * The player whose input the game is waiting for, or null while the
 * "pass the device" screen is up. Only this player's cards can be moved.
 */
export function currentActor(state: GameState): PlayerId | null {
  if (state.handoff) return null;
  if (state.phase === "setup") return state.setup.placing;
  if (state.phase === "playing") return state.activePlayer;
  return null;
}

/* --------------------------- Setting up ---------------------------- */

/**
 * Deals a new match: shuffle, draw opening hands, redraw any hand with no
 * wizard, then wait for each player to place their starting wizards.
 */
function newGame(decks: Record<PlayerId, DeckList>, defs: Defs, seed: number): GameState {
  const state = createEmptyState();
  const rand = seededRandom(seed);
  state.phase = "setup";
  state.firstPlayer =
    OPEN_DECISIONS.firstPlayer === "random" ? (rand() < 0.5 ? "p1" : "p2") : OPEN_DECISIONS.firstPlayer;
  log(state, "system", `New match in the Arena (no realm, no landscapes). ${nameOf(state, state.firstPlayer)} goes first.`);

  for (const pid of PLAYERS) {
    const p = state.players[pid];
    const make = (ids: string[]) =>
      ids.map((cardId, k) => ({ instanceId: `${pid}-${k}-${cardId}`, cardId, owner: pid }));
    p.mainDeck = shuffle(make(decks[pid].main), rand());
    p.resourcePile = shuffle(
      make(decks[pid].resources).map((c) => ({ ...c, instanceId: `${c.instanceId}-r` })),
      rand(),
    );

    drawCards(state, pid, "mainDeck", RULES.openingMainCards);
    drawCards(state, pid, "resourcePile", RULES.openingResourceCards);
    log(state, "auto", `${p.name} draws ${RULES.openingMainCards} cards and ${RULES.openingResourceCards} resources.`, pid);

    // No wizard in hand: reveal, reshuffle, redraw. (Deck validation guarantees wizards exist.)
    for (let attempt = 0; attempt < 50; attempt++) {
      const mainInHand = p.hand.filter((c) => !isResource(defs.get(c.cardId)!));
      if (mainInHand.some((c) => isWizard(defs, c))) break;
      const names = mainInHand.map((c) => defs.get(c.cardId)!.name).join(", ");
      log(state, "auto", `${p.name} has no wizard and reveals: ${names}. Reshuffling and redrawing.`, pid);
      p.hand = p.hand.filter((c) => !mainInHand.includes(c));
      p.mainDeck = shuffle([...p.mainDeck, ...mainInHand], rand());
      // Put main cards before resources so the hand reads in a steady order.
      const resources = p.hand;
      p.hand = [];
      drawCards(state, pid, "mainDeck", RULES.openingMainCards);
      p.hand.push(...resources);
    }
  }

  state.setup.placing = state.firstPlayer;
  state.handoff = OPEN_DECISIONS.handoffScreen ? state.firstPlayer : null;
  log(
    state,
    "system",
    `Setup: each player places ${RULES.minStartingWizards}–${RULES.maxStartingWizards} wizards face down on their front line.`,
  );
  return state;
}

function countFront(state: GameState, player: PlayerId) {
  return state.players[player].front.filter(Boolean).length;
}

/** Called when a player clicks Ready during setup. */
function setupReady(state: GameState, player: PlayerId, defs: Defs) {
  state.setup.ready[player] = true;
  log(state, "action", `${nameOf(state, player)} is ready (${plural(countFront(state, player), "wizard")} face down).`, player);

  const next = other(player);
  if (!state.setup.ready[next]) {
    state.setup.placing = next;
    state.handoff = OPEN_DECISIONS.handoffScreen ? next : null;
    return;
  }

  // Both ready: flip everything at once.
  const reveal: string[] = [];
  for (const pid of PLAYERS) {
    const names: string[] = [];
    state.players[pid].front.forEach((c) => {
      if (!c) return;
      c.faceDown = false;
      names.push(defs.get(c.cardId)!.name);
    });
    reveal.push(`${nameOf(state, pid)}: ${names.join(", ")}`);
  }
  log(state, "system", `Both players flip! ${reveal.join(" · ")}`);

  state.phase = "playing";
  state.activePlayer = state.firstPlayer;
  state.turnNumber = 1;
  startTurn(state);
}

/** Start-of-turn upkeep: the automatic draws. */
function startTurn(state: GameState) {
  const pid = state.activePlayer;
  const name = nameOf(state, pid);
  log(state, "system", `— Turn ${state.turnNumber}: ${name} —`, pid);

  if (state.turnNumber === 1 && RULES.firstPlayerSkipsFirstDraw) {
    const noAttack = RULES.firstPlayerCannotAttackTurnOne ? " and can't attack this turn" : "";
    log(state, "auto", `${name} goes first: skips their first draw${noAttack}.`, pid);
  } else {
    const main = drawCards(state, pid, "mainDeck", RULES.drawMainPerTurn);
    const res = drawCards(state, pid, "resourcePile", RULES.drawResourcePerTurn);
    log(state, "auto", `${name} draws ${plural(main, "card")} and ${plural(res, "resource")}.`, pid);
    if (main < RULES.drawMainPerTurn) log(state, "auto", `${name}'s Main Deck is empty — draw skipped.`, pid);
    if (res < RULES.drawResourcePerTurn) log(state, "auto", `${name}'s Resource Pile is empty — draw skipped.`, pid);
  }
  state.handoff = OPEN_DECISIONS.handoffScreen ? pid : null;
}

/* ------------------------- Finding cards --------------------------- */

/** Where is this card right now? */
export function findCard(
  state: GameState,
  instanceId: string,
): { card: CardInstance; at: ZoneRef } | null {
  for (const pid of PLAYERS) {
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

export function zoneLabel(state: GameState, ref: ZoneRef): string {
  switch (ref.zone) {
    case "front":
      return `Front ${ref.index + 1}`;
    case "bench":
      return `Bench ${ref.index + 1}`;
    case "center":
      return { landscapeL: "Landscape-L", realm: "the Realm slot", landscapeR: "Landscape-R" }[ref.slot];
    case "hand":
      return "hand";
    case "graveyard":
      return "the graveyard";
    case "mainDeck":
      return "the Main Deck";
    case "resourcePile":
      return "the Resource Pile";
  }
}

/* ------------------------------ Rules ------------------------------ */

/** Can the current player pick this card up at all? */
export function canDrag(state: GameState, card: CardInstance): boolean {
  const actor = currentActor(state);
  if (!actor || card.owner !== actor) return false;
  const at = findCard(state, card.instanceId)?.at;
  if (!at) return false;
  if (state.phase === "setup") return at.zone === "hand" || at.zone === "front";
  return at.zone !== "mainDeck" && at.zone !== "resourcePile";
}

/**
 * Can this card be dropped here? Used both to accept a drop and to
 * light up valid targets while a card is being dragged.
 */
export function canDrop(state: GameState, def: CardDef, card: CardInstance, to: ZoneRef): boolean {
  if (!canDrag(state, card)) return false;
  const from = findCard(state, card.instanceId)?.at;
  if (!from || sameZone(from, to)) return false;

  // Setup: only wizards, only onto your own front line, at most 3.
  if (state.phase === "setup") {
    if (to.zone === "hand") return to.player === card.owner;
    if (to.zone !== "front" || to.player !== card.owner || def.type !== "Wizard") return false;
    if (slotContents(state, to)) return false;
    const adding = from.zone === "hand" ? 1 : 0;
    return countFront(state, card.owner) + adding <= RULES.maxStartingWizards;
  }

  switch (to.zone) {
    case "front":
    case "bench":
      // Wizards only, on your own side, into an empty slot. Playing one costs nothing.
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

function describeMove(state: GameState, def: CardDef, card: CardInstance, from: ZoneRef, to: ZoneRef) {
  const who = nameOf(state, card.owner);
  const name = def.name;
  if (state.phase === "setup") {
    return to.zone === "hand"
      ? `${who} takes back a face-down wizard.`
      : `${who} places a wizard face down.`;
  }
  if (from.zone === "hand" && (to.zone === "front" || to.zone === "bench"))
    return `${who} plays ${name} to ${zoneLabel(state, to)}.`;
  if (from.zone === "hand" && to.zone === "center") return `${who} plays ${name} to ${zoneLabel(state, to)}.`;
  if (to.zone === "graveyard") return `${who} puts ${name} from ${zoneLabel(state, from)} into the graveyard.`;
  if (to.zone === "hand") return `${who} returns ${name} to hand from ${zoneLabel(state, from)}.`;
  return `${who} moves ${name} from ${zoneLabel(state, from)} to ${zoneLabel(state, to)}.`;
}

export function gameReducer(state: GameState, action: GameAction, defs: Defs): GameState {
  switch (action.type) {
    case "NEW_GAME":
      return newGame(action.decks, defs, action.seed);

    case "CONFIRM_HANDOFF":
      return { ...state, handoff: null };

    case "SETUP_READY": {
      if (state.phase !== "setup" || currentActor(state) !== action.player) return state;
      const n = countFront(state, action.player);
      if (n < RULES.minStartingWizards || n > RULES.maxStartingWizards) return state;
      const next = structuredClone(state);
      setupReady(next, action.player, defs);
      return next;
    }

    case "DRAW": {
      // A manual draw, for card effects. The automatic turn draws happen in startTurn.
      if (state.phase !== "playing" || currentActor(state) !== action.player) return state;
      if (state.players[action.player][action.pile].length === 0) return state;
      const next = structuredClone(state);
      drawCards(next, action.player, action.pile, 1);
      const what = action.pile === "mainDeck" ? "a card" : "a resource";
      log(next, "manual", `${nameOf(next, action.player)} draws ${what} (manual).`, action.player);
      return next;
    }

    case "SHUFFLE": {
      if (currentActor(state) !== action.player) return state;
      const next = structuredClone(state);
      const p = next.players[action.player];
      p[action.pile] = shuffle(p[action.pile], action.seed);
      const what = action.pile === "mainDeck" ? "Main Deck" : "Resource Pile";
      log(next, "manual", `${p.name} shuffles their ${what}.`, action.player);
      return next;
    }

    case "MOVE": {
      const found = findCard(state, action.instanceId);
      const def = found && defs.get(found.card.cardId);
      if (!found || !def || !canDrop(state, def, found.card, action.to)) return state;
      const next = structuredClone(state);
      const card = { ...found.card };
      if (state.phase === "setup") card.faceDown = action.to.zone === "front";
      removeFrom(next, found.at, action.instanceId);
      placeAt(next, action.to, card);
      log(next, "action", describeMove(state, def, card, found.at, action.to), card.owner);
      return next;
    }

    case "END_TURN": {
      if (state.phase !== "playing" || !currentActor(state)) return state;
      const next = structuredClone(state);
      log(next, "action", `${nameOf(next, next.activePlayer)} ends their turn.`, next.activePlayer);
      next.activePlayer = other(next.activePlayer);
      next.turnNumber += 1;
      startTurn(next);
      return next;
    }
  }
}
