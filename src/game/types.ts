// Core data model for AuraBound. The mat renders from this shape, and later
// steps (drag-and-drop, CSV loading, undo) all read and write it.

export type PlayerId = "p1" | "p2";

export type CardType =
  | "Wizard"
  | "Spell"
  | "Curse"
  | "Artifact"
  | "Realm"
  | "Landscape";

export type Element = "Fire" | "Water" | "Earth" | "Wind" | "Aether";

export type School =
  | "Necromancy"
  | "Hexcraft"
  | "Warding"
  | "Shifting"
  | "Riftweaving";

/** A card as it sits in a zone. Card stats will be filled in from the CSV later. */
export interface CardInstance {
  /** Unique per physical copy, so two copies of the same card can be told apart. */
  instanceId: string;
  /** Points to the card's row in the CSV. */
  cardId: string;
}

/** A board slot holds at most one card. */
export type Slot = CardInstance | null;

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Front 1–5, left to right. Front N faces the opponent's Front N. */
  front: [Slot, Slot, Slot, Slot, Slot];
  /** 3 bench slots, sitting behind Front 2, 3 and 4. */
  bench: [Slot, Slot, Slot];
  mainDeck: CardInstance[];
  resourcePile: CardInstance[];
  hand: CardInstance[];
  graveyard: CardInstance[];
  defeatedWizards: number;
}

export interface GameState {
  players: Record<PlayerId, PlayerState>;
  center: {
    landscapeL: Slot;
    realm: Slot;
    landscapeR: Slot;
  };
  activePlayer: PlayerId;
  turnNumber: number;
}
