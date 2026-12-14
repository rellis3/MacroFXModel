// js/core/releaseScenarios.js: CORE BRAIN, layer 3 (derived engine). Dataset: RELEASE SCENARIOS (owner, 2026-12-13).
//
// WHY THIS FILE EXISTS. The owner: "if the priced rate happens then the last time that happens price did x, and give some analysis on previous events which we have
// stored in the repo". One answer per big release of the week, read the same way by the Week Ahead video, the Letter, the preview podcast and the specials pages.
// For each release it says, from stored history only:
//   record     how often this release came in above, in line with and below the forecast (the surprise store, js/releaseHistory.js, back to ~2015)
//   size       the usual first half hour after it against an ordinary half hour at that clock time (the week-ahead block's releaseExplain hist: the release study,
//              analysis/output/release_layer1, against 15-minute bars of the four weeks before)
//   direction  data releases only: which way the release's main market went in the first 30 minutes after an above-forecast print and after a below-forecast print,
//              with the count each side (the release study's signed 30-minute moves). Central banks carry no direction: the study records no surprise sign for them.
//   caveat     the tested line, always: joining that first move has not paid by the close (post-release-momentum-pooled NULL, 373 tier-one US releases 2010-2026;
//              post-release-drift-pooled UNDERPOWERED). The direction is a base rate of the past, never a call on this week.
// Owner, 2026-12-13, on saying the 30-minute direction in published media: "Yes why not, that's based on analysis not a decision". So the lines carry it, with n and the caveat.
//
// Pure: no fetch, no clock. Tested in js/core/releaseScenarios.test.mjs. Served at /api/release-scenarios (js/helixRoutes.js), registered in js/core/engines.js.

import { familyOf, MARKET_LABEL } from '../releasePlaybook.js';

export const DATASET = 'release-scenarios', VERSION = 'core-rs-1';
export const MIN_SIDE = 5;      // a direction needs at least this many prints on EACH side (above and below)
export const CCY_COUNTRY = { USD: 'US', EUR: 'EU', GBP: 'GB', JPY: 'JP', AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH', CNY: 'CN' };
/** The study market that names a currency's own reaction (the home market), by currency; US data on EUR/USD after the market that moves most (the study holds no 30-minute dollar-index move). */
export const HOME_ID = { USD: 'eurusd', EUR: 'eurusd', GBP: 'gbpusd', JPY: 'usdjpy', AUD: 'audusd', NZD: 'nzdusd', CAD: 'usdcad' };
const DESK_ID = { EURUSD: 'eurusd', USDJPY: 'usdjpy', GBPUSD: 'gbpusd', GOLD: 'gold', NQ: 'nq', AUDUSD: 'audusd', USDCAD: 'usdcad', NZDUSD: 'nzdusd' };
export const CAVEAT = 'That is the first half hour only. In our test of 373 big US releases since 2010, the first move did not keep going to the London close, so it is history, not a guide to this week.';
export const EVIDENCE = [
  { id: 'post-release-momentum-pooled', verdict: 'null', say: 'joining the first post-release move has not paid by 21:00 London (373 tier-one US releases, 2010-2026)' },
  { id: 'surprise-size-pooled-fx', verdict: 'validated', say: 'a bigger surprise widens the next 30 minutes in the home currency; by the close no wider' },
];

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const med = a => { const s = a.filter(fin).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r = (x, d = 2) => (fin(x) ? +x.toFixed(d) : null);
const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', AUD: 'the RBA', NZD: 'the RBNZ', CAD: 'the Bank of Canada', CHF: 'the SNB' };
const words = fam => (/JOBS$|^NFP$/.test(fam ?? '') ? { hot: 'stronger than forecast', cold: 'weaker than forecast' } : { hot: 'above forecast', cold: 'below forecast' });
const pct = (v, unit) => `${v > 0 ? '+' : ''}${unit === 'bp' ? r(v, 1) : r(v, 2)}${unit === 'bp' ? ' bp' : '%'}`;
const dirWord = (id, up) => (id === 'dx' ? (up ? 'the dollar rose' : 'the dollar fell') : `${MARKET_LABEL[id] ?? id} ${up ? 'rose' : 'fell'}`);

/**
 * The first-30-minute direction after above- and below-forecast prints of one family, on one market of the release study. Each side: n (prints with a 30-minute
 * move), up (how many rose), m30 (median signed move). null when either side has fewer than MIN_SIDE prints, or when the family has no recorded surprise sign.
 */
export function firstHalfHour(relRows, family, id, { minSide = MIN_SIDE } = {}) {
  const rows = (relRows ?? []).filter(x => x?.family === family && fin(num(x.surprise)) && num(x.surprise) !== 0 && fin(x.M?.[id]?.m30));
  const side = s => { const v = rows.filter(x => Math.sign(num(x.surprise)) === s).map(x => x.M[id].m30); return { n: v.length, up: v.filter(m => m > 0).length, down: v.filter(m => m < 0).length, m30: r(med(v), 3) }; };
  const hot = side(1), cold = side(-1);
  if (hot.n < minSide || cold.n < minSide) return null;
  const ts = rows.map(x => String(x.t ?? '').slice(0, 10)).filter(Boolean).sort();
  // the pictures (owner 2026-12-14: "add more graphics"): the path from 30 minutes before to 4 hours after (median and the middle half of past releases, per side),
  // every past print as a point (surprise against the 30-minute move), and the most recent releases as they came, not picked
  const q = (a, p) => { const v = a.filter(fin).sort((x, y) => x - y); if (!v.length) return null; const i = (v.length - 1) * p, lo = Math.floor(i); return v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo); };
  const pathOf = sg => PATH_T.map(t => { const v = rows.filter(x => Math.sign(num(x.surprise)) === sg).map(x => (t === -30 ? (fin(x.M[id].pre30) ? -x.M[id].pre30 : null) : t === 0 ? 0 : x.M[id][`m${t}`])); return { t, med: r(q(v, 0.5), 3), lo: r(q(v, 0.25), 3), hi: r(q(v, 0.75), 3) }; });
  const points = rows.map(x => ({ d: String(x.t ?? '').slice(0, 10), s: r(num(x.surprise), 3), m30: r(x.M[id].m30, 3) })).slice(-60);
  const recent = [...rows].sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 6).map(x => ({ d: String(x.t ?? '').slice(0, 10), side: num(x.surprise) > 0 ? 'hot' : 'cold', m30: r(x.M[id].m30, 3), m240: r(x.M[id].m240, 3) }));
  return { family, id, label: id === 'dx' ? 'the dollar index' : MARKET_LABEL[id] ?? id, unit: ['sofr', 'eur', 'spr'].includes(id) ? 'bp' : '%', from: ts[0] ?? null, to: ts.at(-1) ?? null, hot, cold,
    paths: { hot: pathOf(1), cold: pathOf(-1) }, points, recent };
}
export const PATH_T = [-30, 0, 1, 5, 15, 30, 60, 120, 240];

