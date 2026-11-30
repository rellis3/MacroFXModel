/**
 * The desk's own rule engines as one compact section for the Head (owner 2026-11-29, single voice). The bias engine (a rule-based checklist
 * per currency) and the Bias process (rules plus an AI review, per market) used to run beside the desk run, each with its own call on the
 * site, and the Head never read them. They are now inputs: the Head reads their calls and says why where it differs, and the site shows them
 * as agree / disagree under the book's call. Pure. Tested in js/deskEngines.test.mjs.
 */
const fin = Number.isFinite;
const sg = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}` : '?');

/** be: /api/bias-engine; bp: /api/desk-bias-process. Returns [[title, content], ...] for buildStagePrompt sections (empty when neither loaded). */
export function engineSections(be, bp, fxf = null) {
  const out = [];
  if (be?.currencies && typeof be.currencies === 'object') {
    const ccy = Object.fromEntries(Object.entries(be.currencies).map(([c, v]) => [c, `${v?.dir ?? '?'} ${sg(v?.score)}${(v?.drivers ?? []).length ? `; top: ${[...v.drivers].sort((a, b) => Math.abs(b.contrib ?? 0) - Math.abs(a.contrib ?? 0)).slice(0, 2).map(d => `${d.label} ${sg(d.contrib)}`).join(', ')}` : ''}`]));
    out.push(['Bias engine, per currency (rule-based checklist; its back-test at 1, 5 and 20 days is underpowered, so no direction skill is proven: an input to weigh, not a verdict)', { asOf: be.asOf ?? be.date ?? null, currencies: ccy }]);
  }
  if (bp?.markets && typeof bp.markets === 'object') {
    const mk = {};
    for (const [n, m] of Object.entries(bp.markets)) { const c = m?.call ?? m?.system; if (c?.dir) mk[n] = `${c.dir}${fin(c.conviction) ? ` c${c.conviction}` : ''}${c.by ? ` (${c.by})` : ''}`; }
    if (Object.keys(mk).length) out.push(['Bias process, per market (rules plus an AI review of structure, macro, positioning and events; no forward record yet)', { date: bp.date ?? null, markets: mk }]);
  }
  // prereg A21: the FX factor scorecard (/api/fx-factors, js/terminal/factorScorecardCore.js): per currency the composite and each factor's z
  if (Array.isArray(fxf?.rows) && fxf.rows.length) {
    const cur = {};
    for (const r of fxf.rows) {
      const parts = Object.entries(r.factors ?? {}).filter(([, f]) => fin(f?.z)).map(([k, f]) => `${k} ${sg(f.z)}`).join(', ');
      const c = r.composite; cur[r.ccy] = `${fin(c?.z) ? `composite ${sg(c.z)} (${c.n}/${c.of})` : 'composite: too few factors'}${parts ? `; ${parts}` : ''}`;
    }
    out.push(['FX factor scorecard, per currency (z-scores: carry, rates momentum, value, price momentum, positioning (specs long; contrarian in the composite), data surprise, risk beta (not in the composite), terms of trade (AUD, NZD, CAD only); descriptive: no factor is validated in the Evidence Book)', { at: fxf.at ?? null, currencies: cur }]);
  }
  return out;
}
