// Usage tracking and the private /stats page. Built the same way as Worgent's.
//
//   POST /api/track  The browser sends a snapshot of the current run (see src/track.js). Snapshots are
//                    idempotent: a repeat or late one changes nothing, and a lost one is healed by the next.
//   GET  /stats      Dashboard, behind HTTP Basic auth. The password is the STATS_KEY secret and the
//                    username is ignored. Until the secret is set, the page returns 404.
//
// Cost: one D1 row per run, updated a few times as it is played. The primary key doubles as the date
// index, and the dashboard reads only the runs in the chosen range and caches the result.
//
// Privacy: player_id is a random id the browser makes up. No IP address or user agent is stored. In the
// EU the browser is told not to save the id, so it lasts for one run and is stored with an "anon-"
// prefix: those runs count, but not towards unique players. Keep public/privacy.html in step.

const DAILY_ROUNDS = 5;
const MAX_ROUNDS = 100; // Free play has no end
const EPOCH_UTC = Date.UTC(2025, 0, 1);
const DAY_MS = 86400000;
const MAX_BODY_CHARS = 5000;
const CACHE_SECS = 300;
const RANGES = [7, 30, 90];
// EEA countries outside the EU, where the same consent rule applies.
const EEA_NON_EU = ['IS', 'LI', 'NO'];
const PLAYERS = "count(DISTINCT CASE WHEN player_id NOT LIKE 'anon-%' THEN player_id END) AS players";

// progress = 2 per finished round, +1 for a round in play, so it only ever grows.
// won = rounds beaten. lost = 1 once a round was failed, which ends the run. score = all rounds added up.
const SCHEMA = `CREATE TABLE IF NOT EXISTS runs (
  site TEXT NOT NULL,
  mode TEXT NOT NULL,
  day_idx INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  session INTEGER NOT NULL,
  progress INTEGER NOT NULL,
  won INTEGER NOT NULL,
  lost INTEGER NOT NULL,
  score INTEGER NOT NULL,
  shared INTEGER NOT NULL,
  PRIMARY KEY (site, mode, day_idx, player_id, session)
) WITHOUT ROWID`;

const UPSERT = `INSERT INTO runs
  (site, mode, day_idx, player_id, session, progress, won, lost, score, shared)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT DO UPDATE SET
    progress = excluded.progress, won = excluded.won, lost = excluded.lost,
    score = excluded.score, shared = max(shared, excluded.shared)
  WHERE excluded.progress > progress
    OR (excluded.progress = progress AND excluded.shared > shared)`;

// Create the table on first use, once per isolate, so deploying needs no separate step.
let schemaReady = null;
function ensureSchema(db) {
  schemaReady ??= db.prepare(SCHEMA).run().catch((e) => {
    schemaReady = null;
    throw e;
  });
  return schemaReady;
}

// Each row carries the hostname it was played on, in case the game is ever served at another address.
const siteFor = (url) => url.hostname.replace(/^www\./, '');

// Not in the EU or EEA, nor when Cloudflare can't tell where the player is (XX) or they use Tor (T1).
function maySaveId(request) {
  const {country, isEUCountry} = request.cf || {};
  if (!country || country === 'XX' || country === 'T1') return false;
  return isEUCountry !== '1' && !EEA_NON_EU.includes(country);
}

const isIntBetween = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const todayDayIndex = () => Math.floor((Date.now() - EPOCH_UTC) / DAY_MS);

