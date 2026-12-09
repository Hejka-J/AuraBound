# AuraBound — prototype

A hot-seat (two players, one screen) prototype for playtesting AuraBound.
Live at https://aurabound.vercel.app — every push to this branch redeploys it.

## Run it locally (optional)

```bash
npm install
npm run dev
```

## Card data

Open **Cards & decks** (under the turn panel) to upload CSVs exported from the card
spreadsheet. Uploads are saved in that browser; anything not uploaded uses the sample
files in `public/data/`.

| File | Columns |
| --- | --- |
| Wizards | Card Name, Element, School, HP, Range, Evanish Cost (Aura), Attack Name, Attack Damage, Attack Aura Cost, Attack Description, Ability Name, Ability Cost, Ability Aura Cost, School Wisdom, Any Wisdom, Ability Description, Notes |
| Artifacts | Card Name, Aura Cost, Effect, Uses, Notes |
| Spells, Realms, Landscapes | Card Name, Element, Aura Cost, School Wisdom, Any Wisdom, Effect, Notes |
| Curses | same, plus Disband Cost |
| Player 1 / Player 2 deck | Card Name, Copies |

Deck lists hold main cards and resources together. Resource names are `Aura`,
`Colorless Wisdom`, or a school plus `Wisdom` (e.g. `Hexcraft Wisdom`).
Column headers match regardless of case or spacing. Rules text may be headed
`Effect` or `Description`. Only Card Name is required; missing columns are left blank.

## Where things live

- `src/game/config.ts` — every rule number and open design decision
- `src/game/cardData.ts` — CSV import and deck validation
- `src/game/engine.ts` — the reducer: setup, turns, draws, moves, the action log
- `src/components/mat/` — the game mat, turn panel, action log, pass-the-device screen
- `src/components/cards/` — card faces, dragging, the hover inspector
- `src/components/data/` — the Cards & decks panel

## Build log

1. **Board layout** — bench, front line, center row, piles, hands, counters.
2. **CSV import and deck validation** — six card files plus a deck list per player,
   uploaded in the browser and checked against the deck rules.
3. **Setup and turn flow** — Arena start, opening hands (6 + 2), no-wizard redraw,
   face-down placement of 1–3 wizards with a simultaneous flip, automatic draws each
   turn (first player skips theirs), hidden hands with a pass-the-device screen.
