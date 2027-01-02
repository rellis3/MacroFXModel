// js/terminal/pricedVsDeskView.js: "What's priced vs what the desk thinks" on the Currencies tab, from GET /api/priced-vs-desk (js/terminal/pricedVsDeskCore.js).
// One compact panel under the bias record line ([data-pvd-all]) and a one-line version on each currency's card ([data-pvd-ccy="GBP"]). Fetched once a page
// load (refreshed after 10 minutes on the next fill); a route that is missing (404), refused or failing draws nothing. The gap sentence is template text from the
// server; nothing here makes a call. Colours: the bp priced is up / down (a direction of rates, not of the currency); a repricing the desk has not moved on is
// gold (a flag, not a direction).
// The pure half (panelHtml, ccyLineHtml) is tested in pricedVsDesk.test.mjs; fill() is the DOM half.
import { bpWhole } from './bpRound.js';
import { sourceAge } from './pricedVsDeskCore.js';
import { tidyText, plainSource } from './cardTidy.js';   // the analysts' ids, feed names and field names in a reader's words (site review 2026-12-29)
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const usable = p => !!(p && p.ok && Array.isArray(p.rows) && p.rows.length);
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '');
// one rounding for a stored half (−46.5 reads −47bp, halves away from zero) and no signed zero ("−0bp")
const bp = bpWhole;
const tone = v => (!fin(v) || Math.abs(v) < 0.5 ? '' : v > 0 ? 'up' : 'dn');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d, ref) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}${ref && String(ref).slice(0, 4) !== m[1] ? ` ${m[1]}` : ''}` : ''; };
const FLAG_TXT = { unmoved: 'repriced, desk unmoved', moved: 'repriced, desk moved with it', opposite: 'repriced, desk moved the other way' };

/** A desk sentence as HTML, with the site's own figure under it where the two differ (js/terminal/liveFigures.js). */
const live = (t, ccy, a = '', b = '', tail = '') => { const x = globalThis.deskLiveText?.(t ?? '', { ccy, esc: E, tidy: tidyText }) ?? { text: tidyText(t), after: '' }; return `${x.dataLine ? '<span class="chip" title="The desk\'s own sentence did not pass the morning\'s figure check, so the run printed its data in place of a reason.">figures only, no reason written</span> ' : ''}${x.text ? `${a}${E(x.text)}${b}` : ''}${tail}${x.after}`; };
/** The bank's own words against the market's pricing, when they point opposite ways by 25bp or more over a year: a hawkish last statement with cuts priced, or the reverse. '' otherwise. */
export function toneGapHtml(p, ccy, regime) {
  const r = usable(p) ? p.rows.find(x => x.ccy === ccy) : null, v = r?.market?.status === 'priced' ? r.market.m12?.bp : null;
  const w = regime === 'HAWKISH' && v <= -25 ? 'cuts' : regime === 'DOVISH' && v >= 25 ? 'rises' : null; if (!fin(v) || !w) return '';
  return `<div class="muted" style="font-size:11.5px;margin-top:4px" title="The tone of the bank's last statement beside what rate futures price over about twelve months. They can differ for months; neither says which is right."><span class="chip gold">words against pricing</span> the ${E(r.bank)}'s last statement read ${E(regime.toLowerCase())} while the market prices ${E(bp(Math.abs(v)).replace('+', ''))} of ${w} over 12 months</div>`;
}
/** The one line on a currency's card. '' with no payload or no row. */
export function ccyLineHtml(p, ccy) {
  if (!usable(p)) return '';
  const r = p.rows.find(x => x.ccy === ccy); if (!r) return '';
  const f = r.week?.flag === 'unmoved' ? ' <span class="chip gold" title="the pricing moved 10bp or more in a week and the desk\'s bias did not">repriced, desk unmoved</span>' : '';
  return `<div class="muted pvd-l" style="font-size:11px;margin-top:4px" title="${E(r.gap?.text ?? '')}">Priced vs desk: ${E(f ? String(r.line).replace(/, desk unmoved$/, '') : r.line)}${f}</div>`;
}

