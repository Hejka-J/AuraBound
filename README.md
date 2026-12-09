# AuraBound — prototype

A hot-seat (two players, one screen) prototype for testing AuraBound's mechanics.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Where things live

- `src/game/` — the rules-free data model: card/zone types, constants, empty starting state
- `src/components/mat/` — the game mat: slots, piles, hands, defeated counter, turn panel

## Build log

1. **Game mat** — board layout (bench, front line, center row), piles, hands,
   Defeated Wizards counters, turn indicator with End turn.
