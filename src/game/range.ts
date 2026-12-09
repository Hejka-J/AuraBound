import { OPEN_DECISIONS, RULES } from "./config";
import type { CardDef, CardInstance, GameState, PlayerId, School, ZoneRef } from "./types";

/*
 * Range and movement geometry.
 *
 * Each player's side is a small grid, seen from that player's seat:
 *
 *     bench:      [B1] [B2] [B3]          y = 1   (x = 1, 2, 3)
 *     front: [F1] [F2] [F3] [F4] [F5]     y = 0   (x = 0 … 4)
 *
 * Front N faces the opponent's Front N across the center row.
 */

export type BoardRef = Extract<ZoneRef, { zone: "front" | "bench" }>;

function coords(ref: BoardRef) {
  return ref.zone === "front" ? { x: ref.index, y: 0 } : { x: ref.index + 1, y: 1 };
}

export function ownSlots(player: PlayerId): BoardRef[] {
  return [
    ...Array.from({ length: RULES.frontSlots }, (_, index) => ({ zone: "front" as const, player, index })),
    ...Array.from({ length: RULES.benchSlots }, (_, index) => ({ zone: "bench" as const, player, index })),
  ];
}

/** The wizard's range right now. Effects that change range tiers will plug in here. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- card is for future effects
export function effectiveRange(def: CardDef, _card: CardInstance): number {
  return def.range ?? 1;
}

/** Aura it costs this wizard to Evanish. Realm and curse modifiers will plug in here. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- card is for future effects
export function evanishCost(def: CardDef, _card: CardInstance): number {
  return def.evanishCost ?? 0;
}

/**
 * Can a wizard at `from` reach `to` on its own side?
 * Range 1: one orthogonally adjacent slot. Range 3: adds the diagonals.
 * Range 5: any slot. Range 0 (Blinded): nowhere.
 */
export function inMoveRange(from: BoardRef, to: BoardRef, range: number): boolean {
  if (range <= 0) return false;
  if (range >= 5) return true;
  const a = coords(from);
  const b = coords(to);
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (dx === 0 && dy === 0) return false;
  if (range >= 3) return dx <= 1 && dy <= 1;
  return dx + dy === 1;
}

/**
 * Which enemy front slots can a wizard at `from` attack? Bench wizards can't attack.
 * Range 1: directly opposite. Range 3: adds the diagonals. Range 5: all five.
 */
export function attackLanes(from: BoardRef, range: number): number[] {
  if (from.zone !== "front" || range <= 0) return [];
  const lanes = Array.from({ length: RULES.frontSlots }, (_, i) => i);
  if (range >= 5) return lanes;
  const reach = range >= 3 ? 1 : 0;
  return lanes.filter((i) => Math.abs(i - from.index) <= reach);
}

/* ------------------------- Attached resources ------------------------- */

export function attachedAura(card: CardInstance, defs: Map<string, CardDef>): CardInstance[] {
  return (card.attached ?? []).filter((c) => defs.get(c.cardId)?.type === "Aura");
}

/** Attached wisdom, counted by school ("Colorless" for colorless wisdom). */
export function wisdomCounts(
  card: CardInstance,
  defs: Map<string, CardDef>,
): Partial<Record<School | "Colorless", number>> {
  const out: Partial<Record<School | "Colorless", number>> = {};
  for (const c of card.attached ?? []) {
    const def = defs.get(c.cardId);
    if (def?.type !== "Wisdom") continue;
    const key = def.school ?? "Colorless";
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

/* ------------------------------ Evanish ------------------------------- */

export interface MoveCheck {
  ok: boolean;
  /** Why not, in plain words (shown on hover). */
  reason?: string;
  cost: number;
}

/** Can this wizard Evanish from `from` to `to` right now? */
export function checkEvanish(
  state: GameState,
  defs: Map<string, CardDef>,
  card: CardInstance,
  from: BoardRef,
  to: BoardRef,
): MoveCheck {
  const def = defs.get(card.cardId)!;
  const cost = evanishCost(def, card);
  const range = effectiveRange(def, card);
  if (to.player !== card.owner) return { ok: false, reason: "Wizards move on their own side only.", cost };
  if (state.players[to.player][to.zone][to.index]) return { ok: false, reason: "That slot is taken.", cost };
  if (range <= 0) return { ok: false, reason: "Blinded wizards can't move.", cost };
  if (!inMoveRange(from, to, range)) return { ok: false, reason: `Out of range (range ${range}).`, cost };
  if (OPEN_DECISIONS.evanishOncePerTurn && card.evanishedOnTurn === state.turnNumber)
    return { ok: false, reason: "Already moved this turn.", cost };
  const have = attachedAura(card, defs).length;
  if (have < cost) return { ok: false, reason: `Needs ${cost} aura to Evanish (has ${have}).`, cost };
  return { ok: true, cost };
}
