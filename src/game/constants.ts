import type { Element, School } from "./types";

export const FRONT_SLOTS = 5;
export const BENCH_SLOTS = 3;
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

/** Placeholder emblems until real school art exists. */
export const SCHOOL_EMBLEMS: Record<School, string> = {
  Necromancy: "☠",
  Hexcraft: "⛧",
  Warding: "⛨",
  Shifting: "⟳",
  Riftweaving: "✶",
};
