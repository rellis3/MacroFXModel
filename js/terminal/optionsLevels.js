/**
 * The Options tab's LEVELS panels, ported from OI Lab v2 (owner, 2026-12-20).
 *
 *   srZonesHtml   OI Lab card 05s, "S/R zones — the desk-note ladder"
 *
 * The zones themselves are built by js/srZones.js and served by /api/sr-zones; this file only draws them, so there is
 * one definition of a zone and the paste, the page and this panel cannot disagree.
 *
 * WHAT THIS MAY SAY. js/srZones.js states its own position at the top of the file and this panel repeats it rather than
 * softening it:
 *   - the TIER is DISTANCE ONLY (nearest = Tier 1). "Nearer zones are reached more often" is the validated part
 *     (level-engine reach). Nothing about the tier says a zone will hold.
 *   - the number of FAMILIES agreeing is DESCRIPTIVE. OI walls and ladder lines are each placebo-null as reaction
 *     levels, and a confluent ladder line sitting on a gamma level did not react more
 *     (oi_research_book/GEX_LADDER_CONFLUENCE_RESULTS.md). More sources in a zone is not more likely to hold.
 *   - the READ column is 50/50 by default, because across about 13,000 touches there was no edge. The star is one
 *     narrow CANDIDATE being tested forward (the OI Profile's largest gamma strike before its first touch). It is labelled so
 *     and carries no percentage: the in-sample rate was the best of about 150 cells, not a probability. Nothing reads it to trade.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsLevels.test.mjs.
 */

import { gammaLine } from '../gammaWords.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The sentence the panel always ends on: what the tier and the family count are worth. */
export const ZONES_NOTE = 'Tier is distance from spot only, and nearer zones being reached more often is the tested part. '
  + 'Sources agreeing is descriptive: the walls and ladder lines are each null against placebo levels, and a ladder line sitting on a gamma level did not react more. '
  + 'The read is 50/50 because across about 13,000 touches there was no edge; a star marks one narrow candidate being tested forward, with no result yet.';

/** One zone's price range, at the instrument's own digits. A zone can be a single price. */
export function rangeOf(z, digits = 2, offset = 0) {
  if (!z || !fin(z.lo) || !fin(z.hi)) return '–';
  const f = v => (v + offset).toFixed(digits);
  return Math.abs(z.hi - z.lo) < 1e-12 ? f(z.lo) : `${f(z.lo)}–${f(z.hi)}`;
}

/** The read cell: 50/50 unless the narrow candidate fires, and then it says it is being tested, never a rate. */
export function readCell(z) {
  const r = z?.read;
  if (!r) return '<td class="muted">–</td>';
  const star = r.grade === 'candidate' || /^candidate/.test(r.call ?? '');
  const label = star ? '&#9733; candidate, being tested forward' : '50/50';
  return `<td class="${star ? 'ol-cand' : 'muted'}" title="${esc(r.why ?? '')}">${label}${r.state ? ` · ${esc(r.state)}` : ''}</td>`;
}

/** Context line: the day's state around the ladder. */
export function contextLine(it, f) {
  return [
    it?.gamma ? gammaLine(it.gamma) : null,
    it?.cot ? `COT ${it.cot}` : null,
    it?.desk ? `site call ${it.desk}` : null,
    it?.stretch?.text ? `stretch: ${it.stretch.text}` : null,
    it?.gammaPeak != null ? `largest gamma strike ${f(it.gammaPeak)}` : null,
    it?.basis != null ? `futures basis ${it.basis >= 0 ? '+' : ''}${f(it.basis)}${it.basisAgeH != null ? ` (${it.basisAgeH}h old)` : ''}` : 'no futures basis',
    it?.missing?.length ? `empty sources: ${it.missing.join(', ')}` : null,
  ].filter(Boolean).join(' · ');
}

/** ── OI Lab 05s: resistance above, spot, support below. `it` is one item of /api/sr-zones. */
export function srZonesHtml(it) {
  if (!it) return '<p class="muted" style="margin:0">No S/R zones for this market today.</p>';
  const d = fin(it.digits) ? it.digits : 2;
  const f = v => (fin(v) ? (+v).toFixed(d) : '–');
  const res = [...(it.zones?.resistance ?? [])].reverse();
  const sup = it.zones?.support ?? [];
  if (!res.length && !sup.length) return `<p class="muted" style="margin:0">No zone within range for this market today.${it.date ? ` (${esc(it.date)})` : ''}</p>`;

  const row = (z, side) => {
    const S = side === 'S';
    return `<tr><td class="${S ? 'ol-s' : 'ol-r'}">${S ? 'Support' : 'Resistance'} T${esc(z.tier ?? '?')}</td>`
      + `<td>${esc(rangeOf(z, d))}</td>`
      + `<td class="muted">${it.basis == null ? '–' : esc(rangeOf(z, d, it.basis))}</td>`
      + `<td>${fin(z.dist) ? `${z.dist.toFixed(2)}&sigma;` : '–'}</td>`
      + `<td class="muted">${esc(String(z.nFamilies ?? (z.families ?? []).length))} · ${esc((z.families ?? []).join(', '))}</td>`
      + `<td class="muted">${esc((z.sources ?? []).join(' + '))}</td>`
      + readCell(z) + '</tr>';
  };
  const none = what => `<tr><td colspan="7" class="muted">no ${what} zone in range</td></tr>`;
  const spotRow = `<tr class="ol-spot"><td colspan="7">spot ${f(it.spot)}${fin(it.sigma) ? ` · one day's &sigma; ${f(it.sigma)}` : ''}${it.date ? ` · ${esc(it.date)}` : ''}</td></tr>`;
  const ctx = contextLine(it, f);

  return (ctx ? `<p class="ol-ctx muted">${esc(ctx)}</p>` : '')
    + '<div class="ol-wrap"><table class="ob-t ol-t"><thead><tr>'
    + '<th>Zone</th><th>Spot terms</th><th>Futures</th><th>Distance</th><th>Families</th><th>Sources</th>'
    + '<th title="State since the London open, and the hold/break evidence for the next touch.">Read today</th>'
    + `</tr></thead><tbody>${res.length ? res.map(z => row(z, 'R')).join('') : none('resistance')}${spotRow}${sup.length ? sup.map(z => row(z, 'S')).join('') : none('support')}</tbody></table></div>`
    + `<p class="ob-note muted">${esc(ZONES_NOTE)}</p>`;
}