// 2026-12-30 (site map step 3: "drawn as bars"): each row opens with a bar of its 12-month pricing on one scale for all banks (zero in the middle, hikes to the right), so the
// outlier is seen before the figures are read. The bar is the same figure the row prints; nothing is computed here.
const barHtml = (v, mx) => (fin(v) && mx > 0 ? `<span class="dp-track pvd-bar" aria-hidden="true" style="display:inline-block;width:110px;vertical-align:middle"><b class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}" style="left:${(v >= 0 ? 50 : 50 - Math.abs(v) / mx * 50).toFixed(1)}%;width:${(Math.abs(v) / mx * 50).toFixed(1)}%"></b></span>` : '<span class="pvd-bar" aria-hidden="true" style="display:inline-block;width:110px"></span>');
function rowHtml(r, flag, ref, mx = 0) {
  const m = r.market ?? {}, d = r.desk, w = r.week ?? {};
  const mk = m.status === 'priced'
    ? `<span class="mono ${tone(m.m12?.bp)}" title="bp priced by the ${E(m.bank)} meeting of ${E(m.m12?.date ?? '')}, against today's policy rate">${bp(m.m12?.bp)}/12m</span>${fin(r.relBasketBp) ? ` <span class="muted mono" title="12-month pricing less the average of the other priced banks">${bp(r.relBasketBp)} vs others</span>` : ''}${fin(r.relUsdBp) ? ` <span class="muted mono" title="12-month pricing less the Fed's: what the dollar pair trades">${bp(r.relUsdBp)} vs Fed</span>` : ''}${fin(m.source?.ageH) && m.source.ageH > 72 ? ` <span class="chip gold" title="the pricing on this row was last updated then">${sourceAge(m.source)}</span>` : ''}`
    : '<span class="muted">no pricing</span>';
  const dk = d && fin(d.bias) ? `<span class="mono ${tone(d.bias)}">desk ${sgn(d.bias)}${Math.abs(d.bias)}</span>` : '<span class="muted">desk: no bias</span>';
  const wk = fin(m.m12?.w1Bp) ? `<span class="mono muted" title="how far the 12-month pricing itself has moved${m.m12.w1AsOf ? ` since ${E(dm(m.m12.w1AsOf))}` : ' in a week'}">${bp(m.m12.w1Bp)} ${m.m12.w1AsOf ? `since ${E(dm(m.m12.w1AsOf))}` : 'in a week'}</span>` : '';
  const fl = w.flag ? `<span class="chip${w.flag === 'unmoved' ? ' gold' : ''}" title="${E(w.text)}">${E(FLAG_TXT[w.flag])}</span>` : '';
  const views = r.views?.length ? r.views.map(v => `<blockquote style="margin:4px 0;padding:2px 8px;border-left:2px solid var(--line,rgba(127,127,127,.35))">${live(v.text, r.ccy, '“', '”', ` <span class="muted" style="font-size:11px" title="${E(v.source)}">(${E(plainSource(v.source))}${ref ? `, written ${E(dm(ref))}` : ''})</span>`)}</blockquote>`).join('')
    : `<p class="muted" style="margin:4px 0">No stated desk view on the ${E(r.bank)} path in the saved run.</p>`;
  const nx = m.status === 'priced' && m.next ? `<p style="margin:4px 0"><b>Market:</b> ${E(m.next.text ?? '')}${fin(m.next.w1Bp) ? ` (${bp(m.next.w1Bp)} in a week)` : ''}; ${bp(m.m12?.bp)} priced by ${E(dm(m.m12?.date, ref))}. <span class="muted">${E(m.source?.label ?? '')}${m.source?.laptop ? ', laptop feed' : ''}${fin(m.source?.ageH) ? `, ${sourceAge(m.source)}` : ''}.</span></p>`
    : `<p style="margin:4px 0"><b>Market:</b> ${E(m.note ?? 'no market pricing source')}.</p>`;
  const why = d ? `<p style="margin:4px 0"><b>Desk:</b> ${E(r.ccy)} ${sgn(d.bias)}${Math.abs(d.bias)} (${E(plainSource(d.source))}): ${live(d.why, r.ccy)}</p>` : '<p class="muted" style="margin:4px 0">The desk run has no bias on this currency.</p>';
  return `<details class="pvd-r" data-ccy="${E(r.ccy)}" style="border-top:1px solid var(--line,rgba(127,127,127,.25));padding:5px 0">
<summary style="cursor:pointer;text-transform:none;letter-spacing:normal;font:13px/1.45 var(--sans);color:var(--tx)"><span style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:baseline"><span style="display:inline-block;min-width:84px"><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> <b>${E(r.ccy)}</b> <span class="muted">${E(r.bank)}</span></span>${barHtml(m.status === 'priced' ? m.m12?.bp : null, mx)}${mk}${dk}${wk}${fl}</span>
<div style="font-size:12px;margin:2px 0 0 16px;color:var(--tx2)">${E(r.gap?.text ?? '')}</div></summary>
<div style="font-size:12px;padding:4px 0 2px">${nx}${why}<div><b>Stated central-bank view:</b>${views}</div><p class="muted" style="margin:4px 0">${E(w.text ?? '')}</p></div></details>`;
}

