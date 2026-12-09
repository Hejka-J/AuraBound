import type { PlayerId } from "./types";

/**
 * Every rule number and open design decision lives here, so a playtest
 * tweak is a one-line change.
 */
export const RULES = {
  // Board
  frontSlots: 5,
  benchSlots: 3,

  // Deck building (checked when decks are imported)
  mainDeckSize: 40,
  maxCopiesPerCard: 3,
  minWizardsInDeck: 10,
  resourcePileSize: 20,
  minAuraInPile: 5,
  minWisdomInPile: 5,

  // Setup
  openingMainCards: 6,
  openingResourceCards: 2,
  minStartingWizards: 1,
  maxStartingWizards: 3,

  // Turns
  drawMainPerTurn: 1,
  drawResourcePerTurn: 1,
  firstPlayerSkipsFirstDraw: true,
  firstPlayerCannotAttackTurnOne: true,

  // Range tiers, lowest to highest. 0 = Blinded: can't attack or move, can still cast.
  rangeTiers: [0, 1, 3, 5],

  // Winning
  defeatsToWin: 5,
} as const;

/** Undecided rules. Each shows its current default; flip it to test the alternative. */
export const OPEN_DECISIONS = {
  /** Can wizards on the bench use their abilities? */
  benchWizardsCanUseAbilities: true,
  /** Spent aura goes to the bottom of the resource pile instead of being shuffled in. */
  spentAuraToBottom: false,
  /** Who goes first: a fixed player, or "random". */
  firstPlayer: "p1" as PlayerId | "random",
  /** Drawing from an empty pile: skip the draw (and log it). Alternatives can be added later. */
  emptyPileDraw: "skip" as const,
  /** Show a "pass the device" screen between turns so hands stay private. */
  handoffScreen: true,
  /** Can each wizard Evanish only once per turn? (false = as often as its aura allows) */
  evanishOncePerTurn: false,
};
