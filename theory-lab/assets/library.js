/* Theory Lab · All lessons (hub.html): a sortable, filterable lesson table built from the hub's own cards.
 *
 * The cards stay in the page (js/hubStructure.test.mjs needs them, and the Cards view is still today's grid). Every row
 * comes from a card the server left in this reader's page, so a lesson stripped for them (desk-only, institutional) is
 * never in the table, and the Slides link only shows where the visual-guide badge survived the server's micro strip.
 *
 * Other data, all already on the site: routes (paths-data.js, plus paths-admin.js inside DESK markers), self-test size
 * (lesson-index.js), read time (paths-data.js), progress (localStorage theoryLabProgress, written by progress.js).
 * Admin only: when DESK material survived in this page, desk-verdicts.json?lessons=1 adds each lesson's current ledger
 * verdicts, the narrated classes (Watch) and the read time / self-test size of the admin-only lessons. That route
 * 404s for everyone else, and nothing is asked for unless the page itself is the admin's.
 */
(function () {
  'use strict';
  var page = document.getElementById('page'), mount = document.getElementById('tl-lib');
  if (!page || !mount) return;
  var root = document.documentElement;
  var KEY = 'theoryLabHubView', PKEY = 'theoryLabProgress';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(n) { return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // Admin: the same check as the top bar (assets/topbar.js). A shared reader's page has neither.
  function hasDeskMarker() {
    if (window.TL_DESK) return true;
    try {
      var w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT, null), n;
      while ((n = w.nextNode())) if (/^\s*DESK:START\s*$/.test(n.nodeValue)) return true;
    } catch (e) {}
    return false;
  }
  var isDesk = hasDeskMarker();

  // ── Rows, from the cards ──────────────────────────────────────────────────────
  var LV = { beginner: 1, intermediate: 2, advanced: 3 };
  var rows = [], bySlug = {}, sections = [];
  Array.prototype.forEach.call(page.querySelectorAll('.tl-cat'), function (cat, ci) {
    var sec = txt(cat.querySelector('h2'));
    var short = sec.replace(/^Theory in the Real World · /, 'Real world · ');
    var secObj = { id: 'c' + ci, name: sec, short: short, n: 0 };
    Array.prototype.forEach.call(cat.querySelectorAll('a.tl-card'), function (a) {
      var slug = a.getAttribute('data-slug') || ((a.getAttribute('href') || '').match(/lessons\/([a-z0-9-]+)\.html/) || [])[1];
      if (!slug || bySlug[slug]) return;
      var lvText = txt(a.querySelector('.tl-diff-pill')) || (cat.getAttribute('data-level') || '');
      var r = {
        slug: slug, i: rows.length, sec: secObj,
        title: txt(a.querySelector('h3')) || slug, num: txt(a.querySelector('.tl-card-num')),
        full: a.getAttribute('data-full') || a.getAttribute('href'),
        // only where the badge survived the server's visual-guide strip
        micro: a.querySelector('.tl-card-micro-badge') ? a.getAttribute('data-micro') : '',
        level: lvText.replace(/^[^A-Za-z]+/, ''), lv: LV[lvText.replace(/^[^A-Za-z]+/, '').toLowerCase()] || 2,
        inst: cat.getAttribute('data-institutional') === '1' || /^institutional-/.test(slug),
        routes: [], q: null, min: null, ev: null, cls: false, pct: 0
      };
      secObj.n++;
      rows.push(r); bySlug[slug] = r;
    });
    if (secObj.n) sections.push(secObj);
  });
  if (!rows.length) return;

  // routes (Core + the paths; admin stages come from paths-admin.js, which only the admin's page loads)
  var P = window.TL_PATHS || {}, ROUTES = [];
  var SHORT = { core: 'Core', trader: 'Trader', handson: 'Hands-On', futures: 'Futures', releases: 'Data', markets: 'Markets', volatility: 'Vol & Options', 'options-practice': 'Options', macro: 'Macro & FX', plumbing: 'Plumbing', systems: 'Systems',
    risk: 'Risk', foundations: 'Maths', stochastic: 'Stochastic', quantml: 'Quant ML' };
  function addRoute(id, name, slugs) {
    var rt = { id: id, name: name, short: SHORT[id] || name, n: 0 };
    var seen = {};
    slugs.forEach(function (s) { var r = bySlug[s]; if (r && !seen[s]) { seen[s] = 1; r.routes.push(rt); rt.n++; } });
    if (rt.n) ROUTES.push(rt);
  }
  if (P.core && P.core.lessons) addRoute('core', P.core.name || 'Core', P.core.lessons);
  (P.paths || []).forEach(function (p) {
    var l = [];
    (p.stages || []).forEach(function (s) { l = l.concat(s.lessons || []); });
    addRoute(p.id, p.name, l);
  });
  var L = window.TL_LESSONS || {}, PL = P.lessons || {};
  rows.forEach(function (r) {
    if (L[r.slug] && L[r.slug].q != null) r.q = L[r.slug].q;
    if (PL[r.slug] && PL[r.slug].min) r.min = PL[r.slug].min;
  });

  function readProgress() {
    var st = {};
    try { st = JSON.parse(get(PKEY) || '{}') || {}; } catch (e) {}
    rows.forEach(function (r) { var rec = st[r.slug]; r.pct = rec && rec.percent ? Math.max(0, Math.min(100, Math.round(+rec.percent || 0))) : 0; });
  }
  readProgress();
  function isDone(r) { return r.pct >= 90; }  // same bar as the start page (home.js) and paths.js

  // ── State ────────────────────────────────────────────────────────────────────
  var st = { q: '', lv: '', route: '', sec: '', prog: '', cls: false, desk: false, sort: 'order', dir: 1 };
  var view = get(KEY) === 'cards' ? 'cards' : 'table';

  // ── Build ────────────────────────────────────────────────────────────────────
  var hasInst = rows.some(function (r) { return r.inst; });
  var lvChips = [['', 'All'], ['1', 'Beginner'], ['2', 'Intermediate'], ['3', 'Advanced']];
  if (hasInst) lvChips.push(['inst', 'Institutional']);
  function chip(group, val, label, extra) {
    return '<button type="button" class="tl-lib-fchip' + (extra || '') + '" data-f="' + group + '" data-v="' + esc(val) + '" aria-pressed="false">' + label + '</button>';
  }
  var SORTS = [['order', 'Course order'], ['title', 'Title A–Z'], ['level', 'Level'], ['min', 'Read time'], ['q', 'Quiz size'], ['pct', 'Your progress']];
  if (isDesk) SORTS.push(['desk', 'Desk verdicts']);

  var h = '<div class="tl-tiles" id="tl-lib-tiles"></div>' +
    '<div class="tl-lib-bar">' +
      '<div class="tl-lib-seg" role="group" aria-label="Show lessons as"><button type="button" data-view="table">Table</button><button type="button" data-view="cards">Cards</button></div>' +
      '<input type="search" class="tl-lib-q tl-lib-body" placeholder="Filter this table…" aria-label="Filter the lesson table by title or section" autocomplete="off" spellcheck="false">' +
      '<select class="tl-lib-sel tl-lib-sortsel tl-lib-body" aria-label="Sort lessons by">' + SORTS.map(function (s) { return '<option value="' + s[0] + '">Sort: ' + s[1] + '</option>'; }).join('') + '</select>' +
      '<span class="tl-lib-count tl-lib-body" aria-live="polite"></span>' +
      '<button type="button" class="tl-lib-reset tl-lib-body" hidden>Clear filters</button>' +
    '</div>' +
    '<div class="tl-lib-filters tl-lib-body">' +
      '<div class="tl-lib-frow" role="group" aria-label="Filter by level"><span class="tl-lbl">Level</span>' + lvChips.map(function (c) { return chip('lv', c[0], c[1]); }).join('') + '</div>' +
      (ROUTES.length ? '<div class="tl-lib-frow" role="group" aria-label="Filter by route"><span class="tl-lbl">Route</span>' + chip('route', '', 'All') +
        ROUTES.map(function (r) { return chip('route', r.id, esc(r.short) + '<small>' + r.n + '</small>'); }).join('') + chip('route', '-', 'Not on a route') + '</div>' : '') +
      '<div class="tl-lib-frow sels"><span class="tl-lbl">Show</span>' +
        '<select class="tl-lib-sel" data-f="sec" aria-label="Filter by section"><option value="">Every section</option>' +
          sections.map(function (s) { return '<option value="' + s.id + '">' + esc(s.short) + ' (' + s.n + ')</option>'; }).join('') + '</select>' +
        '<select class="tl-lib-sel" data-f="prog" aria-label="Filter by your progress"><option value="">Any progress</option><option value="new">Not started</option><option value="mid">In progress</option><option value="done">Done</option></select>' +
        (isDesk ? chip('cls', '1', 'Has a class', ' adm') + chip('desk', '1', 'Has a desk verdict', ' adm') : '') +
      '</div>' +
    '</div>' +
    '<div class="tl-lib-body"><table class="tl-lib-table"><thead><tr>' +
      '<th data-sort="title" class="c-t"><button type="button">Lesson</button></th>' +
      '<th data-sort="order" class="c-sec"><button type="button">Section</button></th>' +
      '<th data-sort="level" class="c-lv"><button type="button">Level</button></th>' +
      '<th class="c-rt">Route</th>' +
      '<th class="c-fmt">Formats</th>' +
      '<th data-sort="q" class="n c-q" title="Self-test questions"><button type="button">Quiz</button></th>' +
      '<th data-sort="min" class="n c-min"><button type="button">Time</button></th>' +
      (isDesk ? '<th data-sort="desk" class="c-desk" title="The desk\'s current ledger verdicts on the studies this lesson cites (admin only)"><button type="button">Desk</button></th>' : '') +
      '<th data-sort="pct" class="c-pg"><button type="button">Progress</button></th>' +
    '</tr></thead><tbody></tbody></table>' +
    '<div class="tl-lib-empty" hidden>No lesson matches these filters.</div>' +
    '<p class="tl-lib-foot">Progress is saved on this device only (sync it from the <a href="tree.html#sync">skill tree</a>). A lesson counts as done at 90% read.<button type="button" class="tl-lib-reset tl-lib-pgreset" hidden>Reset my progress</button></p></div>';
  mount.innerHTML = h;
  mount.hidden = false;

  var tbody = mount.querySelector('tbody'), countEl = mount.querySelector('.tl-lib-count'), emptyEl = mount.querySelector('.tl-lib-empty');
  var resetBtn = mount.querySelector('.tl-lib-reset'), qIn = mount.querySelector('.tl-lib-q'), sortSel = mount.querySelector('.tl-lib-sortsel');

  var VLABEL = { validated: 'held', null: 'null', underpowered: 'small n', context: 'base rate' };
  function deskCell(r) {
    if (!r.ev || !r.ev.length) return '';
    var c = {}, audit = {};
    r.ev.forEach(function (e) { c[e.verdict] = (c[e.verdict] || 0) + 1; if (e.audit) audit[e.verdict] = 1; });
    return ['validated', 'null', 'underpowered', 'context'].filter(function (v) { return c[v]; }).map(function (v) {
      return '<span class="tl-lib-v ' + v + (audit[v] ? ' audit' : '') + '" title="' + c[v] + ' cited stud' + (c[v] > 1 ? 'ies' : 'y') + ': ' +
        ({ validated: 'held up', null: 'nothing found', underpowered: 'too small to tell', context: 'base rate' })[v] + (audit[v] ? ' (one is under code-audit review)' : '') + '">' +
        VLABEL[v] + (c[v] > 1 ? ' ×' + c[v] : '') + '</span>';
    }).join('');
  }
  function pgCell(r) {
    return '<div class="tl-meter" aria-hidden="true"><i style="width:' + r.pct + '%"></i></div><span>' + (r.pct ? (isDone(r) ? '✓ ' : '') + r.pct + '%' : '—') + '</span>';
  }
  rows.forEach(function (r) {
    var tr = document.createElement('tr'); tr.setAttribute('data-slug', r.slug); r.tr = tr;
    var lvl = esc(r.level) + (r.inst ? '<span class="tl-lib-inst" title="Institutional set">INST</span>' : '');
    tr.innerHTML =
      '<td class="tl-lib-t c-t"><a href="' + esc(r.full) + '">' + esc(r.title) + '</a><span class="tl-lib-num">' + esc(r.num) + '</span></td>' +
      '<td class="tl-lib-sec c-sec" title="' + esc(r.sec.name) + '">' + esc(r.sec.short) + '</td>' +
      '<td class="tl-lib-lv c-lv" data-lv="' + r.lv + '"><i></i>' + lvl + '</td>' +
      '<td class="tl-lib-rt c-rt">' + routeCell(r) + '</td>' +
      '<td class="tl-lib-fmt c-fmt"><a href="' + esc(r.full) + '">Read</a>' + (r.micro ? '<a href="' + esc(r.micro) + '">Slides</a>' : '') + '<span class="tl-lib-watch"></span></td>' +
      '<td class="n c-q" data-u=" quiz"></td><td class="n c-min" data-u=" min"></td>' +
      (isDesk ? '<td class="tl-lib-desk c-desk"></td>' : '') +
      '<td class="tl-lib-pg c-pg"></td>';
    paintRow(r);
    tbody.appendChild(tr);
  });
  function routeCell(r) {
    if (!r.routes.length) return '<span class="tl-lib-none">—</span>';
    var first = r.routes.slice(0, 2), more = r.routes.slice(2);
    return first.map(function (x) { return '<span class="tl-lib-rchip" title="' + esc(x.name) + '">' + esc(x.short) + '</span>'; }).join('') +
      (more.length ? '<span class="tl-lib-rchip more" title="Also on: ' + esc(more.map(function (x) { return x.name; }).join(', ')) + '">+' + more.length + '</span>' : '');
  }
  function paintRow(r) {
    var tr = r.tr; if (!tr) return;
    tr.querySelector('.c-q').textContent = r.q != null ? r.q : '';
    tr.querySelector('.c-min').textContent = r.min ? r.min : '';
    var pg = tr.querySelector('.c-pg'); pg.innerHTML = pgCell(r);
    pg.classList.toggle('done', isDone(r)); pg.classList.toggle('zero', !r.pct);
    pg.title = r.pct ? (isDone(r) ? 'Done' : r.pct + '% read') : 'Not started';
    if (isDesk) tr.querySelector('.c-desk').innerHTML = deskCell(r);
    var w = tr.querySelector('.tl-lib-watch');
    w.innerHTML = r.cls ? '<a class="adm" href="class.html?l=' + encodeURIComponent(r.slug) + '" title="Narrated class (admin only until classes go public)">Watch</a>' : '';
  }

  // ── Tiles ────────────────────────────────────────────────────────────────────
  function tiles() {
    var done = 0, started = 0, qs = 0, slides = 0;
    rows.forEach(function (r) { if (isDone(r)) done++; else if (r.pct) started++; qs += r.q || 0; if (r.micro) slides++; });
    var t = [
      ['Lessons', rows.length, 'in <b>' + sections.length + '</b> sections' + (slides ? ' · <b>' + slides + '</b> with slides' : '')],
      ['Routes', ROUTES.length, ROUTES.length ? 'Core + ' + (ROUTES.length - 1) + ' paths on the <a href="' + esc((window.TLTopbar && window.TLTopbar.treeHref) || 'tree.html') + '">skill tree</a>' : 'learning paths'],
      ['Quiz questions', qs, 'self-tests at the end of each lesson'],
      ['Your progress', done, done || started ? '<b>' + done + '</b> done · <b>' + started + '</b> in progress' : 'nothing read on this device yet', done ? ' up' : '']
    ];
    mount.querySelector('#tl-lib-tiles').innerHTML = t.map(function (x) {
      return '<div class="tl-tile"><div class="tl-lbl">' + x[0] + '</div><div class="tl-tile-num' + (x[3] || '') + '">' + x[1] + (x[0] === 'Your progress' ? '<span style="font-size:13px;color:var(--tx3)"> / ' + rows.length + '</span>' : '') + '</div><div class="tl-tile-sub">' + x[2] + '</div></div>';
    }).join('');
  }

  // ── Filter + sort ────────────────────────────────────────────────────────────
  function match(r) {
    if (st.lv === 'inst' ? !r.inst : (st.lv && String(r.lv) !== st.lv)) return false;
    if (st.route === '-' ? r.routes.length : (st.route && !r.routes.some(function (x) { return x.id === st.route; }))) return false;
    if (st.sec && r.sec.id !== st.sec) return false;
    if (st.prog === 'new' && r.pct) return false;
    if (st.prog === 'mid' && (!r.pct || isDone(r))) return false;
    if (st.prog === 'done' && !isDone(r)) return false;
    if (st.cls && !r.cls) return false;
    if (st.desk && !(r.ev && r.ev.length)) return false;
    if (st.q) {
      var hay = r._hay || (r._hay = norm(r.title + ' ' + r.num + ' ' + r.sec.name + ' ' + r.level + ' ' + r.slug.replace(/-/g, ' ')));
      var words = st.q.split(/\s+/);
      for (var i = 0; i < words.length; i++) if (words[i] && hay.indexOf(words[i]) < 0) return false;
    }
    return true;
  }
  function key(r) {
    switch (st.sort) {
      case 'title': return r.title.toLowerCase();
      case 'level': return r.lv * 10 + (r.inst ? 5 : 0);
      case 'min': return r.min == null ? null : r.min;
      case 'q': return r.q == null ? null : r.q;
      case 'pct': return r.pct;
      case 'desk': return r.ev ? r.ev.length : null;
      default: return r.i;
    }
  }
  function apply() {
    var shown = 0;
    rows.forEach(function (r) { var ok = match(r); r.tr.hidden = !ok; if (ok) shown++; });
    var sorted = rows.slice().sort(function (a, b) {
      var x = key(a), y = key(b);
      if (x === y) return a.i - b.i;
      if (x == null) return 1; if (y == null) return -1;   // blanks last either way
      return (x < y ? -1 : 1) * st.dir;
    });
    sorted.forEach(function (r) { tbody.appendChild(r.tr); });
    countEl.innerHTML = shown === rows.length ? '<b>' + rows.length + '</b> lessons' : 'Showing <b>' + shown + '</b> of ' + rows.length;
    emptyEl.hidden = shown > 0;
    var filtered = st.q || st.lv || st.route || st.sec || st.prog || st.cls || st.desk;
    resetBtn.hidden = !filtered;
    Array.prototype.forEach.call(mount.querySelectorAll('.tl-lib-fchip'), function (b) {
      var f = b.getAttribute('data-f'), v = b.getAttribute('data-v');
      var on = (f === 'cls' || f === 'desk') ? !!st[f] : st[f] === v;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(mount.querySelectorAll('th[data-sort]'), function (th) {
      var on = th.getAttribute('data-sort') === st.sort && st.sort !== 'order';
      if (th.getAttribute('data-sort') === 'order' && st.sort === 'order') on = true;
      th.setAttribute('aria-sort', on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none');
    });
    sortSel.value = st.sort;
  }

  // ── Wire ─────────────────────────────────────────────────────────────────────
  mount.addEventListener('click', function (e) {
    var b = e.target.closest('.tl-lib-fchip');
    if (b) {
      var f = b.getAttribute('data-f'), v = b.getAttribute('data-v');
      if (f === 'cls' || f === 'desk') st[f] = !st[f]; else st[f] = (st[f] === v ? '' : v);
      apply(); return;
    }
    var th = e.target.closest('th[data-sort]');
    if (th) {
      var s = th.getAttribute('data-sort');
      if (st.sort === s) st.dir = -st.dir;
      else { st.sort = s; st.dir = (s === 'pct' || s === 'desk' || s === 'q') ? -1 : 1; }
      apply(); return;
    }
    var vb = e.target.closest('.tl-lib-seg button');
    if (vb) setView(vb.getAttribute('data-view'));
  });
  Array.prototype.forEach.call(mount.querySelectorAll('select[data-f]'), function (s) {
    s.addEventListener('change', function () { st[s.getAttribute('data-f')] = s.value; apply(); });
  });
  sortSel.addEventListener('change', function () {
    st.sort = sortSel.value; st.dir = (st.sort === 'pct' || st.sort === 'desk' || st.sort === 'q') ? -1 : 1; apply();
  });
  var qt = null;
  qIn.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { st.q = norm(qIn.value.trim()); apply(); }, 80); });
  qIn.addEventListener('keydown', function (e) { if (e.key === 'Escape') { qIn.value = ''; st.q = ''; apply(); } });
  resetBtn.addEventListener('click', function () {
    st.q = st.lv = st.route = st.sec = st.prog = ''; st.cls = st.desk = false; qIn.value = '';
    Array.prototype.forEach.call(mount.querySelectorAll('select[data-f]'), function (s) { s.value = ''; });
    apply();
  });

  function setView(v) {
    view = v === 'cards' ? 'cards' : 'table';
    put(KEY, view);
    root.classList.toggle('tl-view-table', view === 'table');
    root.classList.toggle('tl-view-cards', view === 'cards');
    Array.prototype.forEach.call(mount.querySelectorAll('.tl-lib-seg button'), function (b) {
      var on = b.getAttribute('data-view') === view; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // the section bar's scroll-spy measured the cards while they were hidden: let it look again
    try { window.dispatchEvent(new Event('scroll')); } catch (e) {}
  }
  // the hub's own reset button (in the progress summary, which the table view hides) does the asking and clearing
  var pgReset = mount.querySelector('.tl-lib-pgreset'), hubReset = document.getElementById('tl-progress-reset');
  if (pgReset && hubReset) { pgReset.hidden = false; pgReset.addEventListener('click', function () { hubReset.click(); }); }
  setView(view);
  root.classList.add('tl-lib-ready');
  tiles(); apply();

  // progress written in another tab (or by sync.js) shows without a reload
  window.addEventListener('storage', function (e) { if (e.key === PKEY) { readProgress(); rows.forEach(paintRow); tiles(); apply(); } });
  // the top bar's tree link may arrive after this script
  document.addEventListener('tl-topbar-ready', tiles);

  // ── Admin: desk verdicts, classes, and the admin-only lessons' sizes ──────────
  if (isDesk && window.fetch) {
    var me = document.currentScript || document.querySelector('script[src*="library.js"]');
    var url = new URL('../desk-verdicts.json', me && me.src ? me.src : location.href);
    url.searchParams.set('lessons', '1');
    fetch(url.href, { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.lessons) return;
        var cls = {}; (j.classes || []).forEach(function (s) { cls[s] = 1; });
        rows.forEach(function (r) {
          var x = j.lessons[r.slug];
          if (x) {
            r.ev = x.ev || [];
            if (r.min == null && x.min) r.min = x.min;
            if (r.q == null && x.q != null) r.q = x.q;
          }
          r.cls = !!cls[r.slug];
          paintRow(r);
        });
        tiles(); apply();
      })
      .catch(function () { /* static or offline: the table works without the desk columns filled */ });
  }
})();
