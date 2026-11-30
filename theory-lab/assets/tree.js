/* Theory Lab — the skill tree (tree.html), drawn as a game-style talent tree (redesign phase 2b, 2026-11-30).
 *
 * Routes: the shared Core plus every route in window.TL_PATHS (assets/paths-data.js; for the admin, paths-admin.js has
 * already added its "From analysis to action" stages, and that file only loads inside DESK markers).
 *
 * Follow a route: a strip of square route tabs; the chosen route's tree (one tier per stage: a gold diamond gate, then
 * the stage's lessons as square tiles) with a smaller Core tree beside it, and the route sidebar. Go my own way: all nine
 * trees as compact mini trees plus the focus sidebar.
 *
 * Connectors are the honest structure only: each gate fans out to every tile in its stage, and the stage's tiles fan in
 * to the next gate. There are no lesson-to-lesson prerequisites, and nothing is locked. "Open next" is only a
 * suggestion: the lesson after one you have done on that route.
 *
 * Progress is read, never invented: localStorage theoryLabProgress, written by progress.js (full lesson) and deck.js
 * (visual guide, key <slug>-micro). A lesson is done at 90% of either, the paths.js / home.js rule. Recency for "your
 * focus over the last 10 lessons" is the record's own updatedAt, falling back to completedAt / firstVisit. Self-test
 * grades come from theoryLabQuiz[slug][i] = { g } (written by vark.js) and show as the tile's corner score.
 *
 * Remembered per browser: the selected route in theoryLabPath (the same key paths.html and the start page's Continue
 * door use; Core is never written there) and the mode in theoryLabTreeMode.
 *
 * Formats on the lesson card: Read always; Slides only if the lesson has a visual guide (TLTopbar.lessons()) AND the
 * server left the start page's Slides chip for this reader; Watch only if the start page's CLASS-marked chip survived
 * the server's strip (so only readers allowed classes) AND class/index.json lists the lesson; Practice when
 * lesson-index.js gives the lesson a self-test (links to the lesson's #practice anchor).
 */
