// The Fed path -> yields join: the shaping (fedPathYieldsCore.js) and the board HTML (terminal/fedPathYieldsView.js).
//   node js/fedPathYieldsCore.test.mjs
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as C from './fedPathYieldsCore.js';
import { boardHtml } from './terminal/fedPathYieldsView.js';
import { chainSnapshot } from './terminal/chainBoard.js';

const NOW = Date.parse('2026-11-13T12:00:00Z');
// a strip: decisions at the given dates, rates after each; rBefore chains from the first
function strip(asOf, start, steps, { thinFrom = null } = {}) {
  const dates = ['2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16'];
  let r = start;
  return { asOf, meetings: dates.map((d, i) => { const before = r; r = +(r + (steps[i] ?? 0) / 100).toFixed(4); return { meeting: d, rBefore: before, rAfter: r, moveBp: steps[i] ?? 0, probPct: 50, direction: 'hike', thin: thinFrom != null && i >= thinFrom }; }) };
}
const zqNow = strip('2026-11-13T21:00:00Z', 3.75, [20, 5, 0, 0, 0]);
const FP = (extra = {}) => ({ ok: true, asOf: '2026-11-12', ageDays: 1, currentRange: '3.50-3.75',
  windows: [{ ref: '2026-12', hike: 80, cut: 1, mean: 3.9, hikeAgo: { d1: 78, w1: 70, m1: 50 } }, { ref: '2027-01', hike: 85, cut: 1, mean: 3.95, hikeAgo: { d1: 85, w1: 75, m1: null } }],
  zq: { ...zqNow, weekAgo: strip('2026-11-06T21:00:00Z', 3.75, [10, 0, 0, 0, 0]), ...extra } });
const BOARD = (y2 = 9) => ({ ok: true, policy: { hikesEquivalent: 1.4, gapBp: 35, direction: 'hikes', twoYear: 4.1, effr: 3.75, twoYearAsOf: '2026-11-12' },
  tenors: [{ k: '2y', chg1d: 2, chg7d: y2, chg28d: 18 }, { k: '10y', chg1d: 1, chg7d: 5, chg28d: 12 }], slopes: [{ k: '2s10s', chg1d: -1, chg7d: -4, chg28d: -6 }] });

test('the 5D window pairs the 7-day strip with the 7-day yield changes, and the sentence says "priced"', () => {
  const r = C.fedPathYields({ fp: FP(), board: BOARD(20), now: NOW });
  assert.equal(r.ok, true);
  const w = r.windows.find(x => x.win === 5);
  assert.equal(w.available, true);
  assert.equal(w.y2, 20); assert.equal(w.y10, 5); assert.equal(w.s2s10, -4);
  assert.ok(w.path > 0 && w.path <= 15, `path ${w.path}`);       // 10-15bp more priced at December/June, held flat: the 2-year average moved ~14bp
  assert.equal(+(w.path + w.remainder).toFixed(1), 20);            // the split always sums to the 2Y move
  // 2026-12-29: the windows are named as the calendar days they are (1D / 5D / 20D mean trading sessions on this site)
  assert.match(w.sentence, /^2Y \+20bp over 7 calendar days; the futures path accounts for \+\d+bp, the rest \(\+\d+bp\) is not explained by the strip\.$/);
  assert.doesNotMatch(w.sentence, /forecast|will|expect/i);
  // the path can be worth MORE than the 2Y moved: said plainly, not as a negative "rest"
  const over = C.fedPathYields({ fp: FP(), board: BOARD(9), now: NOW }).windows.find(x => x.win === 5);
  assert.match(over.sentence, /the futures path alone is worth \+14bp, more than the 2Y moved; the other −5bp is not explained by the strip/);
});

