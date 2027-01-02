/**
 * Central-bank reaction function, Taylor-rule style (Desk Terminal, Macro tab > Rates & central banks). Pure: no fetch, no DOM, no clock.
 *
 *   rule rate = r* + π + 0.5 × (π − π*) + 0.5 × output gap
 *   output gap (not held for any bank) = −2 × (u − u*)          (Okun's rule of thumb, 2:1)
 *
 * r* (the neutral REAL rate) and u* (the natural rate of unemployment) are STATED CONSTANTS per bank, below: change them here. They are
 * rough mid-points of the banks' own and the usual published estimates, rounded; reasonable people differ by a percentage point.
 * π is the latest headline CPI y/y we hold (Japan: national core CPI ex fresh food, the BoJ's usual gauge); u is the latest unemployment
 * rate we hold (euro area: Eurostat's euro-area rate). Every input carries its date.
 * 2026-12-29 (owner: "Yes, correct the ECB rate"): the ECB's u* was 3.5, chosen for Germany's rate, and stayed there when the unemployment input
 * became the euro area's. It is now 6.5, the European Commission's own estimate (AMECO ZNAWRU, EA21, 2026). Review it each spring and autumn.
 *
 * A RULE OF THUMB, not a forecast of the bank and not a signal. The gap to the policy rate says which way the simple rule leans, nothing more.
 */

import { roundBp } from './terminal/bpRound.js';

/** Per bank: inflation target π* (the mid-point of a band), neutral real rate r*, natural unemployment u*, and what each means. */
export const TAYLOR_BANKS = {
  USD: { bank: 'Fed', target: 2.0, rStar: 1.0, uStar: 4.2, notes: 'π* 2% (PCE target; CPI used, CPI runs a little above PCE). r* 1.0 (FOMC long-run dot ~3% less 2%). u* 4.2 (CBO / FOMC long-run).' },
  EUR: { bank: 'ECB', target: 2.0, rStar: 0.5, uStar: 6.5, notes: 'π* 2% HICP. r* 0.5 (ECB staff range about −0.5 to +1). u* 6.5 for the euro area (European Commission NAWRU, 21 countries, 2026: AMECO, November 2026).' },
  GBP: { bank: 'BoE', target: 2.0, rStar: 0.75, uStar: 4.5, notes: 'π* 2% CPI. r* 0.75 (BoE estimates 0 to 1.5). u* 4.5 (BoE / OBR equilibrium unemployment).' },
  JPY: { bank: 'BoJ', target: 2.0, rStar: 0.0, uStar: 2.5, notes: 'π* 2%. r* 0.0 (BoJ staff range about −1 to +0.5). u* 2.5. π is national core CPI ex fresh food.' },
  CAD: { bank: 'BoC', target: 2.0, rStar: 0.75, uStar: 6.0, notes: 'π* 2% (1-3% band). r* 0.75 (BoC nominal neutral 2.25-3.25% less 2%). u* 6.0.' },
  AUD: { bank: 'RBA', target: 2.5, rStar: 1.0, uStar: 4.25, notes: 'π* 2.5% (mid of 2-3%). r* 1.0 (RBA nominal neutral ~3.5% less 2.5%). u* 4.25 (RBA NAIRU estimates ~4-4.5).' },
  NZD: { bank: 'RBNZ', target: 2.0, rStar: 1.0, uStar: 4.5, notes: 'π* 2% (mid of 1-3%). r* 1.0 (RBNZ nominal neutral ~3% less 2%). u* 4.5 (RBNZ maximum sustainable employment estimate).' },
  CHF: { bank: 'SNB', target: 1.0, rStar: 0.0, uStar: 4.5, notes: 'π* 1% (mid of 0-2%). r* 0.0 (SNB estimates near zero). u* 4.5 for the ILO harmonised rate (the u held, not SECO\'s registered rate).' },
};
export const TAYLOR_CCYS = Object.keys(TAYLOR_BANKS);
export const INFL_WEIGHT = 0.5, GAP_WEIGHT = 0.5, OKUN = 2;

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = (v, d = 2) => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

/** The arithmetic, on its own (tested): returns each term and the rule rate, or null terms where an input is missing. */
export function taylorRate({ rStar, infl, target, gap = null, unemp = null, uStar = null }) {
  if (!fin(rStar) || !fin(infl) || !fin(target)) return { rate: null, why: 'needs r*, inflation and the target' };
  let g = gap, gapFrom = 'output gap';
  if (!fin(g)) { if (fin(unemp) && fin(uStar)) { g = -OKUN * (unemp - uStar); gapFrom = `Okun ${OKUN}:1 from unemployment`; } else return { rate: null, why: 'needs an output gap or unemployment', infl, rStar }; }
  const inflGapTerm = INFL_WEIGHT * (infl - target), gapTerm = GAP_WEIGHT * g;
  return { rate: rStar + infl + inflGapTerm + gapTerm, rStar, infl, inflGapTerm, gap: g, gapTerm, gapFrom };
}

/**
 * One row per bank.
 * cpi: { ccy: { value, date, measure } }   unemp: { ccy: { value, date } }   policy: { ccy: { rate, asOf, source } }
 * market: { ccy: { rate, month, source, asOf } } (the futures-implied rate about 12 months ahead) or null = pending.
 */
