// js/surpriseHoleFill.js — the surprise store's 2025-04 to 2026-09 hole (validation 2026-12-12). Pure: no I/O.
//
// WHAT THE HOLE IS: the ForexFactory archive (backfill/surprise_backfill.json) ends 2025-04-04 and the live capture of ForexFactory-named
// series began about 2026-09, so most US headline series (CPI, PPI, retail sales, durable goods, PCE, GDP, the Fed rate) and a few EU/GB/CA/CH
// ones hold no print in between: release history shows March 2025 and October 2026 as consecutive prints. Only the US jobs report was filled
// (server.js us-jobs-gap). Non-US releases from about 2025-08 on are mostly held already, under ForexFactory names or Nasdaq's own.
//
// THE SOURCE: Nasdaq's economic calendar (the same vendor the live store already takes non-US prints and the US jobs gap from). Its daily lists
// for the hole carry actual AND consensus, and its consensus agrees with the ForexFactory consensus the series were built on (checked on the
// overlap, scripts/build_surprise_hole_fill.mjs prints the agreement). The tracked calendar_events.csv (a third vendor, to 2026-07-02) was not
// used: its consensus differs from ForexFactory's on 40-97% of prints for retail sales, claims, ADP, the regional Fed surveys and others.
// The rows are built ONCE, offline, into backfill/surprise_hole_fill.json (small, committed); the server merges that file once (server.js
// _holeFillRun) with no network job.
//
// MAP: Nasdaq names its releases differently and lists some pairs under ONE name at one instant (US "CPI" = the m/m AND the y/y print). Each
// entry names one ForexFactory series; `pick` says which print of a pair it is ('small' = the m/m or q/q, 'large' = the y/y), decided by size;
// a pair it cannot tell apart (sizes within 2x) is dropped, never guessed.
//
// Pure apart from runHoleFill, whose I/O (store, state, clock) is passed in.

import { parseCalNumber, seriesKey, SERIES_ALIASES, mergeReleases } from './econSurprise.js';
import { familyKey } from './nasdaqReleases.js';

export const HOLE = { from: '2025-04-05', to: '2026-10-01' };
export const SRC = 'nasdaq-hole';
export const SAME_RELEASE_MS = 36 * 3600e3;
export const NASDAQ_COUNTRY = { 'United States': 'US', 'Euro Zone': 'EU', 'United Kingdom': 'GB', Canada: 'CA', Switzerland: 'CH', Australia: 'AU', 'New Zealand': 'NZ', Japan: 'JP' };