test('December and June are the priced rate AFTER the meeting, with the change against the earlier strip', () => {
  const w = C.fedPathYields({ fp: FP(), board: BOARD(), now: NOW }).windows.find(x => x.win === 5);
  const dec = w.horizons.find(x => x.label === 'by December'), jun = w.horizons.find(x => x.label === 'by June');
  assert.equal(dec.meeting, '2026-12-09'); assert.equal(dec.rateAfter, 3.95); assert.equal(dec.agoRateAfter, 3.85); assert.equal(dec.dBp, 10);
  assert.equal(jun.meeting, '2027-06-16'); assert.equal(jun.rateAfter, 4.0); assert.equal(jun.dBp, 15);
});

test('1D and 20D are unavailable, with a reason, when the pull has not written them: never invented', () => {
  const r = C.fedPathYields({ fp: FP(), board: BOARD(), now: NOW });
  for (const n of [1, 20]) { const w = r.windows.find(x => x.win === n); assert.equal(w.available, false); assert.match(w.reason, /archive holds no strip from/); assert.equal(w.sentence, undefined); }
  const rr = C.fedPathYields({ fp: FP({ ago: { 1: strip('2026-11-12T21:00:00Z', 3.75, [18, 5, 0, 0, 0]), 28: strip('2026-10-16T21:00:00Z', 3.75, [0, 0, 0, 0, 0]) } }), board: BOARD(), now: NOW });
  assert.equal(rr.windows.find(x => x.win === 1).available, true);
  assert.equal(rr.windows.find(x => x.win === 20).available, true);
});

test('a lookback strip that is the wrong distance back is refused, not relabelled', () => {
  const r = C.fedPathYields({ fp: FP({ ago: { 28: strip('2026-11-06T21:00:00Z', 3.75, [0, 0, 0, 0, 0]) } }), board: BOARD(), now: NOW });
  const w = r.windows.find(x => x.win === 20);
  assert.equal(w.available, false); assert.match(w.reason, /7 days back, not ~28/);
});

test('thin contracts: the path is cut at the first thin meeting and the rate held flat; both strips cut in the same place', () => {
  const thin = strip('2026-11-13T21:00:00Z', 3.75, [20, 5, 0, 0, 0], { thinFrom: 1 });
  assert.equal(C.liquidPrefix(thin.meetings).length, 1);
  const r = C.fedPathYields({ fp: FP({ meetings: thin.meetings }), board: BOARD(), now: NOW });
  const w = r.windows.find(x => x.win === 5);
  const jun = w.horizons.find(x => x.label === 'by June'); assert.equal(jun.thin, true);
  assert.ok(r.notes.some(n => /thin|held flat/.test(n)));
  // with only the first meeting liquid, the path change comes from the December step alone (20 vs 10bp)
  const allLiquid = C.fedPathYields({ fp: FP(), board: BOARD(), now: NOW }).windows.find(x => x.win === 5);
  assert.ok(w.path <= allLiquid.path);
});

test('opposite signs and tiny moves get their own wording; a move under 2bp is never divided', () => {
  const opp = C.fedPathYields({ fp: FP(), board: BOARD(-8), now: NOW }).windows.find(x => x.win === 5);
  assert.match(opp.sentence, /the futures path moved the other way/);
  const flat = C.fedPathYields({ fp: FP(), board: BOARD(1), now: NOW }).windows.find(x => x.win === 5);
  assert.match(flat.sentence, /barely moved/); assert.equal(flat.share, null);
});

test('the laptop pull missing nights is said, and a missing strip or curve gives ok:false with a reason', () => {
  const stale = C.fedPathYields({ fp: FP(), board: BOARD(), now: Date.parse('2026-11-20T12:00:00Z') });
  assert.equal(stale.stale, true); assert.ok(stale.notes.some(n => /last pulled 7 days ago/.test(n)));
  assert.equal(C.fedPathYields({ fp: { ok: true, zq: null }, board: BOARD(), now: NOW }).ok, false);
  assert.equal(C.fedPathYields({ fp: FP(), board: { ok: false }, now: NOW }).ok, false);
  assert.equal(C.fedPathYields({}).ok, false);
});

