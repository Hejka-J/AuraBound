import { RULES } from "./config";
import type { CardDef, DeckList, MainCardType, School } from "./types";

/* ================================================================== */
/* Data sources                                                        */
/* ================================================================== */

/**
 * The game reads 8 CSV files: one per card type, plus a deck list per
 * player. Each starts as a sample file in /public/data and can be replaced
 * by uploading a file in the "Cards & decks" panel.
 */
export type SourceId =
  | "Wizard"
  | "Spell"
  | "Curse"
  | "Artifact"
  | "Realm"
  | "Landscape"
  | "deck-p1"
  | "deck-p2";

export const SOURCES: { id: SourceId; label: string; sample: string; columns: string }[] = [
  {
    id: "Wizard",
    label: "Wizards",
    sample: "/data/wizards.csv",
    columns:
      "Card Name, Element, School, HP, Range, Evanish Cost (Aura), Attack Name, Attack Damage, Attack Aura Cost, Attack Description, Ability Name, Ability Cost, Ability Aura Cost, School Wisdom, Any Wisdom, Ability Description, Notes",
  },
  { id: "Spell", label: "Spells", sample: "/data/spells.csv", columns: specialColumns() },
  {
    id: "Curse",
    label: "Curses",
    sample: "/data/curses.csv",
    columns: specialColumns("Disband Cost"),
  },
  {
    id: "Artifact",
    label: "Artifacts",
    sample: "/data/artifacts.csv",
    columns: "Card Name, Aura Cost, Effect, Uses, Notes",
  },
  { id: "Realm", label: "Realms", sample: "/data/realms.csv", columns: specialColumns() },
  { id: "Landscape", label: "Landscapes", sample: "/data/landscapes.csv", columns: specialColumns() },
  { id: "deck-p1", label: "Player 1 deck", sample: "/data/deck-p1.csv", columns: "Card Name, Copies" },
  { id: "deck-p2", label: "Player 2 deck", sample: "/data/deck-p2.csv", columns: "Card Name, Copies" },
];

function specialColumns(extra?: string) {
  return ["Card Name", "Element", "Aura Cost", extra, "School Wisdom", "Any Wisdom", "Effect", "Notes"]
    .filter(Boolean)
    .join(", ");
}

/* ================================================================== */
/* CSV parsing                                                         */
/* ================================================================== */

/** Splits CSV text into rows of cells. Handles quoted cells containing commas, quotes and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, ""); // Excel adds a byte-order mark

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** "Evanish Cost (Aura)" → "evanishcostaura", so headers match regardless of spacing/case. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Reads rows as objects keyed by normalized header name. */
function readTable(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const [header = [], ...body] = parseCsv(text);
  const headers = header.map(norm);
  return {
    headers,
    rows: body.map((cells) => Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? "").trim()]))),
  };
}

function pick<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a.toLowerCase() === value.trim().toLowerCase());
}

function num(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const n = Number(value.trim());
  return Number.isNaN(n) ? undefined : n;
}

const ELEMENTS = ["Fire", "Water", "Earth", "Wind", "Aether"] as const;
export const SCHOOLS = ["Necromancy", "Hexcraft", "Warding", "Shifting", "Riftweaving"] as const;

/* ================================================================== */
/* Card files                                                          */
/* ================================================================== */

export interface ParseResult {
  cards: CardDef[];
  warnings: string[];
}

