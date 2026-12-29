/**
 * The Options tab's LEVEL ORDERS panel, ported from OI Lab v2 card 00b (owner, 2026-12-22).
 *
 * HIDDEN BY DEFAULT, under the `trade` reason in js/terminal/tabRegistry.js. This is the one ported card that reads as a
 * trade instruction: two-sided pending entry orders with an entry, a stop and a target on each side. The registry rule
 * exists so nobody can say the desk told them to trade, and this panel is exactly what that rule is about. The owner
 * sees it; a desk login does not unless it is switched on.
 *
 * WHAT IT IS NOT. It is the TEXTBOOK structure written out on the OI map's own levels, and it is a SHADOW, scored
 * forward, not a live plan:
 *   - the walls it places orders on did NOT beat placebo levels (our own captures, 3.5 years of Databento gold, 6 years
 *     of euro: null against shifted placebo lines);
 *   - the forecast-line version of the same playbook averaged -0.03R after costs.
 * So the panel leads with that, every time, above the orders - not in a footnote. /api/hedging-plan-oi carries the
 * server's own `evidence` line too, and that is printed as it comes rather than paraphrased.
 *
 * The rule itself (js/hedgingPlanOI.js, pre-registered: forge/HEDGING_PLAN_OI_PREREG.md) writes either orders AT the walls or orders
 * BEYOND them, from its own front-expiry input, which the record keeps unchanged. That input is not the site's gamma state
 * (js/gammaState.js) and is not shown as one: the panel says which kind of orders the record wrote and prints the one state beside it.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsOrders.test.mjs.
 */

import { gammaLine } from '../gammaWords.js';
import { tidyText } from './cardTidy.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, ref = v) => (!fin(v) ? '\u2013' : (+v).toFixed(!fin(ref) ? 2 : Math.abs(ref) >= 1000 ? 1 : Math.abs(ref) >= 100 ? 2 : Math.abs(ref) < 10 ? 4 : 2));
const pctOf = (a, b) => (fin(a) && fin(b) && b !== 0 ? `${(Math.abs(a / b - 1) * 100).toFixed(2)}%` : '\u2013');

/** The banner that sits above the orders, every time. Never shortened, never moved below them. */
export const SHADOW_WARNING = 'Shadow, not live, and not a proven edge. These are the textbook orders written on the OI levels: '
  + 'the walls they sit on were no better than placebo levels beside them in our tests, and the forecast-line version of the same '
  + 'playbook averaged \u22120.03R after costs. Scored forward, side by side with the current plan.';

/** Which kind of orders the record wrote for a market (its own pre-registered input; not a gamma state). */
export const planKind = m => {
  const r = String(m?.regime ?? '').toUpperCase();
  return r === 'PIN' ? 'paper orders at the walls' : r === 'BREAKOUT' ? 'paper orders beyond the walls' : 'no paper orders';
};

/** "CALL WALL 1" -> "call wall 1": the plan's own level names, in the page's case. */
const lvlName = s => String(s ?? 'level').toLowerCase().replace(/\bexp move\b/, 'implied move').replace(/\bgex\b/, 'GEX');
/** The sentence that says which book the plan's walls come from and what the numbers 1 and 2 mean (site review 2026-12-28:
 *  "CALL WALL 1 3599.7" was the ENTRY printed beside the wall's name, and nothing said these are not the main-expiry walls). */
export const WALLS_NOTE = 'The walls here are the plan\'s own: the strikes with the most call gamma above the price and the most put gamma below it, '
  + 'in the expiry group named under each market, when the plan was written. Wall 1 is the larger, wall 2 the next. '
  + 'They are not the main-expiry walls of the read tiles, which are the nearest large strike each side in one expiry and carry no number.';

/** One pending order as a line. The entry price and the wall it is placed against are two prices, each named
 *  (a break order is entered a little beyond its wall, so printing the entry beside the wall's name read as the wall's price). */
