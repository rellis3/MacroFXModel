/* Theory Lab — the one top bar on every page (redesign phase 1, 2026-11-30).
 *
 * Loaded by vark.js (which every lesson, deck and lab page already loads) and directly by class.html. It:
 *   - applies the Desk Terminal's theme (localStorage deskTheme, js/terminal/themes.js) and keeps the Lab's old
 *     light switch (localStorage theoryLabTheme) in step: light = the terminal's daylight theme;
 *   - builds the bar: THEORY LAB · Home · Skill tree · All lessons · Practice Lab · Glossary · Desk (admin only) · search · theme;
 *   - the theme picker is the terminal's (js/terminal/themePicker.js): every theme with its swatch, from the generated list
 *     assets/terminal-themes.js (scripts/build_theme_css.mjs), saved under the same key, so a pick carries both ways;
 *   - on a slide deck and on class.html it loads assets/fmtstrip.js, the Read · Slides · Watch · Practice strip;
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
  // The list (ids, names, notes, swatches, the console font) is generated from js/terminal/themes.js into
  // assets/terminal-themes.js and loaded here; until it arrives a saved pick still applies.
  var THEME_KEY = 'deskTheme';
  var THEME_RE = /^[a-z]{3,12}$/;
  var CONSOLE_FONT = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap';
  var FALLBACK = [{ id: 'default', label: 'Deep navy' }, { id: 'daylight', label: 'Daylight' }];
  function themes() { return (window.TL_THEMES && window.TL_THEMES.length) ? window.TL_THEMES : FALLBACK; }
  function themeById(id) { var l = themes(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function valid(t) { return THEME_RE.test(t || '') && (!window.TL_THEMES || !!themeById(t)); }
  function current() {
    var d = get(THEME_KEY);
    if (d && valid(d)) return d;
    return get('theoryLabTheme') === 'light' ? 'daylight' : 'default';
  }
  function apply(t) {
    if (t === 'light') t = 'daylight';
    if (!valid(t)) t = 'default';
    if (t === 'default') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
    var th = themeById(t), font = (th && th.fontHref) || (t === 'console' ? CONSOLE_FONT : '');
    if (font && !document.getElementById('themeFont')) {
      var l = document.createElement('link'); l.id = 'themeFont'; l.rel = 'stylesheet'; l.href = font;
      document.head.appendChild(l);
    }
    // the pages' head script reads theoryLabTheme before anything paints: keep it matching
    put('theoryLabTheme', t === 'daylight' ? 'light' : 'dark');
    paintPicker();
    try { window.dispatchEvent(new CustomEvent('themechange', { detail: { id: t } })); } catch (e) {}
    return t;
  }
  // a pick from the menu: the same key the terminal's picker writes
  function pick(t) { t = apply(t); put(THEME_KEY, t); return t; }
  var picker = null; // { btn, name, pop }
  function curId() { var a = root.getAttribute('data-theme'); return a === 'light' ? 'daylight' : (a || 'default'); }
  function paintPicker() {
    if (!picker) return;
    var id = curId(), th = themeById(id), label = th ? th.label : id;
    picker.name.textContent = label;
    picker.btn.setAttribute('aria-label', 'Colour theme: ' + label + '. The same themes as the desk terminal.');
    Array.prototype.forEach.call(picker.pop.querySelectorAll('.tl-topt'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-theme-id') === id)); });
  }
  apply(current());
  // ── Text size: A− / A+ in the bar. Lesson CSS is in px, so the page column (#page) is zoomed rather than the root font.
  //    Saved per device under theoryLabTextSize; the bar itself and slide decks keep their size.
  var SIZE_KEY = 'theoryLabTextSize';
  var SIZES = [0.85, 0.92, 1, 1.1, 1.2, 1.32, 1.45];
  var sizeUi = null; // { dn, up, n }
  function sizeIdx() { var i = SIZES.indexOf(parseFloat(get(SIZE_KEY))); return i < 0 ? 2 : i; }
  function applySize(i) {
    i = Math.max(0, Math.min(SIZES.length - 1, i));
    var z = SIZES[i];
    root.style.setProperty('--tl-zoom', String(z));
    root.classList.toggle('tl-zoomed', z !== 1);
    if (sizeUi) {
      sizeUi.n.textContent = Math.round(z * 100) + '%';
      sizeUi.n.setAttribute('aria-label', 'Text size ' + Math.round(z * 100) + '%. Press to reset to 100%.');
      sizeUi.dn.disabled = i === 0; sizeUi.up.disabled = i === SIZES.length - 1;
    }
    return i;
  }
  function setSize(i) { i = applySize(i); put(SIZE_KEY, String(SIZES[i])); }
  (function sizeStyle() {
    if (document.getElementById('tl-size-css')) return;
    var st = document.createElement('style'); st.id = 'tl-size-css';
    st.textContent = 'html.tl-zoomed #page{zoom:var(--tl-zoom,1)}' +
      // the wide-screen tools sidebar is fixed to the window (assets/lessonfmt.css): keep it at its own size and place
      '@media (min-width:1200px){html.tl-zoomed #page .tl-tools{zoom:calc(1 / var(--tl-zoom,1))}html.tl-zoomed body.tl-has-tools #page{max-width:calc(1140px / var(--tl-zoom,1));padding-right:calc(280px / var(--tl-zoom,1))}}' +
      // bigger text on a phone: a formula too long for the line scrolls inside itself instead of pushing the page sideways
      'html.tl-zoomed #page mjx-container{max-width:100%;overflow-x:auto;overflow-y:hidden}html.tl-zoomed #page mjx-container:not([display]){display:inline-block;vertical-align:middle}html.tl-zoomed #page :where(div,section,li,p,figure,td,span,a){min-width:0}html.tl-zoomed #page{overflow-wrap:break-word}html.tl-zoomed #page :where(code,a){overflow-wrap:anywhere}' +
      '.tl-fs{display:inline-flex;align-items:stretch;flex:none;border:1px solid var(--line2);border-radius:8px;overflow:hidden}' +
      '.tl-fs button{background:transparent;border:0;color:var(--tx2);font:600 11px/1 var(--mono);letter-spacing:.02em;min-height:32px;padding:0 9px;cursor:pointer}' +
      '.tl-fs button+button{border-left:1px solid var(--line2)}' +
      '.tl-fs button:hover:not(:disabled){color:var(--pur2);background:var(--purbg)}' +
      '.tl-fs button:disabled{opacity:.4;cursor:default}' +
      '.tl-fs .tl-fs-n{min-width:46px;color:var(--tx3);font-weight:500}' +
      '@media (max-width:480px){.tl-fs .tl-fs-n{display:none}.tl-fs button{padding:0 8px}}' +
      '@media print{html.tl-zoomed #page{zoom:1}}';
    (document.head || root).appendChild(st);
  })();
  applySize(sizeIdx());
  window.addEventListener('storage', function (e) { if (e.key === SIZE_KEY) applySize(sizeIdx()); });
  function buildSize() {
    var g = el('div', 'tl-fs'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Text size');
    var dn = el('button', 'tl-fs-dn', 'A−'), n = el('button', 'tl-fs-n'), up = el('button', 'tl-fs-up', 'A+');
    dn.type = n.type = up.type = 'button';
    dn.title = 'Smaller text'; dn.setAttribute('aria-label', 'Smaller text');
    up.title = 'Bigger text'; up.setAttribute('aria-label', 'Bigger text');
    n.title = 'Reset text size';
    g.appendChild(dn); g.appendChild(n); g.appendChild(up);
    sizeUi = { dn: dn, up: up, n: n };
    dn.addEventListener('click', function () { setSize(sizeIdx() - 1); });
    up.addEventListener('click', function () { setSize(sizeIdx() + 1); });
    n.addEventListener('click', function () { setSize(2); });
    applySize(sizeIdx());
    return g;
  }
  (function loadThemeList() {
    if (window.TL_THEMES) return;
    var s = document.createElement('script'); s.src = base + 'assets/terminal-themes.js?v=1'; s.async = true;
    s.onload = function () { if (picker) fillPicker(); apply(current()); };
    (document.head || root).appendChild(s);
  })();
  // another tab (the terminal's theme picker, or another lesson) changed it
  window.addEventListener('storage', function (e) { if (e.key === THEME_KEY || e.key === 'theoryLabTheme') apply(current()); });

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
  else if (file === 'glossary.html') tab = 'glossary';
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
    { title: 'Route deliverables & capstones (learning paths)', section: 'Skill tree', href: 'tree.html#capstone' },
    { title: 'Sync progress across devices', section: 'Skill tree', href: 'tree.html#sync' },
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
    var tabs = [['home', 'Home', 'index.html'], ['tree', 'Skill tree', TREE_HREF], ['all', 'All lessons', 'hub.html'], ['practice', 'Practice Lab', 'practice.html'], ['glossary', 'Glossary', 'glossary.html']];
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

    // theme picker (it replaces the old ☀ Light switch; vark.js no longer makes one either)
    var old = document.querySelector('body > .tl-theme-toggle'); if (old) old.remove();
    if (document.getElementById('page')) right.appendChild(buildSize());   // pages with a reading column (not slide decks)
    right.appendChild(buildPicker());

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
    // on a phone the tabs scroll inside the bar: keep the current one in view
    var on = bar.querySelector('.tl-tab.on'), nav = bar.querySelector('.tl-tabs');
    if (on && nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2);
  }

  // ── Theme picker: the desk terminal's (js/terminal/themePicker.js), keyboard and all ──
  var PALETTE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/></svg>';
  function fillPicker() {
    var pop = picker.pop;
    pop.innerHTML = '<div class="tl-tph">Colour theme · same as the desk</div>';
    themes().forEach(function (t) {
      var b = el('button', 'tl-topt'); b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('data-theme-id', t.id);
      var sw = el('span', 'sw'); sw.setAttribute('aria-hidden', 'true');
      (t.swatch || []).forEach(function (c) { var i = document.createElement('i'); i.style.background = c; sw.appendChild(i); });
      var tx = el('span', 'tx', '<span class="tn"></span><span class="tt"></span>');
      tx.firstChild.textContent = t.label; tx.lastChild.textContent = t.note || '';
      b.appendChild(sw); b.appendChild(tx); pop.appendChild(b);
    });
    paintPicker();
  }
  function buildPicker() {
    var wrap = el('div', 'tl-themewrap');
    var btn = el('button', 'tl-themebtn', PALETTE + '<span class="tl-themename"></span>');
    btn.type = 'button'; btn.title = 'Change the colour theme (the same themes as the desk terminal)';
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'tl-themepop');
    var pop = el('div', 'tl-tpop'); pop.id = 'tl-themepop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', 'Colour theme'); pop.hidden = true;
    wrap.appendChild(btn); wrap.appendChild(pop);
    picker = { btn: btn, name: btn.querySelector('.tl-themename'), pop: pop };
    fillPicker();
    function items() { return Array.prototype.slice.call(pop.querySelectorAll('.tl-topt')); }
    function open() {
      pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
      var l = items(), c = l.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; })[0] || l[0]; if (c) c.focus();
    }
    function close(focusBtn) { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus(); }
    btn.addEventListener('click', function () { if (pop.hidden) open(); else close(false); });
    btn.addEventListener('keydown', function (e) { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pop.hidden) { e.preventDefault(); open(); } });
    pop.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.tl-topt'); if (b) { pick(b.getAttribute('data-theme-id')); close(true); } });
    pop.addEventListener('keydown', function (e) {
      var l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); l[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); l[l.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) close(true); });
    document.addEventListener('click', function (e) { if (!pop.hidden && !wrap.contains(e.target)) close(false); });
    return wrap;
  }

  // ── Read · Slides · Watch · Practice on a slide deck and on the class page (assets/fmtstrip.js) ──
  function loadStrip() {
    var cls = file === 'class.html' && /[?&]l=[a-z0-9-]/.test(location.search) && !/[?&]video=1/.test(location.search);
    if (!(isDeck && inLessons) && !cls) return;
    if (window.TLFmtStrip || document.querySelector('script[src*="assets/fmtstrip.js"]')) return;
    var s = document.createElement('script'); s.src = base + 'assets/fmtstrip.js?v=1'; s.async = true;
    document.head.appendChild(s);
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
  loadStrip();

  window.TLTopbar = { base: base, lessons: lessons, isDesk: isDesk, treeHref: base + TREE_HREF, applyTheme: pick, themes: themes };
  try { document.dispatchEvent(new Event('tl-topbar-ready')); } catch (e) {}
})();
