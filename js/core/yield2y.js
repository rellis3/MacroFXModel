// js/core/yield2y.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: 2-YEAR GOVERNMENT YIELDS.
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal reads each currency's 2-year yield in several different ways, from different sources, on different clocks:
//   A  /api/yield2y            the y2 store: all eight currencies from each issuer's official daily series, KV yield2y_daily_v1, built once per London
//                              weekday from 05:30 (js/yield2y.js buildYield2yPayload; server.js _y2Build/_y2Ensure). Read by the bias engine V1 policy proxy
//                              (_beGather -> _y2Week, 5-business-day change) and V2 (_bev2Snapshot extra.y2 -> js/biasEngineV2.js y2Reading and the pair y2 gap)
//                                                                                                                         -> THE CORE (this file wraps it)
//   B  /api/global-yields      the world yield board: US FRED DGS2, DE Bundesbank 2y (Bund, not the euro AAA curve), UK BoE 5y par, JP MoF, CA BoC, AU RBA;
//                              no CHF / NZD (server.js _mbGlobalYields, js/marketBoards.js yieldBoard; 4-hour memory cache). Its raw series are
//      /api/global-yields/series (server.js _mbYieldRaw), also read in-process by /api/world-monitor and /api/fx-factors (rates momentum).
//   C  /api/g10-rates          Helix's G10 board from the R2 archive (archive/series fred/DGS2, g10_yields/EA_2Y, UK_5Y, JP_2Y, CA_2Y, AU_2Y; js/helixData.js
//                              G10_SOURCES via js/helixRoutes.js). Helix week reads the same archive keys (js/jarvis/helixWeekCore.js G10_2Y).
//   D  /api/yield-curve        the short leg of the slope board (js/yieldCurveEngine.js, KV yield_curve_v1): a 2y only for the US (FRED GS2, a MONTHLY average);
//                              the other currencies' short leg is a 3-month or call rate, so they are not compared.
//   E  /api/rates-board        the Treasury curve board (js/terminal/ratesBoardCore.js over FRED DGS2): US only, change over 1 / 7 calendar days ("chg5d").
// SHADOW ONLY. Nothing reads this file's output to make a call yet. The maths of A is not changed here: the 5-day change is A's own yieldWeekChange
// (js/yield2y.js: the last observation against the 6th from last, refused when the span is over 12 days), imported, not rewritten.
//
// THE ONE SHAPE, per currency (data.ccys[CCY]): tenor actually held (GBP was the BoE 5-year IUDSNPY until 2026-12-02; the GLC 2y since), latest
// level (%) and its date, 1-day change (bp, against the previous observation), 5-business-day change (bp) and its start date, source (issuer series, url,
// whether the last fetch worked, its error, when it last worked), age of the observation in days and a per-currency stale flag.
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/yield2y.test.mjs.

import { envelope } from './registry.js';
import { yieldWeekChange } from '../yield2y.js';
import * as Q from './quality.js';

/** The quant check on every currency's 2y (js/core/quality.js). fail = withheld (ok false, level and changes null, reason in quality). */
export const QUALITY = [
  { id: 'range', what: 'level inside what a 2-year yield can be', warn: 'outside -1% to 12%', fail: 'outside -5% to 30% (units or parse fault)' },
  { id: 'future', what: 'the newest observation is not dated after today', fail: 'dated in the future' },
  { id: 'dup-dates', what: 'one value per date', warn: 'a date repeated with the same value', fail: 'a date repeated with different values' },
  { id: 'schedule', what: 'the newest observation is as recent as the issuer publishes (daily; RBA F2 about weekly), business days', warn: '2-30 cadences behind', fail: 'over 30 cadences behind (discontinued)' },
  { id: 'jump-1d', what: 'the 1-day change against the series\' own daily changes (robust z)', warn: '6x its typical move or more (never a fail: big days are real)' },
  { id: 'fetch', what: 'the last fetch from the issuer worked', warn: 'it failed: the last good points are held' },
  { id: 'store', what: 'the store itself was rebuilt on schedule (twice per London weekday)', warn: 'a rebuild missed', fail: 'no rebuild in over 30 cadences' },
];
export const Y2_CADENCE_D = { AUD: 5 };   // RBA F2 is published about weekly

