// js/releaseImpactView.js: the one line a market card carries for its next tier-1 release (data.impact of the core event calendar, built by js/releaseImpact.js).
// Its own file because the builder reads the release book from disk (node:fs), which a browser module cannot import. Pure. Tested in js/releaseImpact.test.mjs.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The one line on a card. x = data.impact[MARKET]; full = the direction the study states, too. '' when nothing tier 1 is due. */
export function impactLineHtml(x, { full = false } = {}) {
  if (!x) return '';
  return '<div class="rel-impact" data-release-impact="' + esc(x.key) + '" style="margin:6px 0 2px;font-size:12.5px;line-height:1.5"><span class="lbl" title="The next tier-1 release within 48 hours that matters for this market, and what past ones did to it (the release study). History with its count, not a forecast.">Next release</span> <b>'
    + esc(x.country + ' ' + x.event) + '</b> ' + esc(x.london) + ' London' + (x.estimate ? ', consensus ' + esc(x.estimate) : ', no consensus yet') + (x.also?.length ? ' <span class="muted">(same time: ' + esc(x.also.slice(0, 2).join(', ')) + (x.also.length > 2 ? ' and ' + (x.also.length - 2) + ' more' : '') + ')</span>' : '')
    + '<div class="muted">' + esc(x.size) + '.' + (full && x.direction?.length ? ' ' + esc(x.direction.join(' ')) + ' ' + esc(x.caveat) : '') + '</div></div>';
}
