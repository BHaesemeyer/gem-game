import {test, expect} from './game.js';
import {DAILY_ROUNDS} from '../src/daily.js';

const KEY = {username: 'me', password: 'e2e-key'}; // the password is set in playwright.config.js

test('a finished Daily is counted on the private stats page', async ({player, request}, {project}) => {
  // The page is kept for a few minutes once opened, so only one screen size can look at it.
  test.skip(project.name !== 'phone', 'the same on every screen');
  const game = await player({time: new Date()});
  await game.start('daily');
  const best = 500_000_000; // higher than any other test scores, so it shows as the best
  await game.edit(run => {
    run.lvl = DAILY_ROUNDS - 1; run.rounds = Array(DAILY_ROUNDS - 1).fill(['won', 0]);
    run.score = best; run.left = 1; run.items = []; run.meter = 0;
  });
  const counted = game.page.waitForResponse(res => res.url().endsWith('/api/track') && res.request().postDataJSON().rounds.at(-1)[0] === 'won');
  await game.swap();
  await game.settle();
  expect((await counted).status()).toBe(200);

  expect((await request.get('/stats')).status()).toBe(401);
  const page = await request.get('/stats', {headers: {authorization: 'Basic ' + btoa(`${KEY.username}:${KEY.password}`)}});
  expect(page.status()).toBe(200);
  expect(await page.text()).toMatch(/best 500,0\d\d,\d{3}/);
});

test('turning counting off on the privacy page stops it', async ({game}) => {
  const sent = [];
  game.page.on('request', request => { if (request.url().endsWith('/api/track')) sent.push(request.url()); });
  await game.start();
  await game.swap();
  expect(sent).toHaveLength(1);

  await game.page.goto('/privacy');
  await game.page.getByRole('checkbox').uncheck();
  await game.page.goto('/');
  await game.edit(run => { delete run.moved; });
  await game.swap();
  await game.settle();
  expect(sent).toHaveLength(1);
});
