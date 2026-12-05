/**
 * Econ Surprise Core — Tier-1 brick: a real economic-surprise index per currency.
 *
 * Why this exists. today.html's "Growth surprise by currency" bars did not measure
 * surprise. They plotted `ismEngine`'s `activity` score — a composite LEVEL
 * (industrial production plus regional Fed surveys for USD; an OECD
 * business-confidence proxy for the other seven, which that engine's own header is
 * explicit is not official PMI). A surprise is the distance between a release and
 * what was expected, and the two routinely point opposite ways for months: an economy
 * can be objectively weak and still beating a weaker consensus, which is the state FX
 * actually trades on.
 *
 * `/api/surprise` was supposed to carry the real thing and never could — it calls
 * Finnhub's `/calendar/economic`, a PREMIUM endpoint that 403s on a free or standard
 * key, and the handler swallows the failure and returns `[]`. Not broken loudly;
 * empty quietly. Meanwhile js/econCalendar.js already normalises every ForexFactory
 * row to { country, event, impact, time, ms, estimate, prev, actual } — every
 * ingredient, already flowing, already free.
 *
 * Construction (the standard economic-surprise-index shape):
 *   1. surprise_raw = actual − consensus, per release, in the release's own units.
 *   2. Standardise by THAT SERIES' own historical surprise dispersion, so a payrolls
 *      miss of 40k and a CPI miss of 0.1pp are comparable.
 *   3. Exponentially decay by age (default 60-day half-life) and average per
 *      currency, so the index fades as a surprise gets priced rather than dropping
 *      off a cliff at an arbitrary window edge.
 *
 * Honesty rules baked in, not bolted on:
 *   • A series with fewer than MIN_SERIES_OBS historical surprises has no usable
 *     dispersion, so it is EXCLUDED rather than standardised against a guess.
 *   • A currency below MIN_CCY_OBS scored releases reports `null`, with `n`, so the
 *     page can say "still collecting" instead of drawing a confident bar off two
 *     data points.
 *   • Direction is NOT inferred. Higher-is-stronger is true for growth and payrolls
 *     and false for unemployment and jobless claims, so the sign convention is an
 *     explicit table (INVERTED_HINTS) and anything unmatched is scored on its raw
 *     sign with `polarity: 'assumed'` reported alongside.
 *
 * Pure — no fetch, no KV, no globals. The server owns the store and the schedule.
 * Tested on synthetic releases in js/econSurprise.test.mjs (no network).
 */

export const DEFAULTS = {
  halfLifeDays: 60,      // a surprise is worth half as much after two months
  // Deep, because the store serves TWO consumers with opposite needs. The surprise
  // INDEX only cares about recent releases (the half-life makes anything older
  // weightless anyway), but the event-day study wants every occurrence it can get —
  // "how much does this pair move on CPI" is a question about sample size, not
  // recency. A 240-day cap silently threw away the history that question needs.
  maxAgeDays: 4000,      // ~11 years; decay, not truncation, is what ages the index
  minSeriesObs: 6,       // historical surprises needed before a series' sigma is trusted
  minCcyObs: 4,          // scored releases needed before a currency gets a number
  // A currency also needs RECENT releases before it gets a score. Without this, a
  // store full of backfilled history and nothing current produces a confident-looking
  // 0.00 — every release in it decayed to near-zero weight, so the weighted mean
  // collapses toward nothing and reports a large `n` behind it. That is a null
  // wearing a number, which is the exact failure this whole engine exists to avoid.
  recencyDays: 120,
  minRecentObs: 3,
  impacts: ['high', 'medium'],
};

// Releases where a HIGHER number is economically WEAKER. Matched case-insensitively
// as substrings against the event title, longest-first so "continuing claims" wins
// over "claims". Anything unmatched is scored higher-is-stronger and flagged.
export const INVERTED_HINTS = [
  'unemployment rate', 'unemployment change', 'unemployment claims',
  'continuing claims', 'initial jobless claims', 'jobless claims',
  // UK claimant count change: more claimants is weaker (missing until 2026-12-05; 89 GB prints had been scored the wrong way round)
  'claimant count',
  'inventories', 'trade deficit',
];