test('the 2Y proxy is reconciled against the futures strip and a gap of a step is flagged', () => {
  const r = C.fedPathYields({ fp: FP(), board: BOARD(), now: NOW });
  assert.equal(r.proxy.proxy, 1.4);
  assert.equal(r.proxy.diverges, false);         // 1.4 steps vs the strip's ~1.0: under a step apart
  const far = BOARD(); far.policy.hikesEquivalent = 3;
  const r2 = C.fedPathYields({ fp: FP(), board: far, now: NOW });
  assert.equal(r2.proxy.diverges, true); assert.match(r2.proxy.note, /prices more policy than the futures strip/);
  // "about the same" only inside half a step; between half and one step the gap is named
  const mid = BOARD(); mid.policy.hikesEquivalent = r.proxy.strip + 0.7;
  const r3 = C.fedPathYields({ fp: FP(), board: mid, now: NOW });
  assert.equal(r3.proxy.diverges, false); assert.match(r3.proxy.note, /0\.7 of a 25bp step more than the futures strip: close, not the same/);
});

test('Atlanta window odds are windows, with deltas in percentage points', () => {
  const a = C.atlantaWindows(FP());
  assert.equal(a.rows[0].ref, '2026-12'); assert.equal(a.rows[0].hike, 80); assert.equal(a.rows[0].d1, 2); assert.equal(a.rows[0].w1, 10); assert.equal(a.rows[1].m1, null);
  assert.equal(C.atlantaWindows({ ok: false }), null);
});

test('chainLine: the sentence plus the December and June levels, nothing on Live', () => {
  const r = C.fedPathYields({ fp: FP(), board: BOARD(), now: NOW });
  const l = C.chainLine(r, 5);
  assert.match(l, /^2Y \+9bp over 7 calendar days/);   // BOARD() defaults to a 9bp 2Y move assert.match(l, /Priced fed funds after the December meeting: 3\.95% priced/); assert.match(l, /priced, not a forecast/);
  assert.equal(C.chainLine(r, 'live'), null); assert.equal(C.chainLine(r, 1), null);
  assert.equal(C.chainLine({ ok: false }, 5), null);
});

test('chainSnapshot hands the line to the read inside the policy section', () => {
  const s = chainSnapshot({ links: [], vals: {}, win: 5, policy: null, fedPath: 'LINE', now: NOW });
  assert.match(s.policy, /FED FUTURES PATH, 5-day: LINE/);
  assert.equal(chainSnapshot({ links: [], vals: {}, win: 5, now: NOW }).policy, null);
});

test('the board draws the matrix, the sentence, the Atlanta card and the surface wrapper; n/a cells carry the reason', () => {
  const html = boardHtml(FP(), BOARD(9), { value: 0.6, chg20d: 8 }, {}, NOW);
  assert.match(html, /data-surface="panel\.macro\.fedyields"/);
  assert.match(html, /The Fed path against the yields/);
  assert.match(html, /the futures path (accounts for|alone is worth)/);
  assert.match(html, /Atlanta Fed window odds/);
  assert.match(html, /windows, not FOMC meetings/);
  assert.match(html, /n\/a/);
  assert.match(html, /Kim-Wright/);
  assert.doesNotMatch(html, /#[0-9a-fA-F]{3,8}\b(?![^<]*>)/ , 'no hard-coded colour in text');
  assert.doesNotMatch(html, /forecast to|will (rise|fall)/i);
  const none = boardHtml({ ok: true, zq: null }, BOARD(), null, {}, NOW);
  assert.match(none, /not loaded/);
});

// ── the drawings (js/terminal/fedPathYieldsViz.js) ──
import { pathRibbonSvg, curveSvg, flowSvg, smooth } from './terminal/fedPathYieldsViz.js';
const nums = svg => [...svg.matchAll(/(?:cx|cy|x|y|x1|x2|y1|y2)="(-?[\d.]+)"/g)].map(m => +m[1]);
const withAgo = FP({ ago: { 28: strip('2026-10-16T21:00:00Z', 3.75, [4, 0, 0, 0, 0]) } });
const RES = C.fedPathYields({ fp: withAgo, board: { ...BOARD(21), tenors: [{ k: '2y', level: 4.1, chg1d: 2, chg7d: 21, chg28d: 18 }, { k: '5y', level: 4.05, chg1d: 2, chg7d: 15, chg28d: 15 }, { k: '10y', level: 4.22, chg1d: 1, chg7d: 9, chg28d: 12 }] }, now: NOW });

test('drawings use theme tokens only, stay inside their viewBox and respect reduced motion', () => {
  const board = { ...BOARD(21), tenors: [{ k: '2y', level: 4.1, chg1d: 2, chg7d: 21, chg28d: 18 }, { k: '5y', level: 4.05, chg1d: 2, chg7d: 15, chg28d: 15 }, { k: '10y', level: 4.22, chg1d: 1, chg7d: 9, chg28d: 12 }] };
  for (const [name, svg] of [['ribbon', pathRibbonSvg(RES, withAgo.zq)], ['curve', curveSvg(board)], ['flow', flowSvg(RES)]]) {
    assert.ok(svg.length > 200, name);
    assert.doesNotMatch(svg.replace(/stop-color:var\([^)]*\)/g, ''), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, `${name}: a hard-coded colour`);
    const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg); const [W, H] = [+vb[1], +vb[2]];
    for (const v of nums(svg)) assert.ok(v >= -1 && v <= Math.max(W, H) + 1, `${name}: ${v} outside ${W}x${H}`);
  }
  const css = fs.readFileSync(new URL('./terminal/terminal-tabs.css', import.meta.url), 'utf8');
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.fpy-sweep/);
});