/** Parses one card file. `type` says which file it is. */
export function parseCardFile(type: MainCardType, text: string): ParseResult {
  const { headers, rows } = readTable(text);
  const warnings: string[] = [];
  const cards: CardDef[] = [];

  if (!headers.includes("cardname")) {
    return { cards, warnings: [`No "Card Name" column found.`] };
  }

  rows.forEach((r, i) => {
    const line = i + 2; // +1 for the header, +1 because spreadsheets count from 1
    const name = r.cardname;
    if (!name) return;

    const element = pick(r.element ?? "", ELEMENTS);
    if (r.element && !element) warnings.push(`Row ${line} (${name}): unknown element "${r.element}".`);

    const card: CardDef = { id: name, name, type, element, notes: r.notes || undefined };

    if (type === "Wizard") {
      card.school = pick(r.school ?? "", SCHOOLS);
      if (!card.school) warnings.push(`Row ${line} (${name}): unknown school "${r.school ?? ""}".`);
      card.hp = num(r.hp);
      card.range = num(r.range);
      card.evanishCost = num(r.evanishcostaura ?? r.evanishcost);
      if (card.hp === undefined) warnings.push(`Row ${line} (${name}): missing HP.`);
      if (card.range === undefined) warnings.push(`Row ${line} (${name}): missing Range.`);
      if (r.attackname) {
        card.attack = {
          name: r.attackname,
          damage: num(r.attackdamage) ?? 0,
          auraCost: num(r.attackauracost) ?? 0,
          description: r.attackdescription ?? "",
        };
      }
      if (r.abilityname) {
        card.ability = {
          name: r.abilityname,
          costText: r.abilitycost ?? "",
          auraCost: num(r.abilityauracost) ?? 0,
          schoolWisdom: num(r.schoolwisdom) ?? 0,
          anyWisdom: num(r.anywisdom) ?? 0,
          description: r.abilitydescription ?? "",
        };
      }
    } else {
      card.auraCost = num(r.auracost);
      card.schoolWisdom = num(r.schoolwisdom);
      card.anyWisdom = num(r.anywisdom);
      // Sheets call the rules text "Effect" or "Description"; accept either.
      card.description = r.effect || r.description || undefined;
      if (type === "Artifact") card.uses = num(r.uses);
      if (type === "Curse") card.disbandCost = num(r.disbandcost);
    }
    cards.push(card);
  });

  return { cards, warnings };
}

/**
 * Aura and Wisdom aren't imported: they're the same for everyone.
 * Wisdom comes in one kind per school, plus colorless.
 */
export const RESOURCE_CARDS: CardDef[] = [
  { id: "Aura", name: "Aura", type: "Aura", description: "Spent on attacks, Evanish, abilities and special cards. Returns to the resource pile when spent." },
  ...SCHOOLS.map(
    (school): CardDef => ({
      id: `${school} Wisdom`,
      name: `${school} Wisdom`,
      type: "Wisdom",
      school: school as School,
      description: `Counts toward ${school} and Any wisdom requirements. Never spent.`,
    }),
  ),
  {
    id: "Colorless Wisdom",
    name: "Colorless Wisdom",
    type: "Wisdom",
    description: "Counts toward Any wisdom requirements. Never spent.",
  },
];

export function isResource(def: CardDef): boolean {
  return def.type === "Aura" || def.type === "Wisdom";
}

/* ================================================================== */
/* Deck lists and validation                                           */
/* ================================================================== */

export interface DeckReport {
  deck: DeckList | null;
  errors: string[];
  warnings: string[];
  summary: { main: number; wizards: number; resources: number; aura: number; wisdom: number };
}

/**
 * Reads a deck list ("Card Name, Copies") and checks it against the deck
 * rules. Main cards and resources go in the same list; the game sorts them.
 */
