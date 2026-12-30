/* js/terminal/callOfRecord.js: the ONE call per market on the Desk Terminal, and the one way every other engine is shown against it.
 *
 * Owner, 2026-12-22: the site keeps ONE bias system, the core chain swing book -> asset bias, served per desk market at
 * /api/core/bias-call (js/core/biasCall.js). THE CALL OF RECORD IS THAT ROW'S CALL: LONG, SHORT, FLAT or NO VIEW, with its read
 * ("LEAN BULLISH"), its evidence grade (V = a validated rule is firing on the call's side, U = untested inputs only, - = no view), the
 * layers pushing it hardest, what changed and whether its data is stale. The desk run no longer issues a call: its text is shown under
 * the call as "desk commentary" (what is behind the call, whether the desk agrees, what would change it, today's timing), and its own
 * rating, conviction, size and plan are not on any screen (js/deskPublic.js; they remain the desk's scored paper record on the server).
 * Until 2026-12-22 the call was the desk book's card with the session updates applied; on that day it contradicted the kept system on
 * 8 of 39 markets. publicCards() below is the switch: every card the page holds is built from the bias-call row, so a reader of
 * `card.rating` anywhere on the terminal shows the kept call. A market the kept system does not cover reads NO VIEW with the reason; a
 * stale row says so; when /api/core/bias-call fails every card reads "call unavailable", never the desk's rating.
 * Any other engine with a direction is still an INPUT, shown under the call as one evidence row, never with a headline of its own.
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
   * NOT USED FOR THE CALL since 2026-12-22 (the call is the kept bias system's, publicCards below): the session updates change the desk's own
   * paper side, which is not on the screens. Kept for the readers of the desk's paper record.
   * The current card: the morning card with the session updates applied (later slots win). The morning card is never edited; the
   * result is a copy carrying `update` ({ slot, label, at, was, wasSize, why }) when a session update changed the rating or the size.
   * live = one market's entry of the live view ({ rating, size, from, was, why }); slots = /api/desk-update slots (for the time).
   */
  function currentCard(book, live, slots) {
    if (!book) return null;
    if (book.call) return book;   // a card whose call is the kept bias system's is never changed by the desk's session updates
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

  // ── the kept bias system's call (owner 2026-12-22) ──
  var GRADE = { V: 'validated rule', U: 'untested lean', '-': 'no view' };
  var UNAVAILABLE = 'call unavailable', NO_COMMENTARY = 'no commentary today';
  var CALL_WORD = { LONG: 'long', SHORT: 'short', FLAT: 'flat', 'NO VIEW': 'no view', UNAVAILABLE: UNAVAILABLE };
  var str = function (v) { return typeof v === 'string' ? v : ''; };
  /** The rows of a /api/core/bias-call answer ({ MARKET: row }), or null when the answer failed or holds no calls (the call is then unavailable). */
  function callRows(env) {
    var calls = env && env.ok !== false && env.data && env.data.calls;
    return calls && typeof calls === 'object' && Object.keys(calls).length ? calls : null;
  }
  /**
   * One card as the terminal holds it: the kept system's call with the desk's commentary beneath. row = the market's bias-call row (null: the
   * system has no row for it, NO VIEW); rows held at all = `have` (false: the feed failed, "call unavailable"). desk = the desk run's public card
   * for the market (commentary and today's forecast lines) or null. `rating` is the call in the old words (LONG / SHORT, FLAT for a flat call
   * and for NO VIEW, REVIEW when unavailable) so every older reader of card.rating shows the kept call. Never a conviction, a size or a plan.
   */
  // the call is live, the commentary is this morning's: when the call has changed since (d.call = the call it was written for), its sentences about that call are
  // left out, so a card never reads NEUTRAL above "The site calls SHORT" (2026-12-23: five cards did)
  var ABOUT_A_CALL = /\b(?:LONG|SHORT|FLAT|BULLISH|BEARISH|NO VIEW)\b|\b(?:site|bias system)(?:'s)?\b[^.;]{0,30}\bcalls?\b|\bthe (?:\w+ )?(?:call|lean|bias|side)\b|\b(?:bull(?:ish)?|bear(?:ish)?|long|short|directional) (?:leg|lean|side|case|view|read|session|bias)\b|\b(?:confirm|invalidate|kill|remove)s?\b/i;
  function stillStands(t) { return str(t).split(/(?<=[.!?])\s+(?=[A-Z"'(])/).filter(function (s) { return s && !ABOUT_A_CALL.test(s); }).join(' '); }
  function publicCard(market, row, desk, have) {
    var d = desk || {}, tag = row && row.evidence && has(GRADE, row.evidence.tag) ? row.evidence.tag : '-';
    var call = !have ? 'UNAVAILABLE' : row && has(CALL_WORD, row.call) ? row.call : 'NO VIEW';
    var moved = !!(have && row && has(CALL_WORD, d.call) && d.call !== 'UNAVAILABLE' && d.call !== call);
    if (moved) d = { call: d.call, explains: stillStands(d.explains || d.why), agreeWhy: '', wouldChange: '', timing: stillStands(d.timing), levels: d.levels };
    var explains = str(d.explains) || (d.commentary === undefined && !moved ? str(d.why) : '');
    var out = {
      rating: call === 'LONG' || call === 'SHORT' ? call : call === 'UNAVAILABLE' ? 'REVIEW' : 'FLAT',
      call: call, label: !have ? UNAVAILABLE : (row && row.label) || call, bias: row ? row.bias || null : null, strength: row ? row.strength || null : null,
      score: have && row && fin(row.score) ? row.score : null, tag: have ? tag : null, grade: have ? GRADE[tag] : null,
      evidence: have ? { tag: tag, text: (row && row.evidence && row.evidence.text) || 'No view.' } : null,
      watchOnly: !!(have && row && row.watchOnly && (call === 'LONG' || call === 'SHORT')),   // the engine tracks it at zero risk: said on the card (2026-12-25)
      topLayers: have && row && Array.isArray(row.topLayers) ? row.topLayers.slice(0, 3) : [], changed: !!(have && row && row.changed),
      stale: !!(have && row && row.stale), staleWhy: have && row ? row.staleWhy || null : null,
      callWhy: !have ? 'the bias system did not answer (/api/core/bias-call)' : row ? row.why || row.callWhy || null : 'not a market the bias system answers for',
      source: 'bias system', commentary: !!(explains || str(d.agreeWhy) || str(d.wouldChange) || str(d.timing)), callMoved: moved,
      why: explains, explains: explains, agrees: have && typeof d.agrees === 'boolean' ? d.agrees : null, /* "agrees" is about the call: with no call there is nothing to agree with */ agreeWhy: str(d.agreeWhy), wouldChange: str(d.wouldChange) || str(d.invalidation), timing: str(d.timing),
      invalidation: str(d.wouldChange) || str(d.invalidation)
    };
    if (d.levels) out.levels = d.levels;
    return out;
  }
  /**
   * Every card the terminal shows: { MARKET: publicCard }. env = the /api/core/bias-call answer (or null / a failed answer); desk = the desk run's
   * public instruments ({ MARKET: card }, may be empty: with no desk run the cards are the kept calls with "no commentary today").
   * Markets: every one the kept system lists, plus any the desk book has.
   */
  /* runDate = the desk run's own date: stamped on each card's forecast lines, so an earlier day's lines are known as such (js/terminal/forecastRecord.js oldForecast) */
  function publicCards(desk, env, runDate) {
    var rows = callRows(env), out = {}, n;
    for (n in (rows || {})) if (has(rows, n)) out[n] = publicCard(n, rows[n], desk ? desk[n] : null, true);
    for (n in (desk || {})) if (has(desk, n) && !has(out, n)) out[n] = publicCard(n, null, desk[n], !!rows);
    if (runDate) for (n in out) if (has(out, n) && out[n].levels) out[n].levels = Object.assign({}, out[n].levels, { date: runDate });
    return out;
  }
  /** Rank order: markets with a validated rule firing first, then untested leans, then no view (flat, no view, unavailable); inside each, the larger |score| first. */
  function rankOf(c) { return !c || (c.call !== 'LONG' && c.call !== 'SHORT') ? 2 : (c.tag || (c.evidence && c.evidence.tag)) === 'V' ? 0 : 1; }
  function rankCards(cards) {
    return Object.keys(cards || {}).map(function (n) { return [n, cards[n]]; }).sort(function (a, b) {
      return (rankOf(a[1]) - rankOf(b[1])) || (Math.abs(b[1].score || 0) - Math.abs(a[1].score || 0)) || (a[0] < b[0] ? -1 : 1);
    });
  }
  /** The leans, counted: { long: { n, validated, untested, names[] }, short: { ... }, flat, noView, unavailable }. */
  function tallyCalls(cards) {
    var o = { long: { n: 0, validated: 0, untested: 0, names: [] }, short: { n: 0, validated: 0, untested: 0, names: [] }, flat: 0, noView: 0, unavailable: 0 };
    rankCards(cards).forEach(function (e) { var c = e[1], s = c.call === 'LONG' ? o.long : c.call === 'SHORT' ? o.short : null;
      if (!s) { if (c.call === 'FLAT') o.flat++; else if (c.call === 'UNAVAILABLE') o.unavailable++; else o.noView++; return; }
      s.n++; s.names.push(e[0]); if (c.tag === 'V') s.validated++; else s.untested++; });
    return o;
  }
  /**
   * The book's headline as a reader should see it. When the desk wrote no line of its own the server stores a COUNT ("1 of 51 markets carry a call this morning; none on a
   * validated rule."), frozen at publication, while the calls under it are live: on 2026-12-30 it said 1 beside five panels saying none. Such a line is counted again
   * from the live cards, and the book's own count is kept, dated. Any other headline is returned as it is. Returns { text, count }.
   */
  function bookHeadline(headline, cards, when) {
    var t = String(headline || ''), m = /^(?:(\d+) of \d+ markets|No market) carr(?:y|ies) a call this morning/.exec(t);
    if (!m) return { text: t, count: false };
    var o = tallyCalls(cards), n = o.long.n + o.short.n, all = Object.keys(cards || {}).length, was = m[1] ? Number(m[1]) : 0, at = when ? ' (' + when + ')' : '';
    if (!all || o.unavailable === all) return { text: 'The bias system is not answering now. When this book was written' + at + ', ' + was + ' market' + (was === 1 ? '' : 's') + ' carried a call.', count: true };
    var v = o.long.validated + o.short.validated, now = n ? n + ' of ' + all + ' markets carr' + (n === 1 ? 'ies' : 'y') + ' a call now; ' + (v ? v + ' on a validated rule' : 'none on a validated rule') + '.' : 'No market carries a call now (' + all + ' read).';
    return { text: now + (was !== n ? ' When this book was written' + at + ', ' + was + ' did.' : ''), count: true };
  }
  /** "3 validated, 9 untested" for one side of tallyCalls. */
  function tallyWord(s) { return s && s.n ? s.validated + ' validated, ' + s.untested + ' untested' : 'none'; }
  /** The evidence grade as a chip, visible without hovering: "validated rule" / "untested lean" / "no view" (the full sentence in the title). */
  var WATCH_WHY = 'Watch only: no input for this market has passed a test, so the bias system tracks this call at zero risk to build a record.';
  function watchChip(card) { return card && card.watchOnly ? '<span class="chip ev-watch" data-watch="true" title="' + esc(WATCH_WHY) + '">watch only</span>' : ''; }
  function gradeChip(card) {
    if (!card) return '';
    if (card.call === 'UNAVAILABLE') return '<span class="chip ev-grade ev-unavailable" data-grade="unavailable" title="' + esc(card.callWhy || UNAVAILABLE) + '">' + UNAVAILABLE + '</span>';
    var tag = card.tag || '-', dirn = card.call === 'LONG' || card.call === 'SHORT';
    var word = dirn ? GRADE[tag === '-' ? 'U' : tag] : card.call === 'FLAT' ? 'no call' : GRADE['-'];   // FLAT and NO VIEW are different calls: a flat card's chip does not say 'no view' (site review 2026-12-28)
    return '<span class="chip ev-grade' + (dirn && tag === 'V' ? ' gold' : '') + '" data-grade="' + (dirn ? tag : '-') + '" title="' + esc(((card.evidence && card.evidence.text) || '') + (card.callWhy && !dirn ? ' ' + card.callWhy : '')) + '">' + word + '</span>' + watchChip(card);
  }
  /** The call as a chip: "▲ LONG" / "▼ SHORT" / "● FLAT" / "NO VIEW" / "call unavailable", coloured only for a side. */
  function callChip(card) {
    if (!card) return '';
    var c = card.call, d = c === 'LONG' ? 1 : c === 'SHORT' ? -1 : 0;
    return '<span class="chip ' + (d > 0 ? 'up' : d < 0 ? 'dn' : '') + '" data-call="' + esc(c) + '" title="' + esc('The site\'s call: the kept bias system (swing book and asset bias). ' + (card.label && card.label !== c ? 'Read: ' + card.label + '. ' : '') + (card.callWhy || '') + (c === 'FLAT' ? ' This is what the book would do today; a trade it opened on an earlier day and still holds is listed apart, in Markets, River, Open trades.' : '')) + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : c === 'FLAT' ? '● ' : '') + esc(c === 'UNAVAILABLE' ? UNAVAILABLE : c) + '</span>';
  }
  /** "Rates and policy +0.21 · Dollar −0.08": the layers pushing the call hardest. */
  function layersText(card) {
    return (card && card.topLayers || []).map(function (l) { return l.name + ' ' + (fin(l.contribution) ? (l.contribution > 0 ? '+' : '−') + +Math.abs(l.contribution).toFixed(2) : ''); }).join(' · ');
  }
  /** The lines under the call, in words: the read and grade, the layers, what changed, stale. For a card face and for the expanded card. */
  function callLines(card) {
    if (!card) return [];
    if (card.call === 'UNAVAILABLE') return [{ k: 'call', text: UNAVAILABLE + ': ' + (card.callWhy || '') }];
    var L = [];
    if (card.call === 'NO VIEW') L.push({ k: 'call', text: 'No view: ' + (card.callWhy || 'the bias system has nothing to say here') });
    else L.push({ k: 'call', text: (card.label || card.call) + (card.callWhy ? ': ' + card.callWhy : '') });
    if (card.watchOnly) L.push({ k: 'watch', text: WATCH_WHY });
    if (card.evidence && card.evidence.text && card.call !== 'NO VIEW') L.push({ k: 'evidence', text: card.evidence.text });
    if (card.topLayers && card.topLayers.length) L.push({ k: 'layers', text: 'Top ' + (card.topLayers.length === 1 ? 'layer' : card.topLayers.length + ' layers') + ': ' + layersText(card) + (fin(card.score) ? '. Every layer counts towards the score of ' + (card.score > 0 ? '+' : card.score < 0 ? '−' : '') + Math.abs(card.score).toFixed(2) + ', so these need not add up to it' : '') });
    if (card.changed) L.push({ k: 'changed', text: 'Changed: the bias system\'s read of this market is different from the one it had a few sessions ago. What moved it is not recorded.' });
    if (card.stale) L.push({ k: 'stale', text: 'Stale: ' + (card.staleWhy || 'old data') });
    return L;
  }

  /** The lines under the call as HTML: small muted rows; the evidence, changed and stale rows are always in the page text (no hover needed). */
  function callLinesHtml(card, opts) {
    opts = opts || {};
    var L = callLines(card);
    return L.length ? '<div class="cor-lines">' + L.map(function (l) { return '<div class="muted cor-' + l.k + '" style="font-size:12px;line-height:1.45' + (l.k === 'stale' || l.k === 'changed' ? ';color:var(--gold)' : '') + '">' + esc(l.text) + '</div>'; }).join('') + '</div>' : '';
  }
  /**
   * The desk's text under the call, labelled "Desk commentary": what is behind the call, whether the desk agrees, what would change it, today's
   * timing. opts.full = every sentence (the expanded card); otherwise the first sentence of the explanation. A card with none says so.
   */
  function commentaryHtml(card, opts) {
    opts = opts || {};
    if (!card) return '';
    var head = '<span class="lbl" title="Written by the desk run (a language model reading the desk\'s feeds) to explain the call above. It does not set the call, and it is untested.">Desk commentary</span>';
    // every figure in the text is the morning's (site review 2026-12-28: read beside live panels, the morning's 355bp and today's 353bp looked like two answers)
    var at = opts.at != null ? opts.at : (typeof globalThis !== 'undefined' && typeof globalThis.deskRunAt === 'function' ? globalThis.deskRunAt() : '');
    if (at) head += ' <span class="muted" data-commentary-at style="font-size:11.5px">written ' + esc(at) + '; its figures are as of then, the panels are live</span>';
    var since = card.callMoved ? ' <span class="muted" data-call-moved="true">The call has changed since this morning\'s commentary, so what it said about the earlier call is left out.</span>' : '';
    if (!card.commentary) return '<div class="cor-com" data-commentary="none" style="margin:6px 0 2px;font-size:12.5px">' + head + (since || ' <span class="muted">' + NO_COMMENTARY + '</span>') + '</div>';
    var ag = card.agrees === true ? '<span class="chip" data-agrees="true" title="' + esc(card.agreeWhy) + '">' + (card.call === 'FLAT' || card.call === 'NO VIEW' ? 'desk agrees: no call' : 'desk\'s evidence for the call') + '</span>' : card.agrees === false ? '<span class="chip gold" data-agrees="false" title="' + esc(card.agreeWhy) + '">' + (card.call === 'FLAT' || card.call === 'NO VIEW' ? 'desk\'s evidence against this read' : 'desk\'s evidence against the call') + '</span>' : '';
    var tidy = function (t) { return typeof globalThis !== 'undefined' && typeof globalThis.deskTidy === 'function' ? globalThis.deskTidy(t) : t; };   // the data pack's field names never reach the page
    // a sentence that contradicts the card's own figures is left out and counted (js/terminal/textFacts.js); with no checker loaded the text is drawn as written
    var gone = [], facts = { inst: card.market || card.assetKey || card.name || null, layers: card.topLayers || null };
    var chk = function (t) { if (!t || typeof globalThis === 'undefined' || typeof globalThis.deskFactCheck !== 'function') return t; var r = globalThis.deskFactCheck(t, facts); gone = gone.concat(r.removed); return r.text; };
    // and one whose figure the site now shows differently is followed by the site's (js/terminal/liveFigures.js)
    var nowNotes = '', live = function (t) { if (!t || typeof globalThis === 'undefined' || typeof globalThis.deskLiveText !== 'function') return t; var r = globalThis.deskLiveText(t, { esc: esc }); nowNotes += r.after; return r.text; };
    var ex = tidy(live(chk(opts.full ? card.explains : firstSentence(card.explains)))), agreeWhy = live(chk(card.agreeWhy)), wouldChange = chk(card.wouldChange);
    // The morning's sentences sit beside live numbers (review 2026-12-29: "about 4% higher" to a level that was 2.4% away by 09:51, "range well below normal"
    // with 80% of the day's range used). The words stay as written; a dated line beside each says where the live number stands now.
    var optNote = function (t) { return typeof globalThis !== 'undefined' && typeof globalThis.deskOptionQuote === 'function' ? globalThis.deskOptionQuote(t, opts.inst || facts.inst, esc) : ''; };   /* an option price in the text: the site's level now beside it (js/terminal/textFacts.js) */
    var liveNote = '', usedNote = '';
    try {
      var LL = typeof globalThis !== 'undefined' ? globalThis.liveLayer : null, liveInst = opts.inst || facts.inst, lastPx = LL && liveInst && typeof LL.last === 'function' ? LL.last(liveInst) : null, mkt = LL && liveInst && typeof LL.move === 'function' ? LL.move(liveInst) : null;
      var hm = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
      if (lastPx > 0 && wouldChange) {
        var nums = String(wouldChange).match(/\d+(?:,\d{3})*\.\d+|\d{1,3}(?:,\d{3})+|\d{3,}/g) || [];
        for (var i = 0; i < nums.length; i++) {
          var lv = parseFloat(nums[i].replace(/,/g, '')), off = lv / lastPx - 1;
          if (lv > 0 && off !== 0 && Math.abs(off) < 0.15) {
            var dp = (nums[i].split('.')[1] || '').length;
            liveNote = ' <span data-wc-live>Live, ' + hm + ' London: price ' + Number(lastPx).toFixed(dp) + ', so ' + nums[i] + ' is ' + Math.abs(off * 100).toFixed(1) + '% ' + (off > 0 ? 'above' : 'below') + ' it now.</span>';
            break;
          }
        }
      }
      // 2026-12-30: the text called the high p50 "the upper edge of the usual range"; it is the middle forecast. A price that is one of the run's own lines is named as that line
      var dc = typeof globalThis !== 'undefined' && typeof globalThis.deskCardOf === 'function' && liveInst ? globalThis.deskCardOf(liveInst) : null, lvls = dc && dc.levels, said = [];
      if (lvls && wouldChange) (String(wouldChange).match(/\d+(?:,\d{3})*\.\d+|\d{1,3}(?:,\d{3})+|\d{3,}/g) || []).forEach(function (t) {
        var v = parseFloat(t.replace(/,/g, '')), d = (t.split('.')[1] || '').length;
        [['up', 'high'], ['down', 'low']].forEach(function (s) { [['p50', 'about half of days reach it'], ['p75', 'about one day in four reaches it'], ['p90', 'about one day in ten reaches it']].forEach(function (q) {
          var x = lvls[s[0]] && Number(lvls[s[0]][q[0]]); if (x > 0 && Number(x.toFixed(d)) === v && said.length < 2) said.push(t + ' is that run\'s ' + s[1] + ' ' + q[0] + ' line: ' + q[1] + '.');
        }); });
      });
      if (said.length) liveNote += ' <span data-wc-line>' + esc(said.join(' ')) + '</span>';
      if (mkt && typeof mkt.rangeUsed === 'number' && isFinite(mkt.rangeUsed) && card.timing && /range/i.test(card.timing)) usedNote = ' <span data-timing-live>Live, ' + hm + ' London: the day has used ' + Math.round(mkt.rangeUsed * 100) + '% of its forecast median range.</span>';
    } catch (e) { /* no live layer: the dated head line stands alone */ }
    // 2026-12-30: the commentary wrote "the site's lean higher" on a market the site scores +0.11, where it has no view (a lean starts at 0.15). The morning's words stay; this says what the score says
    var leanNote = function (t) { var s = card.score; return fin(s) && Math.abs(s) < 0.15 && /\blean(?:s|ing)?\b/i.test(t) ? '<div class="muted" data-no-lean style="font-size:12px">The site itself has no lean here: its score is ' + (s > 0 ? '+' : s < 0 ? '−' : '') + Math.abs(s).toFixed(2) + ', and a lean starts at 0.15 either way. Any lean in the text above is the desk writer\'s wording.</div>' : ''; };
    return '<div class="cor-com" data-commentary="yes" style="margin:6px 0 2px;font-size:12.5px;line-height:1.5">' + head + ' ' + ag + since +
      (ex ? '<div class="cor-ex">' + esc(ex) + '</div>' : '') +
      (agreeWhy && (opts.full || card.agrees === false) ? '<div class="muted"><b>' + (card.agrees === false ? 'Strongest evidence against' : card.call === 'FLAT' || card.call === 'NO VIEW' ? 'Why the desk agrees there is no call' : 'Strongest evidence for') + ':</b> ' + esc(tidy(agreeWhy)) + '</div>' : '') +
      (wouldChange ? '<div class="muted"><b>What would change it' + (at ? ' (as written ' + esc(at) + ')' : '') + ':</b> ' + esc(tidy(wouldChange)) + liveNote + optNote(wouldChange) + '</div>' : '') +
      (card.timing ? '<div class="muted"><b>Timing' + (at ? ' (as written ' + esc(at) + ')' : '') + ':</b> ' + esc(tidy(card.timing)) + usedNote + '</div>' : '') +
      leanNote([ex, agreeWhy, wouldChange, card.timing].join(' ')) + nowNotes + (gone.length && typeof globalThis !== 'undefined' && typeof globalThis.deskFactsNote === 'function' ? globalThis.deskFactsNote(gone, esc) : '') + '</div>';
  }

  /**
   * The call of record for one market, from the kept bias system:
   *   { market, call LONG|SHORT|FLAT|NO VIEW|UNAVAILABLE, rating (the call in the old words), dir (+1 / 0 / -1; null for NO VIEW and unavailable),
   *     label, grade, tag, evidence, score, topLayers, changed, stale, staleWhy, why (the system's own one-line reason), source 'bias system',
   *     unavailable, commentary { explains, agrees, agreeWhy, wouldChange, timing } | null }.
   * card = a card from publicCards, or the page's own when omitted (globalThis.deskCardOf). null when the page holds no card for the market.
   * There is no conviction and no size: those were the desk run's own and are not shown.
   */
  function callOf(market, card) {
    var c = card !== undefined ? card : (typeof g.deskCardOf === 'function' ? g.deskCardOf(market) : null);
    // a card with no `call` is not from the kept bias system (it is a desk-run card of the old shape): it is NOT a call of record, so null, never its rating
    if (!c || !c.call) return null;
    var dir = c.call === 'LONG' ? 1 : c.call === 'SHORT' ? -1 : c.call === 'FLAT' ? 0 : null;
    return { market: market, call: c.call, rating: c.rating, dir: dir, label: c.label, grade: c.grade || null, tag: c.tag || (c.evidence && c.evidence.tag) || null, evidence: c.evidence || null, score: fin(c.score) ? c.score : null, topLayers: c.topLayers || [],
      watchOnly: !!c.watchOnly, changed: !!c.changed, stale: !!c.stale, staleWhy: c.staleWhy || null, why: c.callWhy || '', source: 'bias system', unavailable: c.call === 'UNAVAILABLE',
      conviction: null, size: null, since: null, was: null,
      commentary: c.commentary ? { explains: c.explains, agrees: c.agrees, agreeWhy: c.agreeWhy, wouldChange: c.wouldChange, timing: c.timing } : null };
  }
  /**
   * The desk's read of a currency: { dir, bias } from the desk run's currency bias (−2..+2); null when there is none. Since 2026-12-22 this is
   * DESK COMMENTARY, untested: it is not the call on any pair (a pair's call is its bias-call row), and the screens label it so.
   */
  function callOfCcy(bias) { return fin(bias) ? { dir: bias > 0 ? 1 : bias < 0 ? -1 : 0, bias: bias, source: 'desk commentary' } : null; }

  /**
   * A line of desk-run text (the day forecaster's "why") without the desk run's own view words. The site keeps ONE call per market (the kept bias
   * system); the desk run's ratings are not drawn (owner 2026-12-22). 2026-12-29: the day forecast was written for the first time and printed
   * "(view SHORT)" on EUR/USD beside a FLAT call. Returns { text, deskBook }: text has every "(view LONG)" style tag removed; deskBook is true when
   * the text still names a long or short position in its own words (e.g. "the desk's six index longs"), so the screen can say whose that is.
   */
  function dayWhy(text) {
    var s = String(text == null ? '' : text).replace(/\s*\((?:the\s+)?(?:book's\s+|desk's\s+|desk\s+)?(?:view|rating|call)\s*:?\s*(?:STRONG[_ ])?(?:LONG|SHORT|FLAT|NEUTRAL|NO[_ ]VIEW|NO[_ ]CALL)\)/gi, '').replace(/\s+([,;.])/g, '$1').trim();
    var deskBook = /\b(?:longs?|shorts?)\b(?![- ](?:end|dated|term|run|gamma|line|lines|rates?|maturit|squeeze|way|time|of\b|vol\b))/i.test(s);
    return { text: s, deskBook: deskBook };
  }

  var SIDE = { 1: 'long', '-1': 'short', 0: 'flat' };
  /** "long", "short", "flat", "no view", "call unavailable": the call in words (never a size). */
  function callWord(call) {
    if (!call) return 'no card';
    if (call.call && has(CALL_WORD, call.call)) return CALL_WORD[call.call];
    if (call.dir == null) return 'no card';
    return call.dir === 0 ? 'flat' : SIDE[call.dir];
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
    var t = (opts.title ? opts.title + ' ' : '') + 'Evidence, not a call: the market\'s call is the kept bias system\'s.';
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

  g.callOfRecord = { DIR: DIR, GRADE: GRADE, UNAVAILABLE: UNAVAILABLE, NO_COMMENTARY: NO_COMMENTARY, dirOf: dirOf, dirOfRating: dirOfRating, currentCard: currentCard, currentCards: currentCards,
    callRows: callRows, publicCard: publicCard, publicCards: publicCards, rankCards: rankCards, tallyCalls: tallyCalls, bookHeadline: bookHeadline, tallyWord: tallyWord, gradeChip: gradeChip, watchChip: watchChip, callChip: callChip, layersText: layersText, callLines: callLines, callLinesHtml: callLinesHtml, commentaryHtml: commentaryHtml,
    callOf: callOf, callOfCcy: callOfCcy, callWord: callWord, dayWhy: dayWhy,
    relation: relation, evidenceText: evidenceText, evidenceRow: evidenceRow, tally: tally, tallyText: tallyText, sinceText: sinceText, firstSentence: firstSentence };
})();