// [country, ForexFactory series (as the archive spells it), Nasdaq name, pick, days]. pick: 'only' (one print under that name at that instant), 'small'
// / 'large' (a pair: the m/m or q/q / the y/y or level). days [lo, hi]: day of the month (UTC), where Nasdaq files two releases under one name
// (flash PMIs after the 15th, final PMIs in the first week; Michigan preliminary vs revised; the euro area flash vs final CPI; US building permits,
// preliminary with housing starts vs revised with new home sales). The builder checks
// every entry against the ForexFactory archive (2025-01..2025-04) and, with --store, the live store (2026-07..2026-12) and leaves out a series
// whose actual disagrees. GDP is left out: Nasdaq calls every US estimate "GDP", and the 2025 shutdown moved advance/second/third off their months.
const M = (c, ff, nas, pick = 'only', days = null) => [c, ff, nas, pick, days];
const EARLY = [1, 7], LATE = [15, 31];
export const MAP = [
  M('US', 'CPI m/m', 'CPI', 'small'), M('US', 'CPI y/y', 'CPI', 'large'), M('US', 'Core CPI m/m', 'Core CPI', 'small'),
  M('US', 'PPI m/m', 'PPI', 'small'), M('US', 'Core PPI m/m', 'Core PPI', 'small'),
  M('US', 'Retail Sales m/m', 'Retail Sales', 'small'), M('US', 'Core Retail Sales m/m', 'Core Retail Sales'),
  M('US', 'Durable Goods Orders m/m', 'Durable Goods Orders'), M('US', 'Core Durable Goods Orders m/m', 'Core Durable Goods Orders'),
  M('US', 'Core PCE Price Index m/m', 'Core PCE Price Index', 'small'), M('US', 'Personal Spending m/m', 'Personal Spending'),
  M('US', 'Federal Funds Rate', 'Fed Interest Rate Decision'), M('US', 'Unemployment Claims', 'Initial Jobless Claims'),
  M('US', 'Non-Farm Employment Change', 'Nonfarm Payrolls'), M('US', 'Unemployment Rate', 'Unemployment Rate'), M('US', 'Average Hourly Earnings m/m', 'Average Hourly Earnings', 'small'),
  M('US', 'ADP Non-Farm Employment Change', 'ADP Nonfarm Employment Change'), M('US', 'JOLTS Job Openings', 'JOLTS Job Openings'), M('US', 'Employment Cost Index q/q', 'Employment Cost Index'),
  M('US', 'ISM Manufacturing PMI', 'ISM Manufacturing PMI'), M('US', 'ISM Manufacturing Prices', 'ISM Manufacturing Prices'), M('US', 'ISM Services PMI', 'ISM Non-Manufacturing PMI'),
  M('US', 'Flash Manufacturing PMI', 'S&P Global Manufacturing PMI', 'only', LATE), M('US', 'Final Manufacturing PMI', 'S&P Global Manufacturing PMI', 'only', EARLY),
  M('US', 'Flash Services PMI', 'S&P Global Services PMI', 'only', LATE), M('US', 'Final Services PMI', 'S&P Global Services PMI', 'only', EARLY),
  M('US', 'CB Consumer Confidence', 'CB Consumer Confidence'), M('US', 'Chicago PMI', 'Chicago PMI'),
  M('US', 'Empire State Manufacturing Index', 'NY Empire State Manufacturing Index'), M('US', 'Philly Fed Manufacturing Index', 'Philadelphia Fed Manufacturing Index'),
  M('US', 'Richmond Manufacturing Index', 'Richmond Manufacturing Index'),
  M('US', 'Prelim UoM Consumer Sentiment', 'Michigan Consumer Sentiment', 'only', [1, 18]), M('US', 'Revised UoM Consumer Sentiment', 'Michigan Consumer Sentiment', 'only', [19, 31]),
  M('US', 'Existing Home Sales', 'Existing Home Sales', 'large'), M('US', 'New Home Sales', 'New Home Sales', 'large'), M('US', 'Pending Home Sales m/m', 'Pending Home Sales'),
  M('US', 'Building Permits', 'Building Permits', 'large', [1, 21]), M('US', 'Housing Starts', 'Housing Starts', 'large'),
  M('US', 'S&P/CS Composite-20 HPI y/y', 'S&P/CS HPI Composite - 20 n.s.a.', 'large'),
  M('US', 'Import Prices m/m', 'Import Price Index', 'small'), M('US', 'Industrial Production m/m', 'Industrial Production', 'small'),
  M('US', 'Capacity Utilization Rate', 'Capacity Utilization Rate'), M('US', 'Factory Orders m/m', 'Factory Orders'), M('US', 'Trade Balance', 'Trade Balance'),
  M('EU', 'CPI Flash Estimate y/y', 'CPI', 'large', EARLY), M('EU', 'Core CPI Flash Estimate y/y', 'Core CPI', 'large', EARLY), M('EU', 'Final CPI y/y', 'CPI', 'large', [14, 25]),
  M('EU', 'Main Refinancing Rate', 'ECB Interest Rate Decision'), M('EU', 'Unemployment Rate', 'Unemployment Rate'), M('EU', 'ZEW Economic Sentiment', 'ZEW Economic Sentiment'),
  M('EU', 'Flash Manufacturing PMI', 'HCOB Eurozone Manufacturing PMI', 'only', LATE), M('EU', 'Flash Services PMI', 'HCOB Eurozone Services PMI', 'only', LATE),
  M('GB', 'CPI y/y', 'CPI', 'large'), M('GB', 'Average Earnings Index 3m/y', 'Average Earnings Index +Bonus'), M('GB', 'Claimant Count Change', 'Claimant Count Change'),
  M('GB', 'Unemployment Rate', 'Unemployment Rate'), M('GB', 'Official Bank Rate', 'BoE Interest Rate Decision'), M('GB', 'GDP m/m', 'GDP', 'small'),
  M('GB', 'Retail Sales m/m', 'Retail Sales', 'small'), M('GB', 'Manufacturing Production m/m', 'Manufacturing Production', 'small'), M('GB', 'PPI Input m/m', 'PPI Input', 'small'),
  M('GB', 'Construction PMI', 'S&P Global Construction PMI'),
  M('GB', 'Flash Manufacturing PMI', 'S&P Global Manufacturing PMI', 'only', LATE), M('GB', 'Flash Services PMI', 'S&P Global Services PMI', 'only', LATE),
  M('CA', 'CPI m/m', 'CPI', 'small'), M('CA', 'Core CPI m/m', 'Core CPI', 'small'), M('CA', 'Common CPI y/y', 'Common CPI'), M('CA', 'Median CPI y/y', 'Median CPI'),
  M('CA', 'Trimmed CPI y/y', 'Trimmed CPI'), M('CA', 'Employment Change', 'Employment Change'), M('CA', 'Unemployment Rate', 'Unemployment Rate'),
  M('CA', 'Overnight Rate', 'BoC Interest Rate Decision'), M('CA', 'GDP m/m', 'GDP'), M('CA', 'Retail Sales m/m', 'Retail Sales'), M('CA', 'Core Retail Sales m/m', 'Core Retail Sales'),
  M('CA', 'Ivey PMI', 'Ivey PMI'), M('CA', 'Trade Balance', 'Trade Balance'),
  M('CH', 'CPI m/m', 'CPI', 'small'), M('CH', 'SNB Policy Rate', 'SNB Interest Rate Decision'), M('CH', 'GDP q/q', 'GDP', 'small'), M('CH', 'PPI m/m', 'PPI', 'small'),
  M('AU', 'Cash Rate', 'RBA Interest Rate Decision'), M('AU', 'CPI q/q', 'CPI', 'small'), M('AU', 'CPI y/y', 'Monthly CPI Indicator'), M('AU', 'Employment Change', 'Employment Change'),
  M('AU', 'Unemployment Rate', 'Unemployment Rate'), M('AU', 'GDP q/q', 'GDP', 'small'), M('AU', 'Retail Sales m/m', 'Retail Sales'),
  M('AU', 'Trimmed Mean CPI q/q', 'Trimmed Mean CPI', 'small'), M('AU', 'Wage Price Index q/q', 'Wage Price Index', 'small'),
  M('NZ', 'CPI q/q', 'CPI', 'small'), M('NZ', 'Employment Change q/q', 'Employment Change'), M('NZ', 'Unemployment Rate', 'Unemployment Rate'),
  M('NZ', 'GDP q/q', 'GDP', 'small'), M('NZ', 'Official Cash Rate', 'RBNZ Interest Rate Decision'), M('NZ', 'Retail Sales q/q', 'Retail Sales'),
  M('JP', 'BOJ Policy Rate', 'BoJ Interest Rate Decision'), M('JP', 'Tokyo Core CPI y/y', 'Tokyo Core CPI'), M('JP', 'National Core CPI y/y', 'National Core CPI'),
];

