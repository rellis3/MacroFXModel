// js/terminal/callsOnFile.js: the Oracle Ledger's open calls beside the market they name: one line on an asset card ([data-cof="GOLD"]), and one reminder on Today when
// calls are past their check-by date ([data-cof-due]). Somebody else's opinion, quoted and labelled as one: it is not part of the call, the bias or any score.
// The ledger is the owner's (/api/core/oracle-ledger answers 403 to anyone else), so for other desk users the slots stay empty.
import { openByMarket } from '../core/callMarkets.js';
import { ownerLink } from './links.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], nice = (iso, today) => `${+iso.slice(8)} ${M[+iso.slice(5, 7) - 1]}${iso.slice(0, 4) === String(today).slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`;
const cut = (s, n) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);
const when = (r, today) => (r.late ? 'past its date, not marked yet' : r.checkBy ? `check by ${nice(r.checkBy, today)}` : 'no fixed date');
export function lineHtml(rows, today, { full = false } = {}) {
  if (!rows?.length) return ''; const one = r => `<div class="cof-c">${esc(full ? r.call : cut(r.call, 120))} <span class="muted">${esc(r.who)}, ${nice(r.date, today)} · ${esc(when(r, today))}</span></div>`, show = full ? rows.slice(0, 6) : rows.slice(0, 1), more = rows.length - show.length;
  return `<div class="cof" title="Somebody's opinion, on file in the Oracle Ledger. It is not part of the call above."><span class="muted">someone's call, on file:</span>${show.map(one).join('')}${full || more ? ownerLink('oracle-ledger.html', more ? `${more} more in the ledger` : 'open the ledger', { target: '_blank' }) : ''}</div>`;
}
// 2026-12-29: TWO BOOKS, NAMED APART. The call on a card is the swing book's read of the market TODAY; Markets > River > Book draws the trades the same book opened on
// earlier days and still holds. A market can read FLAT today and still have a short open from last week, so the card names that trade under its call.
// the swing book's own names where they differ from the desk's (js/core/biasCall.js DESK_MAP; the test holds the two together)
export const BOOK_TO_DESK = { NAS100: 'NQ', US500: 'SPX500', DE40: 'DE30', XAUUSD: 'GOLD', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM' };
/** { MARKET: { side, opened, hold } } from /api/core/swing-book/book's open trades, in the desk's own market names. */
export function openTradesByMarket(open) {
  return Object.fromEntries((open ?? []).filter(t => t?.status === 'open' && t.asset && /^(LONG|SHORT)$/.test(t.side ?? '')).map(t => [BOOK_TO_DESK[t.asset] ?? t.asset, { side: t.side, opened: t.entryDate ?? null, hold: t.hold ?? null }]));
}
export const heldHtml = (t, today) => (t ? `<div class="cof" title="The swing book opened this trade on an earlier day and holds it until its stop or its holding period ends. It is not today's call: the call above is what the book would do now. All of them are in Markets, River, Open trades."><span class="muted">still open from earlier:</span> ${esc(t.side)}${t.opened ? ` since ${nice(t.opened, today)}` : ''} <span class="muted">(the swing book's held trade, kept apart from today's call)</span></div>` : '');
export const dueHtml = n => (n ? `<div class="card cof-due"><b>${n} call${n === 1 ? ' is' : 's are'} waiting for you to mark.</b> <span class="muted">Past ${n === 1 ? 'its' : 'their'} check-by date with no outcome written.</span> ${ownerLink('oracle-ledger.html#overdue', n === 1 ? 'Mark it' : 'Mark them', { target: '_blank' })}</div>` : '');
/** Fill the slots and keep them filled: asked for only when a slot is on the page, once every half hour. */
export function mount({ doc = document, win = window, fetchJson, now = () => Date.now() }) {
  const S = { by: {}, held: {}, due: 0, today: '', at: 0, busy: false }, SLOT = '[data-cof]:not([data-cof-done]),[data-cof-due]:not([data-cof-done])';
  const set = (el, h) => { el.dataset.cofDone = '1'; if (el.innerHTML !== h) el.innerHTML = h; };
  const patch = () => { doc.querySelectorAll('[data-cof]').forEach(el => set(el, heldHtml(S.held[el.dataset.cof], new Date(now()).toISOString()) + lineHtml(S.by[el.dataset.cof], S.today, { full: 'cofFull' in el.dataset }))); doc.querySelectorAll('[data-cof-due]').forEach(el => set(el, dueHtml(S.due))); };
  const poll = async () => {
    if (S.busy || (S.at && now() - S.at < 30 * 60e3) || !doc.querySelector('[data-cof],[data-cof-due]')) return; S.busy = true; S.at = now();
    try { const b = await fetchJson('/api/core/swing-book/book'); if (b?.ok) S.held = openTradesByMarket(b.open); } catch { /* the line stays off */ }
    try { const j = await fetchJson('/api/core/oracle-ledger'); if (j?.ok) { S.today = j.asOf; S.by = openByMarket(j.calls, j.asOf); S.due = j.overdue?.length ?? 0; } } catch { /* the slots stay as they were */ } finally { S.busy = false; } patch();
  };
  let queued = false;
  if (win.MutationObserver) new win.MutationObserver(() => { if (queued || !doc.querySelector(SLOT)) return; queued = true; (win.requestAnimationFrame ?? win.setTimeout)(() => { queued = false; patch(); poll(); }); }).observe(doc.body, { childList: true, subtree: true });
  win.setInterval(() => { if (!doc.hidden) poll(); }, 5 * 60e3); patch(); poll(); return { patch, poll, state: S };
}
if (typeof document !== 'undefined' && typeof window !== 'undefined' && document.body) window.callsOnFile = mount({ fetchJson: u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).catch(() => null) });
