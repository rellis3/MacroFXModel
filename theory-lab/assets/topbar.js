/* Theory Lab — the one top bar on every page (redesign phase 1, 2026-11-30).
 *
 * Loaded by vark.js (which every lesson, deck and lab page already loads) and directly by class.html. It:
 *   - applies the Desk Terminal's theme (localStorage deskTheme, js/terminal/themes.js) and keeps the Lab's old
 *     light switch (localStorage theoryLabTheme) in step: light = the terminal's daylight theme;
 *   - builds the bar: THEORY LAB · Home · Skill tree · All lessons · Practice Lab · Desk (admin only) · search · theme;
 *   - searches every lesson by title and section with "/" (the index is read from hub.html, which the server has
 *     already filtered for this reader, so nobody can find a lesson they are not allowed to open);
 *   - exposes window.TLTopbar = { base, lessons(), isDesk } for the start page and later pages.
 *
 * Desk tab: shown only when the server left desk material in this page (window.TL_DESK set inside DESK markers,
 * or a <!-- DESK:START --> comment that survived server.js's strip). A shared reader's page never has either.
 */
(function () {
  'use strict';
  if (window.TLTopbar) return;
  var me = document.currentScript;
  var src = (me && me.src) || '';
  // .../theory-lab/assets/topbar.js -> .../theory-lab/
  var base = src ? src.replace(/assets\/[^\/]*$/, '') : (/\/lessons\//.test(location.pathname) ? '../' : '');
  var TREE_HREF = 'tree.html';
  var DESK_HREF = '/desk-terminal';
  var root = document.documentElement;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  // ── Theme ────────────────────────────────────────────────────────────────────
  var THEME_RE = /^[a-z]{3,12}$/;
  function current() {
    var d = get('deskTheme');
    if (d && THEME_RE.test(d)) return d;
    return get('theoryLabTheme') === 'light' ? 'daylight' : 'default';
  }
  function apply(t) {
    if (t === 'light') t = 'daylight';
    if (t === 'default') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
    if (t === 'console' && !document.getElementById('themeFont')) {
      var l = document.createElement('link'); l.id = 'themeFont'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }
    // the pages' head script reads theoryLabTheme before anything paints: keep it matching
    put('theoryLabTheme', t === 'daylight' ? 'light' : 'dark');
    paintToggle();
  }
  var toggle = null;
  function isLight() { return root.getAttribute('data-theme') === 'daylight' || root.getAttribute('data-theme') === 'light'; }
  function paintToggle() {
    if (!toggle) return;
    var light = isLight();
    toggle.textContent = light ? '☾ Dark' : '☀ Light';
    toggle.setAttribute('aria-label', light ? 'Switch to a dark theme' : 'Switch to the light theme');
    toggle.title = 'Same themes as the desk terminal';
  }
  apply(current());
  // another tab (the terminal's theme picker, or another lesson) changed it
  window.addEventListener('storage', function (e) { if (e.key === 'deskTheme' || e.key === 'theoryLabTheme') apply(current()); });

  // ── Where am I ───────────────────────────────────────────────────────────────
  var path = location.pathname;
  var file = (path.split('/').pop() || 'index.html').toLowerCase();
  var inLessons = /\/lessons\//.test(path);
  var isDeck = !!document.getElementById('deck');
  var tab = 'home';
  if (inLessons) tab = 'all';
  else if (/^(paths|tree|capstone-[a-z-]+)\.html$/.test(file)) tab = 'tree';
  else if (file === 'hub.html') tab = 'all';
  else if (/^(practice|errors|journal|checklist|market-reading|replay)\.html$/.test(file)) tab = 'practice';
  else if (file !== 'index.html' && file !== '' && file !== 'theory-lab') tab = '';

  function hasDeskMarker() {
    if (window.TL_DESK) return true;
    try {
      var w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT, null);
      var n; while ((n = w.nextNode())) if (/^\s*DESK:START\s*$/.test(n.nodeValue)) return true;
    } catch (e) {}
    return false;
  }
  var isDesk = hasDeskMarker();

  // ── Search index: hub.html, already filtered for this reader by the server ─────
  var lessonsP = null;
  function parseHub(doc) {
    var out = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll('.tl-cat'), function (cat) {
      var h = cat.querySelector('h2'), sec = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
      Array.prototype.forEach.call(cat.querySelectorAll('a.tl-card'), function (a) {
        var href = a.getAttribute('href') || '';
        var m = href.match(/^lessons\/([a-z0-9-]+)\.html$/); if (!m || seen[m[1]]) return;
        seen[m[1]] = 1;
        var t = a.querySelector('h3'), lv = a.querySelector('.tl-diff-pill');
        out.push({ slug: m[1], title: t ? t.textContent.replace(/\s+/g, ' ').trim() : m[1], section: sec,
          level: lv ? lv.textContent.trim() : (cat.getAttribute('data-level') || ''), href: base + href,
          micro: a.getAttribute('data-micro') && a.querySelector('.tl-card-micro-badge') ? base + a.getAttribute('data-micro') : '' }); // badge only survives when decks are shown to this reader
      });
    });
    return out;
  }
  function lessons() {
    if (lessonsP) return lessonsP;
    if (file === 'hub.html' && !inLessons) { lessonsP = Promise.resolve(parseHub(document)); return lessonsP; }
    if (!window.fetch || !window.DOMParser) { lessonsP = Promise.resolve([]); return lessonsP; }
    lessonsP = fetch(base + 'hub.html', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) { return parseHub(new DOMParser().parseFromString(html, 'text/html')); })
      .catch(function () { lessonsP = null; return []; });
    return lessonsP;
  }
  var PAGES = [
    { title: 'Start page', section: 'Theory Lab', href: 'index.html' },
    { title: 'New here? How the Lab works', section: 'Theory Lab', href: 'start.html' },
    { title: 'Skill tree: follow a route or go your own way', section: 'Skill tree', href: 'tree.html' },
    { title: 'Route deliverables & capstones (learning paths)', section: 'Skill tree', href: 'paths.html' },
    { title: 'Practice: the daily drill', section: 'Practice Lab', href: 'practice.html' },
    { title: 'Spot the error', section: 'Practice Lab', href: 'errors.html' },
    { title: 'Trade journal', section: 'Practice Lab', href: 'journal.html' },
    { title: 'Pre-trade checklist', section: 'Practice Lab', href: 'checklist.html' },
    { title: 'Notation glossary', section: 'Explore', href: 'glossary.html' },
    { title: 'Stories: the episodes behind the theory', section: 'Explore', href: 'stories.html' },
    { title: 'Watch it: every animated whiteboard', section: 'Explore', href: 'watch.html' }
  ];
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&amp;/g, '&'); }
  function score(item, words) {
    var t = norm(item.title), s = norm(item.section || ''), all = t + ' ' + s, sc = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], at = t.indexOf(w);
      if (at < 0 && all.indexOf(w) < 0) return -1;
      if (at === 0) sc += 6; else if (at > 0 && /[^a-z0-9]/.test(t.charAt(at - 1))) sc += 4; else if (at > 0) sc += 2; else sc += 1;
    }
    return sc;
  }

  // ── The bar ──────────────────────────────────────────────────────────────────
  function build() {
    if (document.querySelector('.tl-topbar')) return;
    var bar = el('header', 'tl-topbar'); bar.setAttribute('role', 'banner');
    var tabs = [['home', 'Home', 'index.html'], ['tree', 'Skill tree', TREE_HREF], ['all', 'All lessons', 'hub.html'], ['practice', 'Practice Lab', 'practice.html']];
    var h = '<div class="tl-topbar-in"><a class="tl-brand" href="' + base + 'index.html" aria-label="Theory Lab home"><i></i><span>THEORY <b>LAB</b></span></a>' +
      '<nav class="tl-tabs" aria-label="Theory Lab">';
    tabs.forEach(function (t) {
      h += '<a class="tl-tab' + (t[0] === tab ? ' on" aria-current="page' : '') + '" href="' + base + t[2] + '">' + t[1] + '</a>';
    });
    if (isDesk) h += '<a class="tl-tab adm" href="' + DESK_HREF + '" title="The desk terminal (admin only)">Desk</a>';
    h += '</nav><div class="tl-topbar-right"><div class="tl-search" role="search">' +
      '<input type="search" placeholder="Search lessons…" aria-label="Search lessons (press / to focus)" autocomplete="off" spellcheck="false" aria-controls="tl-search-res" aria-expanded="false">' +
      '<kbd aria-hidden="true">/</kbd><div class="tl-search-res" id="tl-search-res" role="listbox" hidden></div></div></div></div>';
    bar.innerHTML = h;
    var right = bar.querySelector('.tl-topbar-right');

    // the server's sign-out link (start page crumb) moves into the bar
    var out = document.querySelector('.tl-crumb a[href^="/logout"]');
    if (out) { var o = el('a', 'tl-topbar-out', 'Log out'); o.href = out.getAttribute('href'); right.appendChild(o); }

    // theme switch: vark.js no longer makes its own
    var old = document.querySelector('body > .tl-theme-toggle'); if (old) old.remove();
    toggle = el('button', 'tl-theme-toggle'); toggle.type = 'button';
    toggle.addEventListener('click', function () {
      var t;
      if (isLight()) { t = get('theoryLabDarkTheme') || 'default'; if (!THEME_RE.test(t) || t === 'daylight') t = 'default'; }
      else { var cur = root.getAttribute('data-theme') || 'default'; put('theoryLabDarkTheme', cur); t = 'daylight'; }
      put('deskTheme', t); apply(t);
    });
    right.appendChild(toggle); paintToggle();

    var deck = document.getElementById('deck');
    if (deck) deck.insertBefore(bar, deck.firstChild); else document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('tl-has-topbar');
    if (tab === 'home' && file !== 'start.html') document.body.classList.add('tl-home-page');
    if (!inLessons && (file === 'hub.html' || tab === 'home')) document.body.classList.add('tl-wide');

    // sticky offset for the hub's section bar
    function measure() { root.style.setProperty('--tl-topbar-h', (getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0) + 'px'); }
    measure();
    if (window.ResizeObserver) new ResizeObserver(measure).observe(bar); else window.addEventListener('resize', measure);

    wireSearch(bar.querySelector('.tl-search input'), bar.querySelector('.tl-search-res'));
  }

  function wireSearch(input, res) {
    var items = [], sel = -1, idx = null;
    function close() { res.hidden = true; input.setAttribute('aria-expanded', 'false'); sel = -1; }
    function paint() {
      var q = norm(input.value.trim());
      if (!q) { close(); return; }
      var words = q.split(/\s+/).filter(Boolean);
      var pool = (idx || []).concat(PAGES.map(function (p) { return { title: p.title, section: p.section, href: base + p.href, page: 1 }; }));
      items = pool.map(function (it) { return { it: it, s: score(it, words) }; }).filter(function (x) { return x.s >= 0; })
        .sort(function (a, b) { return b.s - a.s || a.it.title.localeCompare(b.it.title); }).slice(0, 12).map(function (x) { return x.it; });
      sel = items.length ? 0 : -1;
      if (!items.length) res.innerHTML = '<div class="tl-search-empty">' + (idx ? 'No lesson matches “' + esc(input.value.trim()) + '”.' : 'Loading the lesson list…') + '</div>';
      else res.innerHTML = items.map(function (it, i) {
        return '<a role="option" href="' + esc(it.href) + '"' + (i === sel ? ' class="on" aria-selected="true"' : '') + '><b>' + esc(it.title) + '</b><span>' +
          esc([it.section, it.level].filter(Boolean).join(' · ')) + '</span></a>';
      }).join('');
      res.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function ensure() { if (!idx) lessons().then(function (l) { idx = l; if (input.value.trim()) paint(); }); }
    function move(d) {
      var links = res.querySelectorAll('a'); if (!links.length) return;
      sel = (sel + d + links.length) % links.length;
      Array.prototype.forEach.call(links, function (a, i) { a.classList.toggle('on', i === sel); a.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
      links[sel].scrollIntoView({ block: 'nearest' });
    }
    input.addEventListener('focus', function () { ensure(); if (input.value.trim()) paint(); });
    input.addEventListener('input', function () { ensure(); paint(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { var a = res.querySelectorAll('a')[sel]; if (a) { e.preventDefault(); location.href = a.href; } }
      else if (e.key === 'Escape') { input.value = ''; close(); input.blur(); }
    });
    document.addEventListener('click', function (e) { if (!input.parentNode.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      e.preventDefault(); input.focus(); input.select();
    });
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);

  window.TLTopbar = { base: base, lessons: lessons, isDesk: isDesk, treeHref: base + TREE_HREF, applyTheme: apply };
  try { document.dispatchEvent(new Event('tl-topbar-ready')); } catch (e) {}
})();
