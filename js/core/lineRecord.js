// js/core/lineRecord.js: CORE BRAIN, layer 3 (derived). Dataset: DID THE FORECAST LINES HOLD (the QLIKE lines the whole terminal draws, against what each day then did).
//
// WHY THIS FILE EXISTS (owner, 2027-01-01: "work on the bad and the shit"). The site said its 75% range line held on 68% of days and the owner was told the lines were failing. That
// figure scores an OLDER model (js/paperBoardsCore.js dailyHits: the production forecaster worked out again for each day). The lines on Today, Assets, Pair, the charts, Helix and the
// Letter are the QLIKE lines (owner, 2026-12-30), which had no record of their own. This is that record: one count, read by every page.
//
// THE COUNT. For each London session already finished: the line as published for that day (a % of the 00:00 London open) against the stored session's own high-to-low, rise and fall
// (% of the same open). Held = the day did not go past the line. The stored session runs to 23:00 London and the lines were fitted to 22:00, so the count leans slightly AGAINST the lines.
// The line widths were fitted on sessions to 2026-08-21: every session counted here is later, so it is out of sample. Markets move together, so the noise test is on days, not market-days.
// A count of a ruler: how far, never which way, and no claim about tomorrow. Pure: no fetch, no clock (now passed in). Tested in lineRecord.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'line-record', VERSION = 'core-lr-1', SESSIONS = 60, MIN_SESSIONS = 20, FITTED_TO = '2026-08-21';
export const MARKETS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURJPY', 'GOLD', 'NQ', 'SPX500', 'WTI'];
export const QUALITY = [
  { id: 'sessions', what: `at least ${MIN_SESSIONS} finished sessions are counted`, fail: 'too few to say anything (withheld)' },
  { id: 'rows', what: 'most market-days have both a line and a finished day', warn: 'more than one in five is missing' },
];
const fin = v => typeof v === 'number' && Number.isFinite(v), r1 = v => Math.round(v * 10) / 10, LEGS = [['hl', 'hl'], ['oh', 'up'], ['ol', 'down']], QS = [['p50', 50], ['p75', 75], ['p90', 90]];
/** A stored session counts only when it is a finished day: an audit taken after the day rolled measured the next session's first bars (bar_count 1). */
export const finished = r => !!r && fin(r.hl) && fin(r.oh) && fin(r.ol) && (r.bar_count ?? 0) >= 20;

