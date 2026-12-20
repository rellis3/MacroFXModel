// js/core/countryRegime.js: CORE BRAIN, layer 3 (derived engines). Dataset: COUNTRY-REGIME, the growth x inflation state of each of the eight economies.
//
// WHY THIS FILE EXISTS (owner, 2026-12-19: "the macro layer explains US currency and markets but we need similar for German, UK, Canadian, Japan,
// Swiss, euro etc."). The series quadrant (js/regimeCore.js, /api/regime) reads the US, and GBP / EUR / CAD where a second source is wired; Japan,
// Switzerland, Australia and New Zealand had no read at all. The macro scorecard (layer 2, fundamental-core) already scores growth, labour, demand and
// inflation for all eight on one scale, so this file reads the quadrant for every economy from those pillars: one method, one scale, eight economies.
//
// WHAT IT IS: per economy, a growth score (mean of the growth, labour and demand pillars), an inflation score (the inflation pillar), the quadrant
// they put the economy in (goldilocks / reflation / stagflation / deflation, or "mixed" when a score sits inside the band), the policy path the
// market prices (cb-pricing), and, where the series quadrant exists, whether the two methods agree.
//
// WHAT IT IS NOT: a forecast. growth-inflation-quadrant-usd / -gold / -idx (2026-11-15) are UNDERPOWERED: the quadrant, point in time, tilts nothing
// measurable for the dollar or indices over 1-8 weeks. This is the backdrop a bias is explained against. It casts no vote anywhere.
//
// Germany: German-only releases are not held on the core, so the DAX reads the euro area (the ECB sets its rates). Said on the row, not hidden.
//
// Reads (in process): fundamental-core (L2), cb-pricing (L1), the series quadrant per currency (js/regimeCore.js, as /api/regime serves it).
// Pure: no fetch, no clock (now is passed in). Tested in js/core/countryRegime.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'country-regime', VERSION = 'core-cr-1';

/** The eight economies. markets = the index markets that read this economy as home (asset-bias). */
export const ECONOMIES = [
  { ccy: 'USD', name: 'United States', bank: 'Fed', markets: ['US500', 'NAS100', 'US30', 'US2000'] },
  { ccy: 'EUR', name: 'Euro area', bank: 'ECB', markets: ['DE40'], note: 'Germany reads the euro area: German-only releases are not held on the core' },
  { ccy: 'GBP', name: 'United Kingdom', bank: 'BoE', markets: ['UK100'] },
  { ccy: 'JPY', name: 'Japan', bank: 'BoJ', markets: ['JP225'] },
  { ccy: 'CHF', name: 'Switzerland', bank: 'SNB', markets: [] },
  { ccy: 'CAD', name: 'Canada', bank: 'BoC', markets: [] },
  { ccy: 'AUD', name: 'Australia', bank: 'RBA', markets: [] },
  { ccy: 'NZD', name: 'New Zealand', bank: 'RBNZ', markets: [] },
];
export const CCYS = ECONOMIES.map(e => e.ccy);
export const GROWTH_PILLARS = ['growth', 'labour', 'demand'];

/** Frozen descriptive cut-offs (set before any outcome was looked at; nothing here is fitted). */
export const RULES = {
  band: 0.15,          // |score| under this reads FLAT: the scorecard's own deadband (js/core/fundamentalCore.js CORE_DEADBAND)
  minGrowthPillars: 2, // of growth, labour, demand: fewer is a thin read (shown, flagged)
  policyBp: 25,        // priced 12-month path beyond +/- one standard move reads as hikes / cuts priced
  staleDays: 75,       // newest pillar input older than this: the economy's data has stopped arriving
};

export const QUADRANTS = {
  goldilocks: { label: 'Goldilocks', what: 'growth firm, inflation soft' },
  reflation: { label: 'Reflation', what: 'growth firm, inflation hot' },
  stagflation: { label: 'Stagflation', what: 'growth weak, inflation hot' },
  deflation: { label: 'Deflation / slowdown', what: 'growth weak, inflation soft' },
};
const QUAD = { '+-': 'goldilocks', '++': 'reflation', '-+': 'stagflation', '--': 'deflation' };

