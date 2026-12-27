# Gem Game

A calm match-3 roguelike. Line up gems to hit a target score, line up coins to earn money, and spend it between rounds on special gems, relics and one-use items.

## Run it

```sh
npm install
npm run dev      # play locally, reloads as you edit
npm test         # check the rules
npm run balance  # simulate 250 runs and print scores, win rates and coins
npm run build    # production build in dist/
```

## Hosting

The game runs at https://gems.dungeonsanddegenerates.com on Cloudflare Workers as static files, set up in `wrangler.jsonc`. With the repo connected in the Cloudflare dashboard, every push to `main` runs the tests, builds, and goes live. To deploy by hand, run `npx wrangler login` once, then `npm run deploy`.

## Where things are

| File | What's in it |
|---|---|
| `src/engine.js` | All the rules, prices, targets and shop stock. No page code. |
| `src/content.js` | Names, descriptions and artwork for gems, relics and items. |
| `src/main.js` | The board, animation, input, shop and help screens. |
| `src/style.css` | The look. All colors, light and dark, are variables at the top. |
| `sim/balance.js` | A bot that plays whole runs, for tuning. |
| `test/engine.test.js` | Tests for the rules. |

## How scoring works

`gem value × 10 × multiplier × final bonuses`

Each natural chain adds 1 to the multiplier. Explosions add gem value but don't raise the multiplier on their own.

## How a run works

Missing a target ends the run, and the next one starts at round 1. The run is saved after every move, so a refresh resumes the same board and can’t be used to retry.

## Common changes

- **How often coins and special gems drop:** `COINS` and `RATE` at the top of `src/main.js`.
- **Prices:** `GEMS`, `RELICS` and `ITEMS` at the top of `src/engine.js`.
- **Difficulty:** `TARGETS` in the same file. Run `npm run balance` afterward.
- **New relic:** add a price to `RELICS`, its effect in `resolve()`, its text to `RL` and its type to `KIND` in `src/content.js`.
