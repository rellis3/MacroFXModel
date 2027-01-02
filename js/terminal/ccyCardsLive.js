// js/terminal/ccyCardsLive.js: the Currencies cards beside the price (site review 2026-12-29).
//
// AUD was BEARISH on its card while it was the strongest currency of the day and the week, and nothing on the card said so; the cards stood in the desk's order while
// the board above them stood in the day's. This file adds, from the one strength read the board draws (js/terminal/ccyStrengthRead.js, the 'ccystrength' event):
//   the order     today's strength first, with the desk's own order one click away (a CSS order: no card is redrawn, so an open hover or focus survives)
//   the tension   one chip where the desk's read and today's price point opposite ways: a bullish read on one of the three weakest, a bearish one on the three strongest
// It compares and orders. It is not a call, it changes no read, and with no strength reading it draws nothing.
import { last as lastStrength, fmt, HEADLINE } from './ccyStrengthRead.js';

import { shutHtml } from './ecoGridView.js';
import { nextRelease } from '../core/ccyLine.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'deskCcyOrder:v1';
const ord = n => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** { today: { score, rank, of }, week: {...} } for one currency, null where a window has no reading. */
export function placeOf(payload, ccy) {
  const at = k => { const h = payload?.horizons?.[k]; if (!payload?.ok || !h?.available || h.flat) return null; const i = h.scores.findIndex(s => s.ccy === ccy); return i < 0 ? null : { score: h.scores[i].score, rank: i + 1, of: h.scores.length }; };
  return { today: at(HEADLINE), week: at('1W') };
}
/** Is the price running against the read? One rule for the cards and for the panel under them: today's strength at half a typical move or more, the other way. */
export function against(bias, place) { const p = place?.today; return fin(bias) && bias !== 0 && !!p && Math.abs(p.score) >= 0.5 && Math.sign(p.score) === -Math.sign(bias); }
/** The panel's rows put to the cards' rule, so the two cannot disagree (1 Jan 2027: "no currency where the price disagrees" stood above the Aussie's own "price against the read"). pr = liveLayerCore.js priceRead(). */
export function byToday(pr, payload) {
  if (!pr?.ok || !payload?.horizons?.[HEADLINE]?.available) return pr;
  const rows = pr.rows.map(r => { const p = placeOf(payload, r.ccy), t = p.today?.score; return { ...r, today: fin(t) ? t : null, state: !fin(r.analyst) ? 'no-analyst' : against(r.analyst, p) ? 'disagree' : fin(t) && r.analyst && Math.abs(t) >= 0.5 ? 'agree' : 'open' }; }), dis = rows.filter(r => r.state === 'disagree');
  return { ...pr, rows, disagree: dis.map(r => r.ccy), line: dis.length ? `Price went against the morning read today in ${dis.map(r => `${r.ccy} (read ${r.analyst > 0 ? 'up' : 'down'}, strength ${fmt(r.today)})`).join(', ')}.` : 'No currency went against the morning read today.', basis: 'Agree or disagree: today\u2019s strength of half a typical move or more, with or against the read, the same rule as the cards. Firm, soft and mixed describe the last 4 hours and the last day together. A description of recent price movement, not a forecast.' };
}
/** The chip and its one line. '' when they agree, or nothing can be compared. */
export function againstHtml(payload, ccy, bias) {
  const p = placeOf(payload, ccy); if (!against(bias, p)) return '';
  const w = p.week, wk = w ? (Math.sign(w.score) === -Math.sign(bias) && (bias > 0 ? w.rank > w.of - 3 : w.rank <= 3) ? `, and ${ord(w.rank)} of ${w.of} over the week (${fmt(w.score)})` : `; over the week it is ${ord(w.rank)} of ${w.of} (${fmt(w.score)})`) : '';
  return `<div class="muted" data-ccy-against="${E(ccy)}" style="font-size:12px;margin-top:4px"><span class="chip gold" title="The desk's read and today's price point opposite ways. It says neither that the read is wrong nor that the price will turn.">price against the read</span> the desk reads ${E(ccy)} ${bias > 0 ? 'higher' : 'lower'}; today it is ${ord(p.today.rank)} of ${p.today.of} by strength (${fmt(p.today.score)})${wk}.</div>`;
}
/** The card order: { ccy: position }. mode 'strength' = today's ranking, 'desk' = the page's own order (nothing set). */
export const orderOf = (payload, mode) => { const h = payload?.horizons?.[HEADLINE]; return mode === 'desk' || !payload?.ok || !h?.available ? null : Object.fromEntries(h.scores.map((s, i) => [s.ccy, i])); };