export function orderHtml(o, spot) {
  if (!o) return '';
  const buy = String(o.side).toLowerCase() === 'buy';
  const wallAt = fin(o.levelPrice) ? ` at <b>${num(o.levelPrice, spot)}</b>` : '';
  const off = fin(o.levelPrice) && fin(o.entry) && Math.abs(o.entry - o.levelPrice) > 1e-9;
  return `<div class="oo-ord"><b class="${buy ? 'oo-buy' : 'oo-sell'}">${esc(String(o.side).toUpperCase())} ${esc(o.type ?? '')}</b>`
    + ` entry <b>${num(o.entry, spot)}</b>, ${off ? 'just beyond' : 'at'} ${esc(lvlName(o.level))}${off ? wallAt : ''}`
    + ` <span class="muted">(entry ${pctOf(o.entry, spot)} from spot${fin(o.distSigma) ? `, ${o.distSigma.toFixed(1)}\u03c3` : ''})</span>`
    + ` \u00b7 stop ${num(o.stop, spot)} <span class="muted">(${pctOf(o.stop, o.entry)})</span>`
    + ` \u00b7 target ${esc(lvlName(o.targetName ?? ''))} ${num(o.target, spot)}`
    + `${fin(o.rr) ? ` \u00b7 R:R ${o.rr.toFixed(1)}` : ''}</div>`;
}

/** ── OI Lab 00b. `plan` is /api/hedging-plan-oi. `nameOf` maps a pair key to a display name. */
export function ordersHtml(plan, { nameOf = p => p, markets = null, gammaFor = () => null, only = null, onlyName = null } = {}) {
  if (!plan?.ok) return `<p class="muted" style="margin:0">The textbook plan is unavailable${plan?.error ? `: ${esc(plan.error)}` : ''}.</p>`;
  const every = (markets ?? plan.markets ?? []);
  // `only` (a test of one market row): the panel opens on the market the tab is showing, the others one click away
  const mine = typeof only === 'function' ? every.filter(only) : null, rows = mine ?? every;
  const scope = mine ? `<p class="oo-scope muted" style="margin:0 0 8px;font-size:12px">${mine.length ? `Showing ${esc(onlyName ?? 'this market')} only.` : `No textbook plan for ${esc(onlyName ?? 'this market')} today.`} `
    + `<button type="button" class="chip" data-ord-all="1" style="cursor:pointer">Show all ${every.length} markets</button></p>`
    : typeof only === 'boolean' ? `<p class="oo-scope muted" style="margin:0 0 8px;font-size:12px">Showing all ${every.length} markets. <button type="button" class="chip" data-ord-all="0" style="cursor:pointer">Show ${esc(onlyName ?? 'the picked market')} only</button></p>` : '';
  if (!every.length) return '<p class="muted" style="margin:0">No market has a textbook plan today.</p>';
  if (!rows.length) return `<div class="oo-warn">${esc(SHADOW_WARNING)}</div>${scope}`;

  const row = m => {
    const ords = (m.plan?.orders ?? []).map(o => orderHtml(o, m.spot)).join('');
    const skipped = (m.plan?.skipped ?? []).map(s =>
      `<div class="muted oo-skip">no ${s.trigger === 'up' ? 'upper' : 'lower'} order: ${esc(s.reason ?? '')}</div>`).join('');
    const book = m.book ? `<br><span class="muted" style="font-size:11px" title="The expiry group the plan read its walls from: the group holding the most gamma near the price when the plan was written.">walls from the ${esc(String(m.book).replace(/\s*DTE/i, '-day'))} expiries</span>` : '';
    return `<tr><td class="oo-mkt"><b>${esc(nameOf(m.pair))}</b><br><span class="oo-reg oo-flat">${esc(planKind(m))}</span>${book}${gammaFor(m.pair) ? `<br><span class="muted" style="font-size:11px">${esc(gammaLine(gammaFor(m.pair)))}</span>` : ''}</td>`
      + `<td>${ords || '<span class="muted">no order today</span>'}${skipped}</td></tr>`;
  };
  return `<div class="oo-warn">${esc(SHADOW_WARNING)}</div>${scope}`
    + `<table class="ob-t oo-t"><tbody>${rows.map(row).join('')}</tbody></table>`
    + `<p class="ob-note muted">${esc(WALLS_NOTE)}${plan.date ? ` Plan written for ${esc(plan.date)}.` : ''}</p>`
    + '<p class="ob-note muted">Which kind of orders the record writes comes from its own registered input (the nearest main expiry), kept unchanged while it is scored; the gamma state printed beside it is the site\'s, from the whole book.</p>'
    + (plan.evidence ? `<p class="ob-note muted">${esc(tidyText(plan.evidence))}</p>` : '');
}