const DAY_MS = 864e5;
const round2 = v => (v == null || !Number.isFinite(v) ? null : +v.toFixed(2));

/**
 * Parse a calendar value string into a number.
 *
 * Calendar feeds print "225K", "1.2M", "-0.1%", "3.2", "1.05B", "<0.1". Units are
 * consistent WITHIN a series (payrolls are always K, CPI always %), which is all
 * that matters here: everything is standardised per-series afterwards, so a scale
 * factor common to a series cancels out. Returns null for anything unparseable —
 * never 0, which would read as "came in exactly at consensus".
 */
export function parseCalNumber(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = String(v).trim();
  if (!t) return null;
  t = t.replace(/[<>~]/g, '').replace(/,/g, '').trim();
  const m = /^(-?\d*\.?\d+)\s*([KMBT%])?/i.exec(t);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const suffix = (m[2] || '').toUpperCase();
  if (suffix === 'K') n *= 1e3;
  else if (suffix === 'M') n *= 1e6;
  else if (suffix === 'B') n *= 1e9;
  else if (suffix === 'T') n *= 1e12;
  return n;
}

/** Stable per-series key. Titles carry the period ("CPI m/m") but not the date. */
export function seriesKey(ev) {
  return `${String(ev?.country ?? '').toUpperCase()}|${String(ev?.event ?? '').trim().toLowerCase()}`;
}

/**
 * Renamed calendar series, new name -> the name the history is stored under (lower case, after the country).
 * ForexFactory renamed every central-bank decision to "<Bank> Interest Rate Decision" in 2025 and the old-name series kept getting rows too,
 * so one decision was stored twice and counted twice: the 2026-10-28 BoC hike sat in both, the old-name copy wrong (2.25% vs 2.50%, z -3.62,
 * CAD's largest input), and each RBNZ hold counted twice (review 2026-11-27). The BoJ and SNB old-name series stopped in March 2025, so their
 * newer decisions had no history to be scored against. StatCan's core CPIs are stored with and without "y/y".
 */
export const SERIES_ALIASES = {
  'AU|rba interest rate decision': 'Cash Rate',
  'CA|boc interest rate decision': 'Overnight Rate',
  'CH|snb interest rate decision': 'SNB Policy Rate',
  'EU|ecb interest rate decision': 'Main Refinancing Rate',
  'GB|boe interest rate decision': 'Official Bank Rate',
  'JP|boj interest rate decision': 'BOJ Policy Rate',
  'NZ|rbnz interest rate decision': 'Official Cash Rate',
  'CA|trimmed cpi': 'Trimmed CPI y/y',
  'CA|median cpi': 'Median CPI y/y',
  'CA|common cpi': 'Common CPI y/y',
};
/**
 * The releases with renamed series folded into one name, one row per series and release time. Where both names hold the same release, the row
 * under the CURRENT name wins (the calendar's own print; the old-name copy is the one that went wrong). Input rows are not mutated.
 */
export function canonicalReleases(events = []) {
  const out = new Map(), plain = [];
  for (const ev of events ?? []) {
    if (!ev || ev.ms == null) { plain.push(ev); continue; }
    const to = SERIES_ALIASES[seriesKey(ev)];
    const row = to ? { ...ev, event: to, aliasOf: ev.event } : ev;
    const id = `${seriesKey(row)}|${row.ms}`, had = out.get(id);
    if (!had || (to && !had.aliasOf)) out.set(id, row);
  }
  return dedupeReleases([...plain, ...out.values()]);
}

