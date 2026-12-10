/* js/terminal/callOfRecord.js: the ONE call per market on the Desk Terminal, and the one way every other engine is shown against it.
 *
 * Owner, 2026-11-29: "Single voice across the entire site is the most important thing." The terminal's call for a market is the desk
 * book's card for it: the morning desk run's card, with the session updates (08:05 London open, 14:35 New York open) applied on top.
 * That is the live view the trade watcher already uses (server.js _duLiveView, js/deskUpdate.js liveView). Every other engine that has
 * a direction (the bias engine, its hourly tilt, the bias process, the Global Read's story lean) is an INPUT: it is shown under the call
 * as one evidence row, "bias engine: disagrees (JPY +0.71)", never with a headline, a ring or a colour of its own.
 *
 * A CLASSIC script (no import / export), loaded in <head> of desk-terminal.html before the page script, so the page's first paint can use
 * it; ES modules and node tests load it with a side-effect import and read globalThis.callOfRecord. Pure: no DOM, no fetch, no clock.
 * Tested in callOfRecord.test.mjs.
 */
(function () {
  'use strict';
  var g = typeof globalThis !== 'undefined' ? globalThis : window;
  if (g.callOfRecord) return;
  var DIR = { STRONG_LONG: 1, LONG: 1, FLAT: 0, NEUTRAL: 0, SHORT: -1, STRONG_SHORT: -1 };
  var SLOT_LABEL = { book: 'morning book', london: 'London open update', ny: 'New York open update', evening: 'evening update' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var fin = function (x) { return typeof x === 'number' && isFinite(x); };
  var has = function (o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); };
  var firstSentence = function (t) { var s = String(t == null ? '' : t).trim(); var m = s.match(/^(.{20,}?[.!?])(\s|$)/); s = m ? m[1] : s; return s.length > 160 ? s.slice(0, 157).replace(/\s+\S*$/, '') + '…' : s; };

  /** +1 / 0 / -1 for a card rating; null when it is not a rating. */
  function dirOfRating(r) { return has(DIR, r) ? DIR[r] : null; }
  /** A direction from anything an engine gives: a sign, a score, 'BULLISH' / 'BEARISH' / 'NEUTRAL', 'up' / 'down', a rating. null = no read. */
  function dirOf(x) {
    if (x == null || x === '') return null;
    if (fin(x)) return x > 0 ? 1 : x < 0 ? -1 : 0;
    var s = String(x).toUpperCase();
    if (has(DIR, s)) return DIR[s];
    if (/^(BULL|UP|LONG|STRONGER|RISK-ON)/.test(s)) return 1;
    if (/^(BEAR|DOWN|SHORT|WEAKER|RISK-OFF)/.test(s)) return -1;
    if (/^(NEUTRAL|FLAT|TWO-WAY|NONE)/.test(s)) return 0;
    return null;
  }

  /**
   * The current card: the morning card with the session updates applied (later slots win). The morning card is never edited; the
   * result is a copy carrying `update` ({ slot, label, at, was, wasSize, why }) when a session update changed the rating or the size.
   * live = one market's entry of the live view ({ rating, size, from, was, why }); slots = /api/desk-update slots (for the time).
   */
  function currentCard(book, live, slots) {
    if (!book) return null;
    if (!live || !live.from || live.from === 'book' || !live.rating) return book;
    var size = has(live, 'size') && live.size != null ? live.size : book.size;
    if (live.rating === book.rating && size === book.size) return book;
    var out = {}; for (var k in book) if (has(book, k)) out[k] = book[k];
    out.rating = live.rating; out.size = size;
    out.update = { slot: live.from, label: SLOT_LABEL[live.from] || (slots && slots[live.from] && slots[live.from].label ? slots[live.from].label.replace(/^After /, 'update after ') : 'release update'), at: (slots && slots[live.from] && slots[live.from].at) || null, was: book.rating, wasSize: book.size == null ? null : book.size, why: live.why || '' };
    return out;
  }
  /** Every card as it stands now: { INST: currentCard }. */
  function currentCards(book, live, slots) {
    var out = {}; for (var n in (book || {})) if (has(book, n)) out[n] = currentCard(book[n], live ? live[n] : null, slots);
    return out;
  }

  /**
   * The call of record for one market: { market, rating, dir, conviction, size, since, source: 'book' | 'session update', why, was }.
   * card = a current card (currentCard), or the page's own when omitted (globalThis.deskCardOf). null when the book has no card.
   */
  function callOf(market, card) {
    var c = card !== undefined ? card : (typeof g.deskCardOf === 'function' ? g.deskCardOf(market) : null);
    if (!c || !c.rating) return null;
    var u = c.update || null;
    return { market: market, rating: c.rating, dir: dirOfRating(c.rating), conviction: c.conviction == null ? null : c.conviction, size: c.size == null ? null : c.size,
      since: u ? u.at || u.label : (typeof g.deskBookAt === 'function' ? g.deskBookAt() : null), source: u ? 'session update' : 'book', why: u && u.why ? u.why : (c.why || ''), was: u ? u.was : null, label: u ? u.label : 'morning book' };
  }
  /** The book's call on a currency: { dir, bias } from the Currency Manager's bias (−2..+2); null when there is none. */
  function callOfCcy(bias) { return fin(bias) ? { dir: bias > 0 ? 1 : bias < 0 ? -1 : 0, bias: bias, source: 'book' } : null; }

  var SIDE = { 1: 'long', '-1': 'short', 0: 'flat' };
  /** "long 0.4", "short", "flat": the call in words. */
  function callWord(call) {
    if (!call || call.dir == null) return 'no card';
    return call.dir === 0 ? 'flat' : SIDE[call.dir] + (fin(call.size) && call.size > 0 ? ' ' + call.size : '');
  }

  /**
   * One engine against the book: 'agrees' | 'disagrees' | 'stands aside' (the engine is neutral, the book has a side) |
   * 'leans' (the book is flat, the engine has a side) | 'no read' (no engine read, or no book call).
   */
  function relation(bookDir, evDir) {
    if (evDir == null || bookDir == null) return 'no read';
    if (bookDir === 0) return evDir === 0 ? 'agrees' : 'leans';
    if (evDir === 0) return 'stands aside';
    return evDir === bookDir ? 'agrees' : 'disagrees';
  }
  var LEAN = { 1: 'long', '-1': 'short' };
  /**
   * The one evidence line, the same words everywhere: "<label>: agrees (+0.42)", "<label>: disagrees (JPY −0.71)",
   * "<label>: stands aside", "<label>: leans long; the book is flat because <the card's why>", "<label>: no read".
   * opts.call = callOf(...) / callOfCcy(...) (the book side); opts.up / opts.down = what the lean is called ('long' / 'short' by default,
   * 'stronger' / 'weaker' for a currency); opts.flatWhy = why the book is flat (defaults to the call's why).
   */
  function evidenceText(label, evDir, detail, opts) {
    opts = opts || {};
    var call = opts.call || null, up = opts.up || 'long', down = opts.down || 'short', d = detail ? ' (' + detail + ')' : '';
    if (evDir == null) return label + ': no read';
    if (!call || call.dir == null) return label + ': reads ' + (evDir === 0 ? 'neutral' : evDir > 0 ? up : down) + d + '; the book has no call here';
    var rel = relation(call.dir, evDir);
    if (rel === 'leans') {
      var why = firstSentence(opts.flatWhy != null ? opts.flatWhy : call.why);
      return label + ': leans ' + (evDir > 0 ? up : down) + d + '; the book is flat' + (why ? ' because ' + why.replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }) : '');
    }
    return label + ': ' + rel + d;
  }
  /** The row as HTML: a plain chip (gold only when it disagrees: a flag, not a direction). title = the longer story on hover. */
  function evidenceRow(label, evDir, detail, opts) {
    opts = opts || {};
    var call = opts.call || null, rel = evDir == null ? 'no read' : relation(call ? call.dir : null, evDir);
    var txt = evidenceText(label, evDir, detail, opts);
    var t = (opts.title ? opts.title + ' ' : '') + 'Evidence, not a call: the market\'s call is the desk book\'s' + (call && call.source === 'session update' ? ' (as updated at the ' + (call.label || 'session update') + ')' : '') + '.';
    return '<span class="chip ev-row ev-' + rel.replace(' ', '-') + (rel === 'disagrees' ? ' gold' : '') + '" data-ev="' + esc(rel) + '" title="' + esc(t) + '">' + esc(txt) + '</span>';
  }
  /** Count the relations over [[bookDir, evDir], ...]: { agrees, disagrees, aside, leans, noRead, total (with a read and a book side) }. */
  function tally(pairs) {
    var o = { agrees: 0, disagrees: 0, aside: 0, leans: 0, noRead: 0, total: 0 };
    (pairs || []).forEach(function (p) { var r = relation(p[0], p[1]); if (r === 'no read') { o.noRead++; return; } o.total++; if (r === 'agrees') o.agrees++; else if (r === 'disagrees') o.disagrees++; else if (r === 'stands aside') o.aside++; else o.leans++; });
    return o;
  }
  /** "bias engine agrees with the book on 5 of 8 currencies (disagrees on 2, stands aside on 1)". */
  function tallyText(label, t, what) {
    if (!t || !t.total) return label + ': no read against the book';
    var rest = [];
    if (t.disagrees) rest.push('disagrees on ' + t.disagrees);
    if (t.aside) rest.push('stands aside on ' + t.aside);
    if (t.leans) rest.push('leans where the book is flat on ' + t.leans);
    return label + ' agrees with the book on ' + t.agrees + ' of ' + t.total + (what ? ' ' + what : '') + (rest.length ? ' (' + rest.join(', ') + ')' : '');
  }
  /** "updated 08:07, was short" (or "updated at the London open update, was short" with no time); '' for a morning card. The slot is in the chip's title. */
  function sinceText(call, fmt) {
    if (!call || call.source !== 'session update') return '';
    var t = call.since && /T\d\d:\d\d/.test(String(call.since)) && typeof fmt === 'function' ? fmt(call.since) : '';
    return 'updated ' + (t ? t : 'at the ' + call.label) + (call.was ? ', was ' + String(call.was).replace('_', ' ').toLowerCase() : '');
  }

  g.callOfRecord = { DIR: DIR, dirOf: dirOf, dirOfRating: dirOfRating, currentCard: currentCard, currentCards: currentCards, callOf: callOf, callOfCcy: callOfCcy, callWord: callWord,
    relation: relation, evidenceText: evidenceText, evidenceRow: evidenceRow, tally: tally, tallyText: tallyText, sinceText: sinceText, firstSentence: firstSentence };
})();
