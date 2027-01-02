// js/terminal/ccyPicture.js: ONE CURRENCY AS A SMALL PICTURE: what usually pushes it up and down today, each with its size, and how its move against the dollar splits.
// Panel review, 1 Jan 2027 ("just data straight to the point and visuals if needed"): the story of one currency and the desk run's eight cards opened on a paragraph. They now open on one
// line and this; the paragraph is folded beneath.
// Nothing is worked out here. The bars are pushPicture.js pushRows(), the same facts as the sentence and the table above it; the split is core move-split (js/core/moveSplit.js), which covers the
// seven dollar pairs, drawn from the currency's own side (USD/CHF up is the franc down). Two scales, said so: a push is the size of the move in that thing, a part is a share of the price move.
// Pure: no DOM, no fetch. Tested in ccyPicture.test.mjs.
import { COLS } from './pushPicture.js';
import { NAME } from './worldStoryCore.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sg = v => `${Number(Math.abs(v).toFixed(2)) === 0 ? '' : v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(2)}%`, cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const WHEN = { bonds: '', shares: '', goods: '', rates: ', past month', data: '' };
/** The currency's move against the dollar and its parts, from the currency's own side; null where the pair is not split or the split is of another day. */
export function splitFor(ccy, split, date) {
  if (ccy === 'USD' || !split?.ok || !split.data?.date || split.data.date !== date) return null;
  const id = split.data.rows?.[`${ccy}USD`] ? `${ccy}USD` : `USD${ccy}`, r = split.data.rows?.[id]; if (!r || !fin(r.total)) return null; const k = id.startsWith('USD') ? -1 : 1, flip = v => v * k || 0;
  return { id, total: flip(r.total), parts: r.parts.filter(p => Math.abs(p.v) >= 0.02).map(p => ({ k: p.k, name: cap(p.name), v: flip(p.v) })), rest: flip(r.rest), missing: r.missing ?? [] };
}
const bar = (v, mx, solid = true) => `<span class="cpc-t" aria-hidden="true">${v ? `<i class="${v > 0 ? 'up' : 'dn'}${solid ? '' : ' hol'}" style="width:${Math.max(2, Math.min(50, Math.abs(v) / mx * 50)).toFixed(1)}%"></i>` : ''}</span>`;
const row = (k, v, mx, t, solid) => `<div class="cpc-r"><span>${esc(k)}</span>${bar(v, mx, solid)}<span class="mono">${esc(t)}</span></div>`;
/** r = one of pushRows()'s rows; split = core move-split's answer; date = the day of the live prices. line: false leaves the sentence out (the page has it beside the picture). */
export function ccyPicHtml(r, { split = null, date = null, line = true } = {}) {
  if (!r) return ''; const cells = COLS.map(([k, n]) => [k, n, r.cells[k]]).filter(([, , c]) => c?.side), s = splitFor(r.ccy, split, date), P = s ? [...s.parts.map(p => [p.name, p.v]), ['Not explained', s.rest]] : [], mx = Math.max(0.1, ...P.map(([, v]) => Math.abs(v)));
  const push = cells.length ? `<div class="cpc-b"><b class="cpc-h">What pushes it, and how big</b>${cells.sort((a, b) => b[2].side - a[2].side || b[2].size - a[2].size).map(([k, n, c]) => row(`${n}${WHEN[k]}`, c.side * c.size, 1, c.short ?? c.fig ?? c.say, c.solid)).join('')}</div>` : '<p class="muted cpc-n">Nothing that usually moves it has moved enough to show.</p>';
  const sp = s ? `<div class="cpc-b"><b class="cpc-h">Against the dollar today: ${esc(sg(s.total))}</b>${P.map(([n, v]) => row(n, v, mx, sg(v), n !== 'Not explained')).join('')}${s.missing.length ? `<p class="muted cpc-n">No ${esc(s.missing.join(' or ').replace('yields', 'US yield'))} figure is held, so that part is in the rest.</p>` : ''}</div>` : '';
  return `<div class="cpc" role="group" aria-label="${esc(`${NAME[r.ccy]}: what pushes it`)}">${line ? `<p class="cpc-l">${esc(r.line)}</p>` : ''}<div class="cpc-g">${push}${sp}</div></div>`;
}
export const CSS = `
.cpc { margin: 8px 0; } .cpc-l { margin: 0 0 8px; font-size: 14.5px; line-height: 1.45; color: var(--tx); } .cpc-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 10px 34px; max-width: 1080px; } .cpc-b { min-width: 0; max-width: 560px; }
.cpc-h { display: block; margin-bottom: 4px; font: 600 12px var(--sans); color: var(--tx2); } .cpc-r { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(50px, 1fr) minmax(0, 1.1fr); gap: 8px; align-items: center; padding: 3px 0; font-size: 12.5px; line-height: 1.3; color: var(--tx); } .cpc-r .mono { font-size: 11.5px; color: var(--tx2); }
.cpc-t { position: relative; display: block; height: 9px; } .cpc-t::before { content: ''; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 1px; background: var(--line3); } .cpc-t i { position: absolute; top: 0; bottom: 0; } .cpc-t .up { left: 50%; background: var(--up); border-radius: 0 3px 3px 0; } .cpc-t .dn { right: 50%; background: var(--dn); border-radius: 3px 0 0 3px; } .cpc-t .hol { opacity: .35; } .cpc-n { margin: 4px 0 0; font-size: 12px; }
`;