const clean = v => { const s = String(v ?? '').replace(/&nbsp;|&#160;| /gi, ' ').trim(); return s ? s : null; };
const utcStr = ms => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

/** Size of a print for telling a pair apart: the sum of |actual|, |consensus|, |previous| that parse. */
function size(r) {
  let s = 0;
  for (const k of ['actual', 'consensus', 'previous']) { const v = parseCalNumber(clean(r.raw?.[k])); if (v != null) s += Math.abs(v); }
  return s;
}

/**
 * Parsed Nasdaq rows ({ ms, country, event, raw: { actual, consensus, previous } }, calendarFeed.parseNasdaq shape) -> ForexFactory-named
 * surprise-store rows for the series in `map`, inside [from, to). Only rows with an actual AND a consensus (a print with no consensus has no
 * surprise). `impactOf(country, ffName)` gives the impact the series carries in the archive ('high' / 'medium'); default 'high'.
 */
export function holeRows(parsed = [], { map = MAP, from = HOLE.from, to = HOLE.to, impactOf = () => 'high' } = {}) {
  const lo = Date.parse(from + 'T00:00:00Z'), hi = Date.parse(to + 'T00:00:00Z');
  const groups = new Map();
  for (const r of Array.isArray(parsed) ? parsed : []) {
    const cc = NASDAQ_COUNTRY[r?.country]; if (!cc || !Number.isFinite(r?.ms) || r.ms < lo || r.ms >= hi) continue;
    const k = `${cc}|${String(r.event ?? '').trim()}|${r.ms}`;
    if (!groups.has(k)) groups.set(k, []);
    const g = groups.get(k);
    // the same list fetched twice (or a CSV and a list) repeats a row: one per print
    if (!g.some(x => clean(x.raw?.actual) === clean(r.raw?.actual) && clean(x.raw?.consensus) === clean(r.raw?.consensus))) g.push(r);
  }
  const byName = new Map();
  for (const [c, ff, nas, pick, days] of map) { const k = `${c}|${nas}`; if (!byName.has(k)) byName.set(k, []); byName.get(k).push({ ff, pick: pick ?? 'only', days }); }
  const out = [];
  for (const [k, g] of groups) {
    const [cc, nas] = k.split('|');
    const wants = byName.get(`${cc}|${nas}`); if (!wants) continue;
    const day = new Date(Number(k.split('|').at(-1))).getUTCDate();
    for (const { ff, pick, days } of wants) {
      if (days && (day < days[0] || day > days[1])) continue;
      let r = null;
      if (pick === 'only') r = g.length === 1 ? g[0] : null;
      else if (g.length === 2) {
        const [a, b] = g.slice().sort((x, y) => size(x) - size(y));
        if (size(b) >= 2 * size(a) && size(b) > 0) r = pick === 'small' ? a : b;
      }
      if (!r) continue;
      const actual = clean(r.raw?.actual), estimate = clean(r.raw?.consensus);
      if (!actual || !estimate || parseCalNumber(actual) == null || parseCalNumber(estimate) == null) continue;
      out.push({ country: cc, event: ff, impact: impactOf(cc, ff) ?? 'high', time: utcStr(r.ms), ms: r.ms, estimate, prev: clean(r.raw?.previous), actual, src: SRC });
    }
  }
  return out.sort((a, b) => a.ms - b.ms || (a.event < b.event ? -1 : 1));
}

const per = n => familyKey(n).split(':')[1], fam = n => familyKey(n).split(':')[0];
// the store's renamed series ('CA|BoC Interest Rate Decision' = 'Overnight Rate') are one series here, as the readers fold them (canonicalReleases)
const canon = r => { const k = seriesKey(r), to = SERIES_ALIASES[k]; return to ? `${k.split('|')[0]}|${to.toLowerCase()}` : k; };
/**
 * The rows of `fill` the store does not already hold. A fill row is left out when the store has, inside 36 h:
 *  - any row of the SAME series (the store's own print always wins; a stored actual is never overwritten), or
 *  - a printed row of the same country and release family, with the same period or none named, and the same actual (the same release under
 *    another name, e.g. Nasdaq's "HICP ex Energy & Food" against ForexFactory's "Core CPI Flash Estimate y/y": counted once, never twice).
 * Returns { rows, skipped: { sameSeries, sameRelease } }.
 */
export function fillCandidates(stored = [], fill = []) {
  const bySeries = new Map(), byCountry = new Map();
  for (const x of Array.isArray(stored) ? stored : []) {
    if (!x || !Number.isFinite(Number(x.ms))) continue;
    const sk = canon(x); if (!bySeries.has(sk)) bySeries.set(sk, []); bySeries.get(sk).push(Number(x.ms));
    const v = parseCalNumber(x.actual); if (v == null) continue;
    const c = String(x.country ?? '').toUpperCase(); if (!byCountry.has(c)) byCountry.set(c, []);
    byCountry.get(c).push({ ms: Number(x.ms), fam: fam(x.event), per: per(x.event), v });
  }
  const skipped = { sameSeries: 0, sameRelease: 0 }, rows = [];
  for (const r of Array.isArray(fill) ? fill : []) {
    if ((bySeries.get(canon(r)) ?? []).some(t => Math.abs(t - r.ms) <= SAME_RELEASE_MS)) { skipped.sameSeries++; continue; }
    const f = fam(r.event), p = per(r.event), v = parseCalNumber(r.actual);
    if ((byCountry.get(r.country) ?? []).some(x => Math.abs(x.ms - r.ms) <= SAME_RELEASE_MS && x.fam === f && (x.per === p || !x.per || !p) && Math.abs(x.v - v) < 1e-9)) { skipped.sameRelease++; continue; }
    rows.push(r);
  }
  return { rows, skipped };
}

/**
 * London quiet windows: the overnight rebuild (00:00-00:45) and the H.E.L.I.X. broadcasts (06:45-07:15, 20:45-21:15). A store write is held
 * outside them. `ms` is any instant; London's clock (GMT/BST) is read with Intl.
 */
export function inQuietWindow(ms = Date.now()) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const h = +p.find(x => x.type === 'hour').value, m = +p.find(x => x.type === 'minute').value, t = h * 60 + m;
  return (t >= 0 && t < 45) || (t >= 6 * 60 + 45 && t < 7 * 60 + 15) || (t >= 20 * 60 + 45 && t < 21 * 60 + 15);
}

/**
 * Should the one-off merge run now? Not done for this file version, not in a quiet window, not tried in the last 24 h.
 * `state` is the saved KV record { version, done, lastAttemptAt }.
 */
export function shouldRun(state, version, nowMs = Date.now()) {
  if (!version) return { run: false, why: 'no fill file' };
  if (state?.version === version && state?.done) return { run: false, why: 'done for this file' };
  if (inQuietWindow(nowMs)) return { run: false, why: 'London quiet window' };
  if (state?.version === version && state?.lastAttemptAt && nowMs - Date.parse(state.lastAttemptAt) < 864e5) return { run: false, why: 'tried in the last 24 h' };
  return { run: true };
}

/** Series x months held inside the hole: { series: { 'US|cpi m/m': ['2025-04', ...] }, cells, seriesCount }. */
export function holeCoverage(rows = [], { from = HOLE.from, to = HOLE.to } = {}) {
  const lo = Date.parse(from + 'T00:00:00Z'), hi = Date.parse(to + 'T00:00:00Z'), m = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const t = Number(r?.ms); if (!(t >= lo && t < hi) || parseCalNumber(r.actual) == null) continue;
    const k = seriesKey(r); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(new Date(t).toISOString().slice(0, 7));
  }
  const series = Object.fromEntries([...m].sort().map(([k, s]) => [k, [...s].sort()]));
  return { series, seriesCount: m.size, cells: [...m.values()].reduce((a, s) => a + s.size, 0) };
}

