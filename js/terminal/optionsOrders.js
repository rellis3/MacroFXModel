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
 * The playbook itself: long gamma (PIN) means dealers sell rallies and buy dips, so the walls are treated as edges and
 * each side FADES the nearest wall; short gamma (BREAKOUT) means they chase, so a confirmed break is FOLLOWED. A wall
 * the day cannot plausibly reach is not an order.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsOrders.test.mjs.
 */

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, ref = v) => (!fin(v) ? '\u2013' : (+v).toFixed(!fin(ref) ? 2 : Math.abs(ref) >= 1000 ? 1 : Math.abs(ref) >= 100 ? 2 : Math.abs(ref) < 10 ? 4 : 2));
const pctOf = (a, b) => (fin(a) && fin(b) && b !== 0 ? `${(Math.abs(a / b - 1) * 100).toFixed(2)}%` : '\u2013');

/** The banner that sits above the orders, every time. Never shortened, never moved below them. */
export const SHADOW_WARNING = 'Shadow, not live, and not a proven edge. These are the textbook orders written on the OI levels: '
  + 'the walls they sit on were no better than placebo levels beside them in our tests, and the forecast-line version of the same '
  + 'playbook averaged \u22120.03R after costs. Scored forward, side by side with the current plan.';

/** One market's regime, in the playbook's words. */
export const regimeOf = m => {
  const r = String(m?.regime ?? '').toUpperCase();
  if (r === 'PIN') return { fade: true, word: 'long gamma \u00b7 FADE', tone: 'up' };
  if (r === 'BREAKOUT') return { fade: false, word: 'short gamma \u00b7 FOLLOW', tone: 'dn' };
  return { fade: null, word: 'no regime', tone: 'flat' };
};

/** One pending order as a line. */
export function orderHtml(o, spot) {
  if (!o) return '';
  const buy = String(o.side).toLowerCase() === 'buy';
  return `<div class="oo-ord"><b class="${buy ? 'oo-buy' : 'oo-sell'}">${esc(String(o.side).toUpperCase())} ${esc(o.type ?? '')}</b>`
    + ` at ${esc(o.level ?? 'level')} <b>${num(o.entry, spot)}</b>`
    + ` <span class="muted">(${pctOf(o.entry, spot)} from spot${fin(o.distSigma) ? `, ${o.distSigma.toFixed(1)}\u03c3` : ''})</span>`
    + ` \u00b7 stop ${num(o.stop, spot)} <span class="muted">(${pctOf(o.stop, o.entry)})</span>`
    + ` \u00b7 target ${esc(o.targetName ?? '')} ${num(o.target, spot)}`
    + `${fin(o.rr) ? ` \u00b7 R:R ${o.rr.toFixed(1)}` : ''}</div>`;
}

/** ── OI Lab 00b. `plan` is /api/hedging-plan-oi. `nameOf` maps a pair key to a display name. */
export function ordersHtml(plan, { nameOf = p => p, markets = null } = {}) {
  if (!plan?.ok) return `<p class="muted" style="margin:0">The textbook plan is unavailable${plan?.error ? `: ${esc(plan.error)}` : ''}.</p>`;
  const rows = (markets ?? plan.markets ?? []);
  if (!rows.length) return '<p class="muted" style="margin:0">No market has a textbook plan today.</p>';

  const row = m => {
    const R = regimeOf(m);
    const ords = (m.plan?.orders ?? []).map(o => orderHtml(o, m.spot)).join('');
    const skipped = (m.plan?.skipped ?? []).map(s =>
      `<div class="muted oo-skip">no ${s.trigger === 'up' ? 'upper' : 'lower'} order: ${esc(s.reason ?? '')}</div>`).join('');
    return `<tr><td class="oo-mkt"><b>${esc(nameOf(m.pair))}</b><br><span class="oo-reg oo-${R.tone}">${esc(R.word)}</span></td>`
      + `<td>${ords || '<span class="muted">no order today</span>'}${skipped}</td></tr>`;
  };
  return `<div class="oo-warn">${esc(SHADOW_WARNING)}</div>`
    + `<table class="ob-t oo-t"><tbody>${rows.map(row).join('')}</tbody></table>`
    + (plan.evidence ? `<p class="ob-note muted">${esc(plan.evidence)}</p>` : '');
}
