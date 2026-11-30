/* Theory Lab — the skill tree (tree.html, redesign phase 2, 2026-11-30).
 *
 * Lanes: the shared Core plus every route in window.TL_PATHS (assets/paths-data.js; for the admin, paths-admin.js has
 * already added its "From analysis to action" stages, and that file only loads inside DESK markers). Nodes are lessons,
 * gold diamonds are stage gates. Drawn like the desk terminal's OI Path replay: a faint dashed line for what is ahead,
 * a bright line with rings for what is done, and a draw-in for the selected route (none under prefers-reduced-motion).
 *
 * Nothing is locked. "Open next" is only a suggestion: the lesson after one you have done on that route.
 *
 * Progress is read, never invented: localStorage theoryLabProgress, written by progress.js (full lesson) and deck.js
 * (visual guide, key <slug>-micro). A lesson is done at 90% of either, the paths.js / home.js rule. Recency for "your
 * focus over the last 10 lessons" is the record's own updatedAt (written by progress.js on every save and kept by the
 * sync merge), falling back to completedAt / firstVisit for older records. No new store.
 *
 * Remembered per browser: the selected route in theoryLabPath (the same key paths.html and the start page's Continue
 * door use, so picking a lane here picks that route everywhere; Core is never written there) and the mode in
 * theoryLabTreeMode.
 *
 * Formats on the lesson card: Read always; Slides only if the lesson has a visual guide (hub.html's data-micro, via
 * TLTopbar.lessons()) AND the server left the start page's Slides chip for this reader; Watch only if the start page's
 * CLASS-marked chip survived the server's strip (so only readers allowed classes) AND class/index.json lists the
 * lesson; Practice when lesson-index.js gives the lesson a self-test.
 */
