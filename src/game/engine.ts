import { isResource } from "./cardData";
import { OPEN_DECISIONS, RULES } from "./config";
import { checkEvanish } from "./range";
import type { BoardRef } from "./range";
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
  /** Any drag or click that moves a card. `seed` shuffles spent aura back into the pile. */
  | { type: "MOVE"; instanceId: string; to: ZoneRef; seed: number }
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
  if (at.zone === "graveyard") {
    const gy = state.players[at.player].graveyard;
    return gy[gy.length - 1]?.instanceId === card.instanceId;
  }
  return at.zone !== "mainDeck" && at.zone !== "resourcePile";
}

/** What dropping a card somewhere would do, and whether it's allowed. */
export type MoveKind =
  | "setup-place" // setup: put a wizard face down on the front line
  | "setup-return" // setup: take a face-down wizard back
  | "play-wizard" // hand → empty front/bench slot, free
  | "attach" // aura or wisdom from hand → one of your wizards
  | "evanish" // wizard → another of your slots, paying aura
  | "play-field" // realm/landscape from hand → center row
  | "discard" // any of your cards → your graveyard
  | "to-hand" // from your graveyard back to hand (for card effects)
  | "to-resource-pile"; // aura/wisdom from hand → bottom of your resource pile

export interface MoveCheck {
  kind?: MoveKind;
  ok: boolean;
  /** Why not, in plain words. */
  reason?: string;
  /** Aura this move costs (Evanish). */
  cost?: number;
}

const NO = (reason?: string): MoveCheck => ({ ok: false, reason });
const isBoard = (z: ZoneRef): z is BoardRef => z.zone === "front" || z.zone === "bench";

/**
 * Decides what dropping `card` on `to` means. Used to accept a drop, to
 * light up valid targets while dragging, and to explain why a move fails.
 */
export function checkMove(state: GameState, defs: Defs, card: CardInstance, to: ZoneRef): MoveCheck {
  const def = defs.get(card.cardId);
  if (!def || !canDrag(state, card)) return NO();
  const from = findCard(state, card.instanceId)?.at;
  if (!from || sameZone(from, to)) return NO();
  const occupant = slotContents(state, to);

  // Setup: only wizards, only onto your own front line, at most 3.
  if (state.phase === "setup") {
    if (to.zone === "hand") return to.player === card.owner ? { kind: "setup-return", ok: true } : NO();
    if (to.zone !== "front" || to.player !== card.owner || def.type !== "Wizard" || occupant) return NO();
    const adding = from.zone === "hand" ? 1 : 0;
    return countFront(state, card.owner) + adding <= RULES.maxStartingWizards
      ? { kind: "setup-place", ok: true }
      : NO(`At most ${RULES.maxStartingWizards} starting wizards.`);
  }

  if (isBoard(to)) {
    if (to.player !== card.owner) return NO("That's your opponent's side.");
    // Aura or wisdom from hand onto one of your wizards.
    if (isResource(def)) {
      if (from.zone !== "hand") return NO();
      return occupant && defs.get(occupant.cardId)?.type === "Wizard"
        ? { kind: "attach", ok: true }
        : NO("Drop aura or wisdom onto one of your wizards.");
    }
    if (def.type !== "Wizard") return NO("Only wizards go in front and bench slots.");
    if (from.zone === "hand") return occupant ? NO("That slot is taken.") : { kind: "play-wizard", ok: true };
    if (isBoard(from)) {
      const check = checkEvanish(state, defs, card, from, to);
      return { kind: "evanish", ok: check.ok, reason: check.reason, cost: check.cost };
    }
    return NO();
  }

  switch (to.zone) {
    case "center":
      if (from.zone !== "hand" || occupant) return NO();
      return (to.slot === "realm" ? def.type === "Realm" : def.type === "Landscape")
        ? { kind: "play-field", ok: true }
        : NO();
    case "graveyard":
      return to.player === card.owner ? { kind: "discard", ok: true } : NO();
    case "hand":
      return to.player === card.owner && from.zone === "graveyard" ? { kind: "to-hand", ok: true } : NO();
    case "resourcePile":
      return to.player === card.owner && isResource(def) && from.zone === "hand"
        ? { kind: "to-resource-pile", ok: true }
        : NO();
    default:
      return NO();
  }
}

