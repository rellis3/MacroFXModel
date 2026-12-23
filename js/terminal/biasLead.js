/* js/terminal/biasLead.js: the BIAS first, the trade plan folded away (owner 2026-11-29).
 *
 * Owner: "the website isn't meant to be a trade output as such. It was meant to be macro and directional bias info plus a whole
 * Bloomberg-style analytics and data." So every market on the Desk Terminal now leads with the desk's view: its direction, how strong it
 * is (the card's conviction), what drives it (the card's why and its legs) and what would change it (the stability rule's held /
 * changedBecause, then the card's own invalidation read as "what would change the view"). The trade layer (entry zone, plan
 * invalidation, first target, timing, size, the plan state, the trade watcher's chips, the paper trades) is kept, not deleted, behind ONE
 * disclosure, "Levels & trade plan", closed by default. Its open state is remembered per viewer (localStorage, wrapped in try/catch) and
 * is one state for the whole page: opening one opens them all, and the page draws the trade marks on its ladders and charts only while
 * it is open (the html element carries the class tf-open; a 'tradefold' event tells the charts and the live layer to redraw).
 *
 * The call itself is callOfRecord's (js/terminal/callOfRecord.js): since 2026-12-22 the kept bias system's call for the market (the desk
 * run's own rating, conviction, size and plan are off the screens; its text is the commentary under the call). This module only words
 * it; it never makes a call of its own.
 *
 * A CLASSIC script (no import / export), loaded in <head> of desk-terminal.html after callOfRecord.js, so the page script and the ES
 * modules can all use globalThis.biasLead. Pure apart from install() (DOM) and the storage read / write (try/catch). Tested in
 * biasLead.test.mjs.
 */
