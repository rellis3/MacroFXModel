// js/core/surpriseZ.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: DATA SURPRISE Z.
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal measures "how big was that surprise" (actual minus consensus, standardised) in several ways, on DIFFERENT scales, and different products read
// different ones:
//   A  /api/econ-surprise        THE CORE (this file wraps it). js/econSurprise.js scoreReleases + buildSurpriseIndex + seriesHistory over the surprise store
//                                (KV econ_surprise_v1). z = (raw - the series' MEDIAN surprise) / (1.4826 x MAD), SD fallback when the MAD is 0, over the series'
//                                WHOLE stored history (in-sample, >= 6 prints), polarity applied (+ = stronger economy than expected), high + medium impact only.
//                                Per-currency index = 60-day half-life weighted mean of those z (>= 4 prints, >= 3 in the last 120 days).
//   B  /api/macro-engines-board  js/terminal/macroEnginesCore.js buildMacroBoard: the SAME scoreReleases z per headline print, but the claimant count is flipped
//                                (B treats it as inverted, A does not) and a z whose sign contradicts the beat/miss arrow is DROPPED (null).
//   C  /api/eco-grid             js/terminal/ecoGridCore.js via js/surpriseReader.js surprise(): z = raw / SAMPLE SD of the release's last 60 PRIOR surprises
//                                (point-in-time, not de-meaned), RAW sign (+ = above consensus, not "stronger"), held back when |z| >= 5 and 3x any past one.
//   D  /api/release-surprises    the live surprise reader log (KV release_surprise_log_v1, js/surpriseReader.js readRelease): C's formula, worked out when the
//                                print was read (the store as it was then), high impact only.
//   E  surprise roll-up          js/terminal/surpriseRollup.js surpriseRollup: per currency, the SUM of D's z over the last 24 h, each clipped at +-3, raw sign.
//   F  /api/fx-factors surprise  js/terminal/factorScorecardCore.js surpriseFactor: A's index score as the 'value' (then z'd across the eight; not compared here).
//   G  bias surprise-rule        js/biasForecasters.js releaseZ: US tier-1 only, z = raw / sample SD of ALL prior surprises (not de-meaned), polarity applied.
//   H  /api/release-history      js/releaseHistory.js: A's robust scale, but over the one series with EVERY impact (low-impact rows join the dispersion).
// SHADOW ONLY. Nothing reads this file's output to make a call yet. The maths of A is not changed here; this file only gives it one fixed shape.
//
// THE ONE SHAPE: data.ccys[CCY] = the per-currency index (score in sigma, counts, recency, top movers); data.releases = every print of the last RELEASE_DAYS
// that A's route carries (its last 4 prints per series), with its z on A's documented scale (data.scale). DESCRIPTION, NOT A FORECAST. Evidence Book:
// a bigger surprise widens the home currency's next 30 minutes (surprise-size-pooled-fx, gold surprise-size-pooled-us-risk: VALIDATED at 30 min only);
// 2 h CONTEXT, the rest of the session NULL, within-session by family UNDERPOWERED (surprise-size); never a direction.
//
// Pure: no fetch, no clock (now is passed in). Tested in js/core/surpriseZ.test.mjs.

import { envelope } from './registry.js';
import { polarityFor, COUNTRY_TO_CCY, parseCalNumber } from '../econSurprise.js';
import * as Q from './quality.js';

/** The quant check on every print and every currency (js/core/quality.js). A failed print is withheld (z and zPit null, reason in quality);
 *  the currency index is built upstream (js/econSurprise.js), so a currency whose window holds a failed print is flagged, not recomputed. */
export const QUALITY = [
  { id: 'future', what: 'the print is not dated after now', fail: 'dated in the future (a time-zone fault: the early copies of 2025-08 on were this)' },
  { id: 'dup', what: 'one print per series and minute', fail: 'the same print twice (double-counted in the index)' },
  { id: 'units', what: 'actual and consensus in the same units', fail: 'one is a % and the other is not, or they differ by over 1000x with the same sign (K/M/B lost in parsing)' },
  { id: 'size', what: 'the z against the series\' own surprises', warn: '10 sigma or more (possible, as April 2020 was: check the units)' },
  { id: 'schedule', what: 'each currency has a new print as often as its calendar prints (every few business days)', warn: 'a lagging feed', fail: 'no print in over 30 cadences' },
  { id: 'index', what: 'the currency index is built only from prints that passed', warn: 'a print inside the window failed a check' },
];

