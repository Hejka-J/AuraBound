import type { CardType, Element, School } from "./types";

export const MAIN_DECK_SIZE = 40;
export const RESOURCE_PILE_SIZE = 20;
export const DEFEATS_TO_LOSE = 5;

/** Card frame color per element. */
export const ELEMENT_COLORS: Record<Element, string> = {
  Fire: "#dc2626", // red
  Water: "#2563eb", // blue
  Earth: "#16a34a", // green
  Wind: "#0d9488", // teal
  Aether: "#7c3aed", // violet
};

/** Frame color for cards with no element. */
export const NEUTRAL_FRAME = "#78716c";
export const AURA_FRAME = "#d97706";

/** Placeholder emblems until real school art exists. */
export const SCHOOL_EMBLEMS: Record<School, string> = {
  Necromancy: "☠",
  Hexcraft: "⬡",
  Warding: "◈",
  Shifting: "⟳",
  Riftweaving: "✶",
};

/** Placeholder icons for non-Wizard card types. */
export const TYPE_ICONS: Record<Exclude<CardType, "Wizard">, string> = {
  Spell: "✦",
  Curse: "☽",
  Artifact: "⚙",
  Realm: "♜",
  Landscape: "▲",
  Aura: "◉",
  Wisdom: "❖",
};
