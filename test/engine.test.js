import test from 'node:test';
import assert from 'node:assert/strict';
import {N, COIN, GEMS, RELICS, ITEMS, runs, moves, fresh, resolve, newRun, setLevel, targetFor, payday, stock, TARGETS, GIVE} from '../src/engine.js';
import {P, RL, IT} from '../src/content.js';

const run = (over = {}) => { const R = Object.assign(newRun(.02, .12), over); setLevel(R); return R; };
// A board with no matches at all, to place test gems on.
const quiet = () => Array.from({length: N * N}, (_, i) => ({id: -i - 1, c: 10 + ((i % N) + 2 * ((i / N) | 0)) % 5, p: null}));
const finish = it => { const steps = []; let r; while (!(r = it.next()).done) steps.push(r.value); return {...r.value, steps}; };
const line = (b, c, cells) => cells.forEach(i => { b[i].c = c; });

test('a new board has no matches and at least one move', () => {
  for (let k = 0; k < 50; k++) { const b = fresh(run()); assert.equal(runs(b).length, 0); assert.ok(moves(b).length); }
});
test('the first round has no special gems', () => {
  assert.ok(fresh(run()).every(g => !g.p));
});
test('lining up three coins pays three', () => {
  const b = quiet(); line(b, COIN, [0, 1, 2]);
  const first = resolve(b, run({coinRate: 0})).next().value;
  assert.equal(first.pay, 3);
});
test('a line of four coins pays a bonus of two', () => {
  const b = quiet(); line(b, COIN, [0, 1, 2, 3]);
  assert.equal(resolve(b, run({coinRate: 0})).next().value.pay, 6);
});
test('blown-up coins pay only with the Coin Magnet', () => {
  for (const [relics, pay] of [[[], 0], [['magnet'], 1]]) {
    const b = quiet(); b[9].c = COIN;
    assert.equal(resolve(b, run({relics}), null, [9]).next().value.pay, pay);
  }
});
test('a Bomb pops the eight gems around it', () => {
  const b = quiet(); b[27].p = 'bomb';
  const it = resolve(b, run(), null, [27]); it.next();
  assert.equal(it.next().value.cells.length, 8);
});
test('Heavy Crown doubles the final score', () => {
  const b = quiet(); line(b, 0, [0, 1, 2]);
  assert.equal(finish(resolve(b, run({relics: ['crown']}))).x, 2);
});
test('every move finishes with a playable board', () => {
  const R = run({lvl: 4, gems: {bomb: 3, prism: 2, seed: 2, egg: 2}, relics: ['fuse', 'keg', 'dice', 'four', 'midas'], coins: 20});
  R.b = fresh(R);
  for (let k = 0; k < 150; k++) {
    const m = moves(R.b)[0]; [R.b[m.i], R.b[m.j]] = [R.b[m.j], R.b[m.i]];
    const v = finish(resolve(R.b, R, [m.i, m.j]));
    assert.ok(Number.isFinite(v.score) && v.score >= 0);
    assert.equal(R.b.length, N * N); assert.equal(runs(R.b).length, 0); assert.ok(moves(R.b).length);
  }
});
test('payday pays for unused moves, up to five, plus interest', () => {
  const R = run({coins: 12, relics: ['piggy']}); R.left = 9;
  assert.deepEqual(payday(R), {spare: 5, piggy: 3}); assert.equal(R.coins, 20);
});
test('the shop never offers a relic you own', () => {
  const R = run({relics: ['crown']});
  for (let k = 0; k < 100; k++) assert.ok(!stock(R).relics.includes('crown'));
});
test('targets rise every round', () => {
  for (let l = 1; l < 12; l++) assert.ok(targetFor(run({lvl: l})) > targetFor(run({lvl: l - 1})));
});
test('everything for sale has a name and description', () => {
  for (const k in GEMS) assert.ok(P[k]?.n && P[k].d, k);
  for (const k in RELICS) assert.ok(RL[k]?.n && RL[k].up, k);
  for (const k in ITEMS) assert.ok(IT[k]?.n && IT[k].d, k);
});
test('Free play goals climb faster every round, so no run goes on forever', () => {
  const goal = lvl => targetFor(run({lvl}));
  for (let l = 6; l < 40; l++) assert.ok(goal(l + 5) / goal(l) > 1.35 ** 5);
});
test('the Daily keeps its five goals', () => {
  assert.deepEqual(TARGETS.map((_, lvl) => targetFor(run({lvl, day: 800}))), TARGETS);
});
test('Hourglasses give back at most ten moves a round', () => {
  const pop = R => { const b = quiet(); for (const i of [0, 1, 2]) b[i].p = 'hourglass'; return finish(resolve(b, R, null, [0, 1, 2])).gain; };
  const R = run({coinRate: 0}); R.given = GIVE - 2;
  assert.equal(pop(R), 2); assert.equal(pop(R), 0);
  setLevel(R); assert.equal(pop(R), 3);
});
