// Core data model for AuraBound. The mat renders from this shape, and every
// player action is a function that turns one GameState into the next.

export type PlayerId = "p1" | "p2";

/** Cards that make up the 40-card Main Deck. Each has its own CSV file. */
export type MainCardType = "Wizard" | "Spell" | "Curse" | "Artifact" | "Realm" | "Landscape";

/** Cards that make up the 20-card Resource Pile. Built in, not imported. */
export type ResourceCardType = "Aura" | "Wisdom";

export type CardType = MainCardType | ResourceCardType;

export type Element = "Fire" | "Water" | "Earth" | "Wind" | "Aether";

export type School = "Necromancy" | "Hexcraft" | "Warding" | "Shifting" | "Riftweaving";

/** What a card *is*: one row of a card CSV. Cards are identified by name. */
export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  element?: Element;
  /** Wizard school, or the school a Wisdom card is typed to (none = colorless). */
  school?: School;

  // Wizards
  hp?: number;
  range?: number;
  /** Aura a wizard must pay to move. */
  evanishCost?: number;
  attack?: { name: string; damage: number; auraCost: number; description: string };
  ability?: {
    name: string;
    /** Cost as written on the card, for display. */
    costText: string;
    auraCost: number;
    schoolWisdom: number;
    anyWisdom: number;
    description: string;
  };

  // Spells, curses, artifacts, realms, landscapes
  auraCost?: number;
  /** The school a special card's School Wisdom must match (e.g. "1 Shifting"). */
  wisdomSchool?: School;
  schoolWisdom?: number;
  anyWisdom?: number;
  /** Curses only: aura a wizard pays to remove it. */
  disbandCost?: number;
  /** Artifacts only: how many times it can be used before going to the graveyard. */
  uses?: number;
  description?: string;

  notes?: string;
  /** Any other spreadsheet columns (e.g. Removed By, Lanes Affected), shown as-is. */
  details?: { label: string; value: string }[];
}

/** One physical copy of a card in play. */
export interface CardInstance {
  /** Unique per copy, so two copies of the same card can be told apart. */
  instanceId: string;
  /** Points to the card's CardDef. */
  cardId: string;
  /** Whose deck it came from; it goes back to this player's zones. */
  owner: PlayerId;
  /** Placed face down during setup, until both players flip. */
  faceDown?: boolean;

  // Wizards in play only. These travel with the wizard when it moves.
  /** Aura and wisdom cards attached to this wizard. */
  attached?: CardInstance[];
  /** Damage taken; current HP is the card's HP minus this. */
  damage?: number;
  /** The turn number this wizard last Evanished on. */
  evanishedOnTurn?: number;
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

export type Phase = "loading" | "setup" | "playing" | "gameOver";

export interface LogEntry {
  id: number;
  turn: number;
  player?: PlayerId;
  /** auto = the game did it; manual = a player used a helper control. */
  kind: "system" | "auto" | "action" | "manual";
  text: string;
}

export interface GameState {
  phase: Phase;
  players: Record<PlayerId, PlayerState>;
  center: Record<CenterSlot, Slot>;
  firstPlayer: PlayerId;
  activePlayer: PlayerId;
  /** Counts each player's turn: turn 1 is the first player's first turn. */
  turnNumber: number;
  setup: {
    /** Whose turn it is to place starting wizards. */
    placing: PlayerId;
    ready: Record<PlayerId, boolean>;
  };
  /** When set, the screen is covered until this player confirms they have the device. */
  handoff: PlayerId | null;
  /** The cards drawn automatically at the start of the current turn (for the draw animation). */
  lastDraw: TurnDraw | null;
  log: LogEntry[];
}

export interface TurnDraw {
  turn: number;
  player: PlayerId;
  cards: { instanceId: string; cardId: string; pile: PileZone }[];
}

/** A player's validated deck: card names in deck order, ready to be shuffled. */
export interface DeckList {
  main: string[];
  resources: string[];
}
