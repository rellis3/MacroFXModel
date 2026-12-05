// The FRED re-check (2026-12-05): every surprise-store row filled from FRED, read again with the corrected vintage
// rule (js/fredActuals.js vintageWindow: the query starts the day before the release). Before the fix, a fill that
// ran on release morning before FRED posted the new month stored the PREVIOUS release's number (US payrolls on
// 2026-11-06 = 29K, September's print, against 165K; weekly claims repeated a week).
//
// Same discipline as the policy-rate check: the stored rows are never rewritten. The corrections live in their own
// KV key and every read folds them in (applyFredCheck), so the raw store keeps what was read and when, and the
// correction is re-derivable from FRED's vintages. A patch applies only while the row still holds the value it was
// computed against (`was`), so a row filled again later is left alone.
//
// Pure: the server fetches each row's vintage and passes the results in.

import { revisionOf } from './fredActuals.js';

const seriesKey = r => `${String(r.country).toUpperCase()}|${String(r.event ?? '').trim().toLowerCase()}`;
export const rowKey = r => `${seriesKey(r)}|${Number(r.ms)}`;
const REV_FIELDS = ['revised', 'revisedAt', 'revisedDelta'];

/**
 * rows: the raw store; results: Map(rowKey -> { actual, prior } from actualFromVintage under the corrected rule).
 * Returns { patches: { rowKey: { was, set, unset } }, changed: [{ key, was, now }] }. A patch is written only for a
 * row whose actual or revision fields differ from what the corrected vintages say.
 */
export function fredCheckPatches(rows = [], results = new Map()) {
  const bySeries = new Map();
  for (const r of rows) if (r && r.actual != null && r.actual !== '' && Number.isFinite(Number(r.ms))) {
    const k = seriesKey(r); if (!bySeries.has(k)) bySeries.set(k, []); bySeries.get(k).push(r);
  }
  const patches = {}, changed = [];
  const want = new Map();   // rowKey -> { row, fields }
  const fieldsOf = r => { const k = rowKey(r); if (!want.has(k)) want.set(k, { row: r, fields: {} }); return want.get(k).fields; };
  for (const list of bySeries.values()) {
    if (!list.some(r => results.has(rowKey(r)))) continue;
    list.sort((a, b) => a.ms - b.ms);
    const actualOf = r => results.get(rowKey(r))?.actual ?? String(r.actual);
    for (let i = 0; i < list.length; i++) {
      const r = list[i], a = results.get(rowKey(r)); if (!a) continue;
      const f = fieldsOf(r);
      f.actual = a.actual;
      const earlier = list[i - 1];
      const rev = earlier && a.prior != null ? revisionOf(actualOf(earlier), a.prior) : null;
      f.revision = rev ? { of: earlier.ms, ...rev } : undefined;
      if (earlier) {
        const e = fieldsOf(earlier);
        e.revised = rev ? a.prior : undefined; e.revisedAt = rev ? r.ms : undefined; e.revisedDelta = rev ? rev.delta : undefined;
      }
    }
  }
  const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
  for (const [k, { row, fields }] of want) {
    const set = {}, unset = [];
    for (const [f, v] of Object.entries(fields)) {
      if (same(row[f], v)) continue;
      if (v === undefined) { if (row[f] !== undefined) unset.push(f); } else set[f] = v;
    }
    if (!Object.keys(set).length && !unset.length) continue;
    patches[k] = { was: String(row.actual), set, unset };
    if (set.actual != null) changed.push({ key: k, was: String(row.actual), now: set.actual });
  }
  return { patches, changed };
}

/** The rows with the re-check folded in: a patched row carries corrected values and fredCheck: { was }. */
export function applyFredCheck(rows = [], check = null) {
  const P = check?.patches; if (!P || !Object.keys(P).length) return rows;
  return rows.map(r => {
    const p = r ? P[rowKey(r)] : null;
    if (!p || String(r.actual) !== p.was) return r;
    const out = { ...r, ...p.set };
    for (const f of p.unset ?? []) delete out[f];
    if (p.set.actual != null) out.fredCheck = { was: p.was, checkedAt: check.checkedAt ?? null };
    return out;
  });
}

export { REV_FIELDS };
