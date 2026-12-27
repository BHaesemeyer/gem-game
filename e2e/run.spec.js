import {test, expect} from './game.js';
import {GEMS} from '../src/engine.js';
import {P} from '../src/content.js';

// The goal, as the player sees it.
const goal = async game => Number((await game.page.locator('#target').textContent()).replace(/,/g, ''));
/** One good move away from beating the round. */
async function almostThere(game, change = () => {}) {
  const target = await goal(game);
  await game.edit(run => { run.score = target - 1; change(run); });
}
/** One move left, late enough in a run that no single move can reach the goal. */
const doomed = run => { run.lvl = 20; run.rounds = Array(20).fill(['won', 1000]); run.score = 0; run.left = 1; run.meter = 0; run.items = []; };

test('beating a goal opens the shop, and what you buy comes along', async ({game}) => {
  const {page} = game;
  await game.start();
  await almostThere(game, run => { run.coins = 40; });
  await game.swap();
  await game.settle();
  await expect(game.heading('Shop')).toBeVisible();
  await game.expectToFit();

  // A refresh keeps the same shop, so it can't be used to get other stock.
  const {shop, coins} = await game.saved();
  await page.reload();
  await expect(game.heading('Shop')).toBeVisible();
  expect((await game.saved()).shop).toEqual(shop);

  const gem = shop.gems[0], relic = shop.relics.find(r => r !== 'iou');
  await page.locator(`#g-${gem}`).click();
  let run = await game.saved();
  expect(run.gems).toEqual({[gem]: 1});
  expect(run.coins).toBe(coins - GEMS[gem]);
  await expect(page.locator(`#g-${gem}`)).toHaveCount(0);
  await page.locator(`#b-${relic}`).click();
  await page.locator(`#n-${shop.items[0]}`).click();
  run = await game.saved();
  expect(run.relics).toEqual([relic]);
  expect(run.items).toEqual([shop.items[0]]);

  await game.button('Start round 2').click();
  await expect(page.locator('#road')).toContainText('Round 2');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#bag')).toContainText(P[gem].n);
  await expect(page.locator(`#r-${relic}`)).toBeVisible();
  await expect(page.locator('#items button')).toHaveCount(1);
});

test('the shop only sells what you can afford', async ({game}) => {
  await game.start();
  await almostThere(game);
  await game.swap();
  await game.settle();
  await expect(game.heading('Shop')).toBeVisible();
  await game.edit(run => { run.coins = 0; });
  await expect(game.heading('Shop')).toBeVisible();
  for (const buy of await game.page.locator('.buy:not(#b-iou)').all()) await expect(buy).toBeDisabled();
  await expect(game.page.locator('#reroll')).toBeDisabled();
});

test('new stock costs coins, and a relic can be sold', async ({game}) => {
  await game.start();
  await almostThere(game, run => { run.coins = 40; run.relics = ['crown']; });
  await game.swap();
  await game.settle();
  await expect(game.heading('Shop')).toBeVisible();
  const {coins} = await game.saved();
  await game.page.locator('#reroll').click();
  expect((await game.saved()).coins).toBe(coins - 2);
  await game.page.locator('#d-crown').click();
  const run = await game.saved();
  expect(run.relics).toEqual([]);
  expect(run.coins).toBe(coins - 2 + 5);
});

test('missing a goal ends the run for good, and the next one starts at round 1', async ({game}) => {
  const {page} = game;
  await game.start();
  await game.edit(doomed);
  await game.swap();
  await expect(game.heading('You reached round 21')).toBeVisible();
  await expect(page.locator('.result')).toContainText('That’s the one to beat next time.');
  await expect(game.button(/retry|try again/i)).toHaveCount(0);
  await game.expectToFit();

  await game.button('See your stats').click();
  await expect(page.locator('#statsIn .tiles').last()).toContainText('1Runs');
  await expect(page.locator('#statsIn .tiles').last()).toContainText('21Furthest round');
  await game.expectToFit();
  await game.button('Close').click();

  // Neither a refresh nor the button brings the lost round back.
  await page.reload();
  await game.button('Start').click();
  await expect(page.locator('#road')).toContainText('Round 1');
  await expect(page.locator('#score')).toHaveText('0');
  await game.edit(doomed);
  await game.swap();
  await game.button('Start a new run').click();
  await expect(page.locator('#road')).toContainText('Round 1');
  expect((await game.saved()).relics).toEqual([]);
});

test('Free play has no last round, and shows the best one so far', async ({game}) => {
  const {page} = game;
  await game.start();
  await game.edit(doomed);
  await expect(page.locator('#road')).toHaveText('Round 21');
  await game.swap();
  await game.button('Start a new run').click();
  await expect(page.locator('#road')).toHaveText('Round 1 · Best 21');

  // Beating a round far past the fifth still leads to a shop and one more round.
  await game.edit(run => { run.lvl = 30; run.rounds = Array(30).fill(['won', 1000]); });
  await almostThere(game);
  await game.swap();
  await game.settle();
  await game.button('Start round 32').click();
  await expect(page.locator('#road')).toContainText('Round 32');
});

test('a timed run saved before the clock was removed can still be finished', async ({game}) => {
  await game.start();
  await game.edit(run => { run.mode = 'time'; run.left = 29.4; });
  await expect(game.page.locator('#left')).toHaveText('10');
  const run = await game.swap();
  expect(run.left).toBe(9);
});

test('starting a new run asks first', async ({game}) => {
  await game.start();
  const played = await game.swap();
  await game.button('New run').click();
  await game.button('Keep playing').click();
  expect((await game.saved()).b).toEqual(played.b);
  await game.button('New run').click();
  await game.button('Start new run').click();
  await expect(game.page.locator('#score')).toHaveText('0');
  expect((await game.saved()).b).not.toEqual(played.b);
});

test('the tip link and privacy page are there', async ({game}) => {
  const {page} = game;
  await game.start();
  await game.edit(doomed);
  await game.swap();
  await expect(page.getByRole('link', {name: /Leave a tip/})).toHaveAttribute('href', 'https://ko-fi.com/degeneratedesigner');
  await game.button('See your stats').click();
  await page.getByRole('link', {name: 'Privacy'}).click();
  await expect(page).toHaveURL(/\/privacy$/);
});
