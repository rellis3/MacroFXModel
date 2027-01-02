// js/core/yield2y.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: 2-YEAR GOVERNMENT YIELDS.
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal reads each currency's 2-year yield in several different ways, from different sources, on different clocks:
//   A  /api/yield2y            the y2 store: all eight currencies from each issuer's official daily series, KV yield2y_daily_v1, built at 05:30, 18:30
//                              and 23:40 London (js/yield2y.js BUILD_SLOTS, buildYield2yPayload; server.js _y2Build/_y2Ensure/_y2Tick). Read by the bias engine V1 policy proxy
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
// core-y2-2 (2026-12-22, owner: "a quality site we can build from and trust the data behind"):
//   - HONEST STALENESS. A currency whose newest OFFICIAL print is more than FRESH_MAX_BD = 2 business days old FAILS the new `fresh` check and is
//     withheld (ok false, level and changes null, `withheld` names the source). Before this CHF sat 16 sessions behind as a warn and AUD showed a
//     level four sessions old. Two is the most a next-day publisher shows on a normal day (Friday's print on a Tuesday morning, before the noon
//     file). Weekends are skipped; there is no holiday calendar, so a holiday can withhold a print that is in truth the newest (the safe side).
//   - ESTIMATED DAYS. Where the store holds a same-day proxy series (js/yield2y.js PROXIES: the Bundesbank 2y Bund point for EUR), the row carries
//     `estimate`: the official series' unpublished days, estimated from the proxy's day-on-day CHANGE with the swing book's own nowcastY2
//     (js/core/swingBook.js, imported, not rewritten, so this number and the one the book reads are the same). Every estimated point has
//     estimated: true and its source. `level`, `date` and the changes stay the OFFICIAL print: no reader's number changes meaning.
//     `newest` = { date, estimated } is the newest point the swing book's stale gate sees for that currency.
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/yield2y.test.mjs.

import { envelope } from './registry.js';
import { yieldWeekChange, proxyBars } from '../yield2y.js';
import { nowcastY2, businessDaysOld } from './swingBook.js';   // the frozen estimate and the business-day count the book's stale gate uses: one definition
import * as Q from './quality.js';

/** The quant check on every currency's 2y (js/core/quality.js). fail = withheld (ok false, level and changes null, reason in quality). */
export const QUALITY = [
  { id: 'range', what: 'level inside what a 2-year yield can be', warn: 'outside -1% to 12%', fail: 'outside -5% to 30% (units or parse fault)' },
  { id: 'future', what: 'the newest observation is not dated after today', fail: 'dated in the future' },
  { id: 'dup-dates', what: 'one value per date', warn: 'a date repeated with the same value', fail: 'a date repeated with different values' },
  { id: 'schedule', what: 'the newest observation is as recent as the issuer publishes (daily; RBA F2 about weekly), business days', warn: '2-30 cadences behind', fail: 'over 30 cadences behind (discontinued)' },
  { id: 'fresh', what: 'the newest official print is no more than 2 business days old (weekends skipped, no holiday calendar)', fail: 'older: withheld, with the source that has not published named' },
  { id: 'jump-1d', what: 'the 1-day change against the series\' own daily changes (robust z)', warn: '6x its typical move or more (never a fail: big days are real)' },
  { id: 'fetch', what: 'the last fetch from the issuer worked', warn: 'it failed: the last good points are held' },
  { id: 'store', what: 'the store itself was rebuilt on schedule (05:30, 18:30, 21:40 and 23:40 London)', warn: 'a rebuild missed', fail: 'no rebuild in over 30 cadences' },
];
export const Y2_CADENCE_D = { AUD: 5 };   // RBA F2 is published about weekly

export const DATASET = 'yield-2y', VERSION = 'core-y2-2';
export const FRESH_MAX_BD = 2;     // a newest official print older than this many business days fails `fresh` and the currency is withheld
export const STORE_KV = 'yield2y_daily_v1';
/** Layer 0 -> core: the one read of the 2-year store, exactly as server.js _y2Read did it (JSON, no unwrap; any KV or JSON error is null). */
export async function readStore(kv) { try { const raw = await kv.get(STORE_KV); return raw ? JSON.parse(raw) : null; } catch { return null; } }
export const STALE_STORE_H = 30;   // the store is rebuilt at 05:30, 18:30, 21:40 and 23:40 London: older than this it missed a day of rebuilds (Monday morning is excused below)
export const STALE_OBS_D = 6;      // a daily series whose newest print is more than 6 calendar days old has missed a week (a weekend plus a holiday fits inside)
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

const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r4 = v => (fin(v) ? Math.round(v * 10000) / 10000 : null);
/**
 * The official series' unpublished days, estimated from the store's same-day proxy series (the store entry's `proxy`: js/yield2y.js PROXIES).
 * The swing book's own nowcastY2 does the work: the official daily change is fitted on the proxy's daily change over the overlap (no intercept;
 * needs R2 >= 0.2 on 60+ days) and the fitted change is added to the last official level for each proxy day after it (at most 5). The proxy is
 * never used as a level. null = no proxy held for this currency. { estimated: false, why } = a proxy is held but there is nothing to estimate
 * (the official series is as new as the proxy) or the fit failed. Otherwise { estimated: true, date, level, fromDate, fromLevel, chgBp, points:
 * [{ date, value, estimated: true, source }], source, series, slope, r2, n, note }.
 */
