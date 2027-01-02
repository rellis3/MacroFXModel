// js/terminal/yieldGapView.js: EACH COUNTRY AGAINST THE US, one picture (panel review, 1 Jan 2027: the 10-year gaps sat in the US curve card and the 2-year gaps in Global yields, the
// same countries twice). Per country: how much less or more it pays than the US for ten years and for two, how the two-year gap moved over the month, and its currency over the SAME days.
// Every figure is a row of /api/global-yields; nothing is measured here. The table behind it stays in its fold. Pure: no DOM, no fetch. Tested in yieldGapView.test.mjs.
import { waitReason, dayMon } from './boeCurveNote.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAME = { EUR: 'Germany', GBP: 'The UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Switzerland' }, CUR = { EUR: 'euro', GBP: 'pound', JPY: 'yen', CAD: 'loonie', AUD: 'Aussie', NZD: 'kiwi', CHF: 'franc' };
const pts = bp => `${bp > 0 ? '+' : bp < 0 ? '\u2212' : ''}${(Math.abs(bp) / 100).toFixed(2)}`;
/** The currency's move over the gap's own days, when the server gives it ({ v, same: true }); else its last 20 closes, which can be different days ({ same: false }). */
export const fxOf = r => (fin(r?.fxChgGap) ? { v: r.fxChgGap, same: true } : fin(r?.fxChg20d) ? { v: r.fxChg20d, same: false } : null);
/** The rows, most behind the US first. */
export const gapRows = rows => (rows ?? []).filter(r => NAME[r?.ccy] && (fin(r.gap10ToUs) || fin(r.gapToUs))).sort((a, b) => (a.gap10ToUs ?? a.gapToUs) - (b.gap10ToUs ?? b.gapToUs));
export function html(rows, { now = Date.now(), flag = {} } = {}) {
  const R = gapRows(rows); if (!R.length) return '';
  const mx = Math.max(50, ...R.flatMap(r => [r.gap10ToUs, r.gapToUs]).filter(fin).map(Math.abs));
  const bar = (v, l) => (fin(v) ? `<span class="ygv-b" role="img" aria-label="${esc(`${l}: ${pts(v)} points against the US`)}"><small>${l}</small><span class="ygv-t"><i class="${v < 0 ? 'lo' : 'hi'}" style="${v < 0 ? 'right' : 'left'}:50%;width:${(Math.min(1, Math.abs(v) / mx) * 50).toFixed(1)}%"></i></span><b class="mono">${pts(v)}</b></span>` : `<span class="ygv-b"><small>${l}</small><span class="muted">not held</span></span>`);
  const row = r => {
    const d = r.gapAsOf ?? r.gap10AsOf ?? r.asOf, w = waitReason(r.ccy, d, now), g = r.gapChg20d, f = fxOf(r), to = r.gapAsOf ? dayMon(r.gapAsOf) : '', from = r.gapFrom20d ? dayMon(r.gapFrom20d) : '';
    return `<div class="ygv-r"><span class="ygv-n"><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> <b>${esc(NAME[r.ccy])}</b><small>${esc(dayMon(d))}${w && !/^(holiday gap|late print)$/.test(w.word) ? ` \u00b7 <span title="${esc(w.why)}">${esc(w.word)}</span>` : ''}</small></span>${bar(r.gap10ToUs, '10-year')}${bar(r.gapToUs, '2-year')}
<span class="ygv-m">${fin(g) ? `<b>${Math.abs(g) < 3 ? 'little change' : `${g < 0 ? 'lost' : 'gained'} ${(Math.abs(g) / 100).toFixed(2)}`}</b>` : '<b>\u2013</b>'}<small>${from && to ? `${esc(from)} to ${esc(to)}` : 'in a month'}</small></span><span class="ygv-m">${f ? `<b class="mono">${esc(CUR[r.ccy])} ${f.v > 0 ? '+' : f.v < 0 ? '\u2212' : ''}${Math.abs(f.v).toFixed(1)}%</b><small>${f.same ? 'same days' : 'its last 20 closes'}</small>` : ''}</span></div>`;
  };
  return `<div class="card ygv"><div class="ygv-r ygv-h" aria-hidden="true"><span>Country</span><span>Pays less than the US \u25c2 \u25b8 more, in points</span><span></span><span>2-year gap, a month</span><span>Its currency</span></div>${R.map(row).join('')}
<p class="muted" style="font-size:12.5px;margin:10px 0 0"><b>Why it matters.</b> Money tends to go where it is paid more. A country that loses ground to US yields usually sees its currency slip. Day to day the link is loose.</p></div>`;
}
export const CSS = `.ygv-r{display:grid;grid-template-columns:130px minmax(150px,1fr) minmax(150px,1fr) 130px 120px;gap:4px 16px;align-items:center;padding:8px 0;border-top:1px solid var(--line);font-size:13px}.ygv-h{border-top:0;padding:0 0 4px;font-size:11.5px;color:var(--tx2)}
.ygv-r small{display:block;font-size:11px;color:var(--tx2)}.ygv-b{display:grid;grid-template-columns:46px minmax(60px,1fr) 46px;gap:6px;align-items:center}.ygv-t{position:relative;display:block;height:10px;background:var(--bg3);border-radius:5px}.ygv-t::before{content:'';position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:var(--line2)}
.ygv-t i{position:absolute;top:0;bottom:0;border-radius:5px}.ygv-t i.lo{background:var(--pur2)}.ygv-t i.hi{background:var(--gold)}.ygv-b b{text-align:right;font-size:12px}
@media(max-width:900px){.ygv-h{display:none}.ygv-r{grid-template-columns:1fr 1fr}.ygv-n,.ygv-b{grid-column:1/-1}.ygv-n small{display:inline;margin-left:8px}}`;