export const DATASET = 'yield-2y', VERSION = 'core-y2-1';
export const STORE_KV = 'yield2y_daily_v1';
export const STALE_STORE_H = 30;   // the store is rebuilt once per London weekday from 05:30: older than this it missed a rebuild (Monday morning ~72h is excused below)
export const STALE_OBS_D = 6;      // a daily series whose newest print is more than 6 calendar days old has missed a week (a weekend plus a holiday fits inside)
export const TOL_BP = 3;           // agreement band for levels and changes, bp (Helix fact-check uses 0.03 percentage points for the same yields)
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
/** The tenor each currency's series really is (js/yield2y.js SOURCES). BoE IUDSNPY = nominal 5-year par yield (js/macroCapture.js UK_GILT_CODES says so too). */
export const TENOR = { USD: '2y', EUR: '2y', GBP: '2y', JPY: '2y', CHF: '2y', CAD: '2y', AUD: '2y', NZD: '2y' };
export const TENOR_NOTE = {
  GBP: 'BoE GLC fitted nominal spot curve at 2 years (from 2026-12-03; before that the store held IUDSNPY, the 5-year par yield). The world yield board and the G10 archive still hold the UK 5y.',
  EUR: 'euro-area AAA spot curve (ECB YC SR_2Y), not the German Schatz',
  CHF: 'interpolated to 2 years from individual Confederation bond yields (SNB rendoeid)',
  AUD: 'RBA F2 is published about weekly, so the newest print is often several days old',
};

const DAY = 86400000, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const isoD = t => new Date(t).toISOString().slice(0, 10);
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const bp = (a, b) => (fin(a) && fin(b) ? Math.round((a - b) * 1000) / 10 : null);   // same rounding as yieldWeekChange
const clean = pts => (pts ?? []).filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(String(p.date)) && fin(num(p.value))).map(p => ({ date: p.date, value: num(p.value) })).sort((a, b) => (a.date < b.date ? -1 : 1));
const ageDays = (date, now) => (date ? Math.floor((now - Date.parse(`${date}T00:00:00Z`)) / DAY) : null);

/** One currency's row from a series [{date, value}] (every print up to and including `now`'s date). */
export function rowOf(ccy, pts, now, meta = {}) {
  const s = clean(pts).filter(p => p.date <= isoD(now)), last = s.at(-1) ?? null, prev = s.at(-2) ?? null;
  const w = yieldWeekChange(s, isoD(now + DAY));
  const age = ageDays(last?.date, now);
  return {
    ccy, ok: !!last, tenor: meta.tenor ?? TENOR[ccy] ?? '2y', tenorNote: TENOR_NOTE[ccy] ?? null,
    level: last ? last.value : null, date: last?.date ?? null,
    chg1dBp: last && prev ? bp(last.value, prev.value) : null, prevDate: prev?.date ?? null,
    chg5dBp: w.ok ? w.weekBp : null, from5dDate: w.ok ? w.fromDate : null, chg5dWhy: w.ok ? null : w.why,
    source: { label: meta.source ?? null, url: meta.url ?? null, fetchOk: meta.ok ?? null, error: meta.error ?? null, lastOkAt: meta.lastOkAt ?? null, fetchedAt: meta.fetchedAt ?? null },
    ageD: age, stale: !last || (age != null && age > STALE_OBS_D),
  };
}