// Validate a browser's snapshot. Returns the row to store, or null.
export function parseSnapshot(body) {
  if (!body || typeof body !== 'object') return null;
  const {playerId, mode, dayIdx, session, rounds, shared} = body;
  if (typeof playerId !== 'string' || !/^[0-9a-f]{32}$/.test(playerId)) return null;
  if (mode !== 'daily' && mode !== 'free') return null;
  // +1: players ahead of UTC reach the next day first.
  if (!isIntBetween(dayIdx, 0, todayDayIndex() + 1)) return null;
  if (!isIntBetween(session, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!Array.isArray(rounds) || !isIntBetween(rounds.length, 1, mode === 'daily' ? DAILY_ROUNDS : MAX_ROUNDS)) return null;

  let progress = 0, won = 0, lost = 0, score = 0;
  for (const [i, round] of rounds.entries()) {
    if (!Array.isArray(round)) return null;
    const [status, points] = round;
    // Only the last round reached can be lost or still in play.
    if (status !== 'won' && !(['lost', 'started'].includes(status) && i === rounds.length - 1)) return null;
    if (!isIntBetween(points, 0, 1e9)) return null;
    progress += status === 'started' ? 1 : 2;
    if (status === 'won') won++;
    if (status === 'lost') lost = 1;
    score += points;
  }
  return {playerId, mode, dayIdx, session: mode === 'daily' ? 0 : session, progress, won, lost, score, shared: shared === true ? 1 : 0};
}

export async function handleTrack(request, env, ctx) {
  if (request.method !== 'POST') return new Response(null, {status: 405});
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return new Response(null, {status: 403});

  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return new Response(null, {status: 413});
  let body = null;
  try { body = JSON.parse(text); } catch { /* rejected just below */ }
  const g = parseSnapshot(body);
  if (!g) return new Response(null, {status: 400});

  const saveId = maySaveId(request);
  if (!saveId) {
    // An id saved elsewhere, say before travelling to the EU, must not be recorded.
    // The reply makes the browser drop it.
    if (body.idSaved) return Response.json({saveId});
    g.playerId = 'anon-' + g.playerId;
    g.session = 0;
  }

  // Store after responding. A tracking failure must never reach the player.
  if (env.DB) {
    ctx.waitUntil(
      ensureSchema(env.DB)
        .then(() => env.DB.prepare(UPSERT)
          .bind(siteFor(url), g.mode, g.dayIdx, g.playerId, g.session, g.progress, g.won, g.lost, g.score, g.shared)
          .run())
        .catch((e) => console.error('track failed', e))
    );
  }
  return Response.json({saveId});
}

// ---- /stats ----

async function passwordMatches(request, key) {
  const [scheme, encoded] = (request.headers.get("authorization") || "").split(" ");
  if (scheme !== "Basic" || !encoded) return false;
  let decoded;
  try {
    decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
  } catch (e) {
    return false;
  }
  const password = decoded.slice(decoded.indexOf(":") + 1);
  // Compare digests without an early exit so timing reveals nothing.
  const enc = new TextEncoder();
  const [a, b] = await Promise.all(
    [password, key].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s)))
  );
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const FILTER = 'site = ?1 AND mode = ?2 AND day_idx BETWEEN ?3 AND ?4';
// Free play has no last round, so its chart stops where few runs get to.
const roundsFor = (mode) => [...Array(mode === 'daily' ? DAILY_ROUNDS : 15).keys()];

async function loadStats(db, site, mode, days) {
  await ensureSchema(db);
  const today = todayDayIndex();
  const args = [site, mode, today - days + 1, today + 1];
  // A Daily is over after a loss or five wins. Free play is over only after a loss.
  const over = mode === 'daily' ? `(lost OR won = ${DAILY_ROUNDS})` : 'lost';
  const perRound = roundsFor(mode).flatMap((i) => [
    `sum(progress > ${i * 2}) AS r${i}_started`,
    `sum(won > ${i}) AS r${i}_won`,
    `sum(lost AND won = ${i}) AS r${i}_lost`,
  ]);
  const [perDay, unique] = await db.batch([
    db.prepare(`SELECT day_idx, ${PLAYERS}, count(*) AS runs, sum(${over}) AS over,
        sum(won >= ${DAILY_ROUNDS}) AS cleared, sum(shared) AS shared, sum(won) AS won,
        sum(CASE WHEN ${over} THEN score ELSE 0 END) AS score,
        coalesce(max(CASE WHEN ${over} THEN score END), 0) AS best, ${perRound.join(', ')}
      FROM runs WHERE ${FILTER} GROUP BY day_idx ORDER BY day_idx DESC`).bind(...args),
    db.prepare(`SELECT count(*) AS players, coalesce(sum(days > 1), 0) AS returned
      FROM (SELECT count(DISTINCT day_idx) AS days FROM runs
        WHERE ${FILTER} AND player_id NOT LIKE 'anon-%' GROUP BY player_id)`).bind(...args),
  ]);
  const rows = perDay.results, totals = {};
  for (const row of rows) for (const [k, v] of Object.entries(row)) totals[k] = (totals[k] || 0) + v;
  return {rows, totals: {...totals, ...unique.results[0], best: Math.max(0, ...rows.map((r) => r.best))}};
}