(function () {
  'use strict';
  var D = window.TL_PATHS;
  var lanesEl = document.getElementById('tt-lanes'), scrollEl = document.getElementById('tt-scroll'), sideEl = document.getElementById('tt-side');
  if (!D || !lanesEl || !scrollEl || !sideEl) return;

  var K_PROG = 'theoryLabProgress', K_PATH = 'theoryLabPath', K_MODE = 'theoryLabTreeMode';
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var SHORT = { core: 'Core', volatility: 'Volatility', 'options-practice': 'Options', macro: 'Macro & FX', systems: 'Systems',
    risk: 'Risk', foundations: 'Maths', stochastic: 'Stochastic', quantml: 'Quant ML' };
  // lane colours: terminal tokens only (purple family, teal, blue); green stays "open next", gold stays "stage"
  var HUES = ['pur2', 'pur', 'teal', 'blue', 'pur3'];
  function hue(li) { return HUES[li % HUES.length]; }

  // ── Lanes and geometry ────────────────────────────────────────────────────
  var LX = 22, SP = 30, GAP = 18, LH = 50, TOP = 14;
  var routes = [{ id: 'core', name: 'Core', core: true,
    who: 'The ' + D.core.lessons.length + ' lessons every route assumes: probability, statistics, testing ideas honestly, and the psychology of decisions.',
    stages: [{ name: 'Core', lessons: D.core.lessons }] }].concat(D.paths);
  var lanes = routes.map(function (p, li) {
    var x = LX, nodes = [], gates = [];
    p.stages.forEach(function (s, si) {
      var ls = s.lessons.filter(function (l) { return D.lessons[l]; });
      if (!ls.length) return;
      if (nodes.length) { gates.push({ x: x + GAP / 2 - SP / 2 + 2, name: s.name, si: si, at: nodes.length }); x += GAP; }
      ls.forEach(function (slug, j) {
        var wob = (si % 2 ? -1 : 1) * (j % 2 ? 4 : -4);
        nodes.push({ slug: slug, stage: s.name, si: si, x: x, y: TOP + li * LH + LH / 2 + wob });
        x += SP;
      });
    });
    return { p: p, id: p.id, li: li, nodes: nodes, gates: gates, yc: TOP + li * LH + LH / 2, end: x, hue: hue(li) };
  });
  var W = Math.max.apply(null, lanes.map(function (l) { return l.end; })) + 10, H = TOP * 2 + lanes.length * LH;
  function lane(id) { for (var i = 0; i < lanes.length; i++) if (lanes[i].id === id) return lanes[i]; return null; }
  function title(slug) { return (D.lessons[slug] && D.lessons[slug].t) || slug.replace(/-/g, ' '); }
  function short(l) { return SHORT[l.id] || l.p.name; }

  // ── Progress ──────────────────────────────────────────────────────────────
  var rec = {};
  function readProgress() {
    var prog = get(K_PROG, {}); rec = {};
    Object.keys(prog || {}).forEach(function (k) {
      var slug = k.replace(/-micro$/, ''); if (!D.lessons[slug]) return;
      var r = prog[k] || {}, o = rec[slug] || (rec[slug] = { slug: slug, pct: 0, at: 0 });
      o.pct = Math.max(o.pct, Number(r.percent) || 0);
      o.at = Math.max(o.at, Number(r.updatedAt) || Number(r.completedAt) || Number(r.firstVisit) || 0);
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
  // a route's full reading order: the Core first, then its own stages (paths.js order())
  function routeOrder(l) {
    var o = [];
    (l.id === 'core' ? [] : lanes[0].nodes).concat(l.nodes).forEach(function (n) { if (o.indexOf(n.slug) < 0) o.push(n.slug); });
    return o;
  }

  // ── State ─────────────────────────────────────────────────────────────────
  var mode = get(K_MODE, 'route') === 'free' ? 'free' : 'route';
  var sel = lane(get(K_PATH, null)) ? get(K_PATH, null) : 'core';
  var focus = null, timers = [];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = { slides: false, watch: null, micro: {} };   // filled in by probe()

  // ── Drawing ───────────────────────────────────────────────────────────────
  function curve(pts) {
    if (!pts.length) return '';
    var d = 'M' + pts[0].x + ',' + pts[0].y;
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], mx = (a.x + b.x) / 2; d += ' C' + mx + ',' + a.y + ' ' + mx + ',' + b.y + ' ' + b.x + ',' + b.y; }
    return d;
  }
  function status(l, st, i) {
    return st.done[i] ? 'done' : st.open.indexOf(i) >= 0 ? 'open' : pct(l.nodes[i].slug) > 0 ? 'started' : 'ahead';
  }
  function laneClass(l) {
    if (mode !== 'route') return '';
    if (l.id === sel) return ' sel';
    return l.id === 'core' ? ' half' : ' dim';
  }

  function render(animate) {
    timers.forEach(clearTimeout); timers = [];
    var states = {};
    lanes.forEach(function (l) { states[l.id] = laneState(l); });

    // lane labels: an HTML column that stays put while the tree scrolls sideways
    lanesEl.style.paddingTop = TOP + 'px';
    lanesEl.innerHTML = lanes.map(function (l) {
      var st = states[l.id];
      return '<button type="button" class="tt-lane-btn' + laneClass(l) + '" data-lane="' + l.id + '" style="--lc:var(--' + l.hue + ');height:' + LH + 'px"' +
        (mode === 'route' && l.id === sel ? ' aria-pressed="true"' : ' aria-pressed="false"') + ' title="' + esc(l.p.name) + '">' +
        '<b>' + esc(short(l)) + '</b><span>' + st.cnt + '/' + l.nodes.length + ' done</span></button>';
    }).join('');

    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Skill tree: lessons on each route">';
    lanes.forEach(function (l) {
      var st = states[l.id], dim = mode === 'route' && l.id !== sel && l.id !== 'core';
      s += '<g class="tt-lane' + laneClass(l) + '" data-lane="' + l.id + '" style="--lc:var(--' + l.hue + ');--lcg:rgba(var(--' + l.hue + 'rgb),.55)">';
      s += '<rect class="tt-lane-bg" data-lane="' + l.id + '" x="0" y="' + (l.yc - LH / 2 + 2) + '" width="' + W + '" height="' + (LH - 4) + '" rx="8"/>';
      l.gates.forEach(function (g) {
        var lit = st.cnt > 0 && st.done.slice(0, g.at).every(Boolean);
        s += '<g class="tt-gate' + (lit ? ' lit' : '') + '"><title>Stage: ' + esc(g.name) + '</title>' +
          '<line x1="' + g.x + '" x2="' + g.x + '" y1="' + (l.yc - 18) + '" y2="' + (l.yc + 18) + '"/>' +
          '<rect x="' + (g.x - 4) + '" y="' + (l.yc - 22) + '" width="8" height="8" transform="rotate(45 ' + g.x + ' ' + (l.yc - 18) + ')"/></g>';
      });
      s += '<path class="tt-ghost" d="' + curve(l.nodes) + '"/>';
      var runs = [], cur = [];
      l.nodes.forEach(function (n, i) { if (st.done[i]) cur.push(n); else { if (cur.length > 1) runs.push(cur); cur = []; } });
      if (cur.length > 1) runs.push(cur);
      runs.forEach(function (r) { s += '<path class="tt-drawn" d="' + curve(r) + '"/>'; });
      l.nodes.forEach(function (n, i) {
        var k = status(l, st, i), isF = focus && focus.lane === l.id && focus.i === i;
        s += '<g class="tt-node ' + k + (isF ? ' focus' : '') + '" data-lane="' + l.id + '" data-i="' + i + '" tabindex="0" role="button" aria-label="' +
          esc(title(n.slug) + ' (' + l.p.name + ', ' + ({ done: 'done', open: 'open next', started: Math.round(pct(n.slug)) + '% read', ahead: 'not started' })[k] + ')') + '">' +
          '<title>' + esc(title(n.slug)) + '</title>';
        if (k === 'open' && !dim) s += '<circle class="tt-pulse" cx="' + n.x + '" cy="' + n.y + '" r="6"/>';
        s += '<circle class="tt-dot" cx="' + n.x + '" cy="' + n.y + '" r="' + (k === 'done' ? 5.5 : 4.5) + '"/>';
        if (k === 'done') s += '<circle class="tt-ring" cx="' + n.x + '" cy="' + n.y + '" r="9"/>';
        s += '<circle class="tt-sel" cx="' + n.x + '" cy="' + n.y + '" r="11"/><circle class="tt-hit" cx="' + n.x + '" cy="' + n.y + '" r="12"/></g>';
      });
      s += '</g>';
    });
    s += '</svg>';
    scrollEl.innerHTML = s;

    if (mode === 'route') {
      var l = lane(sel), st = states[sel];
      if (animate && !reduce) {
        Array.prototype.forEach.call(scrollEl.querySelectorAll('g.tt-lane[data-lane="' + sel + '"] path.tt-drawn'), function (p) {
          var L = p.getTotalLength();
          p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
          p.getBoundingClientRect();
          p.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(.4,0,.2,1)';
          requestAnimationFrame(function () { p.style.strokeDashoffset = 0; });
        });
        var step = Math.min(140, 1500 / Math.max(1, st.last + 1));
        Array.prototype.forEach.call(scrollEl.querySelectorAll('g.tt-lane[data-lane="' + sel + '"] g.tt-node.done'), function (g) {
          var i = +g.getAttribute('data-i');
          g.classList.add('pre');
          timers.push(setTimeout(function () { g.classList.remove('pre'); }, 120 + i * step));
        });
      }
      // bring where you are into view
      var target = st.open.length ? st.open[0] : Math.max(0, st.last);
      var n = l.nodes[target];
      if (n) scrollEl.scrollLeft = Math.max(0, n.x - scrollEl.clientWidth * 0.4);
    } else if (animate) scrollEl.scrollLeft = 0;
    side(states);
  }

  function paintFocus() {
    Array.prototype.forEach.call(scrollEl.querySelectorAll('g.tt-node.focus'), function (g) { g.classList.remove('focus'); });
    if (!focus) return;
    var g = scrollEl.querySelector('g.tt-node[data-lane="' + focus.lane + '"][data-i="' + focus.i + '"]');
    if (g) g.classList.add('focus');
  }

  // ── Sidebar ───────────────────────────────────────────────────────────────
  function nx(l, i, k, sub) {
    return '<button type="button" class="tt-nx" data-lane="' + l.id + '" data-i="' + i + '">' + (k ? '<span>' + esc(k) + '</span>' : '') +
      '<b>' + esc(title(l.nodes[i].slug)) + '</b><span>' + esc(sub) + '</span></button>';
  }
  function detail(states) {
    var l = lane(focus.lane), n = l && l.nodes[focus.i]; if (!n) return '';
    var st = states[l.id], k = status(l, st, focus.i), p = Math.round(pct(n.slug));
    var chip = { done: '<span class="tl-chip pur">done</span>', open: '<span class="tl-chip up">open next</span>',
      started: '<span class="tl-chip">' + p + '% read</span>', ahead: '<span class="tl-chip">not started</span>' }[k];
    var also = lanes.filter(function (x) { return x !== l && x.nodes.some(function (m) { return m.slug === n.slug; }); }).map(function (x) { return esc(short(x)); });
    var info = D.lessons[n.slug] || {}, q = (window.TL_LESSONS || {})[n.slug], links = [];
    links.push('<a class="tt-fmt main" href="lessons/' + n.slug + '.html"><b>Read</b><span>' + (info.min ? info.min + ' min' : 'full lesson') + '</span></a>');
    if (fmt.slides && fmt.micro[n.slug]) links.push('<a class="tt-fmt" href="' + esc(fmt.micro[n.slug]) + '"><b>Slides</b><span>visual guide</span></a>');
    if (fmt.watch && fmt.watch[n.slug]) links.push('<a class="tt-fmt" href="class.html?l=' + n.slug + '"><b>Watch</b><span>class' + (fmt.watch[n.slug].minutes ? ' · ' + fmt.watch[n.slug].minutes + ' min' : '') + '</span></a>');
    if (q && q.q) links.push('<a class="tt-fmt" href="lessons/' + n.slug + '.html#practice"><b>Practice</b><span>' + q.q + ' questions</span></a>');
    return '<div class="tt-box tt-detail"><div class="tt-detail-h"><span class="tl-lbl">Lesson</span><button type="button" class="tt-x" aria-label="Close the lesson card">×</button></div>' +
      '<h3>' + esc(title(n.slug)) + '</h3><div class="tt-row"><span>' + esc(short(l) + ' · ' + n.stage) + '</span></div>' +
      '<div class="tt-chips">' + chip + '</div><div class="tt-fmts">' + links.join('') + '</div>' +
      (also.length ? '<p class="tt-small">Also on: ' + also.join(', ') + '</p>' : '') + '</div>';
  }

  function side(states) {
    states = states || (function () { var o = {}; lanes.forEach(function (l) { o[l.id] = laneState(l); }); return o; })();
    var h = focus ? detail(states) : '';
    if (mode === 'route') {
      var l = lane(sel), st = states[sel], order = routeOrder(l);
      var nDone = order.filter(done).length, total = order.length, pc = Math.round(100 * nDone / Math.max(1, total));
      var stages = (l.id === 'core' ? [] : [{ name: 'Core', lane: lanes[0], idx: lanes[0].nodes.map(function (_, i) { return i; }) }]);
      l.p.stages.forEach(function (s, si) {
        var idx = []; l.nodes.forEach(function (n, i) { if (n.si === si) idx.push(i); });
        if (idx.length) stages.push({ name: s.name, lane: l, idx: idx });
      });
      h += '<div class="tt-box" style="--lc:var(--' + l.hue + ')"><span class="tl-lbl">Route</span><h3>' + esc(l.p.name) + '</h3><p class="tt-small">' + esc(l.p.who || '') + '</p>' +
        '<div class="tt-row"><span>Progress</span><b>' + nDone + ' / ' + total + '</b></div><div class="tt-meter"><i style="width:' + pc + '%"></i></div>' +
        stages.map(function (s, k) {
          var c = s.idx.filter(function (i) { return done(s.lane.nodes[i].slug); }).length, full = c === s.idx.length;
          return '<div class="tt-row tt-stage' + (full ? ' full' : '') + '"><span><i class="tt-gem" aria-hidden="true"></i>' + (k + 1) + ' · ' + esc(s.name) + '</span><span>' + c + '/' + s.idx.length + '</span></div>';
        }).join('') + '</div>';
      // next: the first lesson not done in the route's reading order (Core first), as on the start page
      var nextSlug = null; for (var i = 0; i < order.length; i++) if (!done(order[i])) { nextSlug = order[i]; break; }
      if (nextSlug) {
        var onLane = l.nodes.findIndex ? l.nodes.findIndex(function (n) { return n.slug === nextSlug; }) : -1;
        var nl = onLane >= 0 ? l : lanes[0], ni = onLane >= 0 ? onLane : lanes[0].nodes.map(function (n) { return n.slug; }).indexOf(nextSlug);
        h += nx(nl, ni, pct(nextSlug) > 0 ? 'Carry on: ' + Math.round(pct(nextSlug)) + '% read' : 'Next on this route', nl.nodes[ni].stage);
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
      if (recent.length) {
        var tot = recent.length;
        h += '<div class="tt-box"><span class="tl-lbl">Your focus · last ' + (tot === 10 ? '10 lessons' : tot === 1 ? 'lesson' : tot + ' lessons') + '</span><div class="tt-stack">' +
          ranked.map(function (r) { var x = lane(r[0]); return '<i style="width:' + (100 * r[1] / tot) + '%;--lc:var(--' + x.hue + ')" title="' + esc(x.p.name) + '"></i>'; }).join('') + '</div>' +
          ranked.map(function (r) { var x = lane(r[0]); return '<div class="tt-row"><span><i class="tt-sw" style="--lc:var(--' + x.hue + ')"></i>' + esc(short(x)) + '</span><span>' + Math.round(100 * r[1] / tot) + '%</span></div>'; }).join('') +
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
        untouched.map(function (l) { return '<button type="button" class="tl-chip tt-route-chip" data-route="' + l.id + '">' + esc(short(l)) + '</button>'; }).join('') + '</div></div>';
    }
    h += '<a class="tt-paths-link" href="paths.html">Route deliverables &amp; capstones ▸</a>';
    sideEl.innerHTML = h;
  }

  // ── Interaction ───────────────────────────────────────────────────────────
  function selectRoute(id) {
    if (!lane(id)) return;
    sel = id; focus = null;
    if (id !== 'core') set(K_PATH, id);
    render(true);
  }
  function setMode(m) {
    mode = m; focus = null; set(K_MODE, m);
    var r = document.getElementById('tt-m-route'), f = document.getElementById('tt-m-free');
    r.classList.toggle('on', m === 'route'); f.classList.toggle('on', m === 'free');
    r.setAttribute('aria-selected', m === 'route'); f.setAttribute('aria-selected', m === 'free');
    render(true);
  }
  function openNode(laneId, i, fromSide) {
    focus = { lane: laneId, i: i };
    if (mode === 'route' && laneId !== sel && laneId !== 'core') { sel = laneId; if (laneId !== 'core') set(K_PATH, laneId); render(true); }
    else { paintFocus(); side(); }
    if (fromSide) {
      var l = lane(laneId), n = l && l.nodes[i];
      if (n && (n.x < scrollEl.scrollLeft || n.x > scrollEl.scrollLeft + scrollEl.clientWidth - 20)) scrollEl.scrollLeft = Math.max(0, n.x - scrollEl.clientWidth * 0.4);
    }
    var d = sideEl.querySelector('.tt-detail');
    if (d && window.innerWidth < 861 && d.scrollIntoView) d.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }
  scrollEl.addEventListener('click', function (e) {
    var n = e.target.closest && e.target.closest('g.tt-node');
    if (n) { openNode(n.getAttribute('data-lane'), +n.getAttribute('data-i')); return; }
    var bg = e.target.closest && e.target.closest('.tt-lane-bg');
    if (bg && mode === 'route' && bg.getAttribute('data-lane') !== sel) selectRoute(bg.getAttribute('data-lane'));
  });
  scrollEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var n = e.target.closest && e.target.closest('g.tt-node'); if (!n) return;
    e.preventDefault(); openNode(n.getAttribute('data-lane'), +n.getAttribute('data-i'));
  });
  lanesEl.addEventListener('click', function (e) {
    var b = e.target.closest('.tt-lane-btn'); if (!b) return;
    var id = b.getAttribute('data-lane');
    if (mode !== 'route') { sel = id; if (id !== 'core') set(K_PATH, id); setMode('route'); }
    else if (id !== sel) selectRoute(id);
  });
  sideEl.addEventListener('click', function (e) {
    var b = e.target.closest('.tt-nx');
    if (b) { openNode(b.getAttribute('data-lane'), +b.getAttribute('data-i'), true); return; }
    if (e.target.closest('.tt-x')) { focus = null; paintFocus(); side(); return; }
    var r = e.target.closest('[data-route]');
    if (r) { sel = r.getAttribute('data-route'); set(K_PATH, sel); setMode('route'); }
  });
  document.getElementById('tt-m-route').addEventListener('click', function () { if (mode !== 'route') setMode('route'); });
  document.getElementById('tt-m-free').addEventListener('click', function () { if (mode !== 'free') setMode('free'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && focus) { focus = null; paintFocus(); side(); } });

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
    }).catch(function () {}).then(function () { if (focus) side(); });
    function withLessons() {
      window.TLTopbar.lessons().then(function (list) {
        list.forEach(function (x) { if (x.micro) fmt.micro[x.slug] = x.micro; });
        if (focus) side();
      }, function () {});
    }
    if (window.TLTopbar) withLessons(); else document.addEventListener('tl-topbar-ready', withLessons, { once: true });
  }

  // ── Start ─────────────────────────────────────────────────────────────────
  readProgress();
  document.getElementById('tt-m-route').classList.toggle('on', mode === 'route');
  document.getElementById('tt-m-free').classList.toggle('on', mode === 'free');
  document.getElementById('tt-m-route').setAttribute('aria-selected', mode === 'route');
  document.getElementById('tt-m-free').setAttribute('aria-selected', mode === 'free');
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
  // another tab read a lesson: pick it up when this one comes back
  window.addEventListener('storage', function (e) { if (e.key === K_PROG) { readProgress(); render(false); } });
})();