/** KV yield2y_daily_v1 payload (or the /api/yield2y body, which carries it) -> the core store. */
export function coreStore(store, now = Date.now()) {
  const ccys = {}, qItems = {};
  for (const c of CCYS) { const v = store?.byCcy?.[c]; ccys[c] = rowOf(c, v?.points, now, v ?? {}); qItems[c] = qualityOf(c, ccys[c], v, now); }
  qItems.store = Q.item([Q.onSchedule('store', { last: store?.generatedAt ?? null, cadenceDays: 0.5, market: true, label: 'y2 store' }, now)]);
  for (const c of CCYS) if (qItems[c]?.status === 'fail') {
    const r = ccys[c];
    ccys[c] = { ...r, ok: false, level: null, chg1dBp: null, chg5dBp: null, withheld: qItems[c].issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') };
  }
  const genMs = Date.parse(String(store?.generatedAt ?? '')), storeAgeH = fin(genMs) ? (now - genMs) / 3600e3 : null;
  const monday = new Date(now).getUTCDay() === 1, storeLimit = monday ? 80 : STALE_STORE_H;
  const held = Object.values(ccys).filter(r => r.ok), missing = Object.values(ccys).filter(r => !r.ok);
  const old = held.filter(r => r.stale).map(r => `${r.ccy} ${r.date} (${r.ageD}d)`);
  const why = [];
  if (storeAgeH == null) why.push('no y2 store held');
  else if (storeAgeH > storeLimit) why.push(`y2 store built ${Math.round(storeAgeH)}h ago (limit ${storeLimit}h)`);
  if (old.length) why.push(`prints older than ${STALE_OBS_D} days: ${old.join(', ')}`);
  const sources = [
    { id: STORE_KV, label: 'y2 store (js/yield2y.js), built once per London weekday', asOf: fin(genMs) ? new Date(genMs).toISOString() : null, ageH: storeAgeH == null ? null : r1(storeAgeH) },
    ...held.map(r => ({ id: `${STORE_KV}:${r.ccy}`, label: r.source.label, asOf: `${r.date}T00:00:00.000Z`, ageH: r.ageD == null ? null : r.ageD * 24 })),
  ];
  const newest = held.map(r => r.date).sort().at(-1) ?? null;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: held.length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: newest ? `${newest}T00:00:00.000Z` : null,
    stale: why.length > 0, staleWhy: why.length ? why.join('; ') : null, sources, data: { ccys },
    notes: ['Built on KV yield2y_daily_v1 (js/yield2y.js; /api/yield2y). Levels in %, changes in bp. 5-day change = the bias engine\'s own yieldWeekChange.',
      'asOf is the newest observation DATE (yields are daily closes; times are not published).',
      TENOR_NOTE.GBP,
      ...missing.map(r => `${r.ccy}: no 2y series held (${r.source.error ?? 'not fetched'}).`)] });
}

/** One currency's checks (rules: QUALITY). v = the store entry (raw points, fetch state). */
export function qualityOf(ccy, row, v, now) {
  if (!row?.ok) return null;
  const raw = (v?.points ?? []).filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(String(p.date)) && fin(num(p.value)));
  const byDate = new Map(); let same = 0; const diff = [];
  for (const p of raw) { const d = String(p.date), x = num(p.value); if (byDate.has(d)) { if (byDate.get(d) === x) same++; else diff.push(d); } else byDate.set(d, x); }
  const s = clean(raw).filter(p => p.date <= isoD(now)), chg = [];
  for (let i = 1; i < s.length - 1; i++) if (s[i].date !== s[i - 1].date) chg.push((s[i].value - s[i - 1].value) * 100);   // past daily changes, bp (the newest left out)
  return Q.item([
    Q.inRange('range', row.level, { soft: [-1, 12], hard: [-5, 30], unit: '%' }),
    row.date > isoD(now) ? Q.res('future', 'fail', `newest observation dated ${row.date}, after today`) : Q.res('future', 'pass'),
    diff.length ? Q.res('dup-dates', 'fail', `dates held twice with different values: ${diff.slice(0, 3).join(', ')}`) : same ? Q.res('dup-dates', 'warn', `${same} date(s) held twice with the same value`) : Q.res('dup-dates', 'pass'),
    Q.onSchedule('schedule', { last: `${row.date}T23:59:00Z`, cadenceDays: Y2_CADENCE_D[ccy] ?? 1, market: true, label: `${ccy} 2y` }, now),
    Q.jump('jump-1d', row.chg1dBp, chg, { warnZ: 6, minObs: 20, unit: 'bp' }),
    v?.ok === false ? Q.res('fetch', 'warn', `the last fetch failed${v.error ? ` (${String(v.error).slice(0, 120)})` : ''}; the last good points are held`) : Q.res('fetch', 'pass'),
  ]);
}