/**
 * ONE PRINT PER RELEASE (read-time rule, from 2026-12-03). The stored history is not changed; every reader gets this view.
 *
 * Rule: rows of the SAME series (seriesKey) with the SAME actual and the SAME consensus, all within SAME_RELEASE_MS (36 h) of the
 * cluster's first row, are one release. The row kept is from the most trusted source (an official fill such as fred:/ons:/statcan:,
 * then ForexFactory's own row, then Nasdaq), and among equals the LATEST instant.
 *
 * Why (2026-12-02 audit, production store): 298 duplicate prints in 205 of 275 recent series, all Nasdaq rows (js/nasdaqReleases.js):
 *   - 1 h apart: Nasdaq's `gmt` clock is US Eastern at the offset of the day it is FETCHED, not of the release day, and
 *     js/calendarFeed.js parseNasdaq converted with the release day's offset (fixed 2026-12-03: every live caller passes fetchMs). The 2026-10-17 backfill (fetched in EDT) and the
 *     2026-11-28 re-run (fetched in EST) stored every release from 2025-08 to 2026-10 twice: winter prints 1 h late from the first,
 *     summer prints 1 h early from the second (UK claimant count 2026-07-21: 05:00 and 06:00 UTC, true 06:00).
 *   - 24 h apart: a copy filed a day EARLY (ISM 2026-11-30 and 12-01, true 12-01 15:00; CH CPI 12-01 and 12-02, true 12-02).
 * Latest, not earliest: the early copy dates a print before it happened, which leaks it into any reader that asks "what was known at
 * T" (the bias surprise-rule's 07:00 state, the eco grid, release-history dates). The latest copy is the true instant in every 24 h
 * pair and every summer 1 h pair, and at most 1 h late in a winter 1 h pair. Two genuine releases of one series with the same actual
 * and consensus inside 36 h do not occur in the store's high/medium series (the shortest cadence is weekly).
 * Rows with no numeric actual (unprinted, or a word such as a vote's 'Reject'), or no instant, pass through. Input order is kept; rows are returned as the same objects, never copied.
 */
export const SAME_RELEASE_MS = 36 * 3600e3;
const _trust = src => (src == null || src === '' ? 1 : src === 'nasdaq' ? 2 : 0);   // lower = more trusted
const _same = (a, b) => {
  const x = parseCalNumber(a), y = parseCalNumber(b);
  if (x != null && y != null) return Math.abs(x - y) < 1e-9;
  return String(a ?? '').trim() === String(b ?? '').trim();
};
export function dedupeReleases(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const bySeries = new Map();
  for (const r of list) {
    if (!r || r.ms == null || !Number.isFinite(Number(r.ms)) || parseCalNumber(r.actual) == null) continue;   // printed numbers only (a 'Reject' vote passes through)
    const k = seriesKey(r);
    if (!bySeries.has(k)) bySeries.set(k, []);
    bySeries.get(k).push(r);
  }
  const drop = new Set();
  for (const rs of bySeries.values()) {
    if (rs.length < 2) continue;
    rs.sort((a, b) => a.ms - b.ms);
    const done = new Set();
    for (let i = 0; i < rs.length; i++) {
      if (done.has(rs[i])) continue;
      const first = rs[i], cluster = [first];
      for (let j = i + 1; j < rs.length && rs[j].ms - first.ms <= SAME_RELEASE_MS; j++) {
        const r = rs[j];
        if (!done.has(r) && _same(r.actual, first.actual) && _same(r.estimate, first.estimate)) cluster.push(r);
      }
      if (cluster.length < 2) continue;
      for (const r of cluster) done.add(r);
      const keep = cluster.reduce((best, r) => (_trust(r.src) < _trust(best.src) || (_trust(r.src) === _trust(best.src) && r.ms > best.ms) ? r : best));
      for (const r of cluster) if (r !== keep) drop.add(r);
    }
    // CONFLICTING COPIES (2026-12-03): two rows of one series inside the same minute that disagree on the actual. One is wrong (BoC 2026-10-28:
    // 2.25% = the rate before the hike took effect, and 2.50% = the official target from 10-29). Kept: an official fill (bank or statistics
    // office) over a feed row; else the copy from the LATEST read of the feed (rows carry fetch.at from 2026-12-03), since a later read of the
    // same source supersedes an earlier one. Neither rule decides -> both stay, and the core's quality check withholds both.
    const left = rs.filter(r => !drop.has(r));
    for (let i = 0; i < left.length; i++) {
      const a = left[i]; if (drop.has(a)) continue;
      const group = left.filter(b => !drop.has(b) && Math.abs(Number(b.ms) - Number(a.ms)) < 60_000);
      if (group.length < 2 || group.every(b => _same(b.actual, a.actual))) continue;
      const official = group.filter(b => _trust(b.src) === 0);
      const fetched = group.filter(b => b.fetch?.at).sort((x, y) => String(y.fetch.at).localeCompare(String(x.fetch.at)));
      const keep = official.length === 1 ? official[0] : !official.length && fetched.length ? fetched[0] : null;
      if (keep) for (const b of group) if (b !== keep) drop.add(b);
    }
  }
  return drop.size ? list.filter(r => !drop.has(r)) : list;
}

