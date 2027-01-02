// js/core/ratesRead.js: CORE BRAIN, layer 3 (derived engines). Dataset: RATES READ (the rates side of the first screen).
//
// WHY THIS FILE EXISTS (owner, 2026-12-22: the analysis made better and correct, one answer per quantity, every number dated).
// The "rate differential" the site showed (/api/rate-diff) is a monthly series dated weeks back that sets a US 2-YEAR yield against other countries'
// OVERNIGHT or 3-month rates: not like for like. And nothing on the first screen said how rates repriced since the previous close.
// This dataset is the like-for-like read, built only from layer-1 core datasets:
//   yield-2y     (js/core/yield2y.js)   each issuer's official daily 2-year yield, with the estimated unpublished day where a proxy is held
//   cb-pricing   (js/core/cbPricing.js) the priced path per bank, against the policy rate
//   the policy rates as /api/policy-rates serves them (js/policyRates.js, decision prints laid over a lagging publisher series)
//   its own daily snapshots of cb-pricing (KV core_rates_read_snaps_v1), because cb-pricing holds only a 1-WEEK change, not a day's
//
// PER CURRENCY (data.ccys[CCY]):
//   y2       the official 2y print and its date, the newest point (official or estimated, said), its 1 / 5 / 20-observation change with a z
//   gap      the 2y gap to USD in bp, 2y against 2y, ONLY on a date both legs hold (the date is stated), with the 1 / 5 / 20-observation change of that gap
//            and each change's z against the gap's own past changes of the same length (the last 250 observations at most; n is stated)
//   policy   the policy rate, its date and source
//   pricing  the next meeting, the change priced for it and for 12 months ahead, and how each moved since the previous stored snapshot
//   stale    true with a reason when the 2y print or the common date is more than FRESH_MAX_BD business days old. A stale number is shown WITH ITS DATE,
//            never dropped and never presented as current; nothing is forward-filled.
// data.us: the US 10-year yield and the 2-year to 10-year slope, from the core macro series (js/core/macroSeries.js: the H.15 closes, last 90 observations): each
//          with its date, its 1 / 5 / 20-observation change and, for the slope, its rank within the held window (n stated). The slope is the two yields on ONE date
//          both hold. The 10-year legs of the other currencies are held on the core monthly only (macro-series, curve), so they are not here (2026-12-23).
// data.pairs[PAIR]: the same like-for-like 2y gap for each of the 28 crosses (base minus quote, on a date both hold).
// data.moves: the three largest 1-day moves by |z| across the 2y gaps (and the US 2y itself) and the priced paths, one plain sentence each.
// DESCRIPTION ONLY: no number here says which way a market should go (the 2y yield-spread sleeve is a tested null for direction on this desk).
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now and today are passed in). Tested in js/core/ratesRead.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { FRESH_MAX_BD } from './yield2y.js';
import { businessDaysOld } from './swingBook.js';

export const DATASET = 'rates-read', VERSION = 'core-rr-1';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF'];
export const BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ', CHF: 'SNB' };
export const PAIRS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'EURGBP', 'EURJPY', 'EURCHF', 'EURCAD', 'EURAUD', 'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPCAD',
  'GBPAUD', 'GBPNZD', 'AUDJPY', 'AUDCHF', 'AUDCAD', 'AUDNZD', 'NZDJPY', 'NZDCHF', 'NZDCAD', 'CADJPY', 'CADCHF', 'CHFJPY'];
export const SNAP_KV = 'core_rates_read_snaps_v1', SNAP_KEEP = 400;
export const Z_WINDOW = 250;                              // a change is sized against at most this many past changes of the same length
export const Z_MIN_N = 20;                                // fewer past changes than this: no z, and the reason says how many are held
export const UNUSUAL_Z = 1.5;                             // the panel highlights a move at or past this
export const HORIZONS = { d1: 1, d5: 5, d20: 20 };        // observations (business days where every day is published)
export const MAX_SPAN_D = { d1: 5, d5: 12, d20: 40 };     // a change whose two dates are further apart than this (calendar days) is refused: a gap in the series
export const SNAP_MAX_AGE_D = 5;                          // the previous snapshot must be no older than this (a weekend plus a holiday), or the move is not "since the previous close"