// ── the comparison: every other way the terminal reads the same numbers, against the core ──────────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'y2-route': { label: 'y2 store as served (/api/yield2y week; the bias engine V1 proxy runs the same function with the issue date)', file: 'js/yield2y.js, server.js /api/yield2y + _beGather',
    readers: ['Bias engine V1 policy driver, 2y proxy when futures are missing or stale (server.js _beGather -> js/biasEngine.js fillPolicyFallback)', 'Bias engine V2 2y repricing proxy and pair y2 gap (server.js _bev2Snapshot extra.y2 -> js/biasEngineV2.js y2Reading)', 'Service flags page (/api/yield2y)'] },
  'gy-board': { label: 'World yield board, latest 2y as displayed (/api/global-yields)', file: 'server.js _mbGlobalYields, js/marketBoards.js yieldBoard, js/yieldFeeds.js',
    readers: [], switched: '2026-12-03: every 2y leg is the core store\'s (server.js _mbGlobalYields via js/yield2y.js y2Series; same-issuer history before the store for USD/JPY/CAD/AUD only); readers: Desk Terminal Macro yields panel + map layers, Rates board gap strip, Desk Pack global-yields, desk snapshot, currency card' },
  'gy-series': { label: 'World yield board raw series, same date as the core (/api/global-yields/series)', file: 'server.js _mbYieldRaw',
    readers: [], switched: '2026-12-03: same series as the board (core 2y legs); readers: Chart tab yield-spread overlays, FX factor scorecard rates momentum (+ CHF straight from the store), World monitor 1d/1w/YTD' },
  'g10-archive': { label: 'Helix G10 rates from the R2 archive (/api/g10-rates)', file: 'js/helixData.js, js/helixRoutes.js',
    readers: [], switched: '2026-12-03: /api/g10-rates and Helix week 2y legs from the core store (js/helixData.js core2ySeries; archive history of the same series before it; GBP now a true 2y, CHF added; archive not rewritten); readers: Helix G10 RATES view, podcast US 2y line, fact-check g10_2y, Helix memory, Helix week' },
  'yield-curve': { label: 'Yield curve short leg, US only, FRED GS2 monthly average (/api/yield-curve)', file: 'js/yieldCurveEngine.js',
    readers: ['yield-curve.html', 'World economies page + Economies view', 'Global read (js/globalReadInputs.js)', 'Desk Pack feed yield-curve', 'Desk data-quality critical feed'] },
  'rates-board': { label: 'Treasury rates board, US 2y (/api/rates-board)', file: 'js/terminal/ratesBoardCore.js',
    readers: [], switched: '2026-12-03: the 2y tenor is the core store\'s USD series (FRED DGS2 before the store\'s first point, for the 1y/5y percentiles); reader: Desk Terminal Macro tab Rates & policy board' },
};

/** One check: the core's number against another way's. Levels are compared in bp. */
export function check(ccy, measure, way, core, other, { tol = TOL_BP, note = null, scale = 1 } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r1((o - c) * scale) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol ? 'agree' : 'differ';
  return { ccy, measure, way, core: fin(c) ? (scale === 1 ? r1(c) : Math.round(c * 10000) / 10000) : null, other: fin(o) ? (scale === 1 ? r1(o) : Math.round(o * 10000) / 10000) : null, diff, verdict, note };
}
const LVL = { scale: 100 };   // levels are in %, the diff in bp
const dateNote = (a, b) => (a && b && a !== b ? `different dates: core ${a}, old ${b}` : null);
const joinNotes = (...xs) => xs.filter(Boolean).join('; ') || null;
const at = (pts, date) => clean(pts).find(p => p.date === date) ?? null;

/**
 * Every check for every currency.
 *   core  coreStore(...)    y2  /api/yield2y body    gy  /api/global-yields body    gys  /api/global-yields/series body
 *   g10   /api/g10-rates body    yc  /api/yield-curve body    rb  /api/rates-board body
 * -> { rows: [check], byWay: { way: { agree, differ, missing } }, summary }
 */
