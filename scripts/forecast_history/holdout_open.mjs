// THE SEALED RANGE TEST: the chosen daily range line against the plain export line on sessions after 2026-08-21.
// Rule and pass mark: forge/STABILITY_AND_HOLDOUT_PREREG.md, section 2 and Amendment H1. Written 2026-12-23, before the holdout is opened.
//
//   node scripts/forecast_history/holdout_open.mjs --check     rehearsal on sessions up to 2026-08-21 only (bars after it are cut off before anything is computed)
//   node scripts/forecast_history/holdout_open.mjs --open      THE ONE OPENING: refuses before 2027-01-04, refuses twice, refuses if a sealed file changed
//
// NOTHING IS FITTED HERE. The chosen line is js/forecastLadderPersist.js buildPersistLadder with its sealed parameters, the plain line js/forecastLadder.js
// buildLadder, the same functions the site draws with. The two regime cut points are measured by --check on data before 2026-08-22 and stored
// (analysis/output/holdout/frozen_cuts.json); --open reads them.
//
// Implied vol, as of the last value strictly before the session: VIX / VXN / GVZ from analysis/surfaces/cboe/*.csv (no older than 4 days), the six USD majors from
// analysis/output/holdout/fx_iv.json (scripts/forecast_history/holdout_fx_iv.mjs, no older than 72 hours). No usable value = the persistence form, as on the live site.
import fs from 'fs';
import { execFileSync } from 'child_process';
import os from 'os';
import { loadM1ForPair } from '../../js/volBacktestM1Engine.js';
import { buildContext } from '../rangebook/common.mjs';
import { loadCalendarProxy } from '../v4/calendarProxy.mjs';
import { assetClassFor } from '../../js/forecastAnalyserStore.js';
import { buildPersistLadder } from '../../js/forecastLadderPersist.js';
import { PERSIST_PARAMS } from '../../js/forecastLadderPersistParams.js';
import { HOW_MUCH } from '../../js/howMuchParams.js';
import { howMuchClass } from '../../js/howMuch.js';

export const CUTOFF = '2026-08-21', OPEN_ON = '2027-01-04', END = '2027-01-01', LIVE_SEEN_FROM = '2026-11-16', SEEN = 27;
export const SEALED = { 'js/forecastLadderPersistParams.js': '094eca5589fc4828a3a189db2bb1d6a7f15f59cc', 'js/howMuchParams.js': 'dfaff153429bf852e4b2cb2eb0c6894cfbe8fbc0',
  'js/forecastLadderPersist.js': '50b1c69929c345209f547bd569056b89fa6c0e2d', 'js/howMuch.js': '1bc6d8e103dde8cf4ce227911b8e6b47a5710dd8',
  // the plain line's own files, pinned 2026-12-23 so both sides are frozen
  'js/forecastLadder.js': 'bf981df25ca26aa0a5e6ce57c03eac93a073eacb', 'js/forecastSigma.js': '1105a17e95479b8e310e575b9aa716a0d221d0b6', 'js/forecastLadderParams.js': '2a5683f667814ce08dd4b939c6dc59f2bd51896e' };
const OUT = 'analysis/output/holdout', CUTS = `${OUT}/frozen_cuts.json`, SEED = 20261007, B = 2000, BLOCK = 5;
const FX = ['audcad', 'audchf', 'audjpy', 'audnzd', 'audusd', 'cadchf', 'cadjpy', 'chfjpy', 'euraud', 'eurcad', 'eurchf', 'eurgbp', 'eurjpy', 'eurnzd', 'eurusd', 'gbpaud', 'gbpcad', 'gbpchf', 'gbpjpy', 'gbpnzd', 'gbpusd', 'nzdcad', 'nzdjpy', 'nzdusd', 'usdcad', 'usdchf', 'usdjpy'];
// [bar file, the name the plain ladder is fitted under, the name the chosen line is fitted under]
const JOBS = [...FX.map(k => [k, k.toUpperCase(), k.toUpperCase()]), ['gold', 'GOLD', 'GOLD'], ['nq', 'NQ', 'NQ'], ['spx500', 'SPX500', 'SPX500'], ['us30', 'DOW', 'US30'], ['us2000', 'US2000', 'US2000'], ['de30', 'DE30', 'DE30'], ['uk100', 'UK100', 'UK100']];
export const Q = ['hl', 'oh', 'ol'], R = { p50: 0.5, p75: 0.75, p90: 0.9 };