export const DATASET = 'surprise-z', VERSION = 'core-sz-1';
export const STALE_H = 72;          // G10 releases print every weekday; the store refreshes hourly. No new print for 72h (a weekend is ~58h) = the feed stopped.
export const RELEASE_DAYS = 120;    // the per-print list: the index's own recency window (econSurprise DEFAULTS.recencyDays)
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const SCALE = {
  raw: 'actual - consensus, in the release\'s own units (K/M/B applied)',
  z: '(raw - the series\' median surprise) / (1.4826 x median absolute deviation); the sample SD (around the mean) only when the MAD is 0',
  history: 'the series\' whole stored history (in-sample, back to ~2015), at least 6 prints with a consensus; high and medium impact rows only',
  sign: 'polarity applied: + = stronger economy than expected (unemployment, claims, inventories, trade deficit inverted; anything else assumed higher = stronger)',
  index: 'per currency: weighted mean of z, weight 0.5^(age days / 60); null with < 4 prints or < 3 in the last 120 days',
  zPit: 'point in time (2026-12-03): the same robust scale and polarity as z, measured only against the series’ EARLIER prints (at least 6); fixed once printed, safe for back-tests',
};

const DAY = 864e5, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const ccyOfCountry = c => COUNTRY_TO_CCY[String(c ?? '').toUpperCase()] ?? null;
const lc = s => String(s ?? '').trim().toLowerCase();
/** A print's identity across ways: country | event (lower case) | minute. */
export const printKey = (country, event, ms) => `${String(country ?? '').toUpperCase()}|${lc(event)}|${Math.round(Number(ms) / 60_000)}`;
const timeMs = t => { const m = Date.parse(String(t ?? '').replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(t ?? '')) ? '' : 'Z')); return fin(m) ? m : null; };
const isoOf = t => { const m = t ? timeMs(t) : null; return m == null ? null : new Date(m).toISOString(); };   // store times are UTC 'YYYY-MM-DD HH:MM:SS'