const num = (n) => Math.round(n || 0).toLocaleString('en-US');
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '–');
const avg = (a, b, digits = 0) => (b ? (a / b).toLocaleString('en-US', {maximumFractionDigits: digits}) : '–');
const dateLabel = (dayIdx) => new Date(EPOCH_UTC + dayIdx * DAY_MS).toLocaleDateString('en-US', {
  timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric',
});

function table(headings, rows) {
  const head = headings.map((h) => `<th scope="col">${h}</th>`).join('');
  const body = rows.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`);
  return `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
}

function renderRounds(t, mode) {
  const max = Math.max(1, t.r0_started);
  const rounds = roundsFor(mode).map((i) => {
    const started = t[`r${i}_started`], won = t[`r${i}_won`], lost = t[`r${i}_lost`];
    return {name: `Round ${i + 1}`, started, won, lost, left: started - won - lost};
  });
  const bars = rounds.map(({name, started, won, lost, left}) => {
    const segments = [['beaten', won, 'won'], ['failed', lost, 'lost'], ['not finished', left, 'left']]
      .filter(([, n]) => n > 0)
      .map(([label, n, cls]) => {
        const tip = `${name}: ${num(n)} ${label} (${pct(n, started)})`;
        return `<i class="seg ${cls}" style="width:${(100 * n) / max}%" tabindex="0" role="img" data-tip="${tip}" aria-label="${tip}"></i>`;
      });
    return `<div class="hbar"><span>${name}</span><div class="track">${segments.join('')}</div><b>${num(started)}</b></div>`;
  });
  return `<section><h2>Runs reaching each round</h2>
    <p class="legend"><span><i class="won"></i>Beaten</span><span><i class="lost"></i>Failed</span><span><i class="left"></i>Not finished</span></p>
    ${bars.join('')}
    ${table(['Round', 'Played', 'Beaten', 'Failed', 'Not finished', 'Beat it'],
      rounds.map((r) => [r.name, num(r.started), num(r.won), num(r.lost), num(r.left), pct(r.won, r.won + r.lost)]))}
    <p class="note">"Not finished" includes people still playing. "Beat it" leaves those out.</p></section>`;
}

function renderDays(rows) {
  return `<section><h2>By day</h2>${table(
    ['Day', 'Players', 'Runs', 'Ended', 'Beat 5 rounds', 'Shared', 'Avg score', 'Top score'],
    rows.map((r) => [dateLabel(r.day_idx), num(r.players), num(r.runs), num(r.over), num(r.cleared), num(r.shared), avg(r.score, r.over), num(r.best)]))}</section>`;
}

const CSS = `
:root{color-scheme:light dark;--page:#f9f9f9;--card:#fff;--ink:#191919;--ink2:#666;--line:#e7e7e7;--axis:#c2c2c2;--s1:#257de0;--s2:#f47230;--rest:#c2c2c2}
@media (prefers-color-scheme:dark){:root{--page:#0b0b0b;--card:#191919;--ink:#efefef;--ink2:#9c9c9c;--line:#303030;--axis:#474747;--s1:#338ced;--s2:#e76624;--rest:#5c5c5c}}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:22px;margin:0 0 12px}h2{font-size:16px;margin:0 0 12px}
nav{display:flex;flex-wrap:wrap;gap:8px 20px;margin-bottom:16px}nav div{display:flex;gap:4px}
nav a{color:var(--ink2);text-decoration:none;padding:6px 10px;border-radius:6px}
nav a[aria-current]{background:var(--card);color:var(--ink);font-weight:600;box-shadow:0 0 0 1px var(--axis)}
section,.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
section{margin-top:12px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}
.tile span,.tile small{display:block;color:var(--ink2);font-size:13px}.tile b{display:block;font-size:28px;font-weight:600}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0 0 10px;color:var(--ink2);font-size:13px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}
.won{background:var(--s1)}.lost{background:var(--s2)}.left{background:var(--rest)}
.hbar{display:grid;grid-template-columns:64px 1fr 56px;gap:10px;align-items:center;margin:8px 0;font-size:13px}
.track{display:flex;height:20px}.seg{height:100%;border-right:2px solid var(--card);min-width:3px}.seg:last-child{border-radius:0 4px 4px 0;border-right:0}
.seg:hover,.col:hover i{filter:brightness(1.12)}
.cols{display:flex;gap:2px;align-items:flex-end;height:176px}
.col{flex:1;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;font-size:12px}
.col b{font-weight:500}.col i{display:block;width:100%;max-width:24px;background:var(--s1);border-radius:4px 4px 0 0}
.col span{width:100%;text-align:center;border-top:1px solid var(--axis);color:var(--ink2);padding-top:4px}
.scroll{overflow-x:auto;margin-top:12px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:14px}
th,td{text-align:right;padding:7px 8px;border-top:1px solid var(--line);white-space:nowrap;font-weight:400}
th:first-child{text-align:left}thead th{color:var(--ink2);font-size:13px;border-top:0}th small{color:var(--ink2)}
.note{color:var(--ink2);font-size:13px;margin:12px 0 0}
#tip{position:fixed;z-index:1;pointer-events:none;background:var(--ink);color:var(--card);font-size:13px;padding:5px 9px;border-radius:6px;max-width:260px}
`;