/**
 * The one-off merge, with its I/O passed in (server.js wires KV; the tests pass fakes):
 *   pack: { version, rows } (the file), loadState() -> saved record or null (throws when unreadable), saveState(record),
 *   readStore() -> raw stored rows (throws on a failed read: then nothing is written), writeStore(rows), now() -> ms.
 * The try is stamped BEFORE the work, so a run cut off by a restart waits a day instead of looping. Re-reads the store just before the write.
 * Returns the saved record, or { skipped: why }.
 */
export async function runHoleFill({ pack, loadState, saveState, readStore, writeStore, now = () => Date.now() }) {
  let state; try { state = await loadState(); } catch (e) { return { skipped: `state unread: ${e.message}` }; }
  const go = shouldRun(state, pack?.version, now());
  if (!go.run) return { skipped: go.why, state };
  const last = { version: pack.version, lastAttemptAt: new Date(now()).toISOString(), done: false };
  try {
    await saveState(last);
    const { rows, skipped } = fillCandidates(await readStore(), pack.rows);
    let added = 0, stored = null;
    if (rows.length) {
      const merged = mergeReleases(await readStore(), rows, { now: now() });
      await writeStore(merged.rows);
      added = merged.added; stored = merged.rows.length;
    }
    Object.assign(last, { done: true, doneAt: new Date(now()).toISOString(), candidates: pack.rows.length, added, skipped, stored, coverage: holeCoverage(rows) });
    await saveState(last);
  } catch (e) { last.error = e.message; await Promise.resolve(saveState(last)).catch(() => {}); }
  return last;
}