/** How the release has printed against its forecast (js/releaseHistory.js summary): { n, above, inline, below, first, last } or null. */
export function recordOf(h) {
  const s = h?.found ? h.summary : null; if (!s || !(s.withForecast > 0)) return null;
  return { n: s.withForecast, above: s.above, inline: s.inline, below: s.below, first: h.first ?? null, last: h.last ?? null };
}

/** The side of a direction that is lopsided enough to say in words: at least two thirds of the prints moved one way; else null (the history is mixed). */
export function lean(s) {
  if (!s || !(s.n > 0)) return null;
  const k = Math.max(s.up, s.down); if (k / s.n < 2 / 3) return null;
  return { up: s.up >= s.down, k, n: s.n };
}

/**
 * The first-half-hour cases of one family on the first market (of `ids`, in order) that has two-sided history: { direction, cases: [{ case, n, up, down, m30, unit, text }] }.
 * Also read by the preview podcast (js/jarvis/helixPodcastShows.js previewPack), so the programmes say the same counts.
 */
export function casesFor(relRows, family, ids) {
  let direction = null; for (const id of ids ?? []) { direction = family ? firstHalfHour(relRows, family, id) : null; if (direction) break; }
  if (!direction) return { direction: null, cases: [] };
  const w = words(family);
  const cases = [['hot', direction.hot], ['cold', direction.cold]].map(([k, s]) => {
    const l = lean(s), what = l ? `${dirWord(direction.id, l.up)} in the first 30 minutes ${l.k} times out of ${l.n}` : `${direction.label} went both ways in the first 30 minutes (${s.up} up, ${s.down} down)`;
    return { case: k, n: s.n, up: s.up, down: s.down, m30: s.m30, unit: direction.unit, text: `After a print ${w[k]}, ${what}${l ? ` (median ${pct(s.m30, direction.unit)})` : ''}.` };
  });
  return { direction, cases };
}
/** The study markets to read a release on, in order: the market that moves most against an ordinary half hour, then the currency's own. */
export const idsFor = (ccy, deskKey = null) => [DESK_ID[deskKey], HOME_ID[ccy], ...(ccy === 'USD' ? ['usdjpy', 'gold'] : [])].filter((v, i, a) => v && a.indexOf(v) === i);