/** +1 if higher is economically stronger, −1 if inverted. `matched` says which. */
export function polarityFor(eventTitle) {
  const t = String(eventTitle ?? '').toLowerCase();
  for (const hint of [...INVERTED_HINTS].sort((a, b) => b.length - a.length)) {
    if (t.includes(hint)) return { sign: -1, matched: true };
  }
  return { sign: 1, matched: false };
}

/**
 * Releases → per-release standardised surprises.
 *
 * `events` = the normalized calendar shape (js/econCalendar.js). Only rows with BOTH
 * an actual and a consensus are scorable — a release with no published consensus has
 * no surprise, by definition, and is skipped rather than compared to `prev`.
 */
export function scoreReleases(events = [], opts = {}) {
  events = canonicalReleases(events);
  const o = { ...DEFAULTS, ...opts };
  const now = o.now ?? Date.now();
  const wanted = new Set(o.impacts.map(x => x.toLowerCase()));

  // Group by series so each gets its own dispersion.
  const bySeries = new Map();
  for (const ev of events) {
    if (!ev || ev.ms == null) continue;
    if (wanted.size && !wanted.has(String(ev.impact ?? '').toLowerCase())) continue;
    const ageDays = (now - ev.ms) / DAY_MS;
    if (!(ageDays >= 0) || ageDays > o.maxAgeDays) continue;
    const actual = parseCalNumber(ev.actual);
    const est = parseCalNumber(ev.estimate);
    if (actual == null || est == null) continue;
    const k = seriesKey(ev);
    if (!bySeries.has(k)) bySeries.set(k, []);
    // rounded to 1e-9: "2.4%" - "2.3%" is 0.10000000000000009 in floating point and "0.3%" - "0.2%" is 0.09999999999999998, so a series that
    // always misses by one tick had a MAD of ~1e-16 and z of ~3e14 (CAD, EUR and CHF read +-1e12 sigma on 2026-11-29, js/terminal/factorScorecardCore.js)
    bySeries.get(k).push({ ev, ageDays, raw: Math.round((actual - est) * 1e9) / 1e9 });
  }

  const scored = [], skipped = [];
  for (const [key, rows] of bySeries) {
    if (rows.length < o.minSeriesObs) {
      skipped.push({ series: key, n: rows.length, reason: 'too few historical surprises to standardise' });
      continue;
    }
    const raws = rows.map(r => r.raw);
    const mean = raws.reduce((a, x) => a + x, 0) / raws.length;
    const sd = Math.sqrt(raws.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, raws.length - 1));
    // Robust scale. The history reaches back eleven years, so it holds 2020: claims
    // surprises of a million against a normal week's ten thousand. A standard
    // deviation over that made an 11K claims miss read as 0.1 sigma. The median
    // absolute deviation (x1.4826, the normal-equivalent) is what a typical
    // surprise looks like; the standard deviation is the fallback only when the
    // series almost never surprises (rate decisions: most raws are exactly zero).
    const sorted = [...raws].sort((a, b) => a - b);
    const med = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const devs = raws.map(x => Math.abs(x - med)).sort((a, b) => a - b);
    const mad = devs.length % 2 ? devs[(devs.length - 1) / 2] : (devs[devs.length / 2 - 1] + devs[devs.length / 2]) / 2;
    const robust = mad > 0;
    const centre = robust ? med : mean, scale = robust ? 1.4826 * mad : sd;
    if (!(scale > 0)) {
      skipped.push({ series: key, n: rows.length, reason: 'series never surprises — zero dispersion' });
      continue;
    }
    const pit = pitZ(rows, o.minSeriesObs);
    for (const r of rows) {
      const pol = polarityFor(r.ev.event);
      const z = ((r.raw - centre) / scale) * pol.sign;
      const zp = pit.get(r);
      scored.push({
        series: key, country: String(r.ev.country ?? '').toUpperCase(), event: r.ev.event,
        time: r.ev.time ?? null, ms: r.ev.ms, impact: r.ev.impact ?? null,
        actual: r.ev.actual, estimate: r.ev.estimate,
        raw: round2(r.raw), z: round2(z), zPit: zp ? round2(zp.z * pol.sign) : null, zPitN: zp ? zp.n : null, ageDays: Math.round(r.ageDays),
        weight: round2(Math.pow(0.5, r.ageDays / o.halfLifeDays)),
        polarity: pol.matched ? 'known' : 'assumed',
      });
    }
  }
  scored.sort((a, b) => b.ms - a.ms);
  return { scored, skipped, seriesCount: bySeries.size };
}