test('ribbon: ghosts for every lookback that exists, thin tail dashed, a flat strip still gets a visible scale', () => {
  const svg = pathRibbonSvg(RES, withAgo.zq);
  assert.equal((svg.match(/stroke-dasharray="5 4"/g) ?? []).length, 1);           // the 5D ghost (chosen, dashed)
  assert.match(svg, /the same contracts 28 calendar days ago/);
  assert.doesNotMatch(svg, /held flat/);                                          // every contract liquid: no dashed tail
  const thinZq = { ...withAgo.zq, meetings: strip('2026-11-13T21:00:00Z', 3.75, [20, 5, 0, 0, 0], { thinFrom: 2 }).meetings };
  assert.match(pathRibbonSvg(C.fedPathYields({ fp: { ...withAgo, zq: thinZq }, board: BOARD(), now: NOW }), thinZq), /held flat/);
  const flat = strip('2026-11-13T21:00:00Z', 3.75, [0, 0, 0, 0, 0]);
  assert.ok(pathRibbonSvg(C.fedPathYields({ fp: { ...FP(), zq: { ...flat, weekAgo: flat } }, board: BOARD(), now: NOW }), flat).length > 200);
  assert.equal(pathRibbonSvg(null, null), '');
});

test('curve: the pill ghosts are the level minus the change, exactly (1D/5D/20D), and need three tenors', () => {
  const svg = curveSvg({ tenors: [{ k: '2y', level: 4.1, chg1d: 2, chg7d: 21, chg28d: 18 }, { k: '5y', level: 4.05, chg1d: 2, chg7d: 15, chg28d: 15 }, { k: '10y', level: 4.22, chg1d: 1, chg7d: 9, chg28d: 12 }] });
  assert.match(svg, /fpy-gh-1/); assert.match(svg, /fpy-gh-5/); assert.match(svg, /fpy-gh-20/);
  assert.match(svg, />\+21bp</); assert.match(svg, />\+9bp</);
  assert.equal(curveSvg({ tenors: [{ k: '2y', level: 4.1 }] }), '');
});

