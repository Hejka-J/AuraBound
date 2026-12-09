# AuraBound — prototype

A hot-seat (two players, one screen) prototype for testing AuraBound's mechanics.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Where things live

- `public/cards.csv` — card data. Replace it with your spreadsheet export (same column names).
- `src/game/` — card types, CSV loading, and the engine (`engine.ts`): every action
  (draw, shuffle, move, end turn) and the rules for where a card may be dropped
- `src/components/mat/` — the game mat: slots, piles, hands, defeated counter, turn panel
- `src/components/cards/` — card faces, dragging, and the hover inspector

## Card CSV columns

`id, name, type, element, school, hp, range, evanish_cost, attack_name, attack_damage,
attack_aura_cost, ability_name, ability_cost, ability_text, text, copies`

- `type`: Wizard, Spell, Curse, Artifact, Realm, Landscape → Main Deck; Aura, Wisdom → Resource Pile
- `copies`: how many of that card go in each player's deck or pile
- Wisdom cards use `school`; leave it blank for colorless wisdom

## Build log

1. **Game mat** — board layout (bench, front line, center row), piles, hands,
   Defeated Wizards counters, turn indicator with End turn.
2. **Deck mechanic** — cards load from CSV; each player gets a shuffled 40-card deck and
   20-card resource pile; draw and shuffle; drag cards between hand, board slots and graveyard.