/**
 * Point-in-time z per print (core brain, 2026-12-03): the same robust scale as `z` (median surprise, 1.4826 x MAD, the sample SD only when the MAD is 0),
 * but each print measured only against the prints BEFORE it in its series, so an old print's z never moves as history grows and a back-test can use it.
 * At least `minObs` earlier prints, else none. Polarity is applied by the caller. rows: [{ ev: { ms }, raw }] -> Map(row -> { z (raw sign), n }).
 */
export function pitZ(rows, minObs = 6) {
  const out = new Map(), byTime = [...rows].sort((a, b) => a.ev.ms - b.ev.ms), prior = [];
  const med = a => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
  // median of |x - m| over a SORTED array in O(n): walk two pointers outward from m, taking the nearer each step
  const madSorted = (a, m) => {
    const n = a.length; let hi = 0; while (hi < n && a[hi] < m) hi++; let lo = hi - 1;
    const next = () => (lo < 0 ? a[hi++] - m : hi >= n ? m - a[lo--] : (m - a[lo] <= a[hi] - m ? m - a[lo--] : a[hi++] - m));
    const k = Math.floor((n - 1) / 2); let d = 0; for (let i = 0; i <= k; i++) d = next();
    return n % 2 ? d : (d + next()) / 2;
  };
  for (let i = 0; i < byTime.length; i++) {
    const r = byTime[i];
    // prints sharing this instant are not "before" each other
    const before = prior.length;
    if (before >= minObs) {
      const m = med(prior), mad = madSorted(prior, m);
      let centre = m, scale = 1.4826 * mad;
      if (!(mad > 0)) { const mean = prior.reduce((a, x) => a + x, 0) / before; centre = mean; scale = Math.sqrt(prior.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, before - 1)); }
      if (scale > 0) out.set(r, { z: (r.raw - centre) / scale, n: before });
    }
    if (i + 1 >= byTime.length || byTime[i + 1].ev.ms !== r.ev.ms) {
      for (let j = i; j >= 0 && byTime[j].ev.ms === r.ev.ms; j--) { const v = byTime[j].raw; let k = prior.length; prior.push(v); while (k > 0 && prior[k - 1] > v) { prior[k] = prior[k - 1]; k--; } prior[k] = v; }
    }
  }
  return out;
}

/** Finnhub-style country code → currency. Mirrors econCalendar's CCY_TO_COUNTRY. */
export const COUNTRY_TO_CCY = {
  US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR',
  GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', CN: 'CNY',
};

/**
 * Per-currency decayed surprise index.
 *
 * Returns { byCcy: { CCY: { score, n, nSeries, lastAsOf, assumedPolarity, top } },
 *           skipped, generatedFrom }. `score` is a weighted mean of standardised
 *   surprises, so it reads directly in sigma: +1.0 = this economy has been beating
 *   consensus by about one typical surprise, decay-weighted. null when a currency
 *   has too few scored releases to say anything.
 */
