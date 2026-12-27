import {test, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';

const PLAYER = '0123456789abcdef0123456789abcdef';
const TODAY = Math.floor((Date.now() - Date.UTC(2025, 0, 1)) / 86400000);
const LOST = [['won', 2000], ['lost', 900]];
const CLEARED = Array(5).fill(['won', 4000]);
let sqlite, env, worker;

// The parts of Cloudflare's D1 API that worker/stats.js uses.
function fakeD1(db) {
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    run: async () => { db.prepare(sql).run(...args); },
    all: () => ({results: db.prepare(sql).all(...args)}),
  });
  return {prepare, batch: async statements => statements.map(s => s.all())};
}
beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  env = {DB: fakeD1(sqlite), STATS_KEY: 'test-key'};
  globalThis.caches = {default: {match: async () => undefined, put: async () => {}}};
  // A fresh copy each time, because the module remembers that the table exists.
  worker = await import(`../worker/stats.js?${Math.random()}`);
});
async function track(fields, country = 'US', headers = {}) {
  const request = new Request('https://gems.test/api/track', {method: 'POST', headers,
    body: JSON.stringify({playerId: PLAYER, idSaved: false, mode: 'daily', dayIdx: TODAY, session: 0, rounds: [['started', 0]], shared: false, ...fields})});
  Object.defineProperty(request, 'cf', {value: {country, isEUCountry: country === 'FR' ? '1' : undefined}});
  const pending = [];
  const res = await worker.handleTrack(request, env, {waitUntil: p => pending.push(p)});
  await Promise.all(pending);
  return {status: res.status, data: res.ok ? await res.json() : null};
}
async function stats(query = '', password = 'test-key') {
  const request = new Request('https://gems.test/stats?' + query, {headers: {authorization: 'Basic ' + btoa('me:' + password)}});
  const res = await worker.handleStats(request, env, {waitUntil() {}});
  return {status: res.status, html: await res.text()};
}
const runs = () => sqlite.prepare('SELECT * FROM runs ORDER BY player_id').all();

test('a run is one row that only moves forward', async () => {
  await track({}); await track({rounds: LOST}); await track({rounds: LOST, shared: true}); await track({});
  assert.equal(runs().length, 1);
  const {progress, won, lost, score, shared} = runs()[0];
  assert.deepEqual({progress, won, lost, score, shared}, {progress: 4, won: 1, lost: 1, score: 2900, shared: 1});
});
test('players in the EU get no saved id', async () => {
  assert.deepEqual((await track({}, 'FR')).data, {saveId: false});
  assert.equal(runs()[0].player_id, 'anon-' + PLAYER);
  await track({idSaved: true, dayIdx: TODAY - 1}, 'FR');
  assert.equal(runs().length, 1);
  assert.deepEqual((await track({})).data, {saveId: true});
});
test('bad snapshots are refused', async () => {
  for (const bad of [{playerId: '<b>'}, {mode: 'x'}, {dayIdx: TODAY + 5}, {rounds: []}, {rounds: [['lost', 1], ['won', 1]]}, {rounds: [['won', -1]]}, {rounds: Array(6).fill(['won', 1])}])
    assert.equal((await track(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await track({}, 'US', {origin: 'https://elsewhere.test'})).status, 403);
});
test('the dashboard needs the password, and exists only once one is set', async () => {
  assert.equal((await stats('', 'nope')).status, 401);
  env.STATS_KEY = undefined; assert.equal((await stats()).status, 404);
});
test('the dashboard adds runs up', async () => {
  await track({rounds: LOST});
  await track({playerId: 'f'.repeat(32), rounds: CLEARED, shared: true});
  await track({mode: 'free', session: 5, rounds: Array(7).fill(['won', 100])});
  const {status, html} = await stats('days=7');
  assert.equal(status, 200);
  assert.match(html, /Players<\/span><b>2</); assert.match(html, /Average score<\/span><b>11,450<\/b><small>best 20,000/);
  assert.match(html, /Round 2: 1 failed \(50%\)/);
  assert.match((await stats('mode=free')).html, /Rounds beaten<\/span><b>7</);
});
test('an empty range says so', async () => assert.match((await stats()).html, /No runs recorded/));