export function canDrop(state: GameState, defs: Defs, card: CardInstance, to: ZoneRef): boolean {
  return checkMove(state, defs, card, to).ok;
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

/** Spent aura goes back to its owner's resource pile: shuffled in, or to the bottom (config). */
function returnAura(state: GameState, owner: PlayerId, aura: CardInstance[], seed: number) {
  const p = state.players[owner];
  p.resourcePile = OPEN_DECISIONS.spentAuraToBottom
    ? [...p.resourcePile, ...aura]
    : shuffle([...p.resourcePile, ...aura], seed);
}

/** Removes `n` aura from a wizard and returns it to its owner's resource pile. */
function spendAura(state: GameState, defs: Defs, wizard: CardInstance, n: number, seed: number) {
  const spent: CardInstance[] = [];
  wizard.attached = (wizard.attached ?? []).filter((c) => {
    if (spent.length < n && defs.get(c.cardId)?.type === "Aura") {
      spent.push(c);
      return false;
    }
    return true;
  });
  returnAura(state, wizard.owner, spent, seed);
}

/**
 * A wizard leaving play: its attached aura returns to the resource pile,
 * its wisdom and the wizard itself go to the graveyard.
 */
function leavePlay(state: GameState, defs: Defs, wizard: CardInstance, seed: number): CardInstance {
  const attached = wizard.attached ?? [];
  const aura = attached.filter((c) => defs.get(c.cardId)?.type === "Aura");
  const wisdom = attached.filter((c) => defs.get(c.cardId)?.type !== "Aura");
  returnAura(state, wizard.owner, aura, seed);
  state.players[wizard.owner].graveyard.push(...wisdom);
  return { instanceId: wizard.instanceId, cardId: wizard.cardId, owner: wizard.owner };
}

function placeAt(state: GameState, to: ZoneRef, card: CardInstance) {
  if (to.zone === "front" || to.zone === "bench") state.players[to.player][to.zone][to.index] = card;
  else if (to.zone === "center") state.center[to.slot] = card;
  else if (to.zone === "resourcePile") state.players[to.player].resourcePile.push(card); // bottom
  else state.players[to.player][to.zone].push(card); // hand: rightmost · graveyard: on top
}

function describeMove(
  state: GameState,
  defs: Defs,
  card: CardInstance,
  from: ZoneRef,
  to: ZoneRef,
  check: MoveCheck,
): string {
  const who = nameOf(state, card.owner);
  const name = defs.get(card.cardId)!.name;
  const target = slotContents(state, to);
  switch (check.kind) {
    case "setup-place":
      return `${who} places a wizard face down.`;
    case "setup-return":
      return `${who} takes back a face-down wizard.`;
    case "play-wizard":
    case "play-field":
      return `${who} plays ${name} to ${zoneLabel(state, to)}.`;
    case "attach":
      return `${who} attaches ${name} to ${defs.get(target!.cardId)!.name}.`;
    case "evanish":
      return `${who}'s ${name} evanishes from ${zoneLabel(state, from)} to ${zoneLabel(state, to)} (${check.cost ?? 0} aura spent).`;
    case "discard": {
      const attached = card.attached?.length ? `, with ${plural(card.attached.length, "attached card")}` : "";
      return `${who} puts ${name} from ${zoneLabel(state, from)} into the graveyard${attached}.`;
    }
    case "to-hand":
      return `${who} returns ${name} from the graveyard to hand.`;
    default:
      return `${who} moves ${name} from ${zoneLabel(state, from)} to ${zoneLabel(state, to)}.`;
  }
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
      if (!found) return state;
      const check = checkMove(state, defs, found.card, action.to);
      if (!check.ok) return state;
      const next = structuredClone(state);
      const card = structuredClone(found.card);
      const text = describeMove(state, defs, card, found.at, action.to, check);
      // Moves that only touch your own cards in your own zones are regular actions;
      // pulling cards out of play or back from the graveyard is manual (for card effects).
      const manual =
        (check.kind === "discard" && found.at.zone !== "hand") || check.kind === "to-hand";
      removeFrom(next, found.at, action.instanceId);

      switch (check.kind) {
        case "setup-place":
        case "setup-return":
          card.faceDown = check.kind === "setup-place";
          placeAt(next, action.to, card);
          break;
        case "attach": {
          const wizard = slotContents(next, action.to)!;
          wizard.attached = [...(wizard.attached ?? []), card];
          break;
        }
        case "evanish":
          spendAura(next, defs, card, check.cost ?? 0, action.seed);
          card.evanishedOnTurn = next.turnNumber;
          placeAt(next, action.to, card);
          break;
        case "discard":
          placeAt(next, action.to, isBoard(found.at) ? leavePlay(next, defs, card, action.seed) : card);
          break;
        default:
          placeAt(next, action.to, card);
      }
      log(next, manual ? "manual" : "action", manual ? `${text} (manual)` : text, card.owner);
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