export function buildSurpriseIndex(events = [], opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const { scored, skipped, seriesCount } = scoreReleases(events, o);
  const byCcy = {};
  for (const r of scored) {
    const ccy = COUNTRY_TO_CCY[r.country];
    if (!ccy) continue;
    (byCcy[ccy] ??= { rows: [] }).rows.push(r);
  }
  const out = {};
  for (const [ccy, v] of Object.entries(byCcy)) {
    const rows = v.rows;
    const wSum = rows.reduce((a, r) => a + r.weight, 0);
    // Recent enough to say anything? See DEFAULTS.recencyDays.
    const recent = rows.filter(r => r.ageDays != null && r.ageDays <= o.recencyDays).length;
    const enoughRecent = recent >= o.minRecentObs;
    const score = (rows.length >= o.minCcyObs && enoughRecent && wSum > 0)
      ? round2(rows.reduce((a, r) => a + r.z * r.weight, 0) / wSum)
      : null;
    out[ccy] = {
      score, n: rows.length,
      nRecent: recent, recencyDays: o.recencyDays,
      // Distinguishes "not enough history yet" from "plenty of history, none of it
      // recent" — different problems with different fixes, and the page says which.
      staleOnly: rows.length >= o.minCcyObs && !enoughRecent,
      nSeries: new Set(rows.map(r => r.series)).size,
      lastAsOf: rows[0]?.time ?? null,
      // How much of this currency's reading rests on a polarity we inferred rather
      // than one we know. High = read the sign with suspicion.
      assumedPolarity: rows.length ? round2(rows.filter(r => r.polarity === 'assumed').length / rows.length) : null,
      // The releases actually moving the number — biggest weighted contribution first.
      top: rows.slice()
        .sort((a, b) => Math.abs(b.z * b.weight) - Math.abs(a.z * a.weight))
        .slice(0, 5)
        .map(r => ({ event: r.event, time: r.time, z: r.z, actual: r.actual, estimate: r.estimate, polarity: r.polarity })),
      pending: rows.length < o.minCcyObs ? o.minCcyObs - rows.length
             : (!enoughRecent ? o.minRecentObs - recent : 0),
    };
  }
  return {
    byCcy: out, skipped, seriesCount,
    scoredCount: scored.length,
    halfLifeDays: o.halfLifeDays, minSeriesObs: o.minSeriesObs, minCcyObs: o.minCcyObs,
  };
}

/**
 * Per-series recent history: the last N printed releases of each series, newest first.
 *
 * A daily brief that can say "CPI is due Thursday" but not "and the last three came in
 * hot, hot, in line" is missing the half that makes the event readable. The store
 * already holds this; it was only ever aggregated into a per-currency score.
 *
 * `z` is present only where the series cleared the standardisation bar — a raw beat
 * with no dispersion behind it is reported as a beat, not as a sigma.
 */
export function seriesHistory(events = [], opts = {}) {
  events = canonicalReleases(events);
  const o = { ...DEFAULTS, ...opts };
  const n = o.perSeries ?? 4;
  const { scored } = scoreReleases(events, o);
  const zBy = new Map();
  const pitBy = new Map();
  for (const r of scored) { zBy.set(`${r.series}|${r.ms}`, r.z); pitBy.set(`${r.series}|${r.ms}`, r); }

  const bySeries = new Map();
  for (const ev of events) {
    if (!ev || ev.ms == null || ev.actual == null || ev.actual === '') continue;
    const k = seriesKey(ev);
    if (!bySeries.has(k)) bySeries.set(k, []);
    const est = parseCalNumber(ev.estimate), act = parseCalNumber(ev.actual);
    bySeries.get(k).push({
      time: ev.time ?? null, ms: ev.ms, actual: ev.actual, estimate: ev.estimate,
      beat: (act != null && est != null) ? (act > est ? 'above' : act < est ? 'below' : 'inline') : null,
      z: zBy.get(`${k}|${ev.ms}`) ?? null, zPit: pitBy.get(`${k}|${ev.ms}`)?.zPit ?? null, zPitN: pitBy.get(`${k}|${ev.ms}`)?.zPitN ?? null,
      ...(ev.revised != null ? { revised: ev.revised, revisedAt: ev.revisedAt ?? null, revisedDelta: ev.revisedDelta ?? null } : {}),
      ...(ev.revision ? { revision: ev.revision } : {}),
    });
  }
  const out = {};
  for (const [k, rows] of bySeries) {
    rows.sort((a, b) => b.ms - a.ms);
    out[k] = rows.slice(0, n);
  }
  return out;
}

