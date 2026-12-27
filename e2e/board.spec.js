import {test, expect} from './game.js';
import {N, COIN, ALL, moves, runs} from '../src/engine.js';
import {P, IT} from '../src/content.js';

const swapped = (b, {i, j}) => { [b[i], b[j]] = [b[j], b[i]]; };

test('a new visitor sees how to play, then starts', async ({game}) => {
  const {page} = game;
  await page.goto('/');
  await expect(game.heading('Welcome to Gem Game')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeVisible();
  await game.button('Start').click();
  await expect(page.locator('#help')).toBeHidden();
  await expect(page.locator('#board .gem')).toHaveCount(N * N);
  await expect(page.locator('#score')).toHaveText('0');
  await game.expectToFit();

  // Starting is asked for once.
  await page.reload();
  await expect(page.locator('#board .gem')).toHaveCount(N * N);
  await expect(page.locator('#help')).toBeHidden();
});

test('a match scores and uses one move', async ({game}) => {
  await game.start();
  const before = await game.saved(), after = await game.swap();
  expect(after.score).toBeGreaterThan(0);
  expect(after.left).toBe(before.left - 1);
  expect(runs(after.b)).toEqual([]);
  await game.settle();
  await expect(game.page.locator('#left')).toHaveText(String(after.left));
  await expect(game.page.locator('#score')).toHaveText(after.score.toLocaleString('en-US'));
  await expect(game.page.locator('#board .gem')).toHaveCount(N * N);
});

test('a swap that matches nothing goes back and costs nothing', async ({game}) => {
  await game.start();
  const before = await game.saved(), works = moves(before.b);
  const i = before.b.findIndex((g, i) => i % N < N - 1 && !works.some(m => m.i === i && m.j === i + 1));
  await game.tap(i);
  await game.tap(i + 1);
  await game.settle();
  await game.page.reload(); // leaving saves the board as it is
  const after = await game.saved();
  expect(after.left).toBe(before.left);
  expect(after.score).toBe(0);
  expect(after.b.map(g => g.c)).toEqual(before.b.map(g => g.c));
});

test('gems can be swiped', async ({game, hasTouch}) => {
  await game.start();
  const before = await game.saved(), {i, j} = moves(before.b)[0], {page} = game;
  await page.locator('#board').scrollIntoViewIfNeeded();
  const box = await page.locator('#board').boundingBox(), size = box.width / N;
  const [from, to] = [i, j].map(k => ({x: box.x + (k % N + .5) * size, y: box.y + (Math.floor(k / N) + .5) * size}));
  const after = await game.play(async () => {
    if (hasTouch) { // a real finger, so this fails if the page scrolls instead
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
      await touch('touchStart', from);
      for (let k = 1; k <= 5; k++) await touch('touchMove', {x: from.x + (to.x - from.x) * k / 5, y: from.y + (to.y - from.y) * k / 5});
      await touch('touchEnd');
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, {steps: 5});
      await page.mouse.up();
    }
  });
  expect(after.left).toBe(before.left - 1);
});

test('the board can be played with a keyboard', async ({game}) => {
  await game.start();
  const {b, left} = await game.saved(), {i, j} = moves(b)[0], {page} = game;
  await page.locator('#board').focus();
  // Up and left into the corner first, so it doesn't matter where the cursor starts.
  for (let k = 0; k < N; k++) { await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft'); }
  for (let k = 0; k < i % N; k++) await page.keyboard.press('ArrowRight');
  for (let k = 0; k < Math.floor(i / N); k++) await page.keyboard.press('ArrowDown');
  const after = await game.play(async () => {
    await page.keyboard.press('Enter');
    await page.keyboard.press(j === i + 1 ? 'ArrowRight' : 'ArrowDown');
  });
  expect(after.left).toBe(left - 1);
});

test('a refresh picks up the same board, score and moves', async ({game}) => {
  await game.start();
  await game.swap();
  const before = await game.swap();
  await game.page.reload();
  await expect(game.page.locator('#board .gem')).toHaveCount(N * N);
  await expect(game.page.locator('#left')).toHaveText(String(before.left));
  await expect(game.page.locator('#score')).toHaveText(before.score.toLocaleString('en-US'));
  expect((await game.saved()).b.map(g => g.c)).toEqual(before.b.map(g => g.c));
});

test('every special gem can be set off', async ({game}) => {
  test.slow();
  await game.start();
  for (const p of ALL) await test.step(P[p].n, async () => {
    let move;
    await game.edit(run => {
      run.score = 0; run.left = 20; run.gems = {[p]: 1};
      for (const g of run.b) g.p = null;
      move = moves(run.b).find(m => !m.cs.includes(COIN));
      if (!move) { run.b.forEach(g => { if (g.c === COIN) g.c = 0; }); move = moves(run.b)[0]; }
      swapped(run.b, move);
      run.b[runs(run.b)[0].cells[0]].p = p;
      swapped(run.b, move);
    });
    const {popped = {}} = await game.saved(), after = await game.swap(move);
    // A big enough chain can beat the goal, which moves on to the shop. It counts all the same.
    expect(after.popped[p]).toBeGreaterThan(popped[p] || 0);
    await game.settle();
    if (after.shop || await game.page.locator('#ok').isVisible()) await game.play(() => game.page.locator('#ok').click());
  });
});

for (const [item, {n}] of Object.entries(IT)) test(`item: ${n}`, async ({game}) => {
  await game.start();
  await game.edit(run => { run.items = [item]; });
  const before = await game.saved();
  const after = await game.play(async () => {
    await game.button(n).click();
    if (IT[item].aim) await game.tap(27);
  });
  expect(after.items).toEqual([]);
  if (item === 'candle') expect(after.left).toBe(before.left + 5);
  else expect(after.left).toBe(before.left);
  if (IT[item].aim) expect(after.score).toBeGreaterThan(0);
  if (item === 'tonic') expect(after.tonic).toBe(true);
  expect(runs(after.b)).toEqual([]);
  expect(moves(after.b).length).toBeGreaterThan(0);
});

test('Frenzy gives free moves for a while', async ({game}) => {
  await game.start();
  await game.edit(run => { run.lvl = 3; run.rounds = Array(3).fill(['won', 5000]); run.meter = 20; run.score = 0; });
  const before = await game.saved();
  await game.play(() => game.button('Start Frenzy: 10 free seconds').click());
  const after = await game.swap();
  expect(after.left).toBe(before.left);
  await game.page.clock.runFor(15_000);
  if (await game.page.locator('#play').isVisible()) await expect(game.button('Frenzy used this round')).toBeDisabled();
});

test('help leaves the board alone, and sound stays off once turned off', async ({game}) => {
  await game.start();
  const {page} = game, before = await game.saved();
  await game.button('How to play').click();
  await expect(game.heading('How to play')).toBeVisible();
  await game.button('Back to the game').click();
  expect((await game.saved()).b).toEqual(before.b);

  await game.button('Sound').click();
  await page.reload();
  await expect(game.button('Sound')).toHaveAttribute('aria-pressed', 'false');
});
