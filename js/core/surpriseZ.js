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
// that A's route carries (its last 4 prints per series), with its z on A's documented scale (data.scale). DESCRIPTION, NOT A FORECAST: the evidence book
// validates surprise SIZE for the session range (surprise-size), not direction.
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
export const TOL_Z = 0.25;          // agreement band for one print's z (a quarter of a typical surprise)
export const TOL_INDEX = 0.05;      // agreement band for a per-currency index (same maths, so only rounding and cache age)
export const Z_CLIP = 3;            // the roll-up's clip (js/terminal/surpriseRollup.js Z_CLIP)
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
    notes: ['Built on /api/econ-surprise (js/econSurprise.js). DESCRIPTION, NOT A FORECAST: surprise size is validated for the session range, not direction.',
      'z is in-sample: a series\' dispersion includes prints after the one being scored, so an old print\'s z can shift as history grows.',
      ...(staleOnly.length ? [`No index for ${staleOnly.join(', ')} (too few recent prints).`] : [])] });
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

// ── the comparison: every other way the terminal computes the same numbers, against the core ──────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'macro-board': { label: 'Macro engines board headline cells (/api/macro-engines-board)', file: 'js/terminal/macroEnginesCore.js',
    readers: ['Desk Terminal Macro tab, Economy board (js/terminal/macroEngines.js ttMacroBoardHtml)', 'Currency card macro strip + scorecard drawer (ccyMacro.stripHtml / scorecardHtml)', 'Jarvis SURPRISE hologram (js/terminal/jarvisViewSurprise.js + surpriseHoloCore.js)', 'Desk snapshot'] },
  'eco-grid': { label: 'Calendar grid z (/api/eco-grid, surpriseReader.surprise)', file: 'js/terminal/ecoGridCore.js',
    readers: ['Desk Terminal Calendar tab grid (js/terminal/ecoGridView.js)', '/api/event-moves (eventMovesCore)', '/api/moved-why cause weights (movedWhyCore)', 'Desk snapshot'] },
  'live-reader': { label: 'Live surprise reader log (/api/release-surprises, KV release_surprise_log_v1)', file: 'js/surpriseReader.js',
    // 2026-12-03: its history read (server.js _lsrStore) is now the deduped store read (_readSurpriseStore), so a release's past prints are no longer
    // double-counted in its z. The z itself is still this way's own scale (raw / SD of prior surprises, raw sign, at read time).
    readers: ['Telegram live surprise messages (tgMaster.surpriseReader)', 'Calendar tab "Live surprises" card', 'release reactions (/api/release-reactions) -> Helix week z', 'live layer reactions (_mlReactions)', 'Desk Pack release-surprises'] },
  'rollup': { label: 'Surprise roll-up, 24h summed z per currency (surpriseRollup)', file: 'js/terminal/surpriseRollup.js',
    readers: ['Calendar tab "Live surprises" strip (ttSurpriseStripHtml)', 'Pair tab surprise card (pairStripHtml)'] },
  // SWITCHED 2026-12-03: server.js _fxFactorsBuild reads the index off _coreSzStore (data.ccys), no longer rebuilds it; the compare keeps checking it.
  'fx-factors': { label: 'FX factor scorecard, data surprise column (/api/fx-factors): reads the core index since 2026-12-03', file: 'js/terminal/factorScorecardCore.js (input from server.js _coreSzStore)',
    readers: ['Currencies tab factor scorecard', 'factor composite'] },
  'bias-releasez': { label: 'Bias surprise-rule releaseZ (US tier-1)', file: 'js/biasForecasters.js',
    readers: ['Bias snapshot forecaster surprise-rule (07:00 London)'] },
  'rel-history': { label: 'Release history drawer z (/api/release-history)', file: 'js/releaseHistory.js',
    readers: ['Calendar drill "past prints" drawer', 'Helix week / Helix podcast actuals and z fallback'] },
};