/** /api/econ-surprise body (byCcy, series, health, generatedAt) -> the core store. */
export function coreStore(es, now = Date.now()) {
  const ccys = {};
  for (const ccy of CCYS) {
    const x = es?.byCcy?.[ccy];
    ccys[ccy] = x ? {
      ccy, score: fin(num(x.score)) ? num(x.score) : null, n: x.n ?? 0, nRecent: x.nRecent ?? 0, nSeries: x.nSeries ?? 0,
      status: fin(num(x.score)) ? 'scored' : x.staleOnly ? 'stale-only' : 'collecting',
      lastPrint: isoOf(x.lastAsOf),
      assumedPolarity: x.assumedPolarity ?? null,
      top: (x.top ?? []).map(t => ({ event: t.event, at: isoOf(t.time), z: r2(num(t.z)), actual: t.actual ?? null, estimate: t.estimate ?? null, polarity: t.polarity ?? null })),
    } : { ccy, score: null, n: 0, nRecent: 0, nSeries: 0, status: 'none', lastPrint: null, assumedPolarity: null, top: [] };
  }
  // every print of the last RELEASE_DAYS on the route (its last 4 per series), newest first
  const releases = [], from = now - RELEASE_DAYS * DAY;
  for (const [key, rows] of Object.entries(es?.series ?? {})) {
    const i = key.indexOf('|'), country = key.slice(0, i), ccy = ccyOfCountry(country);
    if (!ccy) continue;
    for (const p of rows ?? []) {
      if (!fin(p?.ms) || p.ms < from || p.ms > now) continue;
      const pol = polarityFor(key.slice(i + 1));
      releases.push({ key: printKey(country, key.slice(i + 1), p.ms), series: key, ccy, country, event: key.slice(i + 1), at: new Date(p.ms).toISOString(), ms: p.ms,
        actual: p.actual ?? null, estimate: p.estimate ?? null, beat: p.beat ?? null, z: fin(num(p.z)) ? num(p.z) : null, zPit: fin(num(p.zPit)) ? num(p.zPit) : null, zPitN: p.zPitN ?? null, polarity: pol.matched ? 'known' : 'assumed', sign: pol.sign });
    }
  }
  releases.sort((a, b) => b.ms - a.ms);
  // the quant check: every print, then every currency
  const qItems = {}, seen = new Map();
  for (const r of releases) seen.set(r.key, (seen.get(r.key) ?? 0) + 1);
  const failedBy = {};
  for (const r of releases) {
    const qi = printQuality(r, seen.get(r.key) > 1, now); qItems[r.key] = qi;
    if (qi.status === 'fail') { r.z = null; r.zPit = null; r.withheld = qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; '); (failedBy[r.ccy] ??= []).push(`${r.country} ${r.event} ${r.at.slice(0, 10)}`); }
  }
  for (const ccy of CCYS) {
    const last = ccys[ccy].lastPrint;
    qItems[ccy] = Q.item([
      last ? Q.onSchedule('schedule', { last, cadenceDays: 3, market: true, label: `${ccy} prints` }, now) : null,
      Q.rule('index', !failedBy[ccy], 'warn', `the index window holds a print that failed: ${(failedBy[ccy] ?? []).slice(0, 3).join(', ')}`),
    ]);
  }
  const latest = es?.health?.latestPrintAt ?? null, latestMs = Date.parse(String(latest ?? '')), ageH = fin(latestMs) ? Math.round((now - latestMs) / 36e5 * 10) / 10 : null;
  const stale = !fin(latestMs) || ageH > STALE_H;
  const staleOnly = CCYS.filter(c => ccys[c].status === 'stale-only' || ccys[c].status === 'collecting');
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!es?.ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: fin(latestMs) ? new Date(latestMs).toISOString() : null,
    stale: !!es?.ok && stale, staleWhy: stale ? (fin(latestMs) ? `no new print for ${Math.round(ageH)}h (allowed ${STALE_H}h)` : 'the store reports no live print') : null,
    sources: [{ id: 'econ_surprise_v1', label: `the surprise store (${es?.storedReleases ?? '?'} releases; ${es?.health?.source ?? 'ForexFactory + Nasdaq consensus, FRED actuals'})`, asOf: fin(latestMs) ? new Date(latestMs).toISOString() : null, ageH }],
    data: { ccys, releases, scale: SCALE, scored: es?.scoredCount ?? null, series: es?.seriesCount ?? null, halfLifeDays: es?.halfLifeDays ?? null },
    notes: ['Built on /api/econ-surprise (js/econSurprise.js). DESCRIPTION, NOT A FORECAST: a bigger surprise widens the next 30 minutes in the home currency and gold (surprise-size-pooled-fx, validated); by 2 hours only a few percent (context) and over the session nothing (null; surprise-size underpowered). Never a direction.',
      'z is in-sample: a series\' dispersion includes prints after the one being scored, so an old print\'s z can shift as history grows.',
      ...(staleOnly.length ? [`No index for ${staleOnly.join(', ')} (too few recent prints).`] : [])] });
}

/** The z a calendar row may print beside its surprise. The index scales a print against the series' usual miss, so a print a little below consensus can score a small
 *  plus (Canadian house prices, 22 Dec 2026: -0.1pp, z +0.45). Next to the plain surprise that reads as a wrong sign, so it is not printed there; the index keeps it. */
export function shownZ(z, surprise, event) {
  if (!fin(z) || !fin(surprise)) return fin(z) ? z : null;
  if (surprise === 0) return 0;
  return z !== 0 && Math.sign(z) !== Math.sign(surprise) * polarityFor(event).sign ? null : z;
}

const hasPct = v => /%/.test(String(v ?? ''));
/** One print's checks (rules: QUALITY). */
export function printQuality(r, repeated, now) {
  const a = parseCalNumber(r.actual), e = parseCalNumber(r.estimate);
  let units = null;
  if (r.actual != null && r.estimate != null && String(r.actual).trim() && String(r.estimate).trim()) {
    if (hasPct(r.actual) !== hasPct(r.estimate)) units = Q.res('units', 'fail', `actual ${r.actual} and consensus ${r.estimate}: one is a percentage, the other is not`);
    else if (fin(a) && fin(e) && a !== 0 && e !== 0 && Math.sign(a) === Math.sign(e) && (Math.abs(a / e) > 1000 || Math.abs(e / a) > 1000)) units = Q.res('units', 'fail', `actual ${r.actual} and consensus ${r.estimate} differ by over 1000x: a lost K/M/B`);
    else units = Q.res('units', 'pass');
  }
  const zMax = Math.max(...[r.z, r.zPit].filter(fin).map(Math.abs), -Infinity);
  return Q.item([
    Q.notFuture('future', r.ms, now),
    Q.rule('dup', !repeated, 'fail', 'the same print is held twice'),
    units,
    fin(zMax) ? Q.inRange('size', zMax, { soft: [0, 10], unit: ' sigma' }) : null,
  ]);
}