(function () {
  'use strict';
  var g = typeof globalThis !== 'undefined' ? globalThis : window;
  if (g.biasLead) return;
  var LS_KEY = 'deskTradeFold:v1';
  var TITLE = 'Levels &amp; trade plan';
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  var has = function (o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); };
  var OWNER = { STRONG_LONG: 'strong long', LONG: 'long', FLAT: 'flat', NEUTRAL: 'flat', SHORT: 'short', STRONG_SHORT: 'strong short' };
  var VIEWER = { STRONG_LONG: 'strongly bullish', LONG: 'bullish', FLAT: 'neutral', NEUTRAL: 'neutral', SHORT: 'bearish', STRONG_SHORT: 'strongly bearish' };
  var DIR = { STRONG_LONG: 1, LONG: 1, FLAT: 0, NEUTRAL: 0, SHORT: -1, STRONG_SHORT: -1 };
  var CONV = { low: 'low', medium: 'medium', high: 'high' };

  /** The direction in words: 'long' / 'short' / 'flat' for the owner, 'bullish' / 'bearish' / 'neutral' for the desk login (viewer). */
  function dirWord(rating, viewer) { var m = viewer ? VIEWER : OWNER; return has(m, rating) ? m[rating] : (rating ? String(rating).replace(/_/g, ' ').toLowerCase() : 'no view'); }
  /** +1 / 0 / -1, or null. */
  function dirOf(rating) { return has(DIR, rating) ? DIR[rating] : null; }
  /** 'medium conviction', or '' when the card has none. A letter grade ('B+') is kept as it is. */
  function convText(conviction) {
    if (conviction == null || conviction === '') return '';
    var c = String(conviction).trim();
    return has(CONV, c.toLowerCase()) ? CONV[c.toLowerCase()] + ' conviction' : c + (/^[a-z]/.test(c) ? ' conviction' : '');
  }
  /**
   * The headline of a view, never a size: "long, medium conviction", "strongly bearish, high conviction", "flat".
   * card: { rating, conviction }. opts.viewer = the desk login's bias words.
   */
  function strengthText(card, opts) {
    opts = opts || {};
    if (!card || !card.rating) return 'no view';
    // a card from the kept bias system (callOfRecord.publicCards, owner 2026-12-22): the call, its read and its evidence grade; never a conviction
    if (card.call) {
      if (card.call === 'UNAVAILABLE') return 'call unavailable';
      if (card.call === 'NO VIEW') return 'no view';
      var cw = dirWord(card.call, opts.viewer), lab = card.label && card.label !== card.call ? String(card.label).toLowerCase() : '';
      return cw + (lab && !opts.viewer ? ', ' + lab : '') + (card.grade && card.call !== 'FLAT' ? ' (' + card.grade + ')' : '');
    }
    var w = dirWord(card.rating, opts.viewer), d = dirOf(card.rating), cv = convText(card.conviction);
    return d ? w + (cv ? ', ' + cv : '') : w;
  }

  /**
   * What would change the view, as rows [{ k, text, cls }] in this order:
   *  - held: the stability rule (js/deskStability.js, prereg A20) kept yesterday's direction because the desk named no changed input;
   *  - changedBecause: the input the desk named for a change of side;
   *  - the card's invalidation (what would prove the view wrong), labelled "What would change it".
   * card: a current card (callOfRecord.currentCard). opts.viewer = bias words.
   */
  function changeRows(card, opts) {
    opts = opts || {};
    var out = [];
    if (!card) return out;
    if (card.held && typeof card.held === 'object') {
      out.push({ k: 'held', cls: 'gold', text: 'Held from yesterday: the desk wanted ' + dirWord(card.held.wanted, opts.viewer) + ' but named no input that changed, so the view stands.' });
    }
    if (typeof card.changedBecause === 'string' && card.changedBecause.trim()) out.push({ k: 'changed', cls: '', text: 'Changed side because ' + card.changedBecause.trim().replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }) });
    var inv = typeof card.invalidation === 'string' ? card.invalidation.trim() : '';
    if (inv) out.push({ k: 'change', cls: '', text: inv });
    return out;
  }
  /** The same for a currency's bias (the head book's currency: { bias, held: { wanted }, changedBecause }, plus the Currency Manager's flip). */
  function ccyChangeRows(cur, flip) {
    var out = [];
    if (cur && cur.held && typeof cur.held === 'object') {
      var w = Number(cur.held.wanted);
      out.push({ k: 'held', cls: 'gold', text: 'Held from yesterday: the desk wanted ' + (w > 0 ? 'a bullish' : w < 0 ? 'a bearish' : 'a neutral') + ' bias but named no input that changed, so the bias stands.' });
    }
    if (cur && typeof cur.changedBecause === 'string' && cur.changedBecause.trim()) out.push({ k: 'changed', cls: '', text: 'Changed side because ' + cur.changedBecause.trim().replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }) });
    if (typeof flip === 'string' && flip.trim()) out.push({ k: 'change', cls: '', text: flip.trim() });
    else if (Array.isArray(flip) && flip.length) out.push({ k: 'change', cls: '', text: flip.join('; ') });
    return out;
  }
  var LABEL = { held: 'Held', changed: 'Changed', change: 'What would change it' };
  /** The rows as HTML (a small two-column list); '' when there is nothing to say. */
  function changeHtml(rows) {
    if (!rows || !rows.length) return '';
    return '<div class="bl-chg">' + rows.map(function (r) { return '<div class="bl-row"><span class="lbl">' + LABEL[r.k] + '</span><span' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + esc(r.text) + '</span></div>'; }).join('') + '</div>';
  }
  /** One line for the book: "2 calls held from yesterday (no changed input named): JPY, USDJPY · 1 changed with a named input: GOLD". */
  function stabilityText(st) {
    if (!st || typeof st !== 'object') return '';
    var held = Array.isArray(st.held) ? st.held : [], ch = Array.isArray(st.changed) ? st.changed : [];
    var parts = [];
    if (held.length) parts.push(held.length + (held.length === 1 ? ' view' : ' views') + ' held from yesterday (no changed input named): ' + held.map(function (x) { return x.name; }).join(', '));
    if (ch.length) parts.push(ch.length + ' changed side with a named input: ' + ch.map(function (x) { return x.name; }).join(', '));
    return parts.join(' · ');
  }

  // ── the one disclosure ──────────────────────────────────────────────────────────────────────────────────────────────
  var store = function () { try { return g.localStorage || null; } catch (e) { return null; } };
  /** Is "Levels & trade plan" open for this viewer? Closed unless they opened it (and the storage can be read). */
  function isOpen() { try { var s = store(); return !!s && s.getItem(LS_KEY) === '1'; } catch (e) { return false; } }
  function setOpen(v) { try { var s = store(); if (s) s.setItem(LS_KEY, v ? '1' : '0'); } catch (e) { /* the page still works, closed next time */ } }
  /**
   * The disclosure. body = the trade layer's HTML ('' draws nothing). opts.hint = a few words after the title; opts.open overrides the
   * remembered state (tests); opts.cls = extra classes.
   */
  function foldHtml(body, opts) {
    opts = opts || {};
    if (!body) return '';
    var open = has(opts, 'open') ? !!opts.open : isOpen();
    return '<details class="tf' + (opts.cls ? ' ' + opts.cls : '') + '" data-tradefold' + (open ? ' open' : '') + '><summary><span class="tf-t">' + TITLE + '</span>' + (opts.hint ? '<span class="tf-h">' + esc(opts.hint) + '</span>' : '') + '</summary><div class="tf-b">' + body + '</div></details>';
  }

  var CSS = '.tf{margin:10px 0 0;border:1px dashed var(--line2);border-radius:10px;background:transparent}' +
    '.tf>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;font-size:12px;color:var(--tx2)}' +
    '.tf>summary::-webkit-details-marker{display:none}' +
    '.tf>summary::before{content:"\\25B8";font-size:10px;color:var(--tx3);transition:transform .15s}' +
    '.tf[open]>summary::before{transform:rotate(90deg)}' +
    '.tf-t{font-weight:600;color:var(--tx2)}.tf-h{color:var(--tx3)}' +
    '.tf-b{padding:2px 10px 10px}' +
    '.tf-b .pb{margin-top:4px}' +
    '.bl-chg{display:grid;gap:4px;margin:8px 0 2px}' +
    '.bl-row{display:block;font-size:12.5px;line-height:1.45}' +
    '.bl-row .lbl{white-space:nowrap;margin-right:8px}.bl-row .gold{color:var(--gold)}' +
    '.bl-view{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:2px 0 6px;font-size:13px}' +
    '.bl-view b.up{color:var(--up)}.bl-view b.dn{color:var(--dn)}' +
    /* the trade marks on the ladders and the level lists: drawn only while the disclosure is open */
    'html:not(.tf-open) .tf-trade,html:not(.tf-open) .ct-lad-row.ct-plan,html:not(.tf-open) .ct-lad-row.ct-invalid{display:none!important}';

  var installed = false;
  /** Wire the page once: the style, the html class, and one remembered state for every disclosure on it. */
  function install(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc || installed) return;
    installed = true;
    var st = doc.createElement('style'); st.id = 'biasLeadCss'; st.textContent = CSS; (doc.head || doc.documentElement).appendChild(st);
    var root = doc.documentElement, syncing = false;
    root.classList.toggle('tf-open', isOpen());
    // a fold sits inside clickable cards: opening it must not also open the card (the summary has no handler of its own, and stopping the
    // event does not stop the details from toggling)
    var inSummary = function (e) { return e.target && e.target.closest && e.target.closest('details[data-tradefold] > summary'); };
    doc.addEventListener('click', function (e) { if (inSummary(e)) e.stopPropagation(); }, true);
    doc.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && inSummary(e)) e.stopPropagation(); }, true);
    // 'toggle' does not bubble: listen in the capture phase. A details redrawn by a panel arrives with the remembered state already.
    doc.addEventListener('toggle', function (e) {
      var t = e.target; if (!t || !t.matches || !t.matches('details[data-tradefold]') || syncing) return;
      var open = !!t.open; if (open === isOpen() && root.classList.contains('tf-open') === open) return;
      setOpen(open); root.classList.toggle('tf-open', open);
      syncing = true;
      try { doc.querySelectorAll('details[data-tradefold]').forEach(function (d) { if (d !== t && d.open !== open) d.open = open; }); } finally { syncing = false; }
      try { g.dispatchEvent(new CustomEvent('tradefold', { detail: { open: open } })); } catch (err) { /* old browser: the next redraw catches up */ }
    }, true);
  }

  g.biasLead = { LS_KEY: LS_KEY, dirWord: dirWord, dirOf: dirOf, convText: convText, strengthText: strengthText, changeRows: changeRows, ccyChangeRows: ccyChangeRows,
    changeHtml: changeHtml, stabilityText: stabilityText, isOpen: isOpen, setOpen: setOpen, foldHtml: foldHtml, install: install, CSS: CSS };
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.head) install(document); else document.addEventListener('DOMContentLoaded', function () { install(document); });
  }
})();