/** held / n for one line, with the noise measured across days (each day's share of markets that held), not across market-days. */
export function stat(rows, nominal) {
  const n = rows.length; if (!n) return { n: 0 };
  const by = new Map(); for (const r of rows) { const a = by.get(r.d) ?? []; a.push(r.ok ? 1 : 0); by.set(r.d, a); }
  const day = [...by.values()].map(a => 100 * a.reduce((x, y) => x + y, 0) / a.length), mu = day.reduce((x, y) => x + y, 0) / day.length, hits = rows.filter(r => r.ok).length, cov = 100 * hits / n;
  const se = day.length > 2 ? Math.sqrt(day.reduce((x, y) => x + (y - mu) ** 2, 0) / (day.length - 1) / day.length) : null;
  return { n, hits, cov: r1(cov), promised: nominal, z: se ? Math.round((cov - nominal) / se * 100) / 100 : null };
}
/** sessions = { 'YYYY-MM-DD': { MARKET: { hl, oh, ol, bar_count } } }, lines = { MARKET: { 'YYYY-MM-DD': { hl_p50, ... } } } -> the record, in the shape the range-record panel already reads (pooled.last.hl75, per[].last.hl75). */
export function score(sessions, lines, { last = SESSIONS } = {}) {
  const all = []; let missing = 0;
  for (const d of Object.keys(sessions ?? {}).sort()) { if (d <= FITTED_TO) continue; for (const m of Object.keys(lines ?? {})) { const r = sessions[d]?.[m], q = lines[m]?.[d]; if (!finished(r) || !fin(q?.hl_p75)) { missing++; continue; } all.push({ d, m, r, q }); } }
  const days = [...new Set(all.map(x => x.d))].sort().slice(-last), use = all.filter(x => days.includes(x.d));
  const cell = xs => Object.fromEntries(LEGS.flatMap(([k, nm]) => QS.map(([p, v]) => [`${nm}${v}`, stat(xs.filter(x => fin(x.q[`${k}_${p}`])).map(x => ({ d: x.d, ok: Math.abs(x.r[k]) <= x.q[`${k}_${p}`] })), v)])));
  return { sessions: days.length, from: days[0] ?? null, to: days.at(-1) ?? null, asOf: days.at(-1) ?? null, missing, pooled: { last: cell(use) }, per: Object.keys(lines ?? {}).map(name => ({ name, last: cell(use.filter(x => x.m === name)) })).filter(p => p.last.hl75.n) };
}
const NAME = { NQ: 'the Nasdaq', SPX500: 'the S&P 500', GOLD: 'gold', WTI: 'US oil' };
export const nameOf = m => NAME[m] ?? (/^[A-Z]{6}$/.test(m) ? `${m.slice(0, 3)}/${m.slice(3)}` : m);
const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
/** Under the line by more than 8 points over 40 sessions or more: named as running wide. With 60 days a true 75% line lands between about 64% and 86%, so this is a hint, said as one. */
export const wide = rec => (rec?.per ?? []).filter(p => p.last.hl75.n >= 40 && p.last.hl75.cov < 67).sort((a, b) => a.last.hl75.cov - b.last.hl75.cov).map(p => ({ market: p.name, cov: Math.round(p.last.hl75.cov) }));
/** The one sentence every page prints. market = a market the reader is on, else the whole set. */
export function say(rec, market = null) {
  const a = rec?.pooled?.last; if (!a?.hl75?.n || rec.sessions < MIN_SESSIONS) return '';
  const own = market ? rec.per?.find(p => p.name === market)?.last?.hl75 : null, w = wide(rec);
  if (own?.n >= MIN_SESSIONS) return `How good are our range forecasts? Over the last ${own.n} trading days ${nameOf(market)} stayed inside its big-day range on ${Math.round(own.cov)}% of days. It should be about 75%.${own.cov < 67 ? ' Its days have been running wider than the lines.' : ''}`;
  return `How good are our range forecasts? Over the last ${rec.sessions} trading days, markets stayed inside a normal day on ${Math.round(a.hl50.cov)}% of days (it should be 50%) and inside the big-day range on ${Math.round(a.hl75.cov)}% (it should be 75%).${w.length ? ` ${list(w.map(x => `${nameOf(x.market)} (${x.cov}%)`)).replace(/^./, c => c.toUpperCase())} ${w.length > 1 ? 'have' : 'has'} been running wider than the lines.` : ''}`;
}
export function coreStore(rec, now = Date.now(), { builtAt = null, why = null } = {}) {
  const ok = !!rec && rec.sessions >= MIN_SESSIONS, n = ok ? rec.pooled.last.hl75.n : 0, q = { all: Q.item([Q.rule('sessions', ok, 'fail', rec ? `only ${rec.sessions} sessions` : 'not built yet'), ok ? Q.rule('rows', rec.missing <= 0.25 * (n + rec.missing), 'warn', `${rec.missing} market-days missing`) : null].filter(Boolean)) };
  const age = ok ? (now - Date.parse(`${rec.to}T23:00:00Z`)) / 864e5 : null, stale = !ok || age > 6;
  return envelope(DATASET, { ok, version: VERSION, builtAt: builtAt ?? new Date(now).toISOString(), asOf: ok ? rec.to : null, stale, staleWhy: stale ? (ok ? `the newest day counted is ${rec.to}` : why ?? 'the count has not been made yet') : null, quality: Q.summarise(q, { now }),
    sources: [{ id: '/api/vol-forecast/ladder-v2/levels?calc=qlike&track=cfd', label: 'The QLIKE lines for each past session' }, { id: '/api/vol-forecast/session?date=', label: 'What each London session then did' }],
    data: ok ? { ...rec, text: say(rec), wide: wide(rec), by: Object.fromEntries(rec.per.map(p => [p.name, say(rec, p.name)])) } : null,
    notes: ['A count of the ruler, not a signal: how far a day goes, never which way.', `The lines were fitted on days to ${FITTED_TO}; only later days are counted.`, 'Markets move together, so the noise test counts days, not market-days.'] });
}