/** The answer first: every priced bank on one scale, the one furthest above the Fed at the top, with its own week beside it. */
export function gapTableHtml(p, { flag = {} } = {}) {
  const R = p.rows.filter(r => r.market?.status === 'priced' && fin(r.market.m12?.bp)).sort((a, b) => (b.ccy === 'USD' ? 0 : b.relUsdBp ?? -999) - (a.ccy === 'USD' ? 0 : a.relUsdBp ?? -999)); if (!R.length) return '';
  const mx = Math.max(25, ...R.map(r => Math.abs(r.relUsdBp ?? 0))), none = p.rows.filter(r => r.market?.status !== 'priced').map(r => r.bank), same = v => (Math.round(Math.abs(v)) === 0 ? 'same as the Fed' : `${bp(v)}`);
  return `<div class="pvd-t"><div class="pvd-tr pvd-th"><span>Bank</span><span>A year ahead, less the Fed</span><span>Priced itself</span><span>Its change</span><span>Desk (untested)</span></div>${R.map(r => { const v = r.ccy === 'USD' ? null : r.relUsdBp, w = r.market.m12; return `<div class="pvd-tr"><span><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> <b>${E(r.ccy)}</b> <small>${E(r.bank)}</small></span><span class="pvd-g">${v == null ? '<span class="muted">the base</span>' : `${barHtml(v, mx)}<b class="mono">${same(v)}</b>`}</span><span class="mono">${bp(w.bp)}</span><span class="mono">${fin(w.w1Bp) ? `${bp(w.w1Bp)} <small>${w.w1AsOf ? `since ${E(dm(w.w1AsOf))}` : 'in a week'}</small>` : '<small>no earlier reading</small>'}</span><span>${r.desk && fin(r.desk.bias) ? E(r.desk.bias > 0 ? 'bullish' : r.desk.bias < 0 ? 'bearish' : 'neutral') : '–'}</span></div>`; }).join('')}</div>
<p class="muted" style="font-size:12px;margin:6px 0 8px">${p.pricingAsOf ? `Rate futures read ${E(dm(p.pricingAsOf))}. ` : ''}Expected rates above the Fed's usually help a currency against the dollar.${none.length ? ` No futures are held for the ${E(none.join(', '))}.` : ''}</p>`;
}
/** The panel. '' with no payload. */
export function panelHtml(p, { flag = {} } = {}) {
  if (!usable(p)) return '';
  const n = p.rows.filter(r => r.week?.flag === 'unmoved').length;
  const sub = [`desk run ${E(p.deskDate ?? '–')}`, p.prevDate ? `bias compared with ${E(p.prevDate)}` : 'no earlier run held', p.pricingOk ? 'pricing from interest-rate futures' : 'no futures pricing held'].join(' · ');
  return `<div class="card pvd-card" data-surface="panel.ccy.pricedvsdesk" style="margin-bottom:14px"><div class="ch"><span class="lbl" title="The desk side here is the desk run's currency read (-2..+2): desk commentary, untested, and not the call on any pair. A pair's call is its card, from the kept bias system.">What's priced vs what the desk thinks · the desk side is commentary, untested</span><span class="r muted">${sub} · <a href="#macro/policy" title="The market half of each row is the pricing the Rates boards draw meeting by meeting">full pricing boards on Rates →</a></span></div>
${n ? `<p style="margin:4px 0 2px;font-size:12px"><span class="chip gold">${n} repriced, desk unmoved</span> <span class="muted">the 12-month pricing moved 10bp or more in a week and the desk's bias did not</span></p>` : ''}
${gapTableHtml(p, { flag })}<details class="tdy-n" data-keep="pvd-banks"><summary>Bank by bank: the next meeting, and the desk run's own words</summary>${(() => { const mx = Math.max(0, ...p.rows.map(r => (r.market?.status === 'priced' && fin(r.market.m12?.bp) ? Math.abs(r.market.m12.bp) : 0))); return p.rows.map(r => rowHtml(r, flag, p.deskDate, mx)).join(''); })()}</details>
<p class="muted" style="font-size:11px;margin:6px 0 0">${E(tidyText(p.method))}</p></div>`;
}

let P = null, at = 0, pending = null;
/** Fill every placeholder under root: [data-pvd-all] and [data-pvd-ccy="USD"]. */
export function fill(root = document) {
  if (!P) return;
  const on = typeof globalThis.deskSurfaceOn === 'function' ? globalThis.deskSurfaceOn('panel.ccy.pricedvsdesk') !== false : true;
  root.querySelectorAll?.('[data-pvd-all]').forEach(el => { el.innerHTML = on ? panelHtml(P, { flag: globalThis.deskFlags ?? FLAGS }) : ''; });
  const toneOf = c => { try { return typeof D !== 'undefined' ? D?.sc?.cbSentiment?.[c]?.regime ?? null : null; } catch { return null; } };
  root.querySelectorAll?.('[data-pvd-ccy]').forEach(el => { const c = el.dataset.pvdCcy; el.innerHTML = on ? ccyLineHtml(P, c) + toneGapHtml(P, c, toneOf(c)) : ''; });
}
const FLAGS = /Windows/i.test(globalThis.navigator?.userAgent ?? '') ? {} : { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', CHF: '🇨🇭', CAD: '🇨🇦', AUD: '🇦🇺', NZD: '🇳🇿' };
async function load(root) {
  if (pending || (P && Date.now() - at < 10 * 60_000)) return;
  const A = globalThis.deskAccessState;
  if (A && A.role === 'viewer' && typeof A.mayCall === 'function' && !A.mayCall('GET', '/api/priced-vs-desk')) return;
  pending = (async () => {
    try { const r = await fetch('/api/priced-vs-desk', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (usable(j)) { P = j; at = Date.now(); fill(root ?? document); } } catch { /* nothing drawn */ }
  })().finally(() => { pending = null; });
}
if (typeof document !== 'undefined') {
  globalThis.pricedVsDeskFill = root => { fill(root); load(root); };
}