/** One data release: { kind: 'data', event, ccy, family, record, size, direction, cases, lines }. */
export function dataScenario(x, { relRows = [], history = null } = {}) {
  // the family from the lead row, else from a print at the same minute (13 Dec 2026: the UK jobs report leads with the unemployment rate; the study files it under average earnings)
  const cc = CCY_COUNTRY[x.ccy] ?? x.ccy, family = x.family ?? familyOf(x.event, cc) ?? (x.also ?? []).map(y => familyOf(y?.event, cc)).find(Boolean) ?? null, record = recordOf(history), size = x.hist ?? null;
  const { direction, cases } = casesFor(relRows, family, idsFor(x.ccy, size?.key));
  const lines = [];
  const fc = x.forecast != null && x.forecast !== '' ? `The forecast is ${x.forecast}${x.previous != null && x.previous !== '' ? `, after ${x.previous} last time` : ''}.` : null;
  if (fc) lines.push(fc);
  if (record && record.n >= 6) lines.push(`Since ${String(record.first ?? '').slice(0, 4) || 'the start of our records'}, it has come in above forecast ${record.above} times, in line ${record.inline} and below ${record.below}, out of ${record.n}.`);
  if (size?.x30 >= 1.5) lines.push(`The first half hour after it has usually moved ${MARKET_LABEL[DESK_ID[size.key]] ?? size.key} about ${size.x30} times an ordinary half hour (median of ${size.n} releases).`);
  if (direction) lines.push(...cases.map(c => c.text), CAVEAT);
  else if (family) lines.push('Our stored reactions do not hold enough prints on both sides to say which way it has usually gone.');
  return { kind: 'data', event: x.event, ccy: x.ccy, at: fin(x.ms) ? new Date(x.ms).toISOString() : null, day: x.day ?? null, time: x.time ?? null, forecast: x.forecast ?? null, previous: x.previous ?? null,
    family: family ?? null, record, size, direction, cases, lines };
}

/** One central-bank decision: { kind: 'cb', bank, record (the consensus matched or not), priced, size, lines }. No direction. */
export function cbScenario(x, { history = null, size = null } = {}) {
  const bank = BANK[x.ccy] ?? x.bank ?? x.ccy, record = recordOf(history), lines = [];
  if (x.forecast != null && x.forecast !== '') lines.push(String(x.forecast).trim() === String(x.previous ?? '').trim() ? `Economists expect ${bank} to hold at ${x.forecast}.` : `Economists expect ${bank} to set ${x.forecast}${x.previous != null && x.previous !== '' ? `, against ${x.previous} now` : ''}.`);
  const p = x.priced;
  const bp = num(p?.m3?.bp);   // the week block's cbPriced: cumulative change priced over the next three months, in basis points (the core cb-pricing dataset)
  if (fin(bp)) lines.push(Math.abs(bp) < 5 ? 'Markets price almost no change over the next three months.' : `Markets price about ${Math.round(Math.abs(bp))} basis points of ${bp < 0 ? 'cuts' : 'hikes'} over the next three months.`);
  if (record && record.n >= 6) {
    const off = record.above + record.below;
    lines.push(off === 0 ? `In the ${record.n} decisions on our records since ${String(record.first ?? '').slice(0, 4)}, ${bank} has always matched the consensus.`
      : `In the ${record.n} decisions on our records since ${String(record.first ?? '').slice(0, 4)}, ${bank} matched the consensus ${record.inline} times and surprised ${off} (${record.above} higher, ${record.below} lower).`);
  }
  if (size?.x30 >= 1.5) lines.push(`The first half hour after its decisions has usually run about ${size.x30} times an ordinary half hour (median of ${size.n}).`);
  lines.push('Our stored reactions do not record which way a surprise from the bank went, so there is no direction here: only how often it has surprised and how big the move tends to be.');
  return { kind: 'cb', event: x.event, ccy: x.ccy, bank, at: fin(x.ms) ? new Date(x.ms).toISOString() : null, day: x.day ?? null, time: x.time ?? null, forecast: x.forecast ?? null, previous: x.previous ?? null,
    priced: p ?? null, record, size, direction: null, cases: [], lines };
}

/**
 * The week's scenarios from the week-ahead block. blk.explain: the big data releases (with hist = size); blk.meetings: the central-bank decisions (with priced).
 * historyOf(country, event): js/releaseHistory.js releaseHistory over the surprise store (or null). relRows: the release study's rows.
 * Returns { ok, dataset, version, rows, evidence, caveat, note }.
 */
export function buildScenarios(blk, { relRows = [], historyOf = () => null, cbSize = () => null } = {}) {
  const hist = x => { try { return historyOf(CCY_COUNTRY[x.ccy] ?? x.ccy, x.event); } catch { return null; } };
  const rows = [
    ...(blk?.explain ?? []).map(x => dataScenario(x, { relRows, history: hist(x) })),
    ...(blk?.meetings ?? []).map(x => cbScenario(x, { history: hist(x), size: cbSize(x) })),
  ].sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return { ok: true, dataset: DATASET, version: VERSION, start: blk?.start ?? null, rows, evidence: EVIDENCE, caveat: CAVEAT,
    note: 'History with its count, never a forecast. Direction is the first 30 minutes after above- and below-forecast prints in the release study (2024 onward); it has not held to the close in our tests. Central banks: how often the consensus was matched, no direction.' };
}
