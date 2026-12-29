// js/terminal/ccyCardsLive.js: the Currencies cards beside the price (site review 2026-12-29).
//
// AUD was BEARISH on its card while it was the strongest currency of the day and the week, and nothing on the card said so; the cards stood in the desk's order while
// the board above them stood in the day's. This file adds, from the one strength read the board draws (js/terminal/ccyStrengthRead.js, the 'ccystrength' event):
//   the order     today's strength first, with the desk's own order one click away (a CSS order: no card is redrawn, so an open hover or focus survives)
//   the tension   one chip where the desk's read and today's price point opposite ways: a bullish read on one of the three weakest, a bearish one on the three strongest
// It compares and orders. It is not a call, it changes no read, and with no strength reading it draws nothing.
import { last as lastStrength, fmt, HEADLINE } from './ccyStrengthRead.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'deskCcyOrder:v1';
const ord = n => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** { today: { score, rank, of }, week: {...} } for one currency, null where a window has no reading. */
export function placeOf(payload, ccy) {
  const at = k => { const h = payload?.horizons?.[k]; if (!payload?.ok || !h?.available || h.flat) return null; const i = h.scores.findIndex(s => s.ccy === ccy); return i < 0 ? null : { score: h.scores[i].score, rank: i + 1, of: h.scores.length }; };
  return { today: at(HEADLINE), week: at('1W') };
}
/** Is the price running against the read? The outer three places only, and a move of at least half a typical one, so a middling currency never trips it. */
export function against(bias, place) {
  const p = place?.today; if (!fin(bias) || bias === 0 || !p || Math.abs(p.score) < 0.5) return false;
  return bias > 0 ? p.rank > p.of - 3 && p.score < 0 : p.rank <= 3 && p.score > 0;
}
/** The chip and its one line. '' when they agree, or nothing can be compared. */
export function againstHtml(payload, ccy, bias) {
  const p = placeOf(payload, ccy); if (!against(bias, p)) return '';
  const w = p.week, wk = w ? (Math.sign(w.score) === -Math.sign(bias) && (bias > 0 ? w.rank > w.of - 3 : w.rank <= 3) ? `, and ${ord(w.rank)} of ${w.of} over the week (${fmt(w.score)})` : `; over the week it is ${ord(w.rank)} of ${w.of} (${fmt(w.score)})`) : '';
  return `<div class="muted" data-ccy-against="${E(ccy)}" style="font-size:12px;margin-top:4px"><span class="chip gold" title="The desk's read and today's price point opposite ways. It says neither that the read is wrong nor that the price will turn.">price against the read</span> the desk reads ${E(ccy)} ${bias > 0 ? 'higher' : 'lower'}; today it is ${ord(p.today.rank)} of ${p.today.of} by strength (${fmt(p.today.score)})${wk}.</div>`;
}
/** The card order: { ccy: position }. mode 'strength' = today's ranking, 'desk' = the page's own order (nothing set). */
export const orderOf = (payload, mode) => { const h = payload?.horizons?.[HEADLINE]; return mode === 'desk' || !payload?.ok || !h?.available ? null : Object.fromEntries(h.scores.map((s, i) => [s.ccy, i])); };

const mode = () => { try { return localStorage.getItem(KEY) === 'desk' ? 'desk' : 'strength'; } catch { return 'strength'; } };
export function apply(root = document, payload = lastStrength()) {
  globalThis.ccyWhyFill?.();
  const m = mode(), pos = orderOf(payload, m);
  root.querySelectorAll?.('[data-ccy-grid] > [data-ccy]').forEach(el => { el.style.order = pos ? String(pos[el.dataset.ccy] ?? 99) : ''; });
  root.querySelectorAll?.('[data-ccy-vs]').forEach(el => { const b = el.dataset.bias === '' ? null : Number(el.dataset.bias); const h = againstHtml(payload, el.dataset.ccyVs, b); if (el.innerHTML !== h) el.innerHTML = h; });
  root.querySelectorAll?.('[data-ccy-order]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ccyOrder === m)));
}
if (typeof document !== 'undefined') {
  globalThis.ccyAgainstHtml = (ccy, bias) => againstHtml(lastStrength(), ccy, bias);
  globalThis.ccyCardsApply = () => apply();
  addEventListener('ccystrength', () => { try { apply(); } catch { /* the tab is not drawn */ } });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ccy-order]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.ccyOrder); } catch { /* private window: this visit only */ } apply(); });
}