/** One check: the core's number against another way's. */
export function check(ccy, measure, way, core, other, { tol = TOL_Z, note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r2(o - c) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol + 1e-9 ? 'agree' : 'differ';
  return { ccy, measure, way, core: r2(c), other: r2(o), diff, verdict, note };
}

/**
 * Every check.
 *   core   coreStore(...)                  board  /api/macro-engines-board body      grid  /api/eco-grid body       live  /api/release-surprises body
 *   fxf    /api/fx-factors body            biasZ  [{country, event, ms, z}] from biasForecasters.releaseZ over the store (in-process)
 *   relHist [/api/release-history bodies]  now    ms (the roll-up window ends here)
 */
export function compare({ core, board = null, grid = null, live = null, fxf = null, biasZ = null, relHist = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  const rel = core?.data?.releases ?? [], byKey = new Map(rel.map(r => [r.key, r]));
  // B and the macro board name a print by currency + event + ms (no country): EUR is the euro-area print there
  const byCcyEv = new Map(); for (const r of rel) { const k = `${r.ccy}|${r.event}|${Math.round(r.ms / 60_000)}`; if (!byCcyEv.has(k) || ['EU', 'EZ', 'EA'].includes(r.country)) byCcyEv.set(k, r); }
  const label = r => `${r.country} ${r.event} ${r.at.slice(0, 10)}`;

  // B: the macro board's headline cells (same z, two rule changes)
  for (const ccy of CCYS) for (const cell of Object.values(board?.cells?.[ccy] ?? {})) {
    if (!cell?.event) continue;
    for (const p of cell.prints ?? []) {
      const k = byCcyEv.get(`${ccy}|${lc(cell.event)}|${Math.round(p.ms / 60_000)}`); if (!k) continue;   // older than RELEASE_DAYS or past the route's last 4
      const claimant = /claimant count/i.test(cell.event);
      const note = claimant ? 'the board flips the claimant count (more = weaker); the core\'s polarity table does not'
        : p.z == null && k.z != null ? 'the board drops a z when the print is in line or the z\'s sign contradicts the beat/miss arrow (the core measures from the series\' median surprise)' : null;
      push(check(ccy, `print z: ${label(k)}`, 'macro-board', k.z, p.z, { note }));
    }
  }
  // C: the eco grid (raw sign, SD of the last 60 prior surprises): turned to the core's polarity so the sign is like for like; the scale still differs
  for (const g of grid?.rows ?? []) {
    if (g?.status !== 'released' || g.held) continue;
    const k = byKey.get(printKey(g.country, g.event, g.ms)); if (!k || !CCYS.includes(k.ccy)) continue;
    push(check(k.ccy, `print z: ${label(k)}`, 'eco-grid', k.z, fin(num(g.z)) ? num(g.z) * k.sign : null,
      { note: `different scale by design: raw / SD of the last ${g.zN ?? '60'} prior surprises (point-in-time, not de-meaned) vs the core's median/MAD over all history${k.z == null && g.z != null ? '; the core needs high/medium impact' : ''}` }));
  }
  // D: the live reader's log (C's formula, at read time)
  for (const l of live?.log ?? []) {
    if (l?.rejected || !l?.surprise?.ok) continue;
    const k = byKey.get(printKey(l.country, l.event, l.ms)); if (!k || !CCYS.includes(k.ccy)) continue;
    push(check(k.ccy, `print z: ${label(k)}`, 'live-reader', k.z, fin(num(l.surprise.z)) ? num(l.surprise.z) * k.sign : null,
      { note: `different scale by design: raw / SD of ${l.surprise.n ?? '?'} prior surprises when read (${String(l.seenAt ?? '').slice(0, 16)}), turned to the core's polarity` }));
  }
  // E: the roll-up (24h sum of D's z clipped at +-3, RAW sign) against the core's z of the same prints, turned back to raw sign and clipped the same way
  if (live?.log) {
    const from = now - 24 * 3600e3, by = {};
    for (const l of live.log) {
      const ms = Number(l?.ms); if (!fin(ms) || ms < from || ms > now || l.rejected || !l?.surprise?.ok || !fin(num(l.surprise.z)) || !CCYS.includes(l.ccy)) continue;
      const k = byKey.get(printKey(l.country, l.event, ms)), b = (by[l.ccy] ??= { old: 0, core: 0, n: 0, miss: 0 });
      b.old += Math.max(-Z_CLIP, Math.min(Z_CLIP, num(l.surprise.z))); b.n++;
      if (k?.z != null) b.core += Math.max(-Z_CLIP, Math.min(Z_CLIP, k.z * k.sign)); else b.miss++;
    }
    for (const [ccy, b] of Object.entries(by)) push(check(ccy, 'last 24h summed z (raw sign, clipped +-3)', 'rollup', b.core, b.old,
      { tol: TOL_Z * Math.max(1, b.n), note: `${b.n} print(s)${b.miss ? `, ${b.miss} with no core z` : ''}; core z turned back to raw sign to match the strip` }));
  }
  // F: the factor scorecard's surprise value is A's index score (should agree exactly; only cache age differs)
  for (const r of fxf?.rows ?? []) {
    if (!CCYS.includes(r?.ccy)) continue;
    push(check(r.ccy, 'currency index (sigma)', 'fx-factors', core?.data?.ccys?.[r.ccy]?.score, r.factors?.surprise?.value, { tol: TOL_INDEX, note: 'the same index; fx-factors is cached 15 minutes' }));
  }
  // G: the bias surprise-rule's z (US, all prior prints, SD, polarity applied)
  for (const b of biasZ ?? []) {
    const k = byKey.get(printKey(b.country, b.event, b.ms)); if (!k) continue;
    push(check(k.ccy, `print z: ${label(k)}`, 'bias-releasez', k.z, b.z, { note: 'different scale by design: raw / SD of every prior surprise (point-in-time, not de-meaned)' }));
  }
  // H: the release-history drawer (A's scale over the one series, every impact)
  for (const h of relHist ?? []) {
    if (!h?.found) continue;
    for (const p of h.rows ?? []) {
      const k = byKey.get(printKey(h.country, h.event, p.ms)); if (!k) continue;
      push(check(k.ccy, `print z: ${label(k)}`, 'rel-history', k.z, p.z, { note: 'same robust scale over this series alone, every impact (low-impact rows join the dispersion)' }));
    }
  }
  // context (not a check): the core's point-in-time z against the two point-in-time ways, so a switch can be judged on the same footing
  const pitCtx = (pairs) => {
    const ok = pairs.filter(([a, b]) => fin(a) && fin(b));
    if (!ok.length) return { n: 0 };
    const d = ok.map(([a, b]) => Math.abs(a - b)).sort((x, y) => x - y), sizeOf = z => (Math.abs(z) >= 2 ? 3 : Math.abs(z) >= 1 ? 2 : Math.abs(z) >= 0.5 ? 1 : 0);
    return { n: ok.length, signAgree: ok.filter(([a, b]) => Math.sign(a) === Math.sign(b) || (Math.abs(a) < 0.05 && Math.abs(b) < 0.05)).length,
      sizeAgree: ok.filter(([a, b]) => sizeOf(a) === sizeOf(b)).length, medAbsDiff: r2(d[Math.floor(d.length / 2)]), within: ok.filter(([a, b]) => Math.abs(a - b) <= TOL_Z + 1e-9).length };
  };
  const pitGrid = [], pitLive = [];
  for (const g of grid?.rows ?? []) { if (g?.status !== 'released' || g.held) continue; const k = byKey.get(printKey(g.country, g.event, g.ms)); if (k && CCYS.includes(k.ccy)) pitGrid.push([k.zPit, fin(num(g.z)) ? num(g.z) * k.sign : null]); }
  for (const l of live?.log ?? []) { if (l?.rejected || !l?.surprise?.ok) continue; const k = byKey.get(printKey(l.country, l.event, l.ms)); if (k && CCYS.includes(k.ccy)) pitLive.push([k.zPit, fin(num(l.surprise.z)) ? num(l.surprise.z) * k.sign : null]); }
  const context = { pointInTime: { 'eco-grid': pitCtx(pitGrid), 'live-reader': pitCtx(pitLive), note: 'core zPit (robust, earlier prints only) vs each way’s z turned to the core polarity; size = the reader’s buckets 0.5/1/2' } };
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tolZ: TOL_Z, tolIndex: TOL_INDEX, rows, byWay, ways: WAYS, context,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