export const QUALITY = [
  { id: 'range', what: 'growth and inflation scores inside -1..+1 (the scorecard scale)', fail: 'outside it (a units fault)' },
  { id: 'thin', what: `at least ${RULES.minGrowthPillars} of the 3 growth-side pillars and the inflation pillar scored`, warn: 'fewer: a thin read' },
  { id: 'schedule', what: `the newest pillar input is within ${RULES.staleDays} days`, warn: 'older: the data has stopped arriving' },
  { id: 'future', what: 'no input dated after now', fail: 'dated in the future' },
  { id: 'methods', what: 'the scorecard quadrant and the series quadrant agree where both exist', warn: 'they disagree (shown side by side)' },
];

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
const DAY = 864e5;

/** UP / FLAT / DOWN for a score against the band. */
export const stateOf = (x, band = RULES.band) => (!fin(x) ? null : x > band ? 'UP' : x < -band ? 'DOWN' : 'FLAT');
/** The quadrant from two scores: `quadrant` only when both are outside the band; `lean` is the nearest quadrant by sign alone. */
export function quadrantOf(growth, inflation, band = RULES.band) {
  if (!fin(growth) || !fin(inflation)) return { quadrant: null, lean: null, clear: false };
  const lean = QUAD[`${growth > 0 ? '+' : '-'}${inflation > 0 ? '+' : '-'}`];
  const clear = Math.abs(growth) > band && Math.abs(inflation) > band;
  return { quadrant: clear ? lean : null, lean, clear };
}
const policyWord = bp => (!fin(bp) ? null : bp >= RULES.policyBp ? 'hikes priced' : bp <= -RULES.policyBp ? 'cuts priced' : 'on hold priced');

/**
 * The core store. inputs = { fundamental (the fundamental-core envelope), cbPricing (the cb-pricing envelope),
 * series ({ CCY: { now: regimeCore.regimeNow(...) } }, the series quadrant as /api/regime holds it; may be null) }.
 */