// ── the scoring, pure and tested ────────────────────────────────────────────
export const pinball = (y, f, tau) => Math.max(tau * (y - f), (tau - 1) * (y - f));
/** Mean of the nine pinball losses of one line on one session, in plain sigmas. */
export const lossOf = (line, real, sigma) => { let s = 0; for (const q of Q) for (const [r, t] of Object.entries(R)) s += pinball(real[q], line[q][r], t) / sigma; return s / 9; };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const byDay = rows => { const m = new Map(); for (const r of rows) { const a = m.get(r.date) ?? [0, 0, 0]; a[0] += r.lossC; a[1] += r.lossP; a[2]++; m.set(r.date, a); } return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, a]) => [a[0] / a[2], a[1] / a[2]]); };
/** Pooled ratio chosen / plain, each day weighted equally, with a stationary-bootstrap interval over whole days (mean block 5). */
export function ratioOf(rows, { draws = B, block = BLOCK, seed = SEED } = {}) {
  const d = byDay(rows), n = d.length; if (!n) return null;
  const at = d.reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]), rnd = rng(seed), reps = [];
  for (let b = 0; b < draws; b++) { let i = Math.floor(rnd() * n), c = 0, p = 0; for (let t = 0; t < n; t++) { if (t && rnd() < 1 / block) i = Math.floor(rnd() * n); c += d[i][0]; p += d[i][1]; i = (i + 1) % n; } reps.push(c / p); }
  reps.sort((a, b) => a - b);
  return { ratio: at[0] / at[1], lo: reps[Math.floor(draws * 0.025)], hi: reps[Math.ceil(draws * 0.975) - 1], days: n, rows: rows.length };
}
export const regimeOf = (x, [a, b]) => (x < a ? 'quiet' : x > b ? 'busy' : 'normal');
export function regimeMiss(rows, line, cuts) {
  const by = {}; for (const g of ['quiet', 'normal', 'busy']) { const m = rows.filter(r => regimeOf(r.regime, cuts) === g); by[g] = m.length ? m.filter(r => r.real.hl > r[line].hl.p75).length / m.length : null; }
  return { by, miss: Math.max(...Object.values(by).filter(v => v != null).map(v => Math.abs(v - 0.25))) };
}
/** Amendment H1's four conditions and its three verdicts. */
export function verdictOf({ pooled, missChosen, missPlain, byClass, crossByClass }) {
  const c = { interval: pooled.hi < 1, regime: missChosen < missPlain, classes: Object.values(byClass).every(v => v <= 1.005), stops: Object.values(crossByClass).every(s => s.long <= 0.05 && s.short <= 0.05) };
  const rest = c.regime && c.classes && c.stops;
  return { checks: c, verdict: c.interval && rest ? 'PASS' : pooled.ratio < 1 && rest ? 'UNDERPOWERED' : 'FAIL' };
}
export function score(rows, cuts) {
  const classes = [...new Set(rows.map(r => r.klass))].sort(), byClass = {}, crossByClass = {};
  for (const k of classes) { const m = rows.filter(r => r.klass === k); byClass[k] = ratioOf(m, { draws: 1 }).ratio; const H = HOW_MUCH.classes[k], sh = f => m.filter(f).length / m.length;
    crossByClass[k] = { long: sh(r => r.dn5 > H.long.min_stop_sigma), short: sh(r => r.up5 > H.short.min_stop_sigma) }; }
  const C = regimeMiss(rows, 'chosen', cuts), P = regimeMiss(rows, 'plain', cuts), pooled = ratioOf(rows);
  return { pooled, regimeChosen: C, regimePlain: P, byClass, crossByClass, withIv: rows.filter(r => r.form === 'persist+iv').length, ...verdictOf({ pooled, missChosen: C.miss, missPlain: P.miss, byClass, crossByClass }) };
}

