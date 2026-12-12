// js/core/tga.js: CORE BRAIN, layer 1. Dataset: THE TREASURY GENERAL ACCOUNT, all three published definitions, side by side, each under its own name.
//
// WHY THIS FILE EXISTS (2026-12-12, validation pass "three different TGA definitions across the plumbing boards"). The Treasury's cash at the Fed is
// published three ways, and the boards used all three without saying which, so the terminal showed 867.5 on one card and 823.0 on another for the
// same date. They are different numbers on purpose and are NOT merged here:
//   weekAverage     H.4.1 average of the week's daily balances, week ending Wednesday (FRED WTREGEN, $M)
//   wednesdayLevel  H.4.1 balance at the close of Wednesday (FRED WDTGAL, $M)
//   dailyClose      the Daily Treasury Statement's closing balance, each business day (Fiscal Data, via js/treasuryDts.js, $bn)
// A reader takes the one it means from here (loadTga) and shows that series' label. Values: $bn, converted once here exactly as the readers did
// (FRED x 1e-3; the DTS already in $bn), so a reader that moves onto this file gets the same numbers to the bit.
//
// Pure except loadTga, whose fetchers are passed in (server.js wires the FRED door and js/treasuryDts.js). Tested in js/core/tga.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'tga', VERSION = 'core-tga-1';

export const TGA = Object.freeze({
  weekAverage: Object.freeze({ kind: 'weekAverage', source: 'fred', id: 'WTREGEN', cadence: 'weekly', rawUnit: '$M',
    label: 'Treasury General Account (H.4.1 week average)', meaning: 'average of the daily balances over the week ending Wednesday (Fed H.4.1, FRED WTREGEN)' }),
  wednesdayLevel: Object.freeze({ kind: 'wednesdayLevel', source: 'fred', id: 'WDTGAL', cadence: 'weekly', rawUnit: '$M',
    label: 'Treasury General Account (H.4.1 Wednesday level)', meaning: 'balance at the close of Wednesday (Fed H.4.1, FRED WDTGAL)' }),
  dailyClose: Object.freeze({ kind: 'dailyClose', source: 'treasury-dts', id: 'TGA_DTS', cadence: 'daily', rawUnit: '$bn',
    label: 'Treasury General Account (daily closing balance, Treasury statement)', meaning: 'closing balance each business day (Daily Treasury Statement, Fiscal Data operating cash balance)' }),
});
export const KINDS = Object.keys(TGA);

export const QUALITY = [
  { id: 'schedule', what: 'a new value on the series’ own cadence (H.4.1 weekly; the DTS each business day)', warn: '2-30 cadences behind', fail: 'over 30' },
  { id: 'empty', what: 'the series holds values', fail: 'none' },
  { id: 'order', what: 'dates strictly ascending', fail: 'they are not' },
  { id: 'range', what: 'a TGA in $bn', warn: 'outside 0 to 2,000', fail: 'outside -1 to 5,000 (a units fault: $M read as $bn)' },
  { id: 'same-wednesday', what: 'the DTS close on the latest Wednesday against the H.4.1 Wednesday level (the same balance, two publishers)', warn: 'over $1bn apart' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);

/** One raw value to $bn, the way the readers converted it (FRED $M x 1e-3; the DTS is already $bn). */
export const toBn = (kind, v) => (TGA[kind].source === 'fred' ? v * 1e-3 : v);

/**
 * One definition's points in $bn, ascending: [{ date, value }].
 * fetchFred(id, from) -> Map or [[date, value]] in FRED units; fetchDts(from) -> Map or [[date, $bn]] (js/treasuryDts.js fetchDtsTga).
 */
export async function loadTga(kind, { from, fetchFred = null, fetchDts = null } = {}) {
  const d = TGA[kind]; if (!d) throw new Error(`core tga: ${kind} is not a TGA definition (${KINDS.join(', ')})`);
  const fetcher = d.source === 'fred' ? fetchFred : fetchDts;
  if (typeof fetcher !== 'function') throw new Error(`core tga: no fetcher for ${kind} (${d.source})`);
  const rows = d.source === 'fred' ? await fetcher(d.id, from) : await fetcher(from);
  return [...rows].filter(([date, v]) => typeof date === 'string' && fin(v)).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([date, v]) => ({ date, value: toBn(kind, v) }));
}