(function () {
  'use strict';
  var D = window.TL_PATHS;
  var stripEl = document.getElementById('tt-strip'), mainEl = document.getElementById('tt-main');
  if (!D || !stripEl || !mainEl) return;

  var K_PROG = 'theoryLabProgress', K_PATH = 'theoryLabPath', K_MODE = 'theoryLabTreeMode', K_QUIZ = 'theoryLabQuiz';
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var SHORT = { core: 'Core', volatility: 'Volatility', 'options-practice': 'Options', macro: 'Macro & FX', systems: 'Systems',
    risk: 'Risk', foundations: 'Maths', stochastic: 'Stochastic', quantml: 'Quant ML' };

  // ── Routes ────────────────────────────────────────────────────────────────
  var routes = [{ id: 'core', name: 'Core', icon: '📚', core: true,
    who: 'The ' + D.core.lessons.length + ' lessons every route assumes: probability, statistics, testing ideas honestly, and the psychology of decisions.',
    stages: [{ name: 'Core', lessons: D.core.lessons }] }].concat(D.paths);
  var lanes = routes.map(function (p, li) {
    var nodes = [], tiers = [];
    p.stages.forEach(function (s, si) {
      var ls = s.lessons.filter(function (l) { return D.lessons[l]; });
      if (!ls.length) return;
      var tier = { name: s.name, si: si, idx: [] };
      ls.forEach(function (slug) { tier.idx.push(nodes.length); nodes.push({ slug: slug, stage: s.name, si: si }); });
      tiers.push(tier);
    });
    return { p: p, id: p.id, li: li, nodes: nodes, tiers: tiers };
  });
  function lane(id) { for (var i = 0; i < lanes.length; i++) if (lanes[i].id === id) return lanes[i]; return null; }
  function title(slug) { return (D.lessons[slug] && D.lessons[slug].t) || slug.replace(/-/g, ' '); }
  // the tile's title: drop a subtitle after ":" or a spaced dash; the full title stays in the tooltip and the card
  function shortTitle(slug) { var t = title(slug), s = t.split(/:\s|\s[—–-]\s/)[0].trim(); return s.length >= 4 ? s : t; }
  // mini trees: the first few words only (the full title is on hover, and on the card)
  function miniTitle(slug) {
    var w = shortTitle(slug).split(/\s+/), STOP = /^(the|a|an|of|and|&|to|in|for|vs\.?|is|not|on|with|from)$/i;
    if (w.length > 2 && /^(the|a|an)$/i.test(w[0])) w = w.slice(1);
    var out = [];
    var content = 0;
    for (var i = 0; i < w.length; i++) {
      var len = (out.join(' ') + ' ' + w[i]).length;
      if (out.length && (content >= 3 || len > (content < 2 ? 26 : 22))) break;
      out.push(w[i]); if (!STOP.test(w[i])) content++;
    }
    if (out.length === w.length) return out.join(' ');
    while (out.length > 1 && STOP.test(out[out.length - 1])) out.pop();
    return out.join(' ').replace(/[,;:\-]$/, '') + '…';
  }
  function short(l) { return SHORT[l.id] || l.p.name; }
  function icon(l) { return l.p.icon || '◆'; }

  // ── Progress ──────────────────────────────────────────────────────────────
  var rec = {}, quiz = {};
  function readProgress() {
    var prog = get(K_PROG, {}); rec = {};
    Object.keys(prog || {}).forEach(function (k) {
      var slug = k.replace(/-micro$/, ''); if (!D.lessons[slug]) return;
      var r = prog[k] || {}, o = rec[slug] || (rec[slug] = { slug: slug, pct: 0, at: 0 });
      o.pct = Math.max(o.pct, Number(r.percent) || 0);
      o.at = Math.max(o.at, Number(r.updatedAt) || Number(r.completedAt) || Number(r.firstVisit) || 0);
    });
    var qz = get(K_QUIZ, {}); quiz = {};
    Object.keys(qz || {}).forEach(function (slug) {
      var m = qz[slug] || {}, keys = Object.keys(m).filter(function (i) { return m[i] && typeof m[i].g === 'number'; });
      if (!keys.length) return;
      var got = keys.reduce(function (a, i) { return a + m[i].g; }, 0), info = (window.TL_LESSONS || {})[slug];
      var n = Math.max(info && info.q ? info.q : 0, keys.length);
      quiz[slug] = { got: got, n: n, mastered: got / n >= 0.7 };
    });
  }
  function pct(slug) { return rec[slug] ? rec[slug].pct : 0; }
  function done(slug) { return pct(slug) >= 90; }
  function anyProgress() { return Object.keys(rec).length > 0; }

  function laneState(l) {
    var d = l.nodes.map(function (n) { return done(n.slug); });
    var cnt = d.filter(Boolean).length, open = [], last = -1;
    d.forEach(function (x, i) { if (x) last = i; });
    // node 0's "previous lesson": nothing for the Core (open on a first visit), the whole Core for a route
    var coreDone = lanes[0].nodes.every(function (n) { return done(n.slug); });
    l.nodes.forEach(function (n, i) {
      if (d[i]) return;
      if (i > 0 ? d[i - 1] : (l.id === 'core' ? !anyProgress() : coreDone)) open.push(i);
    });
    return { done: d, open: open, cnt: cnt, last: last };
  }
  function allStates() { var o = {}; lanes.forEach(function (l) { o[l.id] = laneState(l); }); return o; }
  // a route's full reading order: the Core first, then its own stages (paths.js order())
  function routeOrder(l) {
    var o = [];
    (l.id === 'core' ? [] : lanes[0].nodes).concat(l.nodes).forEach(function (n) { if (o.indexOf(n.slug) < 0) o.push(n.slug); });
    return o;
  }
  function status(l, st, i) {
    return st.done[i] ? 'done' : st.open.indexOf(i) >= 0 ? 'open' : pct(l.nodes[i].slug) > 0 ? 'started' : 'ahead';
  }
  function tierDone(l, st, t) { return t.idx.filter(function (i) { return st.done[i]; }).length; }
  function currentTier(l, st) {
    for (var k = 0; k < l.tiers.length; k++) if (tierDone(l, st, l.tiers[k]) < l.tiers[k].idx.length) return k;
    return -1;
  }
  function fmtScore(x) { return (Math.round(x * 2) / 2).toString(); }

  // ── State ─────────────────────────────────────────────────────────────────
  var mode = get(K_MODE, 'route') === 'free' ? 'free' : 'route';
  var sel = lane(get(K_PATH, null)) ? get(K_PATH, null) : 'core';
  var focus = null, coreOpenPref = null;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = { slides: false, watch: null, micro: {} };   // filled in by probe()
  var WIDE = 761;   // at and above this the Core tree always shows beside the route; below it the Core folds away
  function wide() { return window.innerWidth >= WIDE; }

  // ── Trees (HTML tiles; the connectors are an SVG drawn from the laid-out tiles) ───
  function badge(slug, k) {
    var q = quiz[slug];
    if (q) return '<b class="tt-badge q' + (q.mastered ? ' m' : '') + '" title="Self-test ' + fmtScore(q.got) + ' of ' + q.n + '">' + fmtScore(q.got) + '/' + q.n + '</b>';
    if (k === 'done') return '<b class="tt-badge d" aria-hidden="true">✓</b>';
    var p = Math.round(pct(slug));
    if (p > 0) return '<b class="tt-badge s" aria-hidden="true">' + p + '%</b>';
    return '';
  }
  var LABEL = { done: 'done', open: 'open next', started: '', ahead: 'not started' };
  function tile(l, st, i, size) {
    var n = l.nodes[i], k = status(l, st, i), full = title(n.slug);
    var lbl = k === 'started' ? Math.round(pct(n.slug)) + '% read' : LABEL[k];
    if (quiz[n.slug]) lbl += ', self-test ' + fmtScore(quiz[n.slug].got) + ' of ' + quiz[n.slug].n;
    var isF = focus && focus.lane === l.id && focus.i === i, txt = size === 'mini' ? miniTitle(n.slug) : shortTitle(n.slug);
    // a long single word (Overconfidence, Probability) would split mid-word at this size: shrink its type instead
    var longest = Math.max.apply(null, txt.split(/[\s\/-]+/).map(function (w) { return w.replace(/[^A-Za-z0-9]/g, '').length; }));
    var lng = longest > ({ big: 10, small: 9, mini: 8 })[size];
    return '<button type="button" class="tt-tile st-' + k + (isF ? ' focus' : '') + (lng ? ' tt-long' : '') + '" data-lane="' + l.id + '" data-i="' + i + '" title="' + esc(full) + '" aria-label="' +
      esc(full + ' (' + n.stage + ', ' + lbl + ')') + '"><span class="tt-tt">' + esc(size === 'mini' ? miniTitle(n.slug) : shortTitle(n.slug)) + '</span>' + badge(n.slug, k) + '</button>';
  }
  function tree(l, st, size) {
    var h = '<div class="tt-t tt-t-' + size + '" data-lane="' + l.id + '"><svg class="tt-wires" aria-hidden="true"></svg>';
    l.tiers.forEach(function (t, k) {
      var c = tierDone(l, st, t), full = c === t.idx.length, prevFull = l.tiers.slice(0, k).every(function (u) { return tierDone(l, st, u) === u.idx.length; });
      h += '<div class="tt-tier' + (full ? ' full' : '') + (c ? ' any' : '') + '" style="--d:' + (k * 90) + 'ms">' +
        '<div class="tt-gate' + (full ? ' full' : prevFull && anyProgress() ? ' reached' : '') + '" title="Stage ' + (k + 1) + ': ' + esc(t.name) + '">' +
        '<i aria-hidden="true"></i><span>' + (l.tiers.length > 1 ? (k + 1) + ' · ' : '') + esc(t.name) + '</span>' + (size !== 'mini' ? '<em>' + c + '/' + t.idx.length + '</em>' : '') + '</div>' +
        '<div class="tt-tiles">' + t.idx.map(function (i) { return tile(l, st, i, size); }).join('') + '</div></div>';
    });
    if (l.p.deliverable) {
      var allDone = st.cnt === l.nodes.length;
      h += '<div class="tt-tier tt-end" style="--d:' + (l.tiers.length * 90) + 'ms"><a class="tt-gate cap' + (allDone ? ' full' : '') + '" href="paths.html#deliverable" title="Capstone: ' + esc(l.p.deliverable.title) + '">' +
        '<i aria-hidden="true"></i><span>Capstone' + (size !== 'mini' ? ' · ' + esc(l.p.deliverable.title) : '') + '</span></a></div>';
    }
    return h + '</div>';
  }
  function treeHead(l, st, tag) {
    var cur = currentTier(l, st);
    return '<div class="tt-th"><' + tag + ' class="tt-th-name"><span class="tt-ic" aria-hidden="true">' + icon(l) + '</span>' + esc(l.p.name) + '</' + tag + '>' +
      '<div class="tt-th-stats"><span>Lessons done: <b>' + st.cnt + ' / ' + l.nodes.length + '</b></span>' +
      (l.tiers.length > 1 ? '<span>Stage: <b>' + (cur < 0 ? 'all done' : (cur + 1) + ' · ' + esc(l.tiers[cur].name)) + '</b></span>' : '') + '</div></div>';
  }

  // connectors: gate → a bus above each row of tiles → drops into the tiles; the last row rises to a bus that runs on
  // to the next gate. Rows of one stage share a rail on the left, so every tile hangs off its own stage and nothing else.
  function wire(t) {
    var svg = t.querySelector('svg.tt-wires'); if (!svg) return;
    var box = t.getBoundingClientRect(); if (!box.width) return;
    svg.setAttribute('width', box.width); svg.setAttribute('height', box.height);
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    function r(el) { var b = el.getBoundingClientRect(); return { l: b.left - box.left, t: b.top - box.top, r: b.right - box.left, b: b.bottom - box.top, cx: (b.left + b.right) / 2 - box.left, cy: (b.top + b.bottom) / 2 - box.top }; }
    var dim = [], lit = [];
    function seg(x1, y1, x2, y2, on) { (on ? lit : dim).push('M' + x1.toFixed(1) + ',' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ',' + y2.toFixed(1)); }
    var tiers = $$('.tt-tier', t);
    tiers.forEach(function (tier, k) {
      var gate = tier.querySelector('.tt-gate i'); if (!gate) return;
      var g = r(gate), tiles = $$('.tt-tile', tier); if (!tiles.length) return;
      var next = tiers[k + 1] && tiers[k + 1].querySelector('.tt-gate i');
      var any = tier.classList.contains('any'), full = tier.classList.contains('full');
      var rows = [], byTop = {};
      tiles.forEach(function (el) {
        var b = r(el), key = Math.round(b.t);
        if (!byTop[key]) { byTop[key] = { t: b.t, b: b.b, tiles: [] }; rows.push(byTop[key]); }
        byTop[key].tiles.push({ b: b, on: el.classList.contains('st-done') });
      });
      rows.sort(function (a, b) { return a.t - b.t; });
      var gapY = rows.length > 1 ? (rows[1].t - rows[0].b) : 12, minL = Infinity;
      rows.forEach(function (row) { row.tiles.forEach(function (x) { minL = Math.min(minL, x.b.l); }); });
      var railX = minL - Math.max(5, Math.min(9, gapY * 0.6)), multi = rows.length > 1;
      var bus0 = rows[0].t - Math.max(7, Math.min(12, (rows[0].t - g.b) / 2));
      seg(g.cx, g.b, g.cx, bus0, any);
      rows.forEach(function (row, ri) {
        var y = ri === 0 ? bus0 : row.t - gapY / 2, xs = row.tiles.map(function (x) { return x.b.cx; });
        var lo = Math.min.apply(null, xs.concat(ri === 0 ? [g.cx] : [])), hi = Math.max.apply(null, xs.concat(ri === 0 ? [g.cx] : []));
        if (multi) lo = railX;
        var rowAny = row.tiles.some(function (x) { return x.on; });
        seg(lo, y, hi, y, rowAny || (ri === 0 && any && !multi));
        row.tiles.forEach(function (x) { seg(x.b.cx, y, x.b.cx, x.b.t, x.on); });
      });
      var last = rows[rows.length - 1];
      if (multi) seg(railX, bus0, railX, last.t - gapY / 2, any);
      if (next) {
        var n = r(next), yIn = last.b + Math.max(7, Math.min(12, (n.t - last.b) / 2));
        var xs2 = last.tiles.map(function (x) { return x.b.cx; }).concat([n.cx]);
        last.tiles.forEach(function (x) { seg(x.b.cx, x.b.b, x.b.cx, yIn, x.on); });
        if (multi) seg(railX, last.t - gapY / 2, railX, yIn, full);
        seg(multi ? railX : Math.min.apply(null, xs2), yIn, Math.max.apply(null, xs2), yIn, full);
        seg(n.cx, yIn, n.cx, n.t, full);
      }
    });
    svg.innerHTML = '<path class="w-dim" d="' + dim.join('') + '"/><path class="w-lit" d="' + lit.join('') + '"/>';
  }
  function wireAll() { $$('.tt-t', mainEl).forEach(function (t) { if (t.offsetParent !== null) wire(t); }); }
  var wirePending = false;
  function wireSoon() { if (wirePending) return; wirePending = true; requestAnimationFrame(function () { wirePending = false; wireAll(); }); }
  if (window.ResizeObserver) new ResizeObserver(wireSoon).observe(mainEl); else window.addEventListener('resize', wireSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(wireSoon);

  // ── Render ────────────────────────────────────────────────────────────────
  function strip(states) {
    stripEl.hidden = mode !== 'route';
    stripEl.innerHTML = lanes.map(function (l) {
      var st = states[l.id], on = l.id === sel;
      return '<button type="button" class="tt-rt' + (on ? ' on' : '') + (st.cnt === l.nodes.length && st.cnt ? ' full' : '') + '" data-route="' + l.id + '" aria-pressed="' + on + '" title="' + esc(l.p.name) + '">' +
        '<span class="tt-ic" aria-hidden="true">' + icon(l) + '</span><b>' + esc(short(l)) + '</b><span class="tt-rt-n">' + st.cnt + '/' + l.nodes.length + '</span></button>';
    }).join('');
  }
  function render(animate) {
    var states = allStates();
    strip(states);
    var h;
    if (mode === 'route') {
      var l = lane(sel), core = lanes[0], cst = states.core, coreDone = cst.cnt === core.nodes.length;
      h = '<div class="tt-follow' + (sel === 'core' ? ' solo' : '') + '">';
      if (sel !== 'core') {
        var open = coreOpenPref != null ? coreOpenPref : !coreDone;
        h += '<details class="tt-panel tt-core"' + (open || wide() ? ' open' : '') + '><summary>' + treeHead(core, cst, 'span') +
          '<span class="tt-chev" aria-hidden="true"></span></summary>' + tree(core, cst, 'small') + '</details>';
      }
      h += '<section class="tt-panel tt-route' + (animate && !reduce ? ' tt-in' : '') + '" aria-label="' + esc(l.p.name) + ' talent tree">' + treeHead(l, states[sel], 'h2') + tree(l, states[sel], 'big') + '</section>';
      h += '<aside class="tt-side" aria-live="polite"><div id="tt-card"></div><div id="tt-side-body"></div></aside></div>';
    } else {
      h = '<div class="tt-free"><div class="tt-minis">' + lanes.map(function (l) {
        var st = states[l.id];
        return '<section class="tt-panel tt-mini" aria-label="' + esc(l.p.name) + '"><button type="button" class="tt-mh" data-route="' + l.id + '" title="Follow this route">' +
          '<span class="tt-ic" aria-hidden="true">' + icon(l) + '</span><b>' + esc(l.p.name) + '</b><span class="tt-rt-n">' + st.cnt + '/' + l.nodes.length + '</span><span class="tt-go" aria-hidden="true">▸</span></button>' +
          tree(l, st, 'mini') + '</section>';
      }).join('') + '</div><aside class="tt-side" aria-live="polite"><div id="tt-card"></div><div id="tt-side-body"></div></aside></div>';
    }
    mainEl.innerHTML = h;
    wireAll();
    side(states);
  }

  // ── Sidebar ───────────────────────────────────────────────────────────────
  function nx(l, i, k, sub) {
    return '<button type="button" class="tt-nx" data-lane="' + l.id + '" data-i="' + i + '">' + (k ? '<span>' + esc(k) + '</span>' : '') +
      '<b>' + esc(title(l.nodes[i].slug)) + '</b><span>' + esc(sub) + '</span></button>';
  }
  function detail(states) {
    var l = lane(focus.lane), n = l && l.nodes[focus.i]; if (!n) return '';
    var st = states[l.id], k = status(l, st, focus.i), p = Math.round(pct(n.slug)), q = quiz[n.slug];
    var chip = { done: '<span class="tl-chip gold">done</span>', open: '<span class="tl-chip up">open next</span>',
      started: '<span class="tl-chip pur">' + p + '% read</span>', ahead: '<span class="tl-chip">not started</span>' }[k];
    if (q) chip += '<span class="tl-chip' + (q.mastered ? ' gold' : '') + '">self-test ' + fmtScore(q.got) + '/' + q.n + (q.mastered ? ' · mastered' : '') + '</span>';
    var also = lanes.filter(function (x) { return x !== l && x.nodes.some(function (m) { return m.slug === n.slug; }); }).map(function (x) { return esc(short(x)); });
    var info = D.lessons[n.slug] || {}, qi = (window.TL_LESSONS || {})[n.slug], links = [];
    links.push('<a class="tt-fmt main" href="lessons/' + n.slug + '.html"><b>Read</b><span>' + (info.min ? info.min + ' min' : 'full lesson') + '</span></a>');
    if (fmt.slides && fmt.micro[n.slug]) links.push('<a class="tt-fmt" href="' + esc(fmt.micro[n.slug]) + '"><b>Slides</b><span>visual guide</span></a>');
    if (fmt.watch && fmt.watch[n.slug]) links.push('<a class="tt-fmt" href="class.html?l=' + n.slug + '"><b>Watch</b><span>class' + (fmt.watch[n.slug].minutes ? ' · ' + fmt.watch[n.slug].minutes + ' min' : '') + '</span></a>');
    if (qi && qi.q) links.push('<a class="tt-fmt" href="lessons/' + n.slug + '.html#practice"><b>Practice</b><span>' + qi.q + ' questions</span></a>');
    return '<div class="tt-box tt-detail" tabindex="-1" role="dialog" aria-label="Lesson: ' + esc(title(n.slug)) + '"><div class="tt-detail-h"><span class="tl-lbl">Lesson</span><button type="button" class="tt-x" aria-label="Close the lesson card">×</button></div>' +
      '<h3>' + esc(title(n.slug)) + '</h3><div class="tt-row"><span>' + esc(short(l) + ' · ' + n.stage) + '</span></div>' +
      '<div class="tt-chips">' + chip + '</div><div class="tt-fmts">' + links.join('') + '</div>' +
      (also.length ? '<p class="tt-small">Also on: ' + also.join(', ') + '</p>' : '') + '</div>';
  }
  function paintCard(states) {
    var c = document.getElementById('tt-card'); if (!c) return;
    c.innerHTML = focus ? detail(states || allStates()) : '';
    document.body.classList.toggle('tt-sheet-open', !!focus);
    $$('.tt-tile.focus', mainEl).forEach(function (t) { t.classList.remove('focus'); });
    if (focus) { var t = mainEl.querySelector('.tt-tile[data-lane="' + focus.lane + '"][data-i="' + focus.i + '"]'); if (t) t.classList.add('focus'); }
  }
  function side(states) {
    states = states || allStates();
    paintCard(states);
    var body = document.getElementById('tt-side-body'); if (!body) return;
    var h = '';
    if (mode === 'route') {
      var l = lane(sel), order = routeOrder(l);
      var nDone = order.filter(done).length, total = order.length, pc = Math.round(100 * nDone / Math.max(1, total));
      var stages = (l.id === 'core' ? [] : [{ name: 'Core', lane: lanes[0], idx: lanes[0].nodes.map(function (_, i) { return i; }) }]);
      l.tiers.forEach(function (t) { stages.push({ name: t.name, lane: l, idx: t.idx }); });
      h += '<div class="tt-box"><span class="tl-lbl">Route</span><h3>' + esc(l.p.name) + '</h3><p class="tt-small">' + esc(l.p.who || '') + '</p>' +
        '<div class="tt-row"><span>' + (l.id === 'core' ? 'Progress' : 'Progress with the Core') + '</span><b>' + nDone + ' / ' + total + '</b></div><div class="tt-meter"><i style="width:' + pc + '%"></i></div>' +
        stages.map(function (s, k) {
          var c = s.idx.filter(function (i) { return done(s.lane.nodes[i].slug); }).length, full = c === s.idx.length;
          return '<div class="tt-row tt-stage' + (full ? ' full' : '') + '"><span><i class="tt-gem" aria-hidden="true"></i>' + (k + 1) + ' · ' + esc(s.name) + '</span><span>' + c + '/' + s.idx.length + '</span></div>';
        }).join('') + '</div>';
      // next: the first lesson not done in the route's reading order (Core first), as on the start page
      var nextSlug = null; for (var i = 0; i < order.length; i++) if (!done(order[i])) { nextSlug = order[i]; break; }
      if (nextSlug) {
        var onLane = -1; l.nodes.forEach(function (n, j) { if (onLane < 0 && n.slug === nextSlug) onLane = j; });
        var nl = onLane >= 0 ? l : lanes[0], ni = onLane >= 0 ? onLane : lanes[0].nodes.map(function (n) { return n.slug; }).indexOf(nextSlug);
        h += nx(nl, ni, pct(nextSlug) > 0 ? 'Carry on: ' + Math.round(pct(nextSlug)) + '% read' : 'Next on this route', short(nl) + ' · ' + nl.nodes[ni].stage);
      } else h += '<div class="tt-box"><span class="tl-lbl up">Route read</span><p class="tt-small">Every lesson on this route is done.</p></div>';
      if (l.p.deliverable) h += '<a class="tt-box tt-cap" href="paths.html#deliverable"><span class="tl-lbl gold">Capstone · finish line</span><b>' + esc(l.p.deliverable.title) + '</b><span class="tt-small">Deliverable, steps and workbench on the routes page ▸</span></a>';
      else h += '<a class="tt-box tt-cap" href="paths.html"><span class="tl-lbl">Then pick a route</span><span class="tt-small">The Core is shared. Each route ends in a capstone you build: see them all on the routes page ▸</span></a>';
    } else {
      // focus: the routes behind the last 10 lessons opened (a lesson on k routes counts 1/k to each)
      var recent = Object.keys(rec).map(function (k) { return rec[k]; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 10), tally = {};
      recent.forEach(function (r) {
        var on = lanes.filter(function (x) { return x.id !== 'core' && x.nodes.some(function (n) { return n.slug === r.slug; }); });
        if (!on.length || lanes[0].nodes.some(function (n) { return n.slug === r.slug; })) on = [lanes[0]];
        on.forEach(function (x) { tally[x.id] = (tally[x.id] || 0) + 1 / on.length; });
      });
      var ranked = Object.keys(tally).map(function (id) { return [id, tally[id]]; }).sort(function (a, b) { return b[1] - a[1]; });
      var HUES = ['pur2', 'gold', 'teal', 'blue', 'pur', 'up'];
      if (recent.length) {
        var tot = recent.length;
        h += '<div class="tt-box"><span class="tl-lbl">Your focus · last ' + (tot === 10 ? '10 lessons' : tot === 1 ? 'lesson' : tot + ' lessons') + '</span><div class="tt-stack">' +
          ranked.map(function (r, j) { var x = lane(r[0]); return '<i style="width:' + (100 * r[1] / tot) + '%;--lc:var(--' + HUES[j % HUES.length] + ')" title="' + esc(x.p.name) + '"></i>'; }).join('') + '</div>' +
          ranked.map(function (r, j) { var x = lane(r[0]); return '<div class="tt-row"><span><i class="tt-sw" style="--lc:var(--' + HUES[j % HUES.length] + ')"></i>' + esc(short(x)) + '</span><span>' + Math.round(100 * r[1] / tot) + '%</span></div>'; }).join('') +
          '<p class="tt-small">You have mostly been working on ' + esc(short(lane(ranked[0][0]))) + '.' + (ranked[1] ? ' ' + esc(short(lane(ranked[1][0]))) + ' is next most.' : '') + '</p></div>';
      } else h += '<div class="tt-box"><span class="tl-lbl">Your focus</span><p class="tt-small">Nothing read yet. The Core is where every route starts: its first lesson is open below.</p></div>';
      // open next, weighted by where your focus has been, then by how recently the lesson before it was read
      var opens = [];
      lanes.forEach(function (l) {
        states[l.id].open.forEach(function (i) {
          var prev = i > 0 ? rec[l.nodes[i - 1].slug] : null;
          opens.push({ l: l, i: i, score: (tally[l.id] || 0) * 1e13 + (prev ? prev.at : 0) });
        });
      });
      opens.sort(function (a, b) { return b.score - a.score; });
      var seen = {}, top = opens.filter(function (o) { var t = o.l.nodes[o.i].slug; if (seen[t]) return false; seen[t] = 1; return true; }).slice(0, 3);
      if (top.length) h += '<div class="tt-box"><span class="tl-lbl up">Open next · suggested</span>' + top.map(function (o) { return nx(o.l, o.i, '', short(o.l) + ' · ' + o.l.nodes[o.i].stage); }).join('') + '</div>';
      var untouched = lanes.filter(function (l) { return l.id !== 'core' && states[l.id].cnt === 0; });
      if (untouched.length) h += '<div class="tt-box"><span class="tl-lbl">Not started</span><div class="tt-chips">' +
        untouched.map(function (l) { return '<button type="button" class="tl-chip tt-route-chip" data-route="' + l.id + '">' + icon(l) + ' ' + esc(short(l)) + '</button>'; }).join('') + '</div></div>';
    }
    h += '<a class="tt-paths-link" href="paths.html">Route deliverables &amp; capstones ▸</a>';
    body.innerHTML = h;
  }

  // ── Interaction ───────────────────────────────────────────────────────────
  function syncModeButtons() {
    var r = document.getElementById('tt-m-route'), f = document.getElementById('tt-m-free');
    r.classList.toggle('on', mode === 'route'); f.classList.toggle('on', mode === 'free');
    r.setAttribute('aria-selected', mode === 'route'); f.setAttribute('aria-selected', mode === 'free');
  }
  function selectRoute(id) {
    if (!lane(id)) return;
    sel = id; focus = null;
    if (id !== 'core') set(K_PATH, id);
    if (mode !== 'route') { mode = 'route'; set(K_MODE, mode); syncModeButtons(); }
    var hadFocus = stripEl.contains(document.activeElement);
    render(true);
    var b = stripEl.querySelector('.tt-rt.on');
    if (b && hadFocus) b.focus({ preventScroll: true });
    if (b && stripEl.getBoundingClientRect().top < 0 && stripEl.scrollIntoView) stripEl.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }
  function setMode(m) { mode = m; focus = null; set(K_MODE, m); syncModeButtons(); render(true); }
  var lastTile = null;
  function openNode(laneId, i, fromKey) {
    focus = { lane: laneId, i: i };
    if (mode === 'route' && laneId !== sel && laneId !== 'core') { sel = laneId; set(K_PATH, laneId); render(true); }
    else paintCard();
    var d = document.querySelector('#tt-card .tt-detail');
    if (d && fromKey) d.focus({ preventScroll: true });
  }
  function closeCard() {
    focus = null; paintCard();
    if (lastTile && document.body.contains(lastTile)) lastTile.focus({ preventScroll: true });
  }
  stripEl.addEventListener('click', function (e) {
    var b = e.target.closest('.tt-rt'); if (b && b.getAttribute('data-route') !== sel) selectRoute(b.getAttribute('data-route'));
  });
  stripEl.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var bs = $$('.tt-rt', stripEl), at = bs.indexOf(document.activeElement); if (at < 0) return;
    e.preventDefault(); bs[(at + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length].focus();
  });
  mainEl.addEventListener('click', function (e) {
    var t = e.target.closest('.tt-tile');
    if (t) { lastTile = t; openNode(t.getAttribute('data-lane'), +t.getAttribute('data-i'), e.detail === 0); return; }
    var nb = e.target.closest('.tt-nx');
    if (nb) { openNode(nb.getAttribute('data-lane'), +nb.getAttribute('data-i'), e.detail === 0); return; }
    if (e.target.closest('.tt-x')) { closeCard(); return; }
    var r = e.target.closest('[data-route]');
    if (r) { selectRoute(r.getAttribute('data-route')); return; }
    var sm = e.target.closest('.tt-core > summary');
    if (sm) {
      if (wide()) { e.preventDefault(); return; }
      var det = sm.parentNode; coreOpenPref = !det.open;
      setTimeout(wireSoon, 0);
    }
  });
  document.getElementById('tt-m-route').addEventListener('click', function () { if (mode !== 'route') setMode('route'); });
  document.getElementById('tt-m-free').addEventListener('click', function () { if (mode !== 'free') setMode('free'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && focus) closeCard(); });
  var wasWide = wide();
  window.addEventListener('resize', function () {
    if (wide() !== wasWide) { wasWide = wide(); render(false); }
  });

  // ── Which formats this reader can open (see the header) ──────────────────────
  function probe() {
    if (!window.fetch) return;
    fetch('index.html', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
      fmt.slides = /<!-- MICRO:START -->/.test(html);
      if (/<!-- CLASS:START -->/.test(html)) {
        return fetch('class/index.json', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (ix) {
          var w = {}; ((ix && ix.classes) || []).forEach(function (c) { if (c && /^[a-z0-9-]+$/.test(c.slug)) w[c.slug] = { minutes: c.minutes }; });
          fmt.watch = w;
        });
      }
    }).catch(function () {}).then(function () { if (focus) paintCard(); });
    function withLessons() {
      window.TLTopbar.lessons().then(function (list) {
        list.forEach(function (x) { if (x.micro) fmt.micro[x.slug] = x.micro; });
        if (focus) paintCard();
      }, function () {});
    }
    if (window.TLTopbar) withLessons(); else document.addEventListener('tl-topbar-ready', withLessons, { once: true });
  }

  // ── Start ─────────────────────────────────────────────────────────────────
  readProgress();
  syncModeButtons();
  render(true);
  probe();
  // progress merged from another device (assets/sync.js): re-read and redraw
  document.addEventListener('tl-sync-updated', function () { readProgress(); var p = get(K_PATH, null); if (lane(p) && mode === 'route' && sel !== 'core') sel = p; render(false); });
  try {
    if (localStorage.getItem('theoryLabSyncCode') && !window.TLSync) {
      var s = document.createElement('script'); s.src = 'assets/sync.js'; s.async = true;
      s.onload = function () { if (window.TLSync && TLSync.pull) TLSync.pull().catch(function () {}); };
      document.head.appendChild(s);
    }
  } catch (e) {}
  // another tab read a lesson or graded a self-test: pick it up when this one comes back
  window.addEventListener('storage', function (e) { if (e.key === K_PROG || e.key === K_QUIZ) { readProgress(); render(false); } });
})();
