/**
 * The desk's own rule engines as compact sections for the Head.
 *
 * Owner 2026-12-22 (prereg A26): the site keeps ONE bias system (swing book -> asset bias, /api/core/bias-call), and the Head is given that
 * system's call for every market (js/deskPublic.js keptSections, added by js/deskRun.js). The bias engine (V1, a rule-based checklist per
 * currency) and the Bias process (rules plus an AI review, per market) are NO LONGER direction inputs: from 2026-11-29 (A19) to 2026-12-22 the
 * Head read both and reconciled with them; neither is passed now, whatever the caller hands in, so a second direction cannot reach the prompt
 * by this route. What remains here is the FX factor scorecard (A21), which is descriptive and anchors the currency biases (A24).
 * Pure. Tested in js/deskEngines.test.mjs.
 */
const fin = Number.isFinite;
const sg = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}` : '?');

/**
 * _be, _bp: the bias engine and Bias process payloads older callers passed; ignored since 2026-12-22 (see above). fxf: /api/fx-factors.
 * Returns [[title, content], ...] for buildStagePrompt sections (empty when the scorecard is not loaded).
 */
export function engineSections(_be, _bp, fxf = null) {
  const out = [];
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