/** The quant check on every currency's row (js/core/quality.js). fail = withheld (the gap and its changes null, the reason in quality and on the row). */
export const QUALITY = [
  { id: 'fresh-2y', what: `the newest official 2y print is no more than ${FRESH_MAX_BD} business days old (weekends skipped, no holiday calendar)`, warn: 'older: shown with its date, greyed, stale true' },
  { id: 'common-date', what: `the 2y gap sits on a date both legs hold, no more than ${FRESH_MAX_BD} business days old`, warn: 'no common date, or an older one: shown with its date, stale true' },
  { id: 'gap-arith', what: 'the gap equals the two legs on its date, subtracted again (0.05bp rounding)', fail: 'it does not (a code fault)' },
  { id: 'gap-range', what: 'the gap is a size two 2-year yields can be apart', warn: 'over 800bp', fail: 'over 2000bp (a units fault)' },
  { id: 'policy', what: 'a policy rate with a date is held, and no decision print disagrees with it', warn: 'none held, or a decision print and the publisher series disagree' },
  { id: 'pricing', what: 'the priced path came through the cb-pricing check', warn: 'cb-pricing withheld it or holds no pricing source for the bank' },
  { id: 'snapshot', what: `a stored cb-pricing snapshot from a previous day, no more than ${SNAP_MAX_AGE_D} days old, to measure the day's repricing against`, warn: 'none yet, or too old: the move is null with the reason' },
];

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r4 = v => (fin(v) ? Math.round(v * 10000) / 10000 : null);
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));
const dayMs = d => Date.parse(`${d}T00:00:00Z`);
const sg = (v, dp = 1) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(dp)}` : '?');

/** One leg: the official points plus the yield-2y estimate's points (flagged), ascending, one per date (an official print always wins its date), up to `today`. */
export function legSeries(points, estimatePoints, today) {
  const by = new Map();
  for (const p of estimatePoints ?? []) if (p && isDate(p.date) && fin(num(p.value)) && p.date <= today) by.set(p.date, { date: p.date, value: num(p.value), estimated: true });
  for (const p of points ?? []) if (p && isDate(p.date) && fin(num(p.value)) && p.date <= today) by.set(p.date, { date: p.date, value: num(p.value), estimated: false });
  return [...by.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** a minus b in bp on every date BOTH hold: [{ date, bp, a, b, estimated }]. Nothing is carried forward: a date one leg lacks is not in the series. */
export function gapSeries(a, b) {
  const bm = new Map((b ?? []).map(p => [p.date, p])), out = [];
  for (const p of a ?? []) { const q = bm.get(p.date); if (q) out.push({ date: p.date, bp: (p.value - q.value) * 100, a: p.value, b: q.value, estimated: !!(p.estimated || q.estimated) }); }
  return out;
}

/**
 * The change over the last k observations of a series [{ date, v }] and its z against the series' own earlier k-observation changes (the newest left
 * out; at most Z_WINDOW of them; mean and sample SD). { bp, fromDate, toDate, z, n, zWhy }. bp is null with `why` when there are too few points or the
 * two dates are too far apart (a gap in the series). Overlapping windows for k > 1, so n counts changes, not independent periods.
 */
export function changeStats(series, k, { maxSpanD = MAX_SPAN_D.d1, window = Z_WINDOW, minN = Z_MIN_N } = {}) {
  const s = series ?? [], i = s.length - 1;
  if (i - k < 0) return { bp: null, fromDate: null, toDate: s[i]?.date ?? null, z: null, n: 0, why: `only ${s.length} dated points held, ${k + 1} needed` };
  const span = (dayMs(s[i].date) - dayMs(s[i - k].date)) / 864e5;
  if (span > maxSpanD) return { bp: null, fromDate: s[i - k].date, toDate: s[i].date, z: null, n: 0, why: `gap in the series (${s[i - k].date} to ${s[i].date})` };
  const x = s[i].v - s[i - k].v, past = [];
  for (let j = i - 1; j - k >= 0 && past.length < window; j--) past.push(s[j].v - s[j - k].v);
  // the largest single step inside the window, so a reader can tell a month's drift from one day's jump (js/core/oneJump.js, panel review 1 Jan 2027)
  let big = null; if (k > 1) for (let j = i - k + 1; j <= i; j++) { const d = s[j].v - s[j - 1].v; if (!big || Math.abs(d) > Math.abs(big.bp)) big = { bp: r1(d), date: s[j].date }; }
  const out = { bp: r1(x), fromDate: s[i - k].date, toDate: s[i].date, z: null, n: past.length, zWhy: null, ...(big ? { big } : {}) };
  if (past.length < minN) return { ...out, zWhy: `only ${past.length} past ${k}-observation changes held, ${minN} needed` };
  const mean = past.reduce((t, v) => t + v, 0) / past.length, sd = Math.sqrt(past.reduce((t, v) => t + (v - mean) ** 2, 0) / (past.length - 1));
  if (!(sd > 0)) return { ...out, zWhy: 'its past changes are all the same size: no spread to measure against' };
  return { ...out, z: r2((x - mean) / sd) };
}
const allChanges = series => Object.fromEntries(Object.entries(HORIZONS).map(([key, k]) => [key, changeStats(series, k, { maxSpanD: MAX_SPAN_D[key] })]));

const staleOf = (date, today, what) => {
  const bd = date ? businessDaysOld(date, today) : null;
  if (bd == null) return { ageBd: null, stale: true, staleWhy: `${what}: none held` };
  return bd > FRESH_MAX_BD ? { ageBd: bd, stale: true, staleWhy: `${what} is dated ${date}, ${bd} business days old (limit ${FRESH_MAX_BD})` } : { ageBd: bd, stale: false, staleWhy: null };
};

/**
 * The like-for-like 2y gap, a minus b, on the newest date both legs hold. { ok, bp, date, estimated, legs { a, b: { level, date } }, chg { d1, d5, d20 },
 * ageBd, stale, staleWhy }. ok false with `why` when the legs share no date (nothing is invented).
 */
export function gapOf(a, b, today, names = ['a', 'b']) {
  const g = gapSeries(a, b), last = g.at(-1);
  if (!last) {
    const miss = [!a?.length && names[0], !b?.length && names[1]].filter(Boolean);
    return { ok: false, bp: null, date: null, estimated: false, legs: null, chg: null, ageBd: null, stale: true,
      staleWhy: miss.length ? `no 2y series held for ${miss.join(' and ')}` : `${names[0]} and ${names[1]} share no date`, why: miss.length ? `no 2y series held for ${miss.join(' and ')}` : 'the two legs share no date' };
  }
  const st = staleOf(last.date, today, `the newest date both ${names[0]} and ${names[1]} hold`);
  return { ok: true, bp: r1(last.bp), date: last.date, estimated: last.estimated, legs: { a: { ccy: names[0], level: r4(last.a), date: last.date }, b: { ccy: names[1], level: r4(last.b), date: last.date } },
    chg: allChanges(g.map(p => ({ date: p.date, v: p.bp }))), n: g.length, ...st };
}

/**
 * The US 10-year yield and the 2s10s slope from the core macro series' own points ({ us2y, us10y }: [{ date, value }], js/core/macroSeries.js readSeries).
 * { y10 { level, date, chg, stale }, s2s10 { bp, date, chg, pct, n, from, inverted, stale } }; each part null when it cannot be read. pct = the share of the
 * EARLIER held observations at or below today's slope (n of them, from `from`): a rank within that window and no longer one, so a reader states the window.
 */
export function usCurveOf({ us2y = null, us10y = null } = {}, today) {
  const a = legSeries(us10y, null, today), b = legSeries(us2y, null, today), l = a.at(-1) ?? null;
  const y10 = l ? { level: r4(l.value), date: l.date, chg: allChanges(a.map(p => ({ date: p.date, v: p.value * 100 }))), n: a.length, ...staleOf(l.date, today, 'the US 10-year close') } : null;
  const g = gapSeries(a, b), s = g.at(-1) ?? null, past = g.slice(0, -1);
  const s2s10 = s ? { bp: r1(s.bp), date: s.date, chg: allChanges(g.map(p => ({ date: p.date, v: p.bp }))), n: past.length, from: g[0].date,
    pct: past.length >= Z_MIN_N ? Math.round(100 * past.filter(p => p.bp <= s.bp + 1e-9).length / past.length) : null, inverted: s.bp < 0, ...staleOf(s.date, today, 'the newest date both US yields hold') } : null;
  return { y10, s2s10 };
}

// ── the cb-pricing snapshots (the day's repricing) ────────────────────────────────────────────────────────────────────────────────────────────

/** One day's snapshot row from the cb-pricing core envelope: only what the comparison reads (a few hundred bytes). */
export function snapRow(cbPricing, date, now = Date.now()) {
  const banks = {};
  for (const [c, b] of Object.entries(cbPricing?.data?.banks ?? {})) {
    if (b?.status !== 'priced' || !b.next) continue;
    banks[c] = { policy: fin(num(b.policy)) ? num(b.policy) : null, nextDate: b.next.date ?? null, nextBp: r1(num(b.next.stepBp)), m12Bp: r1(num(b.m12?.bp)), m12Date: b.m12?.date ?? null, asOf: b.source?.asOf ?? null, src: b.source?.label ?? null, ...(cbPricing?.version ? { calc: cbPricing.version } : {}), ...(fin(num(b.base?.spreadBp)) ? { onBp: num(b.base.spreadBp) } : {}) };
  }
  return { date, savedAt: new Date(now).toISOString(), pricingAsOf: cbPricing?.asOf ?? null, banks };
}
const snapSame = (a, b) => JSON.stringify(a?.banks ?? {}) === JSON.stringify(b?.banks ?? {}) && (a?.pricingAsOf ?? null) === (b?.pricingAsOf ?? null);
/** The snapshot list with `row` as its day's row (one row per London day: the day's LAST reading stands, so a finished day is that day's close). */
export function mergeSnaps(list, row, keep = SNAP_KEEP) {
  if (!row || !isDate(row.date) || !Object.keys(row.banks ?? {}).length) return { list: list ?? [], changed: false };
  const cur = (list ?? []).filter(x => x && isDate(x.date)), old = cur.find(x => x.date === row.date);
  if (old && snapSame(old, row)) return { list: cur, changed: false };
  return { list: [...cur.filter(x => x.date !== row.date), row].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-keep), changed: true };
}

/**
 * What was priced for ONE meeting, as last stored before it was decided: the newest snapshot row on or before the meeting's date whose NEXT meeting is that date (once a
 * decision is out the next meeting rolls, so a later row never matches). { stepBp, probMove (|step| / 25, at most 1), policy, date (the snapshot's), asOf } or null.
 */
export function pricedBefore(snaps, ccy, meetingDate) {
  const s = (snaps ?? []).filter(x => x && isDate(x.date) && x.date <= meetingDate && x.banks?.[ccy]?.nextDate === meetingDate).at(-1), b = s?.banks?.[ccy];
  return b && fin(b.nextBp) ? { stepBp: b.nextBp, probMove: Math.min(1, Math.round(Math.abs(b.nextBp) / 25 * 100) / 100), policy: b.policy ?? null, date: s.date, asOf: b.asOf ?? null } : null;
}

/** The overnight base of a stored row (bp over the policy rate). A row from before 2026-12-30 carries none: it was measured on the assumed spreads of the time. */
const OLD_BASE_BP = { USD: 0, EUR: -6.3, GBP: 0, JPY: -2, CHF: 0, CAD: 0, AUD: 0 };
const BASE_TOL_BP = 0.5;
const baseMoved = (ccy, a, b) => Math.abs((fin(a?.onBp) ? a.onBp : OLD_BASE_BP[ccy] ?? 0) - (fin(b?.onBp) ? b.onBp : OLD_BASE_BP[ccy] ?? 0)) > BASE_TOL_BP;
/** A row written by an older reading of the contracts (js/core/cbPricing.js VERSION): the two figures are not one quantity, so their difference is not a repricing. */
const calcMoved = (a, b) => (a?.calc ?? null) !== (b?.calc ?? null);
/** The stored day-on-day changes of one bank's priced figure (field 'nextBp' with the same next meeting on both days, or 'm12Bp'), newest last, days before `before`. */
export function snapChanges(snaps, ccy, field, before) {
  const rows = (snaps ?? []).filter(s => s?.banks?.[ccy] && s.date < before), out = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1].banks[ccy], b = rows[i].banks[ccy];
    if (!fin(a[field]) || !fin(b[field])) continue;
    if (field === 'nextBp' && a.nextDate !== b.nextDate) continue;                       // the meeting rolled: not the same quantity
    if (fin(a.policy) && fin(b.policy) && Math.abs(a.policy - b.policy) > 1e-9) continue; // a decision between them: the base moved, not the pricing
    if (calcMoved(a, b) && field === 'm12Bp') continue;                                   // read from the contracts by a different rule
    if (baseMoved(ccy, a, b)) continue;                                                   // the overnight rate it is measured from moved, not the pricing
    if ((dayMs(rows[i].date) - dayMs(rows[i - 1].date)) / 864e5 > SNAP_MAX_AGE_D) continue;
    out.push(b[field] - a[field]);
  }
  return out.slice(-Z_WINDOW);
}

/**
 * How one bank's pricing moved since the previous stored snapshot (the newest stored day before `today`). cur = this bank's row of snapRow() now.
 * { since, next { bp, was, chgBp, z, n, why }, m12 { ... }, why }. A null change always carries its reason: no earlier snapshot, one too old, a meeting
 * that rolled, a policy rate that changed between the two (the base moved), or a pricing source that has not updated since.
 */
export function pricingMove(snaps, ccy, cur, today) {
  const none = why => ({ since: null, next: { bp: cur?.nextBp ?? null, was: null, chgBp: null, z: null, n: 0, why }, m12: { bp: cur?.m12Bp ?? null, was: null, chgBp: null, z: null, n: 0, why }, why });
  if (!cur) return none('no priced path held for this bank');
  const prevRows = (snaps ?? []).filter(s => s && isDate(s.date) && s.date < today), stored = prevRows.length;
  const prev = prevRows.filter(s => s.banks?.[ccy]).at(-1);
  if (!prev) return none(stored ? 'no earlier stored snapshot holds this bank' : 'no snapshot from a previous day is stored yet: the comparison starts from the first stored day (two days are needed)');
  const age = (dayMs(today) - dayMs(prev.date)) / 864e5;
  if (age > SNAP_MAX_AGE_D) return { ...none(`the previous stored snapshot (${prev.date}) is ${age} days old, limit ${SNAP_MAX_AGE_D}`), since: prev.date };
  const p = prev.banks[ccy];
  if (calcMoved(cur, p)) return { ...none(`the ${prev.date} snapshot was read from the contracts by an older rule, so the two are not compared`), since: prev.date };
  // two different sources a day apart are not a move (1 Jan 2027: the Bank of England's paused curve, a plain date, gave way to the futures, a dated time)
  const dayOnly = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x ?? '')); if (cur.asOf && p.asOf && (cur.src && p.src ? cur.src !== p.src : dayOnly(cur.asOf) !== dayOnly(p.asOf))) return { ...none(`the price now comes from a different source than in the ${prev.date} snapshot, so the two are not compared`), since: prev.date };
  if (cur.asOf && p.asOf && cur.asOf === p.asOf) return { ...none(`the pricing source has not updated since the ${prev.date} snapshot (still as of ${String(cur.asOf).slice(0, 16)})`), since: prev.date };
  const policyMoved = fin(cur.policy) && fin(p.policy) && Math.abs(cur.policy - p.policy) > 1e-9 ? `the policy rate changed between the two snapshots (${p.policy} to ${cur.policy}), so the priced change is against a new base` : baseMoved(ccy, cur, p) ? `the ${prev.date} snapshot was measured from a different overnight rate, so a change against it would not be a repricing` : null;
  const one = (field, sameQty, whyNot) => {
    const bp = cur[field], was = p[field];
    if (!fin(bp) || !fin(was)) return { bp: fin(bp) ? bp : null, was: fin(was) ? was : null, chgBp: null, z: null, n: 0, why: 'one of the two snapshots holds no figure' };
    if (!sameQty) return { bp, was, chgBp: null, z: null, n: 0, why: whyNot };
    if (policyMoved) return { bp, was, chgBp: null, z: null, n: 0, why: policyMoved };
    const chg = r1(bp - was), hist = snapChanges(snaps, ccy, field, today);   // the stored day-on-day changes before today: today's own change is not in its yardstick
    if (hist.length < Z_MIN_N) return { bp, was, chgBp: chg, z: null, n: hist.length, why: `no z yet: ${hist.length} stored daily changes, ${Z_MIN_N} needed` };
    const mean = hist.reduce((t, v) => t + v, 0) / hist.length, sd = Math.sqrt(hist.reduce((t, v) => t + (v - mean) ** 2, 0) / (hist.length - 1));
    return sd > 0 ? { bp, was, chgBp: chg, z: r2((chg - mean) / sd), n: hist.length, why: null } : { bp, was, chgBp: chg, z: null, n: hist.length, why: 'its stored daily changes are all the same size' };
  };
  return { since: prev.date, why: null,
    next: { date: cur.nextDate, ...one('nextBp', cur.nextDate === p.nextDate, `the next meeting rolled from ${p.nextDate} to ${cur.nextDate}: not the same quantity`) },
    m12: { date: cur.m12Date, ...one('m12Bp', true, null) } };
}

// ── the sentences ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mv = (chg, to) => (chg === 0 ? `was unchanged at ${to}` : `moved ${sg(chg)} bp to ${to}`);
const zTxt = (z, n, what) => `z ${sg(z, 2)} against its own last ${n} ${what}`;
/** One plain sentence per move. Description only: what moved, by how much, between which dates, and how that compares with its own history. */
export function sentenceOf(m) {
  if (m.kind === 'gap') return `${m.ccy} 2-year gap to USD ${mv(m.chgBp, `${sg(m.bp)} bp`)} between ${m.fromDate} and ${m.toDate}${m.estimated ? ' (one leg estimated, not an official print)' : ''}; ${zTxt(m.z, m.n, '1-day changes')}.`;
  if (m.kind === 'yield') return `${m.ccy} 2-year yield ${mv(m.chgBp, `${m.level}%`)} between ${m.fromDate} and ${m.toDate}; ${zTxt(m.z, m.n, '1-day changes')}.`;
  const what = m.kind === 'priced-next' ? `the change priced for the ${m.date} meeting` : `the change priced for 12 months ahead (to ${m.date})`;
  const tail = fin(m.z) ? zTxt(m.z, m.n, 'stored daily changes') : `no z yet (${m.n} stored daily changes, ${Z_MIN_N} needed)`;
  return `${BANK[m.ccy] ?? m.ccy}: ${what} ${mv(m.chgBp, `${sg(m.bp)} bp`)} between the ${m.fromDate} and ${m.toDate} snapshots; ${tail}.`;
}

/**
 * The ranked list: the three largest 1-day moves by |z| across the 2y gaps (the US 2y itself for USD) and the priced paths. A stale row is never
 * ranked (its move is not "since yesterday") and a move with no z cannot be ranked: both are counted in `note`, and priced moves without a z
 * yet are listed in `unranked` (largest first) so they are seen while the snapshot history builds.
 */
export function rankMoves(ccys, today, top = 3) {
  const cand = [], unranked = []; let staleN = 0, noZ = 0;
  for (const c of CCYS) {
    const r = ccys[c]; if (!r) continue;
    if (c === 'USD') {
      const d = r.y2?.chg?.d1;
      if (r.y2?.stale) staleN++; else if (d && fin(d.bp)) { if (fin(d.z)) cand.push({ kind: 'yield', ccy: c, chgBp: d.bp, level: r.y2.newest.level, fromDate: d.fromDate, toDate: d.toDate, z: d.z, n: d.n }); else noZ++; }
    } else if (r.gap?.ok) {
      const d = r.gap.chg?.d1;
      if (r.gap.stale) staleN++; else if (d && fin(d.bp)) { if (fin(d.z)) cand.push({ kind: 'gap', ccy: c, chgBp: d.bp, bp: r.gap.bp, fromDate: d.fromDate, toDate: d.toDate, estimated: r.gap.estimated, z: d.z, n: d.n }); else noZ++; }
    }
    const mv = r.pricing?.moved;
    for (const [kind, x] of [['priced-next', mv?.next], ['priced-12m', mv?.m12]]) {
      if (!x || !fin(x.chgBp)) continue;
      const m = { kind, ccy: c, chgBp: x.chgBp, bp: x.bp, date: x.date, fromDate: mv.since, toDate: today, z: x.z, n: x.n };
      if (fin(x.z)) cand.push(m); else if (Math.abs(x.chgBp) >= 0.5) unranked.push(m);
    }
  }
  const rows = cand.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, top).map(m => ({ ...m, unusual: Math.abs(m.z) >= UNUSUAL_Z, text: sentenceOf(m) }));
  const un = unranked.sort((a, b) => Math.abs(b.chgBp) - Math.abs(a.chgBp)).slice(0, top).map(m => ({ ...m, text: sentenceOf(m) }));
  const note = [`ranked by |z| among ${cand.length} dated 1-day moves`, staleN ? `${staleN} stale 2y row${staleN === 1 ? '' : 's'} left out` : '', noZ ? `${noZ} with too little history for a z` : '',
    un.length ? `${unranked.length} priced-path move${unranked.length === 1 ? '' : 's'} not ranked: the snapshot history is too short for a z` : ''].filter(Boolean).join('; ');
  return { moves: rows, unranked: un, note };
}

// ── the store ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * inputs: { yield2y (the yield-2y core envelope), series ({ CCY: [{ date, value }] }: the 2y store's points, read through js/core/yield2y.js readStore),
 * cbPricing (the cb-pricing core envelope), policyRates (the /api/policy-rates body: rates[CCY] { rate, asOf, source }, warnings[]), snaps (the stored
 * snapshot rows), macro ({ us2y, us10y }: the core macro series' points) }. today = the London date (YYYY-MM-DD).
 */
export function coreStore({ yield2y = null, series = null, cbPricing = null, policyRates = null, snaps = [], macro = null } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const rows = yield2y?.data?.ccys ?? {}, banks = cbPricing?.data?.banks ?? {}, legs = {}, ccys = {}, qItems = {};
  for (const c of CCYS) legs[c] = legSeries(series?.[c], rows[c]?.estimate?.estimated ? rows[c].estimate.points : null, today);
  const curSnap = snapRow(cbPricing, today, now), polWarn = c => (policyRates?.warnings ?? []).filter(w => w?.ccy === c).map(w => w.why).join('; ') || null;
  for (const c of CCYS) {
    const s = legs[c], off = s.filter(p => !p.estimated).at(-1) ?? null, newest = s.at(-1) ?? null, src = rows[c]?.source?.label ?? null;
    const st = staleOf(off?.date ?? null, today, `${c} 2y: the newest official print`);
    const y2 = { level: off ? r4(off.value) : null, date: off?.date ?? null, official: !!off,
      newest: newest ? { level: r4(newest.value), date: newest.date, estimated: newest.estimated, source: newest.estimated ? (rows[c]?.estimate?.source ?? 'a proxy series') : src } : null,
      source: src, chg: s.length ? allChanges(s.map(p => ({ date: p.date, v: p.value * 100 }))) : null, n: s.length, ...st,
      staleWhy: st.stale ? (off ? `${st.staleWhy}${src ? `: ${src} has published nothing newer` : ''}` : `no 2y series held for ${c}${rows[c]?.source?.error ? ` (${String(rows[c].source.error).slice(0, 160)})` : ''}`) : null };
    let gap = c === 'USD' ? null : { vs: 'USD', ...gapOf(s, legs.USD, today, [c, 'USD']) };
    const p = policyRates?.rates?.[c] ?? null, b = banks[c] ?? null, priced = b?.status === 'priced';
    const policy = p && fin(num(p.rate)) ? { rate: num(p.rate), asOf: p.asOf ?? null, source: p.source ?? null, fromDecision: p.fromDecision ?? null, carried: !!p.carried, warning: polWarn(c) }
      : { rate: fin(num(b?.policy)) ? num(b.policy) : null, asOf: null, source: fin(num(b?.policy)) ? 'the cb-pricing store (no dated policy rate was read)' : null, fromDecision: null, carried: false, warning: polWarn(c) };
    const pricing = { status: b?.status ?? 'none', nextMeeting: b?.next?.date ?? null, nextBp: priced ? b.next?.stepBp ?? null : null, m12Bp: priced ? b.m12?.bp ?? null : null, m12Date: priced ? b.m12?.date ?? null : null,
      weekBp: priced ? b.m12?.w1Bp ?? null : null, asOf: b?.source?.asOf ?? null, carried: !!b?.source?.carried, ...(priced && b.alt?.next?.date === b.next?.date && fin(num(b.alt.next.stepBp)) ? { alt: { nextBp: r1(num(b.alt.next.stepBp)), asOf: b.alt.asOf ?? null, curve: !b.alt.laptop } } : {}), pulledAt: b?.source?.pulledAt ?? null, source: b?.source?.label ?? null, withheld: b?.withheld ?? null,
      why: priced ? null : b?.status === 'withheld' ? `withheld by the cb-pricing check: ${b.withheld}` : (b?.notes?.[0] ?? 'no priced path held for this bank'),
      moved: pricingMove(snaps, c, curSnap.banks[c] ?? null, today) };
    const prevSnap = (snaps ?? []).filter(x => x?.date < today).at(-1) ?? null;
    const qi = Q.item([
      Q.rule('fresh-2y', !y2.stale, 'warn', y2.staleWhy),
      gap ? Q.rule('common-date', gap.ok && !gap.stale, 'warn', gap.staleWhy) : null,
      gap?.ok ? Q.arithmetic('gap-arith', gap.bp, (gap.legs.a.level - gap.legs.b.level) * 100, { tol: 0.06, what: `${c} 2y minus USD 2y on ${gap.date}` }) : null,
      gap?.ok ? Q.inRange('gap-range', Math.abs(gap.bp), { soft: [0, 800], hard: [0, 2000], unit: 'bp' }) : null,
      Q.rule('policy', fin(policy.rate) && !!policy.asOf && !policy.warning, 'warn', policy.warning ?? (fin(policy.rate) ? 'the policy rate carries no date' : 'no policy rate held')),
      Q.rule('pricing', priced, 'warn', pricing.why),
      priced ? Q.rule('snapshot', !!prevSnap && (dayMs(today) - dayMs(prevSnap.date)) / 864e5 <= SNAP_MAX_AGE_D, 'warn', pricing.moved.why ?? 'no snapshot from a previous day') : null,
    ]);
    qItems[c] = qi;
    if (qi.status === 'fail' && gap) gap = { ...gap, ok: false, bp: null, chg: null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') };
    const whys = [y2.stale ? y2.staleWhy : null, gap && gap.stale && !y2.stale ? gap.staleWhy : null].filter(Boolean);
    ccys[c] = { ccy: c, bank: BANK[c], y2, gap, policy, pricing, stale: whys.length > 0, staleWhy: whys.length ? whys.join('; ') : null };
  }
  const pairs = {};
  for (const name of PAIRS) {
    const a = name.slice(0, 3), b = name.slice(3), g = gapOf(legs[a], legs[b], today, [a, b]);
    pairs[name] = { base: a, quote: b, ok: g.ok, bp: g.bp, date: g.date, estimated: g.estimated, legs: g.legs, chg: g.chg, stale: g.stale, staleWhy: g.staleWhy };
  }
  const ranked = rankMoves(ccys, today);
  const held = CCYS.filter(c => ccys[c].y2.official), staleC = CCYS.filter(c => ccys[c].stale);
  const y2Newest = held.map(c => ccys[c].y2.newest.date).sort().at(-1) ?? null, times = [y2Newest ? dayMs(y2Newest) : NaN, Date.parse(String(cbPricing?.asOf ?? ''))].filter(fin);
  const prevSnap = (snaps ?? []).filter(x => x?.date < today).at(-1) ?? null, firstSnap = (snaps ?? [])[0] ?? null;
  const ageH = iso => { const t = Date.parse(String(iso ?? '')); return fin(t) ? Math.round((now - t) / 36e4) / 10 : null; };
  const sources = [
    { id: 'yield-2y', label: 'core dataset yield-2y (each issuer\'s official daily 2-year yield)', asOf: yield2y?.asOf ?? null, ageH: ageH(yield2y?.asOf) },
    { id: 'cb-pricing', label: 'core dataset cb-pricing (the priced path per bank)', asOf: cbPricing?.asOf ?? null, ageH: ageH(cbPricing?.asOf) },
    { id: 'policy-rates', label: '/api/policy-rates (each bank\'s own series, a decision print laid over a lagging one)', asOf: policyRates?.fetchedAt ?? null, ageH: ageH(policyRates?.fetchedAt) },
    { id: 'macro-series', label: 'core dataset macro-series (US 2-year and 10-year closes, for data.us)', asOf: (macro?.us10y ?? []).at(-1)?.date ?? null, ageH: ageH((macro?.us10y ?? []).at(-1)?.date) },
    { id: SNAP_KV, label: `stored daily cb-pricing snapshots (${(snaps ?? []).length} days${firstSnap ? `, from ${firstSnap.date}` : ''})`, asOf: prevSnap?.savedAt ?? null, ageH: ageH(prevSnap?.savedAt) },
  ];
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: held.length > 0 || Object.keys(banks).length > 0, version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: times.length ? new Date(Math.max(...times)).toISOString() : null, stale: staleC.length > 0,
    staleWhy: staleC.length ? staleC.map(c => `${c}: ${ccys[c].staleWhy}`).join(' | ') : null, sources,
    data: { today, ccys, us: usCurveOf(macro ?? {}, today), pairs, moves: ranked.moves, unranked: ranked.unranked, movesNote: ranked.note,
      snapshots: { stored: (snaps ?? []).length, first: firstSnap?.date ?? null, previous: prevSnap?.date ?? null, kv: SNAP_KV },
      rules: { freshMaxBd: FRESH_MAX_BD, zWindow: Z_WINDOW, zMinN: Z_MIN_N, unusualZ: UNUSUAL_Z, horizons: HORIZONS, snapMaxAgeD: SNAP_MAX_AGE_D } },
    notes: ['2y gap = that currency\'s 2-year government yield minus the US 2-year, in basis points, both read on the SAME date (the date is on the row). Nothing is carried forward: a stale leg keeps its own date and is flagged.',
      'Changes are over 1, 5 and 20 observations of the common-date series; z = the change against the same series\' earlier changes of that length (at most 250; n on each).',
      `The 2y store keeps about 90 daily points, so n is at most about 88 today, not 250: the z says how the move compares with the last four months, not the last year.`,
      'Priced path: from cb-pricing (PRICED, NOT FORECAST). "Moved" is against this dataset\'s own stored snapshot of the previous day; a null always carries its reason.',
      'Description only: none of these figures says which way a market should go (the 2y yield-spread sleeve is a tested null for direction on this desk).',
      ...(policyRates?.warnings ?? []).map(w => `Policy rate ${w.ccy}: ${w.why}.`)] });
}
