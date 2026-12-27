# Gem Game

A calm match-3 roguelike. Line up gems to hit a target score, line up coins to earn money, and spend it between rounds on special gems, relics and one-use items.

## Run it

```sh
npm install
npm run dev      # play locally, reloads as you edit
npm test         # check the rules
npm run test:e2e # play the game in a real browser, on a phone and a desktop screen
npm run balance  # simulate players of different skill and print how far they get
npm run build    # production build in dist/
```

The browser tests need Chromium. Run `npx playwright install chromium` once to get it.

## Tests

GitHub runs every test on each push to any branch, and on pull requests (`.github/workflows/test.yml`). If a browser test fails, the run's page has a `browser-test-report` download with screenshots and a recording of each step.

- `test/` covers the rules, the Daily and the stats Worker. Cloudflare also runs these before every deploy, and a failure stops the deploy.
- `e2e/` plays the built game in a browser: tapping, swiping, the shop, every item and special gem, losing, a whole Daily, sharing and stats. Cloudflare does **not** wait for these, so push a change to a branch and let them pass before it goes to `main`.

The browser tests never touch the real stats. They run against a local copy of the Worker with its own database, which is wiped at the start, and requests to any other site are blocked.

When you change how the game plays, change the tests in the same push. `e2e/game.js` has the helpers.

## Hosting

The game runs at https://gems.dungeonsanddegenerates.com on Cloudflare Workers, set up in `wrangler.jsonc`. With the repo connected in the Cloudflare dashboard, every push to `main` runs the tests, builds, and goes live. To deploy by hand, run `npx wrangler login` once, then `npm run deploy`.

## Where things are

| File | What's in it |
|---|---|
| `src/engine.js` | All the rules, prices, targets and shop stock. No page code. |
| `src/content.js` | Names, descriptions and artwork for gems, relics and items. |
| `src/main.js` | The board, animation, input, shop and help screens. |
| `src/style.css` | The look. All colors, light and dark, are variables at the top. |
| `src/juice.js` | Animation: falling, pops, a look for each special gem, flying coins. Off when the device asks for reduced motion. |
| `sim/players.js` | Simulated players, from beginners to experts chasing one build. |
| `sim/balance.js` | Prints how far each of them gets, for tuning. |
| `test/engine.test.js` | Tests for the rules. |

## Daily and stats

The Daily gives everyone the same boards and shops each day, by the player's own calendar, with one try. Its luck comes from a seeded stream saved with the run (`useRandom` and `reseed` in `src/engine.js`), so the same moves always turn out the same. Changing rules, prices or drop rates changes that day's Daily for anyone who hasn't finished it.

| File | What's in it |
|---|---|
| `src/daily.js` | Days, share text and challenge links. |
| `src/stats.js` | The player's own stats, kept in their browser. |
| `src/panels.js` | The results screen, stats panel, sharing and tip link. |
| `src/track.js` | Sends run counts to the Worker. |
| `worker/stats.js` | Stores the counts in a Cloudflare D1 database and shows them at `/stats`. |
| `public/privacy.html` | What is recorded. Keep it in step with the two files above. |

To open `/stats`, set a secret named `STATS_KEY` on the `gem-game` Worker, then sign in with any username and that value as the password. To try it locally, put `STATS_KEY=test` in `.dev.vars` and run `npm run build && npx wrangler dev`.

## How scoring works

`gem value × 10 × multiplier × final bonuses`

Each natural chain adds 1 to the multiplier. Explosions add gem value but don't raise the multiplier on their own.

## How a run works

Free play has no last round: the furthest round reached is the thing to beat. The Daily has five. Missing a target ends the run, and the next one starts at round 1. The run is saved after every move, so a refresh resumes the same board and can’t be used to retry.

## Common changes

- **How often coins and special gems drop:** `COINS` and `RATE` at the top of `src/main.js`.
- **Prices:** `GEMS`, `RELICS` and `ITEMS` at the top of `src/engine.js`.
- **Difficulty:** `FREE` in the same file for Free play, `TARGETS` for the Daily. Run `npm run balance` afterward: no player should be "unstoppable".
- **New relic:** add a price to `RELICS`, its effect in `resolve()`, its text to `RL` and its type to `KIND` in `src/content.js`.
