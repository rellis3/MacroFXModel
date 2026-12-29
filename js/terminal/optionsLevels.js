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

/** The route's own names for a source it could not fill, in the reader's words (site review 2026-12-28: "empty sources: iv, desk" reached the page). */
const MISSING = { iv: 'the implied-vol lines', desk: 'the desk card', 'desk (no plan levels)': 'desk plan levels (today\'s card has none)', oi: 'the open-interest walls', gamma: 'the gamma lines',
  forecast: 'the forecast lines', 'forecast (no London open yet)': 'the forecast lines (no London open yet)', profile: 'the volume profile',
  'forecast σ (implied daily move used)': 'the forecast\'s one-day size (the option book\'s implied daily move is used instead)', '★ read (OI book not from this morning)': 'the starred read (the option book is not from this morning)' };
export const missingWords = list => (list ?? []).map(m => MISSING[m] ?? String(m).replace(/_/g, ' '));
/** Which one-day size the ladder's distances are measured in, in words. `sigmaOf` is the route's own account of it; an older reply without one still says what kind it is. */
export function sigmaWords(it, f) {
  if (!fin(it?.sigma)) return '';
  const s = it.sigmaOf, pctTxt = fin(s?.pct) ? `${s.pct.toFixed(2)}% of the price` : fin(it.spot) && it.spot > 0 ? `${(it.sigma / it.spot * 100).toFixed(2)}% of the price` : '';
  if (s?.source === 'implied') return `one day's size ${f(it.sigma)} (${pctTxt}: the option book's implied daily move, as there is no forecast)`;
  const adj = fin(s?.eventMult) && fin(s?.dailyPct) && Math.abs(s.eventMult - 1) >= 0.005 ? `; ${s.dailyPct.toFixed(2)}% before its event adjustment ×${s.eventMult.toFixed(2)}` : '';
  return `one day's size ${f(it.sigma)} (${pctTxt ? `${pctTxt}: ` : ''}the vol forecast's one-day σ${s?.session ? ` for the ${s.session} session` : ''}, after its event adjustment${adj})`;
}
/** A zone where one strike carries a put wall and call open interest at the same price: said, so two wall names at one price do not read as a fault. */
export function oneStrikeBoth(z) {
  const m = z?.members ?? [], puts = m.filter(x => x.type === 'put_wall'), calls = m.filter(x => x.type === 'call_wall');
  return puts.some(p => calls.some(c => Math.abs(c.price - p.price) <= Math.abs(p.price) * 1e-7));
}

/** Context line: the day's state around the ladder. */
export function contextLine(it, f) {
  return [
    it?.gamma ? gammaLine(it.gamma) : null,
    it?.cot ? `COT ${it.cot}` : null,
    it?.desk ? `site call ${it.desk}` : null,
    it?.stretch?.text ? `stretch: ${it.stretch.text}` : null,
    it?.gammaPeak != null ? `largest gamma strike ${f(it.gammaPeak)}` : null,
    it?.basis != null ? `futures basis ${it.basis >= 0 ? '+' : ''}${f(it.basis)}${it.basisAgeH != null ? ` (${it.basisAgeH > 48 ? `${Math.round(it.basisAgeH / 24)} days old` : `${it.basisAgeH}h old`})` : ''}` : 'no futures basis',
    it?.missing?.length ? `not in today's ladder: ${missingWords(it.missing).join(', ')}` : null,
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
      + `<td class="muted">${esc((z.sources ?? []).join(' + '))}${oneStrikeBoth(z) ? ' <span title="One strike holds large open interest in both calls and puts, so it is named on both sides: a strike, not two levels.">· one strike, calls and puts both large there</span>' : ''}</td>`
      + readCell(z) + '</tr>';
  };
  const none = what => `<tr><td colspan="7" class="muted">no ${what} zone in range</td></tr>`;
  const spotRow = `<tr class="ol-spot"><td colspan="7">spot ${f(it.spot)}${fin(it.sigma) ? ` · ${esc(sigmaWords(it, f))}` : ''}${it.date ? ` · ${esc(it.date)}` : ''}</td></tr>`;
  const ctx = contextLine(it, f);

  return (ctx ? `<p class="ol-ctx muted">${esc(ctx)}</p>` : '')
    + '<div class="ol-wrap"><table class="ob-t ol-t"><thead><tr>'
    + '<th>Zone</th><th>Spot terms</th><th>Futures</th><th>Distance</th><th>Families</th><th>Sources</th>'
    + '<th title="State since the London open, and the hold/break evidence for the next touch.">Read today</th>'
    + `</tr></thead><tbody>${res.length ? res.map(z => row(z, 'R')).join('') : none('resistance')}${spotRow}${sup.length ? sup.map(z => row(z, 'S')).join('') : none('support')}</tbody></table></div>`
    + `<p class="ob-note muted">The option lines here are the main expiry's${it.mainExpiry?.code ? ` (${esc(it.mainExpiry.code)}${fin(it.mainExpiry.dte) ? `, ${it.mainExpiry.dte}d` : ''})` : ''} and the nearest expiry's, each tagged with its days to expiry; the gamma peak is the OI Profile's, from the expiry group holding the most gamma near the price. "Forecast" here is the standard daily forecast ladder off the 00:00 London open${it.date ? ` of ${esc(it.date)}` : ''}, and "IV-adj" the same ladder scaled by implied vol: not the desk card's ladder on the Pair page or the best-per-line lines on the Chart tab, so a rung can sit a little apart. ${esc(ZONES_NOTE)}</p>`;
}