/** The holiday-week line under the board: the shut markets of the next seven days, from the page's own calendar rows. '' when nothing is shut. */
export function thinHtml(rows, now = Date.now()) {
  const h = shutHtml({ holidays: (rows ?? []).filter(r => r.kind === 'holiday').map(r => ({ ms: r.ms, country: r.country, event: r.event })) }, now);
  // 2026-12-30 (site map step 3): the line sits at the top of the tab and opens with a gold chip, so a week with desks away is seen before the strength figures are read
  return h ? h.replace(/<b>([^<]*?):<\/b>/, '<span class="chip gold">$1</span>').replace('</p>', '</p>') : '';
}
/** The card's one date: what is next for the currency on the one calendar (core event-calendar rows; js/core/ccyLine.js nextRelease). '' when the calendar lists none. */
export function nextHtml(rows, ccy, now = Date.now()) {
  const d = Array.isArray(rows) ? nextRelease(rows, ccy, now) : null; if (!d) return '';
  const when = new Date(d.ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  return `<span class="lbl">Next</span> ${E(d.event)} <span class="mono">${E(when)}</span>${d.expected ? ' <span title="The calendar expects this date; the publisher has not confirmed it.">(date not confirmed)</span>' : ''}`;
}
const FACE = 'deskCcyFace:v1';
const face = () => { try { return localStorage.getItem(FACE) === 'full' ? 'full' : 'short'; } catch { return 'short'; } };
/** What else the currency is read against, from prices this page already holds: the level, today's move and the day's range used. Size and level only. */
const BESIDE = { CAD: ['WTI', 'Crude oil (WTI)', 2, 'Canada\'s largest export'], AUD: ['COPPER', 'Copper', 4, 'no iron-ore price is held'], CHF: ['EURCHF', 'EUR/CHF', 4, 'the pair the Swiss National Bank watches; its weekly sight deposits are not held'], JPY: ['USDJPY', 'USD/JPY', 2, 'the pair the Ministry of Finance acts on; its past intervention levels are not held'] };
export function besideHtml(ccy, moveOf, factors = null) {
  const b = BESIDE[ccy], m = b ? moveOf?.(b[0]) : null, tot = factors?.rows?.find(r => r.ccy === ccy)?.factors?.tot, out = [];
  if (m && fin(m.last)) out.push(`<b>${E(b[1])}</b> <span class="mono">${m.last.toFixed(b[2])}</span>${fin(m.chgPct) ? ` <span class="mono ${m.chgPct > 0 ? 'up' : m.chgPct < 0 ? 'dn' : ''}">${m.chgPct > 0 ? '+' : m.chgPct < 0 ? '−' : ''}${Math.abs(m.chgPct).toFixed(2)}% today</span>` : ''}${fin(m.rangeUsed) ? ` <span class="muted">· ${Math.round(m.rangeUsed * 100)}% of its forecast median range used</span>` : ''} <span class="muted">· ${E(b[3])}</span>`);
  if (fin(tot?.value) && tot.detail) out.push(`<b>Terms of trade</b> <span class="muted">${E(tot.detail)}${tot.asOf ? `, ${E(tot.asOf)}` : ''}</span>`);
  return out.length ? `<div class="ccy-beside" data-ccy-beside="${E(ccy)}"><span class="lbl">Read beside it</span>${out.map(x => `<span>${x}</span>`).join('')}</div>` : '';
}

const mode = () => { try { return localStorage.getItem(KEY) === 'desk' ? 'desk' : 'strength'; } catch { return 'strength'; } };
export function apply(root = document, payload = lastStrength()) {
  globalThis.ccyWhyFill?.(); globalThis.linkStory?.pics?.();
  const thin = root.querySelector?.('[data-ccy-shut]');
  let rows = null; try { rows = typeof D !== 'undefined' ? D?.cal : null; } catch { /* the page has no calendar yet */ }
  if (thin) { const h = thinHtml(rows); if (thin.innerHTML !== h) thin.innerHTML = h; }
  root.querySelectorAll?.('[data-ccy-next]').forEach(el => { const h = nextHtml(rows, el.dataset.ccyNext); if (el.innerHTML !== h) el.innerHTML = h; });
  const fc = face(); root.querySelectorAll?.('[data-ccy-grid]').forEach(g => g.classList?.toggle('ccy-full', fc === 'full'));
  root.querySelectorAll?.('[data-ccy-face]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ccyFace === fc)));
  const m = mode(), pos = orderOf(payload, m);
  root.querySelectorAll?.('[data-ccy-grid] > [data-ccy]').forEach(el => { el.style.order = pos ? String(pos[el.dataset.ccy] ?? 99) : ''; });
  root.querySelectorAll?.('[data-ccy-vs]').forEach(el => { const b = el.dataset.bias === '' ? null : Number(el.dataset.bias); const h = againstHtml(payload, el.dataset.ccyVs, b); if (el.innerHTML !== h) el.innerHTML = h; });
  root.querySelectorAll?.('[data-ccy-order]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ccyOrder === m)));
}
if (typeof document !== 'undefined') {
  globalThis.ccyAgainstHtml = (ccy, bias) => againstHtml(lastStrength(), ccy, bias);
  globalThis.ccyBesideHtml = ccy => besideHtml(ccy, globalThis.liveLayer?.move, globalThis.fxFactorsData?.());
  globalThis.ccyCardsApply = () => apply();
  addEventListener('ccystrength', () => { try { apply(); } catch { /* the tab is not drawn */ } });
  document.addEventListener('click', e => { const f = e.target.closest?.('[data-ccy-face]'); if (!f) return; try { localStorage.setItem(FACE, f.dataset.ccyFace); } catch { /* private window: this visit only */ } apply(); });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ccy-order]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.ccyOrder); } catch { /* private window: this visit only */ } apply(); });
}
