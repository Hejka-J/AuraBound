// Core data model for AuraBound. The mat renders from this shape, and every
// player action is a function that turns one GameState into the next.

export type PlayerId = "p1" | "p2";

/** Cards that make up the 40-card Main Deck. */
export type MainCardType =
  | "Wizard"
  | "Spell"
  | "Curse"
  | "Artifact"
  | "Realm"
  | "Landscape";

/** Cards that make up the 20-card Resource Pile. */
export type ResourceCardType = "Aura" | "Wisdom";

export type CardType = MainCardType | ResourceCardType;

export type Element = "Fire" | "Water" | "Earth" | "Wind" | "Aether";

export type School =
  | "Necromancy"
  | "Hexcraft"
  | "Warding"
  | "Shifting"
  | "Riftweaving";

/** One row of the card spreadsheet: what a card *is*. */
export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  element?: Element;
  /** Wizard school, or the school a Wisdom card is typed to (blank = colorless). */
  school?: School;
  hp?: number;
  range?: number;
  evanishCost?: string;
  attack?: { name: string; damage: number; auraCost: number };
  ability?: { name: string; cost: string; text: string };
  /** Rules text for non-Wizard cards. */
  text?: string;
  /** How many copies go into each player's deck or resource pile. */
  copies: number;
}

/** One physical copy of a card in play. */
export interface CardInstance {
  /** Unique per copy, so two copies of the same card can be told apart. */
  instanceId: string;
  /** Points to the card's CardDef. */
  cardId: string;
  /** Whose deck it came from; it goes back to this player's graveyard. */
  owner: PlayerId;
}

/** A board slot holds at most one card. */
export type Slot = CardInstance | null;

export type PileZone = "mainDeck" | "resourcePile";
export type ListZone = "hand" | "graveyard" | PileZone;
export type CenterSlot = "landscapeL" | "realm" | "landscapeR";

/** An address for any place a card can be. */
export type ZoneRef =
  | { zone: ListZone; player: PlayerId }
  | { zone: "front" | "bench"; player: PlayerId; index: number }
  | { zone: "center"; slot: CenterSlot };

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Front 1–5, left to right. Front N faces the opponent's Front N. */
  front: Slot[];
  /** 3 bench slots, sitting behind Front 2, 3 and 4. */
  bench: Slot[];
  /** Index 0 is the top of the deck. */
  mainDeck: CardInstance[];
  /** Index 0 is the top of the pile. */
  resourcePile: CardInstance[];
  hand: CardInstance[];
  /** Last element is the top (most recent) card. */
  graveyard: CardInstance[];
  defeatedWizards: number;
}

export interface GameState {
  players: Record<PlayerId, PlayerState>;
  center: Record<CenterSlot, Slot>;
  activePlayer: PlayerId;
  turnNumber: number;
}
