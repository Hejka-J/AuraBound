# AuraBound — prototype

A hot-seat (two players, one screen) prototype for playtesting AuraBound.
Live at https://aurabound.vercel.app — every push to this branch redeploys it.

## Run it locally (optional)

```bash
npm install
npm run dev
```

## Card data

The built-in card list in `public/data/` comes from the Rifts card workbook. To test
changes, open **Cards & decks** (under the turn panel) and upload the whole `.xlsx`
workbook, or a CSV per sheet. Uploads are saved in that browser only.

| Sheet | Columns |
| --- | --- |
| Wizard | Card Name, Element, School, HP, Range, Evanish Cost (Aura), Attack Name, Attack Damage, Attack Aura Cost, Attack Description, Ability Name, Ability Cost, Ability Aura Cost, School Wisdom, Any Wisdom, Ability Description, Notes |
| Spell | Card Name, Aura Cost, Wisdom Required, Damage, Effect, Notes |
| Curse | Card Name, Aura Cost, Wisdom Required, Effect Each Turn, Disband Cost (Aura), Removed By, Notes |
| Artifact | Card Name, Aura Cost, Effect, Uses, Notes |
| Realm | Card Name, Aura Cost, Effect, Boosts, Weakens, Notes |
| Landscape | Card Name, Aura Cost, Lanes Affected, Effect, Notes |
| Deck P1 / Deck P2 | Card Name, Copies |

- Headers match regardless of case or spacing; only Card Name is required.
- "Wisdom Required" is read as text, e.g. `1 Necromancy + 1 Any`.
- Columns the game doesn't use yet are shown in the card inspector as-is.
- Deck lists hold main cards and resources together. Resource names are `Aura`,
  `Colorless Wisdom`, or a school plus `Wisdom` (e.g. `Hexcraft Wisdom`).
- The built-in decks are **Ember Coven** (Player 1, Fire) and **Tidewardens**
  (Player 2, Water), built around the wizards tagged with those decks.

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
   Each turn's draw is animated (deck → big in the center → hand; click to skip),
   and players can't draw by hand.
4. **Resources, Evanish and range** — drag aura or wisdom from hand onto your own
   wizard to attach it (shown as tokens). Click a wizard in play to see its range:
   blue slots are where it can Evanish (click one to move and pay the aura), red
   slots are enemy front slots it can attack. Spent aura shuffles back into the
   resource pile. A wizard put in the graveyard sends its aura back to the pile and
   its wisdom to the graveyard.