export function compare({ core, y2 = null, gy = null, gys = null, g10 = null, yc = null, rb = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  for (const ccy of CCYS) {
    const k = core?.data?.ccys?.[ccy]; if (!k) continue;
    const tn = k.tenor !== '2y' ? `the series is the ${k.tenor}` : null;
    // A as served: /api/yield2y week (London-today cut-off; the core includes today's print, so they differ only when the store holds a print dated today)
    const yw = y2?.week?.[ccy];
    if (y2?.byCcy) {
      push(check(ccy, 'level', 'y2-route', k.level, yw?.ok ? yw.level : y2.byCcy?.[ccy]?.last?.value, { ...LVL, note: joinNotes(tn, dateNote(k.date, yw?.ok ? yw.date : y2.byCcy?.[ccy]?.last?.date)) }));
      push(check(ccy, '5-day change', 'y2-route', k.chg5dBp, yw?.ok ? yw.weekBp : null, { note: yw && !yw.ok ? yw.why : 'the bias engine V1 proxy reads this' }));
    }
    // B: the world yield board as displayed (its own latest print) and the raw series on the core's own date
    const gr = (gy?.rows ?? []).find(r => r?.ccy === ccy);
    if (gr) push(check(ccy, 'level', 'gy-board', k.level, gr.y2, { ...LVL, note: joinNotes(gr.note ?? null, dateNote(k.date, gr.asOf)) }));
    const gs = gys?.series?.[ccy]?.y2;
    if (Array.isArray(gs) && gs.length) {
      const same = k.date ? at(gs, k.date) : null, src = ccy === 'EUR' ? 'Bundesbank 2y Federal securities vs the euro AAA curve' : null;
      push(check(ccy, 'level, same date', 'gy-series', k.level, same?.value, { ...LVL, note: joinNotes(src, same ? null : `the board's series has no print on ${k.date}`) }));
      const upTo = clean(gs).filter(p => !k.date || p.date <= k.date), w = yieldWeekChange(upTo, k.date ? isoD(Date.parse(`${k.date}T00:00:00Z`) + DAY) : null);
      push(check(ccy, '5-day change, same end date', 'gy-series', k.chg5dBp, w.ok ? w.weekBp : null, { note: joinNotes(src, w.ok ? (w.fromDate !== k.from5dDate ? `start date: core ${k.from5dDate}, old ${w.fromDate}` : null) : w.why) }));
    }
    // C: the Helix G10 archive board
    const g = (g10?.rows ?? []).find(r => r?.ccy === ccy);
    if (g?.short) push(check(ccy, 'level', 'g10-archive', k.level, g.short.value, { ...LVL, note: joinNotes(g.short.tenor !== '2y' ? `archive tenor ${g.short.tenor}` : null, dateNote(k.date, g.short.date)) }));
    else if (g) push(check(ccy, 'level', 'g10-archive', k.level, null, { ...LVL, note: g.note ?? 'not captured in the archive' }));
    // D: the yield curve short leg (a 2y only for the US)
    if (ccy === 'USD' && yc?.byCcy?.USD) push(check(ccy, 'level', 'yield-curve', k.level, yc.byCcy.USD.latestShort, { ...LVL, note: joinNotes('FRED GS2 is a monthly average', dateNote(k.date, yc.byCcy.USD.shortDate)) }));
    // E: the Treasury rates board
    const t2 = ccy === 'USD' ? (rb?.tenors ?? []).find(t => t?.k === '2y') : null;
    if (t2) {
      const dn = dateNote(k.date, t2.asOf);
      push(check(ccy, 'level', 'rates-board', k.level, t2.level, { ...LVL, note: dn }));
      push(check(ccy, '1-day change', 'rates-board', k.chg1dBp, t2.chg1d, { note: dn }));
      push(check(ccy, '5-day change', 'rates-board', k.chg5dBp, t2.chg5d, { note: joinNotes('the board\'s "5d" is 7 calendar days back, the core\'s is 5 prints back', dn) }));
    }
  }
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tolBp: TOL_BP, rows, byWay, ways: WAYS,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
