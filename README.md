# Gem Game

A match-3 roguelike prototype. Line up gems to hit a target score, line up coins to earn money, and spend it between rounds on special gems, relics and one-use items.

## Run it

```sh
npm install
npm run dev      # play locally, reloads as you edit
npm test         # check the rules
npm run balance  # simulate 250 runs and print scores, win rates and coins
npm run build    # production build in dist/
```

Every push to `main` runs the tests, then deploys to GitHub Pages.

## Where things are

| File | What's in it |
|---|---|
| `src/engine.js` | All the rules, prices, targets and shop stock. No page code. |
| `src/content.js` | Names, descriptions and artwork for gems, relics and items. |
| `src/main.js` | The board, animation, input and shop screen. |
| `sim/balance.js` | A bot that plays whole runs, for tuning. |
| `test/engine.test.js` | Tests for the rules. |

## How scoring works

`gem value × 10 × multiplier × final bonuses`

Each natural chain adds 1 to the multiplier. Explosions add gem value but don't raise the multiplier on their own.

## Common changes

- **Prices:** `GEMS`, `RELICS` and `ITEMS` at the top of `src/engine.js`.
- **Difficulty:** `TARGETS` in the same file. Run `npm run balance` afterward.
- **New relic:** add a price to `RELICS`, its effect in `resolve()`, its text to `RL` and its type to `KIND` in `src/content.js`.