/** As a Map(date -> $bn), the shape most readers hold. */
export const asMap = pts => new Map(pts.map(p => [p.date, p.value]));

const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const isWed = d => new Date(`${d}T12:00:00Z`).getUTCDay() === 3;

export function seriesOf(kind, pts) {
  const d = TGA[kind], xs = (pts ?? []).filter(p => p && typeof p.date === 'string' && fin(p.value));
  const last = xs.at(-1) ?? null, prev = xs.at(-2) ?? null;
  return { kind, id: d.id, label: d.label, meaning: d.meaning, cadence: d.cadence, unit: '$bn', n: xs.length, from: xs[0]?.date ?? null,
    last: last ? { date: last.date, value: r1(last.value) } : null, prev: prev ? { date: prev.date, value: r1(prev.value) } : null,
    chg: last && prev ? r1(last.value - prev.value) : null };
}

function qualityOf(kind, m, pts, now) {
  const xs = (pts ?? []).filter(p => p && fin(p.value)), dates = xs.map(p => p.date);
  return Q.item([
    m.last ? Q.onSchedule('schedule', { last: `${m.last.date}T23:00:00Z`, cadenceDays: TGA[kind].cadence === 'weekly' ? 7 : 1, market: TGA[kind].cadence === 'daily', label: `${kind} (${TGA[kind].id})` }, now) : null,
    Q.rule('empty', m.n > 0, 'fail', 'no values held'),
    m.n > 1 ? Q.rule('order', dates.every((d, i) => i === 0 || d > dates[i - 1]), 'fail', 'dates not strictly ascending') : null,
    m.last ? Q.inRange('range', m.last.value, { soft: [0, 2000], hard: [-1, 5000], unit: '$bn' }) : null,
  ]);
}

/** The latest Wednesday every definition holds, the three values side by side (they differ by meaning, not by error). */
export function sameWednesday(byKind) {
  const sets = KINDS.map(k => new Map((byKind[k] ?? []).map(p => [p.date, p.value])));
  const weds = [...sets[1].keys()].filter(d => isWed(d) && sets.every(s => s.has(d))).sort();
  const d = weds.at(-1); if (!d) return null;
  const v = Object.fromEntries(KINDS.map((k, i) => [k, r1(sets[i].get(d))]));
  return { date: d, ...v, weekAverageMinusLevel: r1(sets[0].get(d) - sets[1].get(d)), dailyCloseMinusLevel: r1(sets[2].get(d) - sets[1].get(d)) };
}

/** The core store from { weekAverage, wednesdayLevel, dailyClose } point lists ($bn) and the fetch errors. */
export function coreStore({ series = {}, errors = {} } = {}, now = Date.now()) {
  const out = {}, qItems = {};
  for (const k of KINDS) {
    const pts = series[k];
    if (!pts) { out[k] = { ...seriesOf(k, []), missing: errors[k] ?? 'not loaded' }; continue; }
    const m = seriesOf(k, pts), qi = qualityOf(k, m, pts, now);
    qItems[k] = qi;
    out[k] = qi.status === 'fail' ? { ...m, last: null, prev: null, chg: null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : m;
  }
  const wed = sameWednesday(series);
  if (wed) qItems.sameWednesday = Q.item([Q.agree('same-wednesday', wed.dailyClose, wed.wednesdayLevel, { tol: 1, unit: '$bn', what: 'the H.4.1 Wednesday level' })]);
  const newest = KINDS.map(k => out[k].last?.date).filter(Boolean).sort().at(-1) ?? null, asOf = newest ? `${newest}T23:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null, stale = ageH == null || ageH > 5 * 24;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: KINDS.some(k => out[k].last), version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no TGA value held' : `newest TGA value ${newest} is ${Math.round(ageH / 24)} days old`) : null,
    sources: KINDS.map(k => ({ id: TGA[k].id, label: TGA[k].label, asOf: out[k].last ? `${out[k].last.date}T23:00:00.000Z` : null })),
    data: { series: out, sameWednesday: wed },
    notes: ['Three published definitions of the same account, kept apart: the H.4.1 week average (WTREGEN) is an average over the week, the H.4.1 Wednesday level (WDTGAL) and the Treasury statement close are point balances. Readers name the one they show.',
      ...KINDS.filter(k => out[k].missing).map(k => `${k} not loaded: ${out[k].missing}`)] });
}