// ── the inputs ──────────────────────────────────────────────────────────────
const DAY = 864e5, lon = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour12: false, hour: '2-digit' });
const londonMidnight = d => Date.parse(`${d}T00:00:00Z`) / 1000 - ((+lon.format(new Date(`${d}T12:00:00Z`)) % 24) - 12) * 3600;
function ivReader() {
  const cb = {}; for (const s of ['VIX', 'VXN', 'GVZ']) { const L = fs.readFileSync(`analysis/surfaces/cboe/${s}.csv`, 'utf8').trim().split(/\r?\n/).slice(1);
    cb[s] = L.map(l => { const c = l.split(','), [m, d, y] = c[0].split('/'); return { date: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, at: Date.parse(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T21:15:00Z`), v: +(c.length > 2 ? c[4] : c[1]) }; }).sort((a, b) => a.at - b.at); }
  const fx = fs.existsSync(`${OUT}/fx_iv.json`) ? JSON.parse(fs.readFileSync(`${OUT}/fx_iv.json`, 'utf8')).series : {};
  return (inst, date, openSec) => { const src = PERSIST_PARAMS.pairs[inst]?.iv?.source; if (!src) return null;
    const s = src === 'CME_ATM30' ? fx[inst] ?? [] : cb[src] ?? [], open = openSec * 1000; let hit = null;
    for (let i = s.length - 1; i >= 0; i--) if (s[i].date < date && s[i].at <= open) { hit = s[i]; break; }
    return hit && open - hit.at <= (src === 'CME_ATM30' ? 72 * 36e5 : 4 * DAY) && hit.v > 0 ? hit.v : null; };
}
/** Everything after `last` removed from the packed bars, before any calculation. */
export function cutBars(p, last) { const stop = londonMidnight(new Date(Date.parse(`${last}T12:00:00Z`) + DAY).toISOString().slice(0, 10)); let n = p.n; while (n > 0 && p.times[n - 1] >= stop) n--;
  return { n, ...Object.fromEntries(['times', 'opens', 'highs', 'lows', 'closes', 'volumes'].map(k => [k, p[k].slice(0, n)])) }; }

export async function build({ from, to, only = null }) {
  const cal = loadCalendarProxy(), iv = ivReader(), rows = [], notes = [];
  for (const [key, plainName, name] of JOBS) {
    if (only && !only.includes(name)) continue;
    const raw = await loadM1ForPair(key); if (!raw?.n) { notes.push(`${name}: no bars`); continue; }
    const ctx = buildContext(cutBars(raw, to), { sym: plainName, assetClass: assetClassFor(key), tagFor: cal(plainName) }), sig = ctx.days.map(d => d.ladder.sigma_daily_pct); let n = 0;
    ctx.days.forEach((d, i) => {
      if (d.date < from || d.date > to) return;
      const mid = londonMidnight(d.date), bars = d.bars.filter(b => b.time < mid + 22 * 3600); if (bars.length < 60 || bars.at(-1).time < mid + 20 * 3600) return;   // a full session (FORECAST_RECORD Amendment 2)
      const L = d.ladder, chosen = buildPersistLadder(ctx.ny.slice(0, d.nyBarsUsed), { instrument: name, assetClass: assetClassFor(key), sessionDate: d.date, sigmaUsedPct: L.sigma_used_pct, eventTag: d.eventTag, eventMult: L.event_mult ?? 1, ivAnnualPct: iv(name, d.date, d.openSec) });
      if (!chosen) return;
      const o = d.open; let hi = -Infinity, lo = Infinity; for (const b of bars) { if (b.high > hi) hi = b.high; if (b.low < lo) lo = b.low; }
      let up = 0, dn = 0, prev = o, k = 0;   // the largest single 5-minute rise and fall, closes on the 5-minute grid
      for (let g = 1; g <= 264; g++) { let last = prev; while (k < bars.length && bars[k].time < mid + g * 300) last = bars[k++].close; const r = (last / prev - 1) * 100; if (r > up) up = r; if (-r > dn) dn = -r; prev = last; }
      const w = sig.slice(Math.max(0, i - 250), i).sort((a, b) => a - b); if (w.length < 120) return; const med = w.length % 2 ? w[(w.length - 1) / 2] : (w[w.length / 2 - 1] + w[w.length / 2]) / 2;
      const real = { hl: (hi - lo) / o * 100, oh: (hi - o) / o * 100, ol: (o - lo) / o * 100 }, s = L.sigma_used_pct;
      rows.push({ inst: name, klass: howMuchClass(name), date: d.date, form: chosen.form, regime: Math.log(L.sigma_daily_pct / med), real, plain: L, chosen, lossP: lossOf(L, real, s), lossC: lossOf(chosen, real, s), up5: up / chosen.sigma_used_pct, dn5: dn / chosen.sigma_used_pct }); n++;
    });
    console.log(`${name}: ${n} sessions`);
  }
  return { rows, notes };
}
const pc = x => (x == null ? '-' : (x * 100).toFixed(1) + '%');
export function report(title, S, extra = []) {
  return [`# ${title}`, '', `**Verdict by Amendment H1: ${S.verdict}**`, '', `| condition | needed | got |`, '|---|---|---|',
    `| 1. loss against the plain line, whole 95% interval | below 1 | ${S.pooled.ratio.toFixed(4)} [${S.pooled.lo.toFixed(4)}, ${S.pooled.hi.toFixed(4)}] |`,
    `| 2. largest regime miss | smaller than the plain line's ${pc(S.regimePlain.miss)} | ${pc(S.regimeChosen.miss)} |`,
    `| 3. ratio in every class | at most 1.005 | ${Object.entries(S.byClass).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ')} |`,
    `| 4. one 5-minute bar crosses the minimum stop | at most 5% of days | ${Object.entries(S.crossByClass).map(([k, v]) => `${k} long ${pc(v.long)} short ${pc(v.short)}`).join(', ')} |`, '',
    `${S.pooled.rows} instrument-sessions on ${S.pooled.days} days; ${S.withIv} used implied vol.`, `HL p75 passed (25% is right): chosen ${Object.entries(S.regimeChosen.by).map(([k, v]) => `${k} ${pc(v)}`).join(', ')}; plain ${Object.entries(S.regimePlain.by).map(([k, v]) => `${k} ${pc(v)}`).join(', ')}.`, '', ...extra].join('\n') + '\n';
}

async function main() {
  try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* the default priority */ }
  const open = process.argv.includes('--open'); if (!open && !process.argv.includes('--check')) { console.log('--check (rehearsal, data to 2026-08-21) or --open (once, on or after 2027-01-04)'); return; }
  for (const [f, id] of Object.entries(SEALED)) { const got = execFileSync('git', ['hash-object', f]).toString().trim(); if (got !== id) throw new Error(`the seal is broken: ${f} is ${got}, sealed as ${id}`); }
  if (!open) {
    const { rows, notes } = await build({ from: '2016-01-01', to: CUTOFF }); if (rows.some(r => r.date > CUTOFF)) throw new Error('a row after the cutoff');
    const z = rows.map(r => r.regime).sort((a, b) => a - b), cuts = [z[Math.floor(z.length / 3)], z[Math.floor(z.length * 2 / 3)]];
    fs.writeFileSync(CUTS, JSON.stringify({ cuts, from: rows.reduce((a, r) => (r.date < a ? r.date : a), '9'), to: CUTOFF, rows: rows.length, made: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
    const S = score(rows, cuts);
    const md = report('Rehearsal of the sealed range test (data to 2026-08-21)', S, ['**This is not a result.** The chosen line was fitted on these same sessions, so it looks better here than it can on new ones. It shows that the script runs, that both lines are the site\'s own, and fixes the regime cut points.', ...notes]);
    fs.writeFileSync(`${OUT}/REHEARSAL.md`, md); console.log(md); return;
  }
  if (new Date().toISOString().slice(0, 10) < OPEN_ON) throw new Error(`sealed until ${OPEN_ON}`);
  if (fs.existsSync(`${OUT}/RESULTS.md`)) throw new Error('already opened: analysis/output/holdout/RESULTS.md exists. It is opened once.');
  const { cuts } = JSON.parse(fs.readFileSync(CUTS, 'utf8')), from = '2026-08-22', { rows, notes } = await build({ from, to: END });
  const last = {}; for (const r of rows) if (!(last[r.inst] > r.date)) last[r.inst] = r.date;
  const behind = JOBS.map(j => j[2]).filter(n => !(last[n] >= '2026-12-29')); if (behind.length) throw new Error(`bars are not topped up to the end of 2026: ${behind.map(n => `${n} ${last[n] ?? 'none'}`).join(', ')}. Nothing was scored or shown.`);
  const fxLast = Math.max(...Object.values(fs.existsSync(`${OUT}/fx_iv.json`) ? JSON.parse(fs.readFileSync(`${OUT}/fx_iv.json`, 'utf8')).series : {}).flat().map(x => x.at)); if (!(fxLast >= Date.parse('2026-12-28'))) throw new Error('the currency implied vol is not topped up (holdout_fx_iv.mjs). Nothing was scored or shown.');
  const S = score(rows, cuts), seen = [...new Set(rows.map(r => r.date))].filter(d => d >= LIVE_SEEN_FROM).sort().slice(0, SEEN), U = score(rows.filter(r => !seen.includes(r.date)), cuts);
  const md = report('The sealed range test: chosen line against the plain line, sessions after 2026-08-21', S, [`**Leaving out the ${seen.length} sessions already seen live (${seen[0]} to ${seen.at(-1)}):** ${U.verdict}, ratio ${U.pooled.ratio.toFixed(4)} [${U.pooled.lo.toFixed(4)}, ${U.pooled.hi.toFixed(4)}].`, '', S.verdict === 'PASS' ? 'The switch may go on: SVC_CHOSEN_RANGE_LINE=1.' : 'The switch stays off.', ...notes]);
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ opened: new Date().toISOString(), all: S, unseen: U, seen }, null, 1)); fs.writeFileSync(`${OUT}/RESULTS.md`, md); console.log(md);
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('holdout_open.mjs')) main().catch(e => { console.error('STOPPED:', e.message); process.exit(1); });
