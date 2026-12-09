import type { CardDef, CardType, Element, School } from "./types";

/**
 * Card data comes from a CSV exported from the card spreadsheet.
 * Expected header (order doesn't matter, names do):
 *
 *   id, name, type, element, school, hp, range, evanish_cost,
 *   attack_name, attack_damage, attack_aura_cost,
 *   ability_name, ability_cost, ability_text, text, copies
 *
 * Blank cells are fine; only id, name and type are required.
 */
export const CARDS_CSV_URL = "/cards.csv";

const CARD_TYPES: CardType[] = [
  "Wizard",
  "Spell",
  "Curse",
  "Artifact",
  "Realm",
  "Landscape",
  "Aura",
  "Wisdom",
];
const ELEMENTS: Element[] = ["Fire", "Water", "Earth", "Wind", "Aether"];
const SCHOOLS: School[] = ["Necromancy", "Hexcraft", "Warding", "Shifting", "Riftweaving"];

/** Splits CSV text into rows of cells. Handles quoted cells containing commas, quotes and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function pick<T extends string>(value: string, allowed: T[]): T | undefined {
  const v = value.trim().toLowerCase();
  return allowed.find((a) => a.toLowerCase() === v);
}

function num(value: string): number | undefined {
  const n = Number(value.trim());
  return value.trim() === "" || Number.isNaN(n) ? undefined : n;
}

/** Turns CSV text into card definitions. Rows with an unknown type are skipped with a warning. */
export function parseCards(csvText: string): CardDef[] {
  const [header, ...rows] = parseCsv(csvText);
  if (!header) return [];
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name);
  const get = (row: string[], name: string) => {
    const i = col(name);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };

  const cards: CardDef[] = [];
  for (const row of rows) {
    const type = pick(get(row, "type"), CARD_TYPES);
    if (!type) {
      console.warn(`cards.csv: skipping "${get(row, "name")}" — unknown type "${get(row, "type")}"`);
      continue;
    }
    const attackName = get(row, "attack_name");
    const abilityName = get(row, "ability_name");
    cards.push({
      id: get(row, "id") || get(row, "name"),
      name: get(row, "name"),
      type,
      element: pick(get(row, "element"), ELEMENTS),
      school: pick(get(row, "school"), SCHOOLS),
      hp: num(get(row, "hp")),
      range: num(get(row, "range")),
      evanishCost: get(row, "evanish_cost") || undefined,
      attack: attackName
        ? {
            name: attackName,
            damage: num(get(row, "attack_damage")) ?? 0,
            auraCost: num(get(row, "attack_aura_cost")) ?? 0,
          }
        : undefined,
      ability: abilityName
        ? { name: abilityName, cost: get(row, "ability_cost"), text: get(row, "ability_text") }
        : undefined,
      text: get(row, "text") || undefined,
      copies: num(get(row, "copies")) ?? 1,
    });
  }
  return cards;
}

export function isResource(def: CardDef): boolean {
  return def.type === "Aura" || def.type === "Wisdom";
}