export function coreStore(inputs = {}, now = Date.now()) {
  const cs = inputs.fundamental?.data?.currencies ?? {}, banks = inputs.cbPricing?.data?.banks ?? {}, ser = inputs.series ?? {};
  const economies = {}, qItems = {}, stale = [];
  for (const e of ECONOMIES) {
    const c = cs[e.ccy] ?? {}, p = c.pillars ?? {};
    const legs = GROWTH_PILLARS.map(k => ({ k, v: num(p[k]?.score), asOf: p[k]?.asOf ?? null })).filter(x => fin(x.v));
    const growth = legs.length ? mean(legs.map(x => x.v)) : NaN, inflation = num(p.inflation?.score);
    const q = quadrantOf(growth, inflation), gS = stateOf(growth), iS = stateOf(inflation);
    const bp = num(banks[e.ccy]?.m12?.bp), w1 = num(banks[e.ccy]?.m12?.w1Bp);
    const s = ser[e.ccy]?.now ?? null;
    const asOf = [...legs.map(x => x.asOf), p.inflation?.asOf].filter(Boolean).sort().at(-1) ?? null;
    const ageDays = asOf ? Math.floor((now - Date.parse(`${String(asOf).slice(0, 10)}T00:00:00Z`)) / DAY) : null;
    const thin = legs.length < RULES.minGrowthPillars || !fin(inflation);
    const word = q.quadrant ?? q.lean;
    const agrees = s?.regime && word ? s.regime === word : null;
    const gW = gS === 'UP' ? 'growth firm' : gS === 'DOWN' ? 'growth weak' : gS === 'FLAT' ? 'growth flat' : 'growth not held';
    const iW = iS === 'UP' ? 'inflation hot' : iS === 'DOWN' ? 'inflation soft' : iS === 'FLAT' ? 'inflation near its norm' : 'inflation not held';
    const line = !word ? `${e.name}: not enough scored pillars for a read`
      : `${e.name}: ${q.clear ? QUADRANTS[word].label.toUpperCase() : `MIXED, leaning ${QUADRANTS[word].label.toLowerCase()}`} (${gW}, ${iW})`
        + `${fin(bp) ? `; ${e.bank} ${policyWord(bp)} (${bp > 0 ? '+' : ''}${Math.round(bp)} bp over ~12 months)` : ''}`
        + `${agrees === false ? `; the series method reads ${s.label ?? s.regime} since ${s.since}` : ''}`;
    economies[e.ccy] = {
      ccy: e.ccy, name: e.name, bank: e.bank, markets: e.markets, note: e.note ?? null,
      growth: r2(growth), inflation: r2(inflation), growthState: gS, inflationState: iS,
      quadrant: q.quadrant, lean: q.lean, clear: q.clear, label: word ? QUADRANTS[word].label : null, what: word ? QUADRANTS[word].what : null,
      pillars: Object.fromEntries([...GROWTH_PILLARS, 'inflation', 'rates', 'external'].map(k => [k, p[k] ? { score: r2(num(p[k].score)), asOf: p[k].asOf ?? null } : null])),
      growthLegs: legs.map(x => x.k), thin,
      policy: fin(bp) ? { bp12m: Math.round(bp), w1Bp: fin(w1) ? Math.round(w1) : null, stance: policyWord(bp), asOf: banks[e.ccy]?.source?.asOf ?? null } : null,
      series: s ? { regime: s.regime, label: s.label ?? null, since: s.since ?? null, months: s.months ?? null, previous: s.previous?.regime ?? null,
        watchFor: s.watchFor ?? null, agrees } : null,
      line, asOf, ageDays,
    };
    qItems[e.ccy] = Q.item([
      Q.inRange('range', Math.max(Math.abs(fin(growth) ? growth : 0), Math.abs(fin(inflation) ? inflation : 0)), { hard: [0, 1] }),
      Q.rule('thin', !thin, 'warn', `${legs.length} of 3 growth-side pillars${fin(inflation) ? '' : ', no inflation pillar'}`),
      asOf ? Q.rule('schedule', ageDays <= RULES.staleDays, 'warn', `newest pillar input ${asOf} (${ageDays} days)`) : null,
      asOf ? Q.notFuture('future', `${String(asOf).slice(0, 10)}T00:00:00Z`, now, 32 * DAY) : null,   // pillar dates are period dates: a print for this month is dated its first day
      agrees == null ? null : Q.rule('methods', agrees, 'warn', `scorecard reads ${word}, series reads ${s.regime}`),
    ]);
    if (fin(ageDays) && ageDays > RULES.staleDays) stale.push(`${e.ccy} newest input ${asOf}`);
  }
  const held = CCYS.filter(c => economies[c].lean);
  const counts = Object.fromEntries(Object.keys(QUADRANTS).map(k => [k, CCYS.filter(c => (economies[c].quadrant ?? economies[c].lean) === k).length]));
  const src = [['fundamental-core', 'Macro scorecard pillars (core L2)', inputs.fundamental?.asOf], ['cb-pricing', 'Central-bank pricing (core L1)', inputs.cbPricing?.asOf]];
  const sources = src.map(([id, label, at]) => { const t = Date.parse(String(at ?? '')); return { id, label, asOf: fin(t) ? new Date(t).toISOString() : null, ageH: fin(t) ? Math.round((now - t) / 36e5) : null }; });
  const times = sources.map(s => Date.parse(s.asOf)).filter(fin), unheld = CCYS.filter(c => !economies[c].lean);
  return envelope(DATASET, {
    ok: held.length >= 4, version: VERSION, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: stale.length > 0 || unheld.length > 0,
    staleWhy: [stale.length ? `no new input for over ${RULES.staleDays} days: ${stale.join(', ')}` : null, unheld.length ? `no read: ${unheld.join(', ')}` : null].filter(Boolean).join('; ') || null,
    sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'DESCRIPTIVE, NOT A FORECAST: the growth x inflation quadrant, point in time, tilts nothing measurable for the dollar or indices over 1-8 weeks (growth-inflation-quadrant-usd / -idx, UNDERPOWERED). It explains the backdrop and casts no vote.',
      `Growth score = the mean of the scorecard's growth, labour and demand pillars; inflation score = its inflation pillar (each -1..+1 against that economy's own history). Inside +/-${RULES.band} a score reads FLAT and the quadrant reads MIXED with a lean.`,
      'The series quadrant (rate of change of the raw series, js/regimeCore.js) exists for USD, GBP, EUR and CAD; where it does, both are shown and a disagreement is flagged. The two measure different things: the scorecard scores levels and trends against history, the series method scores 3-month change.',
      'Germany reads the euro area: German-only releases are not held on the core.',
    ],
    data: { rules: RULES, quadrants: QUADRANTS, order: CCYS, economies, counts },
  });
}