export function taylorBoard({ cpi = {}, unemp = {}, policy = {}, market = null, marketAsOf = null, banks = TAYLOR_BANKS, core = {} } = {}) {
  const rows = Object.entries(banks).map(([ccy, b]) => {
    const pi = cpi[ccy], u = unemp[ccy], p = policy[ccy], m = market?.[ccy] ?? null;
    const t = taylorRate({ rStar: b.rStar, infl: pi?.value, target: b.target, unemp: u?.value, uStar: b.uStar });
    const pr = fin(p?.rate) ? p.rate : null, mr = fin(m?.rate) ? m.rate : null;
    // the same rule on core inflation (2027-01-02): the headline rate carries the energy shock, which put seven of eight banks above 0.50 and told none apart
    const kc = core?.[ccy], tc = taylorRate({ rStar: b.rStar, infl: kc?.value, target: b.target, unemp: u?.value, uStar: b.uStar });
    const missing = [!fin(pi?.value) ? 'inflation' : null, !fin(u?.value) ? 'unemployment' : null, pr == null ? 'policy rate' : null].filter(Boolean);
    return { ccy, bank: b.bank, ok: fin(t.rate),
      rule: r2(t.rate), policy: pr, market: mr,
      ruleLessPolicyBp: fin(t.rate) && pr != null ? Math.round((t.rate - pr) * 100) : null,
      // the store's own basis points, rounded once by the site's one rule: rounding the rate first read the RBA at -46 where every other panel says -47 (-46.5)
      marketLessPolicyBp: mr != null && pr != null ? roundBp(fin(m?.bp) ? m.bp : (mr - pr) * 100) : null,
      terms: { rStar: b.rStar, infl: r2(t.infl ?? pi?.value ?? null), inflGapTerm: r2(t.inflGapTerm ?? null), gap: r2(t.gap ?? null), gapTerm: r2(t.gapTerm ?? null), gapFrom: t.gapFrom ?? null },
      inputs: {
        infl: pi && fin(pi.value) ? { value: pi.value, date: pi.date ?? null, measure: pi.measure ?? null } : null,
        unemp: u && fin(u.value) ? { value: u.value, date: u.date ?? null, measure: u.measure ?? null } : null,
        target: b.target, rStar: b.rStar, uStar: b.uStar,
        policy: pr != null ? { rate: pr, asOf: p.asOf ?? null, source: p.source ?? null } : null,
        market: mr != null ? { rate: mr, month: m.month ?? null, source: m.source ?? null, asOf: m.asOf ?? marketAsOf ?? null } : null,
      },
      ...(fin(tc.rate) ? { core: { rule: r2(tc.rate), infl: kc.value, date: kc.date ?? null, measure: kc.source ?? null, ruleLessPolicyBp: pr != null ? Math.round((tc.rate - pr) * 100) : null } } : {}),
      notes: b.notes, missing, marketWhy: mr != null ? null : (market ? 'no futures strip held for this bank' : 'pending: no futures pull held') };
  });
  const covered = rows.filter(r => r.ok).length;
  return { rows, covered, of: rows.length, marketAsOf,
    formula: `rule = r* + π + ${INFL_WEIGHT} × (π − π*) + ${GAP_WEIGHT} × gap; gap = −${OKUN} × (u − u*) (Okun) where no output gap is held`,
    caveat: 'A rule of thumb: r* and u* are stated constants (rounded mid-points of published estimates), inflation is headline CPI y/y (Japan core), and the rule ignores everything a bank actually weighs beyond these two gaps. Not a forecast, not a signal.' };
}

/**
 * The board's inputs from the stores the server already keeps (no new fetch):
 *   cpiStore    /api/cpi payload (KV cpi_v1): byCcy[ccy].dims.headlineLevel { latestYoy, latestDate }, byCcy[ccy].source (calendar prints)
 *   labourStore /api/labor-market payload (KV labor_market_v1): byCcy[ccy].dims.unemploymentTrend { latestLevel, latestDate }
 *   policy      /api/policy-rates rates { ccy: { rate, asOf, source } }
 *   cbx         /api/cb-expectations shape { asOf, banks: { ccy: { source, m12: { rate, month } } } } or null
 */
export function inputsFromStores({ cpiStore = null, labourStore = null, policy = {}, cbx = null } = {}) {
  const cpi = {}, unemp = {}, market = cbx?.banks ? {} : null;
  for (const ccy of TAYLOR_CCYS) {
    const c = cpiStore?.byCcy?.[ccy], h = c?.dims?.headlineLevel;
    if (fin(h?.latestYoy)) cpi[ccy] = { value: h.latestYoy, date: h.latestDate ?? null, measure: c.source ?? (ccy === 'USD' ? 'BLS CPI-U y/y (FRED CPIAUCSL)' : ccy === 'EUR' ? 'Eurostat HICP y/y, euro area (FRED)' : ccy === 'CHF' ? 'Eurostat HICP y/y, Switzerland (FRED)' : 'CPI y/y') };
    const u = labourStore?.byCcy?.[ccy]?.dims?.unemploymentTrend;
    if (fin(u?.latestLevel)) unemp[ccy] = { value: u.latestLevel, date: u.latestDate ?? null, measure: u.source ?? (ccy === 'EUR' ? 'Germany, harmonised (OECD via FRED)' : ccy === 'USD' ? 'BLS U-3 (FRED UNRATE)' : 'harmonised unemployment rate (OECD via FRED)') };
    const m = cbx?.banks?.[ccy]?.m12;
    if (market && fin(m?.rate)) market[ccy] = { rate: m.rate, ...(fin(m.bp) ? { bp: m.bp } : {}), month: m.month ?? null, source: cbx.banks[ccy].source ?? null, asOf: cbx.banks[ccy].asOf ?? cbx.asOf ?? null };
  }
  return { cpi, unemp, policy: policy ?? {}, market, marketAsOf: cbx?.asOf ?? null };
}
