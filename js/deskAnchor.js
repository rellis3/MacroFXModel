// js/deskAnchor.js: the desk-anchor daily snapshot (forge/DESK_ANCHOR_COMPOSITE_PREREG.md section 3.6).
// Each London weekday 06:00-06:30 (after the V1/V2 bias issues, before the 06:45 desk run) server.js stores, write once, what the
// two candidate anchors said per currency: the factor scorecard (/api/fx-factors, the anchor the desk uses today) and the core
// fundamental pillars (/api/core/fundamental-core). The factor scorecard was never stored day by day before 2026-12-03, so this
// record is the only history arms (a) factors and (c) layered will ever have. Nothing is back-filled; a missed day is a gap.
// V1 / V2 are referenced by date (their own write-once stores), not copied. The layered arm is computed by the scorer, not stored.
// Pure: no I/O. KV keys desk_anchor_<date> and desk_anchor_index (kv.js prefix rule desk_anchor_).

export const VERSION = 'desk-anchor-1';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const WINDOW = { fromH: 6, fromM: 0, toH: 6, toM: 30 };   // London clock
export const key = date => `desk_anchor_${date}`;
export const INDEX_KEY = 'desk_anchor_index';

const fin = x => typeof x === 'number' && Number.isFinite(x);
const r3 = x => (fin(x) ? Math.round(x * 1000) / 1000 : null);

/** Is London clock time (h, m) inside the capture window? */
export function inWindow(h, m) {
  const t = h * 60 + m;
  return t >= WINDOW.fromH * 60 + WINDOW.fromM && t < WINDOW.toH * 60 + WINDOW.toM;
}

/**
 * One day's record. fxf = the /api/fx-factors body (js/terminal/factorScorecardCore.js buildScorecard + sources/errors);
 * core = the /api/core/fundamental-core envelope; refs = { v1Date, v2Date } of the stored bias issues the scorer joins.
 */
export function snapshot({ date, fxf, core, refs = {}, now = Date.now() }) {
  const rows = Object.fromEntries((fxf?.rows ?? []).map(r => [r.ccy, r]));
  const cur = core?.data?.currencies ?? {};
  const currencies = {};
  for (const c of CCYS) {
    const r = rows[c], f = cur[c];
    currencies[c] = {
      factors: r ? {
        z: r3(r.composite?.z), n: r.composite?.n ?? null, of: r.composite?.of ?? null,
        byFactor: Object.fromEntries(Object.entries(r.factors ?? {}).map(([k, v]) => [k, r3(v?.z)])),
      } : null,
      fundamental: f ? {
        composite: r3(f.composite), flat: r3(f.dimMeanComposite), dir: f.dir ?? null, rank: f.rank ?? null,
        pillars: Object.fromEntries(Object.entries(f.pillars ?? {}).map(([k, p]) => [k, { score: r3(p?.score), coverage: p?.coverage ?? null, of: p?.of ?? null }])),
        factorsScored: f.factorsScored ?? null, asOf: f.asOf ?? null, stale: f.stale ?? [],
      } : null,
    };
  }
  const missing = [];
  if (!fxf?.rows?.length) missing.push('fx-factors');
  if (!core?.ok) missing.push('fundamental-core');
  return {
    version: VERSION, date, storedAt: new Date(now).toISOString(),
    factors: fxf ? { builtAt: fin(fxf.at) ? new Date(fxf.at).toISOString() : (fxf.at ?? null), deadband: fxf.deadband ?? null, asOf: fxf.asOf ?? null, errors: fxf.errors ?? {} } : null,
    fundamental: core ? { version: core.version ?? null, builtAt: core.builtAt ?? null, asOf: core.asOf ?? null, stale: !!core.stale, staleWhy: core.staleWhy ?? null } : null,
    refs: { v1Date: refs.v1Date ?? null, v2Date: refs.v2Date ?? null },
    missing, currencies,
  };
}