const TIP_JS = `
const tip = document.getElementById('tip');
function show(e){
  const el = e.target.closest('[data-tip]');
  tip.hidden = !el;
  if (!el) return;
  tip.textContent = el.dataset.tip;
  const box = el.getBoundingClientRect();
  const x = e.type === 'focusin' ? box.left : e.clientX;
  const y = e.type === 'focusin' ? box.top : e.clientY;
  tip.style.left = Math.max(4, Math.min(x + 10, innerWidth - tip.offsetWidth - 4)) + 'px';
  tip.style.top = Math.max(4, y - tip.offsetHeight - 10) + 'px';
}
document.addEventListener('pointermove', show);
document.addEventListener('focusin', show);
document.addEventListener('focusout', () => { tip.hidden = true; });
`;

function renderPage(mode, days, {rows, totals: t}) {
  const link = (m, d, label, current) => `<a href="/stats?mode=${m}&amp;days=${d}"${current ? ' aria-current="page"' : ''}>${label}</a>`;
  const tile = (label, value, sub) => `<div class="tile"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;
  const body = t.runs
    ? `<div class="tiles">
        ${tile('Players', num(t.players), `${num(t.returned)} played on 2 or more days`)}
        ${tile('Runs', num(t.runs), `${num(t.over)} played to the end`)}
        ${tile('Beat 5 rounds', pct(t.cleared, t.runs), `${num(t.cleared)} runs`)}
        ${mode === 'daily'
          ? tile('Shared', pct(t.shared, t.over), `${num(t.shared)} of ${num(t.over)} played to the end`)
          : tile('Rounds beaten', avg(t.won, t.runs, 1), 'per run')}
        ${tile('Average score', avg(t.score, t.over), `best ${num(t.best)}`)}
      </div>${renderRounds(t, mode)}${renderDays(rows)}`
    : '<section>No runs recorded in this range yet.</section>';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Gem Game stats</title><style>${CSS}</style></head><body><main>
    <h1>Gem Game stats</h1>
    <nav><div>${RANGES.map((d) => link(mode, d, `${d} days`, d === days)).join('')}</div>
    <div>${link('daily', days, 'Daily', mode === 'daily')}${link('free', days, 'Free play', mode === 'free')}</div></nav>
    ${body}
    <p class="note">Updates every ${CACHE_SECS / 60} minutes. A player is one browser, so someone who plays on two devices counts twice. No player ID is saved in the EU, so those runs count as runs but not as players, and one reopened partway shows as not finished.</p>
  </main><div id="tip" hidden></div><script>${TIP_JS}</script></body></html>`;
}

export async function handleStats(request, env, ctx) {
  if (!env.STATS_KEY || !env.DB) return new Response('Not found', {status: 404});
  if (!(await passwordMatches(request, env.STATS_KEY))) {
    return new Response('Password required', {
      status: 401,
      headers: {'www-authenticate': 'Basic realm="Gem Game stats", charset="UTF-8"', 'cache-control': 'no-store'},
    });
  }
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') === 'free' ? 'free' : 'daily';
  const asked = Number(url.searchParams.get('days'));
  const days = RANGES.includes(asked) ? asked : 30;

  // Nothing serves this path, so the cached copy can only be reached past the password.
  const cacheKey = new Request(`${url.origin}/api/internal/stats-cache/${mode}/${days}`);
  let html = await (await caches.default.match(cacheKey))?.text();
  if (html === undefined) {
    html = renderPage(mode, days, await loadStats(env.DB, siteFor(url), mode, days));
    ctx.waitUntil(caches.default.put(cacheKey, new Response(html, {headers: {'cache-control': `max-age=${CACHE_SECS}`}})));
  }
  return new Response(html, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}});
}