/**
 * Merge freshly-fetched calendar rows into a stored release history, de-duplicated.
 *
 * The calendar feed only ever exposes ONE WEEK, so a surprise index has to be
 * accumulated: this is called on a schedule, and only rows that have actually
 * printed (`actual` present) are worth keeping. A row already stored is UPDATED
 * rather than duplicated, because a release's actual is often revised, and its
 * estimate can be filled in late.
 */
export function mergeReleases(stored = [], incoming = [], opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const now = o.now ?? Date.now();
  const idOf = e => `${seriesKey(e)}|${e.ms}`;
  // the same release can arrive a fraction of a second off its stored instant (2026-12-03: a sub-second Nasdaq offset): an incoming row is
  // matched to a stored row of the same series in the same MINUTE and updates it (keeping the stored instant). Stored rows are never folded here.
  const minuteOf = e => `${seriesKey(e)}|${Math.round(Number(e.ms) / 60_000)}`;
  const map = new Map(), byMinute = new Map();
  for (const e of Array.isArray(stored) ? stored : []) {
    if (e?.ms == null) continue;
    map.set(idOf(e), e);
    if (!byMinute.has(minuteOf(e))) byMinute.set(minuteOf(e), idOf(e));
  }
  let added = 0, updated = 0;
  for (let e of Array.isArray(incoming) ? incoming : []) {
    if (!e || e.ms == null) continue;
    if (e.actual == null || e.actual === '') continue;      // not out yet — nothing to score
    let id = idOf(e);
    if (!map.has(id) && byMinute.has(minuteOf(e))) { id = byMinute.get(minuteOf(e)); e = { ...e, ms: map.get(id).ms }; }
    const keep = {
      country: String(e.country ?? '').toUpperCase(), event: e.event ?? '',
      impact: String(e.impact ?? '').toLowerCase(), time: e.time ?? null, ms: e.ms,
      estimate: e.estimate ?? null, prev: e.prev ?? null, actual: e.actual ?? null,
      ...(e.src ? { src: e.src } : {}),
      ...(e.srcV ? { srcV: e.srcV } : {}),   // fill-logic version (2 = FRED priors found by date)   // where the actual came from ('fred:CPIAUCSL'); absent for the feed's own
      ...(e.revision ? { revision: e.revision } : {}),   // this release revised the previous print: {of, was, now, delta}
      ...(e.fetch ? { fetch: e.fetch } : {}),   // Nasdaq rows: { at, date } of the fetch that filed it (2026-12-03, to pin the 24 h early copies)
    };
    if (map.has(id)) {
      const prevRow = map.get(id);
      if (prevRow.actual !== keep.actual || prevRow.estimate !== keep.estimate) updated++;
      // what a later release said about this print survives a re-merge of the feed row
      if (prevRow.revised != null && keep.revised == null) { keep.revised = prevRow.revised; keep.revisedAt = prevRow.revisedAt; keep.revisedDelta = prevRow.revisedDelta; }
      if (prevRow.revision && !keep.revision) keep.revision = prevRow.revision;
      if (prevRow.src && !keep.src) keep.src = prevRow.src;
      if (prevRow.fetch) keep.fetch = prevRow.fetch;   // the FIRST fetch that filed the row is the one the log is for
    } else added++;
    map.set(id, keep);
  }
  // Drop what has aged out of the index window entirely, so the store is bounded.
  const cutoff = now - o.maxAgeDays * DAY_MS;
  const rows = [...map.values()].filter(e => e.ms >= cutoff).sort((a, b) => a.ms - b.ms);
  return { rows, added, updated, dropped: map.size - rows.length };
}