test('flow: one bp scale for every row; an opposite-signed rest is drawn dashed as an offset', () => {
  const svg = flowSvg(RES);
  const hs = [...svg.matchAll(/<rect x="440" y="[\d.]+" width="12" height="([\d.]+)"/g)].map(m => +m[1]);
  assert.equal(hs.length, 4);                                                       // two rows x (path, rest)
  const [p5, r5, p20, r20] = hs; assert.ok(Math.abs(p20 / p5 - 20 / 14) < 0.06, `${p20}/${p5}`);   // thickness ∝ bp (14 vs 20)
  assert.match(svg, /offset −2bp/); assert.match(svg, /stroke-dasharray="4 3"/);
  assert.ok(r5 > r20);
  assert.equal(flowSvg({ windows: [{ available: false }] }), '');
  assert.match(smooth([[0, 0], [10, 5], [20, 0]]), /^M0,0C/);
});

// CORE BRAIN (2026-12-03): the path reads the core central-bank pricing store (/api/core/cb-pricing data.banks.USD)
const CORE_USD = { status: 'priced', policy: 3.75, source: { label: '30-day fed funds (ZQ, CBOT)', asOf: '2026-11-13T06:30:00Z', laptop: true }, meetings: [
  { date: '2026-12-09', rate: 3.95, stepBp: 20, cumBp: 20, prob: 0.8, w1Bp: 10 }, { date: '2027-01-27', rate: 4.0, stepBp: 5, cumBp: 25, prob: 0.2, w1Bp: 15 },
  { date: '2027-03-17', rate: 4.0, stepBp: 0, cumBp: 25, prob: 0, w1Bp: 15 }, { date: '2027-04-28', rate: 4.0, stepBp: 0, cumBp: 25, prob: 0, w1Bp: 15 }, { date: '2027-06-16', rate: 4.0, stepBp: 0, cumBp: 25, prob: 0, w1Bp: 15 }] };

test('zqFromCore: the core Fed path in the zq shape, the week-ago strip from the core week change, no 1- or 28-day strip', () => {
  const z = C.zqFromCore(CORE_USD);
  assert.equal(z.asOf, '2026-11-13T06:30:00Z'); assert.equal(z.core, true);
  assert.deepEqual(z.meetings.map(m => [m.meeting, m.rBefore, m.rAfter, m.moveBp, m.probPct, m.direction, m.thin]).slice(0, 2), [['2026-12-09', 3.75, 3.95, 20, 80, 'hike', false], ['2027-01-27', 3.95, 4, 5, 20, 'hike', false]]);
  assert.equal(z.weekAgo.asOf, '2026-11-06T06:30:00.000Z');
  assert.deepEqual(z.weekAgo.meetings.map(m => m.rAfter), [3.85, 3.85, 3.85, 3.85, 3.85]);
  assert.deepEqual(z.ago, {}); assert.match(z.agoWhy, /week change only/);
  assert.equal(C.zqFromCore({ status: 'calendar-only', meetings: [] }), null); assert.equal(C.zqFromCore(null), null);
  const noWeek = C.zqFromCore({ ...CORE_USD, meetings: CORE_USD.meetings.map((m, i) => (i === 2 ? { ...m, w1Bp: null } : m)) });
  assert.equal(noWeek.weekAgo, null, 'a partial week change is no week-ago strip');
});

