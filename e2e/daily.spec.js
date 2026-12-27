import {test, expect, DAY} from './game.js';
import {moves} from '../src/engine.js';
import {DAILY_ROUNDS, today, totalOf} from '../src/daily.js';

const comma = n => n.toLocaleString('en-US');
const colors = run => run.b.map(g => g.c + (g.p || '')).join();
/** The last round of a Daily, with its goal already beaten and one move left. */
const lastMove = scores => run => {
  run.lvl = DAILY_ROUNDS - 1; run.rounds = scores.map(score => ['won', score]);
  run.score = 1e6; run.left = 1; run.items = []; run.meter = 0;
};

test('a whole Daily, played to its end', async ({game}) => {
  test.setTimeout(180_000);
  const {page} = game;
  await game.start('daily');
  let run = await game.saved();
  for (let turn = 0; turn < 400 && !run.over; turn++) {
    if (run.shop) {
      const buy = page.locator('.buy:enabled').first();
      if (await buy.isVisible()) await buy.click();
      run = await game.play(() => page.locator('#ok').click());
    } else if (run.on && run.left > 0) {
      // The longest line on offer, which is how a decent player plays.
      run = await game.swap(moves(run.b).sort((a, b) => b.len - a.len)[0]);
    } else {
      if (await page.locator('#giveup').isVisible()) await page.locator('#giveup').click();
      await game.settle();
      run = await game.saved();
    }
  }
  expect(run.over).toBe(true);
  await expect(page.locator('.result .total')).toHaveText(comma(totalOf(run)));
  await expect(page.locator('.rounds li')).toHaveCount(run.rounds.length);

  // One try a day: the result is still there after a refresh, with no way to play again.
  await page.reload();
  await expect(page.locator('.result .total')).toHaveText(comma(totalOf(run)));
  await expect(page.locator('#restart')).toBeHidden();
  await expect(page.locator('#next')).toContainText('Next Daily in');
});

test('everyone gets the same Daily', async ({player}) => {
  const [ann, ben, cat] = [await player(), await player(), await player({time: new Date(2026, 11, 21, 12)})];
  for (const p of [ann, ben, cat]) await p.start('daily');
  expect(colors(await ann.saved())).toBe(colors(await ben.saved()));
  expect(colors(await cat.saved())).not.toBe(colors(await ann.saved()));
  // The same moves turn out the same, also after a refresh.
  await ben.page.reload();
  for (let k = 0; k < 3; k++) {
    const [a, b] = [await ann.swap(), await ben.swap()];
    expect(b.score).toBe(a.score);
    expect(colors(b)).toBe(colors(a));
  }
});

test('reaching the goal keeps the round going, for a higher score', async ({game}) => {
  await game.start('daily');
  await game.edit(run => { run.score = 1e6; });
  const run = await game.swap();
  await game.settle();
  expect(run.score).toBeGreaterThan(1e6);
  await expect(game.page.locator('#play')).toBeVisible();
});

test('finish, share, and a friend takes the challenge', async ({player}) => {
  const ann = await player(), ben = await player();
  await ann.start('daily');
  await ann.edit(lastMove([1000, 2000, 3000, 4000]));
  await ann.swap();
  await ann.settle();
  await expect(ann.heading('Daily complete!')).toBeVisible();
  const total = totalOf(await ann.saved());

  await ann.button('Share and challenge a friend').click();
  await expect.poll(() => ann.page.evaluate(() => window.shared)).toHaveLength(1);
  const [text] = await ann.page.evaluate(() => window.shared);
  expect(text).toContain(`${comma(total)} points`);
  const link = new URL(text.split('\n').at(-1));
  expect(link.origin).toBe('https://gems.dungeonsanddegenerates.com');
  expect(link.search).toBe(`?c=${today(DAY)}-${total}`);

  ben.mode = 'daily';
  await ben.page.goto('/' + link.search);
  await expect(ben.page.locator('#friend')).toHaveText(`Your friend scored ${comma(total)} today. Can you beat it?`);
  await ben.button('Start').click();
  await ben.edit(lastMove([1, 1, 1, 1e7]));
  await ben.swap();
  await ben.settle();
  await expect(ben.page.locator('.result .friend')).toContainText('You beat your friend by');
});

test('a new Daily opens at midnight, and the streak goes on', async ({player}) => {
  const game = await player({time: new Date(2026, 11, 20, 23, 58)}), {page} = game;
  await game.start('daily');
  await game.edit(lastMove([1, 1, 1, 1]));
  await game.swap();
  await game.settle();
  await expect(game.heading('Daily complete!')).toBeVisible();
  await page.clock.fastForward('03:00');
  await game.button('Play the new Daily').click();
  await game.button('Start').click();
  await game.edit(lastMove([1, 1, 1, 1]));
  await game.swap();
  await game.settle();
  await game.button('Your stats').click();
  await expect(page.locator('#statsIn .tiles').first()).toContainText('2Played2Day streak');
});

test('Daily and Free play are kept side by side', async ({game}) => {
  await game.start();
  const free = await game.swap();
  await game.button('Daily').click();
  await game.button('Start').click();
  await expect(game.page.locator('#score')).toHaveText('0');
  await game.button('Free play').click();
  await expect(game.page.locator('#score')).toHaveText(comma(free.score));
  expect((await game.saved()).b.map(g => g.c)).toEqual(free.b.map(g => g.c));
});