export function validateDeck(text: string, pool: Map<string, CardDef>): DeckReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { headers, rows } = readTable(text);
  const summary = { main: 0, wizards: 0, resources: 0, aura: 0, wisdom: 0 };

  if (!headers.includes("cardname")) {
    return { deck: null, errors: [`No "Card Name" column found.`], warnings, summary };
  }

  // Look names up case-insensitively, so "aura" and "Aura" both work.
  const byName = new Map([...pool.values()].map((d) => [d.name.toLowerCase(), d]));
  const copies = new Map<string, number>();

  rows.forEach((r, i) => {
    const name = r.cardname;
    if (!name) return;
    const n = num(r.copies ?? r.count ?? r.qty) ?? 1;
    const def = byName.get(name.toLowerCase());
    if (!def) {
      errors.push(`Row ${i + 2}: "${name}" isn't in any card file.`);
      return;
    }
    copies.set(def.id, (copies.get(def.id) ?? 0) + n);
  });

  const main: string[] = [];
  const resources: string[] = [];
  for (const [id, n] of copies) {
    const def = pool.get(id)!;
    const target = isResource(def) ? resources : main;
    for (let k = 0; k < n; k++) target.push(id);
    if (isResource(def)) {
      if (def.type === "Aura") summary.aura += n;
      else summary.wisdom += n;
    } else {
      if (n > RULES.maxCopiesPerCard) {
        errors.push(`${def.name}: ${n} copies (max ${RULES.maxCopiesPerCard}).`);
      }
      if (def.type === "Wizard") summary.wizards += n;
    }
  }
  summary.main = main.length;
  summary.resources = resources.length;

  if (summary.main !== RULES.mainDeckSize)
    errors.push(`Main deck has ${summary.main} cards (needs exactly ${RULES.mainDeckSize}).`);
  if (summary.wizards < RULES.minWizardsInDeck)
    errors.push(`Main deck has ${summary.wizards} wizards (needs at least ${RULES.minWizardsInDeck}).`);
  if (summary.resources !== RULES.resourcePileSize)
    errors.push(`Resource pile has ${summary.resources} cards (needs exactly ${RULES.resourcePileSize}).`);
  if (summary.aura < RULES.minAuraInPile)
    errors.push(`Resource pile has ${summary.aura} aura (needs at least ${RULES.minAuraInPile}).`);
  if (summary.wisdom < RULES.minWisdomInPile)
    errors.push(`Resource pile has ${summary.wisdom} wisdom (needs at least ${RULES.minWisdomInPile}).`);

  return { deck: errors.length ? null : { main, resources }, errors, warnings, summary };
}

/* ================================================================== */
/* Loading everything                                                  */
/* ================================================================== */

const STORAGE_PREFIX = "aurabound.csv.";

export interface LoadedData {
  /** Every card by name, including built-in resources. */
  pool: Map<string, CardDef>;
  /** Per source: where its text came from, and any problems. */
  files: Record<SourceId, { origin: "sample" | string; count: number; warnings: string[] }>;
  decks: Record<"p1" | "p2", DeckReport>;
}

/** An uploaded file replaces the sample until it's reset. Kept in this browser only. */
export function saveUpload(id: SourceId, fileName: string, text: string) {
  localStorage.setItem(STORAGE_PREFIX + id, JSON.stringify({ fileName, text }));
}

export function clearUpload(id: SourceId) {
  localStorage.removeItem(STORAGE_PREFIX + id);
}

async function readSource(id: SourceId, samplePath: string): Promise<{ origin: string; text: string }> {
  const saved = localStorage.getItem(STORAGE_PREFIX + id);
  if (saved) {
    const { fileName, text } = JSON.parse(saved) as { fileName: string; text: string };
    return { origin: fileName, text };
  }
  const res = await fetch(samplePath);
  if (!res.ok) throw new Error(`Couldn't load ${samplePath} (${res.status})`);
  return { origin: "sample", text: await res.text() };
}

export async function loadAllData(): Promise<LoadedData> {
  const texts = await Promise.all(SOURCES.map((s) => readSource(s.id, s.sample)));
  const bySource = Object.fromEntries(SOURCES.map((s, i) => [s.id, texts[i]])) as Record<
    SourceId,
    { origin: string; text: string }
  >;

  const pool = new Map<string, CardDef>(RESOURCE_CARDS.map((c) => [c.id, c]));
  const files = {} as LoadedData["files"];

  for (const s of SOURCES) {
    if (s.id === "deck-p1" || s.id === "deck-p2") continue;
    const { cards, warnings } = parseCardFile(s.id, bySource[s.id].text);
    for (const c of cards) {
      if (pool.has(c.id)) warnings.push(`"${c.name}" appears more than once; the last one wins.`);
      pool.set(c.id, c);
    }
    files[s.id] = { origin: bySource[s.id].origin, count: cards.length, warnings };
  }

  const decks = {
    p1: validateDeck(bySource["deck-p1"].text, pool),
    p2: validateDeck(bySource["deck-p2"].text, pool),
  };
  for (const p of ["p1", "p2"] as const) {
    files[`deck-${p}`] = {
      origin: bySource[`deck-${p}`].origin,
      count: decks[p].summary.main + decks[p].summary.resources,
      warnings: decks[p].warnings,
    };
  }

  return { pool, files, decks };
}