export function estimateOf(ccy, pts, proxy, now) {
  const px = clean(proxy?.points).filter(p => p.date <= isoD(now)); if (!px.length) return null;
  const n = nowcastY2(clean(pts), proxyBars(px), isoD(now + DAY));
  const base = { source: proxy.source ?? null, series: proxy.series ?? null, url: proxy.url ?? null, proxyDate: px.at(-1).date, fetchOk: proxy.ok ?? null, error: proxy.error ?? null,
    slope: fin(n.beta) ? r3(-n.beta / 100) : null, r2: n.r2, n: n.n };   // slope: official bp per proxy bp (the fit runs on c = exp(-yield / 100))
  if (!n.est.length) return { ...base, estimated: false, points: [], why: n.why ?? `the official series is as new as the proxy (${px.at(-1).date}): nothing to estimate` };
  const off = n.points.filter(p => !p.est).at(-1), points = n.est.map(p => ({ date: p.date, value: r4(p.value), estimated: true, source: proxy.source ?? null })), last = points.at(-1);
  return { ...base, estimated: true, date: last.date, level: last.value, fromDate: off.date, fromLevel: off.value, chgBp: bp(last.value, off.value), points, why: null,
    note: `2y for ${ccy} estimated from ${proxy.source ?? 'a proxy series'} change on ${points.map(p => p.date).join(', ')}: ${last.value}% (official ${off.value}% on ${off.date}; official change = ${base.slope} x proxy change, R2 ${n.r2} on ${n.n} days)` };
}

/** One currency's row from a series [{date, value}] (every print up to and including `now`'s date). */
export function rowOf(ccy, pts, now, meta = {}) {
  const s = clean(pts).filter(p => p.date <= isoD(now)), last = s.at(-1) ?? null, prev = s.at(-2) ?? null;
  const w = yieldWeekChange(s, isoD(now + DAY));
  const age = ageDays(last?.date, now), estimate = last ? estimateOf(ccy, s, meta.proxy, now) : null;
  return {
    estimate, newest: last ? { date: estimate?.estimated ? estimate.date : last.date, estimated: !!estimate?.estimated } : null,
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
  const held = Object.values(ccys).filter(r => r.ok), missing = Object.values(ccys).filter(r => !r.ok), withheld = missing.filter(r => r.withheld);
  const old = held.filter(r => r.stale).map(r => `${r.ccy} ${r.date} (${r.ageD}d)`), est = Object.values(ccys).filter(r => r.estimate?.estimated);
  const why = [];
  if (storeAgeH == null) why.push('no y2 store held');
  else if (storeAgeH > storeLimit) why.push(`y2 store built ${Math.round(storeAgeH)}h ago (limit ${storeLimit}h)`);
  if (old.length) why.push(`prints older than ${STALE_OBS_D} days: ${old.join(', ')}`);
  if (withheld.length) why.push(`withheld: ${withheld.map(r => `${r.ccy} ${r.date} (${r.ageD}d)`).join(', ')}`);
  const sources = [
    { id: STORE_KV, label: 'y2 store (js/yield2y.js), built 05:30, 18:30, 21:40 and 23:40 London', asOf: fin(genMs) ? new Date(genMs).toISOString() : null, ageH: storeAgeH == null ? null : r1(storeAgeH) },
    ...held.map(r => ({ id: `${STORE_KV}:${r.ccy}`, label: r.source.label, asOf: `${r.date}T00:00:00.000Z`, ageH: r.ageD == null ? null : r.ageD * 24 })),
    ...est.map(r => ({ id: `${STORE_KV}:${r.ccy}:proxy`, label: `${r.estimate.source} (change-based estimate of ${r.ccy} only, never a level)`, asOf: `${r.estimate.proxyDate}T00:00:00.000Z`, ageH: ageDays(r.estimate.proxyDate, now) * 24 })),
  ];
  const newest = held.map(r => r.date).sort().at(-1) ?? null;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: held.length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: newest ? `${newest}T00:00:00.000Z` : null,
    stale: why.length > 0, staleWhy: why.length ? why.join('; ') : null, sources, data: { ccys },
    notes: ['Built on KV yield2y_daily_v1 (js/yield2y.js; /api/yield2y). Levels in %, changes in bp. 5-day change = the bias engine\'s own yieldWeekChange.',
      'asOf is the newest observation DATE (yields are daily closes; times are not published).',
      TENOR_NOTE.GBP,
      'level, date and the changes are always the official print. estimate (where a same-day proxy is held) is the unpublished day, estimated from the proxy\'s change, flagged estimated: true with its source; newest says which the swing book\'s stale gate reads.',
      ...est.map(r => `${r.estimate.note}.`),
      ...missing.map(r => (r.withheld ? `${r.ccy}: withheld (${r.withheld}).` : `${r.ccy}: no 2y series held (${r.source.error ?? 'not fetched'}).`))] });
}

/** `fresh`: the newest official print against FRESH_MAX_BD business days (the count the swing book's stale gate uses); a fail names the source. */
function freshCheck(ccy, row, v, now) {
  const bd = businessDaysOld(row.date, isoD(now));
  if (bd == null || bd <= FRESH_MAX_BD) return Q.res('fresh', 'pass');
  return Q.res('fresh', 'fail', `${ccy} 2y: the newest official print (${row.date}) is ${bd} business days old, limit ${FRESH_MAX_BD}: ${v?.source ?? row.source?.label ?? 'the source'} has published nothing newer${v?.ok === false ? `, and the last fetch failed (${String(v.error ?? 'no reason held').slice(0, 100)})` : ''}`);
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
    freshCheck(ccy, row, v, now),
    Q.jump('jump-1d', row.chg1dBp, chg, { warnZ: 6, minObs: 20, unit: 'bp' }),
    v?.ok === false ? Q.res('fetch', 'warn', `the last fetch failed${v.error ? ` (${String(v.error).slice(0, 120)})` : ''}; the last good points are held`) : Q.res('fetch', 'pass'),
  ]);
}

const at = (pts, date) => clean(pts).find(p => p.date === date) ?? null;
