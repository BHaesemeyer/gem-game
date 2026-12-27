import test from 'node:test';
import assert from 'node:assert/strict';
import {moves, fresh, resolve, setLevel, stock, reseed, useRandom, newRun} from '../src/engine.js';
import {newDaily, isOver, totalOf, shareText, readChallenge, today, dateLabel, untilMidnight} from '../src/daily.js';
import {computeStats} from '../src/stats.js';
import {snapshot} from '../src/track.js';

const finish = it => { let r; while (!(r = it.next()).done); return r.value; };
const colors = b => b.map(g => g.c + (g.p || '')).join();
// Plays the first available move a few times, saving and reloading along the way if asked.
function play(day, reload) {
  let R = newDaily(day); setLevel(R); reseed(R, 'round'); R.b = fresh(R);
  const scores = [];
  for (let k = 0; k < 8; k++) {
    if (reload) { R = JSON.parse(JSON.stringify(R)); useRandom(null); Math.random(); useRandom(R); }
    const m = moves(R.b)[0]; [R.b[m.i], R.b[m.j]] = [R.b[m.j], R.b[m.i]];
    scores.push(finish(resolve(R.b, R, [m.i, m.j])).score);
  }
  reseed(R, 'shop');
  const s = stock(R); useRandom(null);
  return {board: colors(R.b), scores, shop: JSON.stringify(s)};
}

test('the same moves on the same day always turn out the same', () => assert.deepEqual(play(726), play(726)));
test('a reload does not change a Daily', () => assert.deepEqual(play(726, true), play(726)));
test('each day is different', () => assert.notDeepEqual(play(726), play(727)));
test('everyone sees the same shop gems and items, whatever they did before', () => {
  const shop = change => { const R = Object.assign(newDaily(726), change); reseed(R, 'shop'); const {gems, items} = stock(R); useRandom(null); return {gems, items}; };
  assert.deepEqual(shop({}), shop({coins: 30, relics: ['crown'], gems: {bomb: 2}}));
});
test('free play stays random', () => {
  const R = newRun('moves', .02, .12); setLevel(R); reseed(R, 'round'); useRandom(R);
  assert.equal(R.rs, undefined); assert.notEqual(colors(fresh(R)), colors(fresh(R)));
});

const beaten = n => Array.from({length: n}, (_, i) => ['won', 1000 * (i + 1)]);
test('a Daily ends after a failed round or five beaten ones', () => {
  assert.equal(isOver({day: 1, rounds: beaten(4)}), false);
  assert.equal(isOver({day: 1, rounds: beaten(5)}), true);
  assert.equal(isOver({day: 1, rounds: [...beaten(1), ['lost', 10]]}), true);
  assert.equal(isOver({rounds: beaten(9)}), false);
});
test('a shared result links to a challenge with its day and score', () => {
  const R = {day: 725, rounds: [...beaten(2), ['lost', 500]]}, text = shareText(R);
  assert.match(text, /^Gem Game Daily · Dec 27, 2026\n3,500 points · 2 of 5 rounds\n/);
  assert.deepEqual(readChallenge(new URL(text.split('\n').at(-1)).search), {day: 725, score: totalOf(R)});
});
test('broken challenge links are ignored', () => {
  for (const q of ['', '?c=', '?c=abc', '?c=1-<b>', '?c=1--5', '?c=1-9999999999']) assert.equal(readChallenge(q), null);
});
test('days follow the calendar', () => {
  assert.equal(today(new Date(2025, 0, 1, 23, 59)), 0); assert.equal(today(new Date(2025, 0, 2, 0, 0)), 1);
  assert.equal(dateLabel(0), 'Jan 1, 2025'); assert.equal(untilMidnight(new Date(2026, 5, 1, 22, 58, 57)), '1:01:03');
});
test('streaks count days in a row and survive until today is missed', () => {
  const h = [1, 2, 3, 7, 8].map(day => ({day, total: day * 100, cleared: day === 8 ? 5 : 2}));
  const s = computeStats(h, 9);
  assert.equal(s.streak, 2); assert.equal(s.maxStreak, 3); assert.equal(s.best, 800); assert.equal(s.avg, 420); assert.equal(s.clears, 1);
  assert.equal(computeStats(h, 10).streak, 0); assert.equal(computeStats([], 1).best, 0);
});
test('a run in play is sent with its current round', () => {
  assert.deepEqual(snapshot({day: 3, rounds: beaten(1)}).rounds, [['won', 1000], ['started', 0]]);
  assert.deepEqual(snapshot({day: 3, rounds: beaten(5)}).rounds.length, 5);
});
