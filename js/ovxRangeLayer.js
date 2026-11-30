/**
 * OPTIONAL OVX range layer on the ladder-v2 shadow, WTI and BRENT CFDs only (cboe-vol-indices-range, VALIDATED 2026-11-28;
 * forge/CBOE_VOL_INDICES_RANGE_PREREG.md, analysis/output/cboe-vol-indices-range/RESULTS.md). A LAYER: it never edits the
 * base. Off by default; the caller passes { on: true } to get anything back. Range size only, never direction.
 *
 *   sigma_layer(h) = sigma_base * sqrt(h) * exp(((x - mu) / sd) . beta - adj_offset)
 *   HL line p50/p75/p90 = widths_layer[tau] * sigma_layer       (% of the London-midnight open; h = 1 session or 5 sessions)
 *
 *   x (Lin) = [ ln(OVX / sqrt252 / sigma_base), ln OVX 1-close change, ln OVX 5-close change ]
 *   x (Ext) = decile flags [ lvl >= q90, lvl <= q10, d5 >= q90, d5 <= q10 ]   (lvl, d5 as above; edges frozen)
 *
 * Shipped cells, one form each (the form that VALIDATED): WTI 1d Lin, WTI 5d Ext (Lin UNDERPOWERED there), BRENT 1d Lin,
 * BRENT 5d Lin. Only the HL line was scored, so only HL lines are layered (each line its own calc; OH/OL/OC stay base).
 * Coefficients: js/ovxRangeLayerParams.json (scripts/cboe-vol-indices-range/freeze_ovx_layer.py, train to the 2026-08-21 lockbox).
 *
 * NO LOOKAHEAD: OVX is the Cboe close dated strictly BEFORE the London session date (Cboe closes 16:15 ET, i.e. before
 * the next London midnight). Missing OVX, fewer than 6 closes, or a close older than max_ovx_age_days -> no layer (null +
 * reason), never a guess.
 */
import { readFileSync, existsSync } from 'node:fs';

const u = new URL('./ovxRangeLayerParams.json', import.meta.url);
export const OVX_LAYER = existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : { cells: {} };
const SQRT252 = Math.sqrt(252);
const TAUS = ['50', '75', '90'];
const DAY = 86400e3;

/** The instruments the layer applies to (WTI, BRENT). Everything else gets null from every function here. */
export function ovxLayerInstruments() {
  return [...new Set(Object.values(OVX_LAYER.cells).map(c => c.inst))];
}

/**
 * OVX inputs for a London session from Cboe closes [[YYYY-MM-DD, close], ...] (any order): the last close dated strictly
 * before the session, and its 1- and 5-close log changes. -> { lev, d1, d5, asof, age } or { missing: reason }.
 */
export function ovxFeatures(closes, session, maxAge = OVX_LAYER.max_ovx_age_days ?? 4) {
  if (!Array.isArray(closes) || !closes.length) return { missing: 'no OVX closes' };
  const rows = closes.filter(r => Array.isArray(r) && /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && Number.isFinite(+r[1]) && +r[1] > 0 && r[0] < session)
    .map(r => [r[0], +r[1]]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dedup = [];
  for (const r of rows) if (!dedup.length || dedup[dedup.length - 1][0] !== r[0]) dedup.push(r); else dedup[dedup.length - 1] = r;
  if (dedup.length < 6) return { missing: `only ${dedup.length} OVX closes before ${session} (need 6)` };
  const n = dedup.length, last = dedup[n - 1];
  const age = Math.round((Date.parse(session + 'T00:00:00Z') - Date.parse(last[0] + 'T00:00:00Z')) / DAY);
  if (!(age >= 1) || age > maxAge) return { missing: `OVX close ${last[0]} is ${age} days before ${session} (max ${maxAge}): stale`, asof: last[0], age };
  return { lev: last[1], d1: Math.log(last[1] / dedup[n - 2][1]), d5: Math.log(last[1] / dedup[n - 6][1]), asof: last[0], age };
}

/** One cell's layered sigma and HL lines from base sigma (daily %) and OVX features. Pure; no switch. */
export function ovxCell(cell, sigmaBase, f) {
  if (!cell || !(sigmaBase > 0) || !f || f.missing) return null;
  const lvl = Math.log(f.lev / SQRT252 / sigmaBase);
  let x;
  if (cell.form === 'Lin') x = [lvl, f.d1, f.d5];
  else {
    const e = cell.edges;
    x = [lvl >= e.lvl[1], lvl <= e.lvl[0], f.d5 >= e.d5[1], f.d5 <= e.d5[0]].map(Number);
  }
  if (!x.every(Number.isFinite)) return null;
  const adj = x.reduce((s, v, i) => s + ((v - cell.mu[i]) / cell.sd[i]) * cell.beta[i], 0) - cell.adj_offset;
  const sb = sigmaBase * Math.sqrt(cell.h), sl = sb * Math.exp(adj);
  return {
    h: cell.h, form: cell.form, ratio: Math.exp(adj), sigma_base_h: sb, sigma_layer: sl, lvl,
    hl_base: Object.fromEntries(TAUS.map(t => [t, cell.widths_base[t] * sb])),
    hl_layer: Object.fromEntries(TAUS.map(t => [t, cell.widths_layer[t] * sl])),
  };
}

/**
 * The layer for one instrument. sigmaBase = the ladder-v2 shadow sigma for the session (daily %), closes = Cboe OVX
 * closes. opts.on must be true (off by default -> null). -> { sym, session, ovx: {asof, close, d1, d5, age}, cells:
 * { '1d': {...}, '5d': {...} } } or { sym, session, missing } when OVX is missing/stale; null for non-oil or off.
 */
export function ovxLayer(sym, sigmaBase, closes, session, opts = {}) {
  if (opts.on !== true) return null;
  const cells = Object.entries(OVX_LAYER.cells).filter(([, c]) => c.inst === sym);
  if (!cells.length) return null;
  if (!(sigmaBase > 0)) return { sym, session, missing: 'no base sigma' };
  const f = ovxFeatures(closes, session);
  if (f.missing) return { sym, session, missing: f.missing };
  const out = { sym, session, ovx: { asof: f.asof, close: f.lev, d1: f.d1, d5: f.d5, age: f.age }, cells: {} };
  for (const [, c] of cells) {
    const r = ovxCell(c, sigmaBase, f);
    if (r) out.cells[`${c.h}d`] = { ...r, evidence: c.evidence, pinball: c.study.ratio };
  }
  return Object.keys(out.cells).length ? out : { sym, session, missing: 'OVX inputs not finite' };
}

/** Extra paste rows for one instrument block (appended after the base rows, which are never changed); [] when off/none. */
export function ovxLayerRows(sym, sigmaBase, closes, session, opts = {}) {
  const L = ovxLayer(sym, sigmaBase, closes, session, opts);
  if (!L) return [];
  if (L.missing) return [`OVX layer (optional): not applied, ${L.missing}`];
  const out = [`OVX layer (optional, off by default): OVX ${L.ovx.close.toFixed(2)} at the ${L.ovx.asof} Cboe close · range size only`];
  for (const [k, c] of Object.entries(L.cells)) {
    const lab = k === '1d' ? 'OVX High to Low (1d)' : 'OVX High to Low (5 sess)';
    out.push(`${lab.padEnd(24)}: ${c.hl_layer['50'].toFixed(2)}% median · ${c.hl_layer['75'].toFixed(2)}% 75th · ${c.hl_layer['90'].toFixed(2)}% 90th  [x${c.ratio.toFixed(3)} vs base, ${c.form}, pinball ${c.pinball.toFixed(3)}]`);
  }
  return out;
}