test('fedPathYields with the core: path, 5D and the proxy from the core; 1D and 20D whole from the second pull; the core down says so', () => {
  const fp = FP({ ago: { 1: strip('2026-11-12T21:00:00Z', 3.75, [18, 5, 0, 0, 0]), 28: strip('2026-10-16T21:00:00Z', 3.75, [0, 0, 0, 0, 0]) } });
  const r = C.fedPathYields({ fp, board: BOARD(20), now: NOW, core: { USD: CORE_USD } });
  assert.equal(r.ok, true); assert.equal(r.src, 'core'); assert.equal(r.zq.core, true);
  const w = Object.fromEntries(r.windows.map(x => [x.win, x]));
  assert.equal(w[5].src, 'core'); assert.equal(w[5].available, true); assert.equal(w[5].agoAsOf, '2026-11-06');
  assert.equal(w[5].horizons[0].rateAfter, 3.95); assert.equal(w[5].horizons[0].dBp, 10, 'December: the core week change');
  assert.equal(w[1].src, 'zq'); assert.equal(w[1].available, true); assert.equal(w[20].src, 'zq');
  const old = C.fedPathYields({ fp, board: BOARD(20), now: NOW });
  assert.deepEqual(w[1], { ...old.windows.find(x => x.win === 1), src: 'zq' }, 'the 1D window is the old pull end to end, never core now against an old then');
  assert.ok(r.notes.some(n => /1-day and 28-day columns use the evening futures pull/.test(n)), 'plain words since 2026-12-30');
  // no second pull: those windows say why
  const only = C.fedPathYields({ fp: { ok: false }, board: BOARD(20), now: NOW, core: { USD: CORE_USD } });
  assert.equal(only.ok, true); assert.equal(only.windows.find(x => x.win === 1).available, false); assert.match(only.windows.find(x => x.win === 1).reason, /week change only/);
  assert.match(C.fedPathYields({ fp, board: BOARD(), now: NOW, core: null }).error, /core central-bank pricing store is not loaded/);
  assert.match(C.fedPathYields({ fp, board: BOARD(), now: NOW, core: { USD: { status: 'calendar-only' } } }).error, /no Fed path/);
  // the board draws the core strip and says so when the core is down
  assert.match(boardHtml(fp, { ...BOARD(20), asOf: '2026-11-12' }, null, { core: { USD: CORE_USD } }, NOW), /The Fed path against the yields/);
  assert.match(boardHtml(fp, BOARD(20), null, { core: null }, NOW), /core central-bank pricing store is not loaded/);
  assert.equal(C.fpWithCore(fp, { USD: CORE_USD }).windows.length, 2, 'the Atlanta Fed windows are kept');
});

test('the yields are measured from the day the earlier strip was taken, not back from their own last print', () => {
  const days = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12'], two = [4.6, 4.7, 4.81, 4.81, 4.85, 4.86, 4.86], ten = [4.9, 4.95, 5.0, 5.0, 5.02, 5.02, 5.02];
  const b = BOARD(26); b.tenors[0].recent = days.map((d, i) => [d, two[i]]); b.tenors[1].recent = days.map((d, i) => [d, ten[i]]);
  const w = C.fedPathYields({ fp: FP(), board: b, now: NOW }).windows.find(x => x.win === 5);
  assert.equal(w.agoAsOf, '2026-11-06'); assert.equal(w.yFrom, '2026-11-06'); assert.equal(w.y2, 5, 'from 4.81 on 6 Nov, not the board\'s +26bp from 5 Nov'); assert.equal(w.y10, 2); assert.equal(w.s2s10, -3);
  // the core says which day its week-ago close is from
  assert.equal(C.zqFromCore({ ...CORE_USD, w1AsOf: '2026-11-07' }).weekAgo.asOf, '2026-11-07');
});

test('one odd quote at the end of the strip does not get a split: the range is said', () => {
  const odd = strip('2026-11-13T21:00:00Z', 3.75, [20, 5, 0, 0, 20]), ago = strip('2026-11-06T21:00:00Z', 3.75, [20, 5, 0, 0, 0]);
  const w = C.fedPathYields({ fp: FP({ meetings: odd.meetings, weekAgo: ago }), board: BOARD(12), now: NOW }).windows.find(x => x.win === 5);
  assert.ok(w.unsteady && w.unsteady[0] === 0 && w.unsteady[1] > 5); assert.equal(w.share, null); assert.equal(w.remainder, null);
  assert.match(w.sentence, /reads from 0bp to \+\d+bp depending on which contract it stops at/);
});

test('a row is named by its own meeting: a strip with no December meeting prints no December row', () => {
  const noDec = { ...zqNow, meetings: zqNow.meetings.slice(1) }, html = boardHtml(FP({ meetings: noDec.meetings }), BOARD(), null, {}, NOW);
  assert.match(html, /Priced fed funds after the 16 Jun(e)? 2027 meeting/); assert.doesNotMatch(html, /after the 9 Dec/); assert.doesNotMatch(html, /Priced fed funds after December/);
});
