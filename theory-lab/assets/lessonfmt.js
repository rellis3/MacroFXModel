/* Theory Lab — the lesson format switch and the tools sidebar (redesign phase 2, 2026-11-30).
 *
 * Loaded by vark.js on full lessons (theory-lab/lessons/<slug>.html, not the -micro decks). No lesson file is edited:
 *   - under the title, a switch: Read · Slides · Watch · Practice, each with a small meta line;
 *       Read      the lesson itself (read time from .tl-meta)
 *       Slides    the -micro Visual Guide, only when the page still links it (server.js strips that callout when
 *                 visual guides are hidden for this reader)
 *       Watch     the class, only when a class link survived the server's CLASS:START/END strip (admin only by
 *                 default). The link is taken from the page as it is; it is never built here.
 *       Practice  the lesson's own self-test (details.tl-quiz), scrolled to in place
 *   - the last chosen format is kept in localStorage (theoryLabFormat). A reader who prefers Slides or Watch is
 *     offered a one-tap "Open in Slides" line; nothing redirects on its own.
 *   - the scattered tools (Explain Like I'm 5, Listen, Notation Glossary, whiteboards) and the section contents are
 *     gathered into one sticky sidebar on wide screens, and a compact row under the switch on narrow ones. The
 *     buttons are moved, not copied, so tts.js and the page's ELI5 script keep working on the same elements.
 *   - the "Prefer pictures to prose? / Rather be talked through it?" callouts are hidden once the switch carries
 *     their links; their markup stays (theoryLabClassGate.test.mjs reads it).
 */
(function () {
  'use strict';
  if (window.TLFormat) return;
  var path = location.pathname;
  if (!/\/lessons\/[^\/]+$/.test(path) || /-micro(\.html?)?$/i.test(path)) return;
  var me = document.currentScript;

  var KEY = 'theoryLabFormat';
  var NAMES = { read: 'Read', slides: 'Slides', watch: 'Watch', practice: 'Practice' };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(n) { return (n && n.textContent || '').replace(/\s+/g, ' ').trim(); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function pref() {
    var p = get(KEY);
    if (p && NAMES[p]) return p;
    return get('theoryLabViewMode') === 'micro' ? 'slides' : 'read'; // the hub's older "Reading mode" switch
  }

  function cssOnce() {
    if (!me || !me.src || document.querySelector('link[data-tl-lessonfmt]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('data-tl-lessonfmt', '');
    l.href = me.src.replace(/[^\/?#]+(\?.*)?$/, 'lessonfmt.css?v=2');
    document.head.appendChild(l);
  }

  function build() {
    var page = document.getElementById('page');
    var h1 = page && page.querySelector('h1.tl-title');
    if (!h1 || page.querySelector('.tl-fmt, .tl-tools')) return;
    cssOnce();
    var slug = (path.split('/').pop() || '').replace(/\.html?$/i, '');

    // ── What this page offers ────────────────────────────────────────────────
    var meta = page.querySelector('.tl-meta');
    var mins = (txt(meta).match(/(\d+)\s*min read/i) || [])[1];
    var microA = $$('a[href]', page).filter(function (a) { return (a.getAttribute('href') || '').split(/[?#]/)[0].replace(/^.*\//, '') === slug + '-micro.html'; })[0];
    var classRe = new RegExp('(^|/)class\\.html\\?(.*&)?l=' + slug.replace(/[^a-z0-9-]/gi, '') + '(&|#|$)');
    var classA = $$('a[href]', page).filter(function (a) { return classRe.test(a.getAttribute('href') || ''); })[0];
    var quiz = $$('details.tl-quiz', page);
    var quizTarget = null;
    if (quiz.length) {
      quizTarget = quiz[0];
      for (var p = quiz[0].previousElementSibling, k = 0; p && k < 10; p = p.previousElementSibling, k++) { if (p.tagName === 'H2') { quizTarget = p; break; } if (/^(H1|H3|DETAILS)$/.test(p.tagName)) break; }
    }
    var classMin = classA ? (txt(classA.closest('.tl-callout')).match(/(\d+)\s*min/i) || [])[1] : null;

    var F = [{ id: 'read', href: '#', meta: (mins ? mins + ' min' : 'full lesson') + (mins ? ' · full lesson' : '') }];
    if (microA) F.push({ id: 'slides', href: microA.getAttribute('href'), meta: 'visual guide · slides' });
    if (classA) F.push({ id: 'watch', href: classA.getAttribute('href'), meta: 'class' + (classMin ? ' · ' + classMin + ' min' : '') });
    if (quizTarget) F.push({ id: 'practice', href: '#' + (quizTarget.id || (document.getElementById('practice') ? ensureId(quizTarget, 'self-test') : (quizTarget.id = 'practice'))), meta: quiz.length + ' question' + (quiz.length === 1 ? '' : 's') });
    var have = {}; F.forEach(function (f) { have[f.id] = f; });

    var chosen = pref(); if (!have[chosen]) chosen = 'read';
    var anchor = meta || page.querySelector('.tl-dek') || h1;

    // ── The switch ───────────────────────────────────────────────────────────
    var sw = null, note = null, jumpSeq = 0;
    if (F.length > 1) {
      sw = el('nav', 'tl-fmt'); sw.setAttribute('aria-label', 'Ways to learn this lesson');
      sw.style.setProperty('--n', F.length);
      sw.innerHTML = F.map(function (f) {
        return '<a class="tl-fmt-btn" data-f="' + f.id + '" href="' + esc(f.href) + '"' + (f.id === 'read' ? ' aria-current="page"' : '') + '>' +
          '<b>' + NAMES[f.id] + (f.id === 'read' ? '<i class="tl-fmt-here">here</i>' : '') + '</b><span>' + esc(f.meta) + '</span></a>';
      }).join('');
      anchor.parentNode.insertBefore(sw, anchor.nextSibling);
      note = el('div', 'tl-fmt-pref'); note.hidden = true; note.setAttribute('role', 'status');
      sw.parentNode.insertBefore(note, sw.nextSibling);
      sw.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('.tl-fmt-btn'); if (!a) return;
        var f = a.getAttribute('data-f');
        put(KEY, f); mark(f);
        if (f === 'read') { e.preventDefault(); toTop(); }
        else if (f === 'practice') { e.preventDefault(); note.hidden = true; jump(quizTarget); }
        // slides / watch: a plain link, so a new tab or a middle click behaves normally
      });
      mark(chosen);
      if (location.hash !== '#practice') offer(chosen); // arriving from a deck's or a class's Practice: already there
      // the two callouts now live in the switch: hide them, keep their markup
      [microA, classA].forEach(function (a) { var c = a && a.closest('.tl-callout'); if (c) c.classList.add('tl-fmt-moved'); });
    }

    function mark(f) {
      if (!sw) return;
      $$('.tl-fmt-btn', sw).forEach(function (b) { var on = b.getAttribute('data-f') === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function offer(f) {
      if (!note || f === 'read' || !have[f]) return;
      var go = f === 'practice' ? 'Jump to the ' + have[f].meta + ' →' : 'Open in ' + NAMES[f] + ' →';
      note.innerHTML = '<span>You usually learn with <b>' + NAMES[f] + '</b>.</span> <a class="tl-fmt-go" href="' + esc(have[f].href) + '">' + go + '</a>' +
        ' <button type="button" class="tl-fmt-stay">Read here instead</button>';
      note.hidden = false;
      note.querySelector('.tl-fmt-go').addEventListener('click', function (e) { if (f === 'practice') { e.preventDefault(); note.hidden = true; jump(quizTarget); } });
      note.querySelector('.tl-fmt-stay').addEventListener('click', function () { put(KEY, 'read'); mark('read'); note.hidden = true; });
    }
    // Read always works: back to the top of the lesson, the "You usually learn with…" offer gone
    function toTop() {
      jumpSeq++; // cancels a jump still re-aiming at the self-test
      if (note) note.hidden = true;
      try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      window.scrollTo(0, 0);
    }
    function jump(t) {
      if (!t) return;
      var d = t.tagName === 'DETAILS' ? t : null; if (d) d.open = true;
      // instant, then re-aimed: whiteboards, charts and MathJax still change the page height as they render, which
      // throws a smooth scroll off by screens on a long lesson
      var my = ++jumpSeq;
      function go() { if (my === jumpSeq) t.scrollIntoView({ block: 'start' }); }
      go(); setTimeout(go, 250); setTimeout(go, 900);
      if (t.id) try { history.replaceState(null, '', '#' + t.id); } catch (e) {}
    }

    // ── The tools ────────────────────────────────────────────────────────────
    var tools = el('aside', 'tl-tools'); tools.setAttribute('aria-label', 'Lesson tools');
    var row = el('div', 'tl-tools-row');
    tools.appendChild(el('div', 'tl-tools-lbl', 'Tools'));
    tools.appendChild(row);
    var eli = document.getElementById('eli5-toggle'), tts = document.getElementById('tts-toggle');
    if (eli && page.contains(eli)) row.appendChild(eli);
    if (tts && page.contains(tts)) row.appendChild(tts);
    var gl = page.querySelector('.tl-glosslink a[href]');
    if (gl) {
      var g = el('a', 'tl-tool', '<span aria-hidden="true">🔎</span> Notation Glossary'); g.href = gl.getAttribute('href');
      g.title = txt(gl.parentNode).replace(/^🔎\s*/, ''); row.appendChild(g);
      gl.parentNode.classList.add('tl-fmt-moved');
    }
    var wbs = $$('.wb[id]', page);
    wbs.forEach(function (w, i) {
      var t = w.getAttribute('data-title') || 'Whiteboard';
      var a = el('a', 'tl-tool', '<span aria-hidden="true">✏️</span> ' + (wbs.length > 1 ? 'Whiteboard ' + (i + 1) : 'Whiteboard'));
      a.href = '#' + w.id; a.title = t;
      a.addEventListener('click', function (e) { e.preventDefault(); jump(w); });
      row.appendChild(a);
    });

    // section contents, from the lesson's h2s
    var hs = $$('h2', page).filter(function (h) { return !h.closest('.tl-tools, .tl-quiz, .wb, .tl-listen, .tl-eli5, .tl-tts-bar'); });
    var toc = null, links = [];
    if (hs.length > 1) {
      toc = el('details', 'tl-tools-toc');
      var ol = el('ol');
      hs.forEach(function (h) {
        var target = h.parentNode.tagName === 'SUMMARY' ? h.parentNode.parentNode : h;
        var id = ensureId(target, txt(h));
        var li = el('li'), a = el('a', null, esc(txt(h))); a.href = '#' + id;
        a.addEventListener('click', function (e) { e.preventDefault(); if (target.tagName === 'DETAILS') target.open = true; jump(target); if (!wide.matches) toc.open = false; });
        li.appendChild(a); ol.appendChild(li); links.push({ a: a, t: target });
      });
      toc.innerHTML = '<summary>On this page <span>' + hs.length + '</span></summary>';
      toc.appendChild(ol);
      tools.appendChild(toc);
    }
    if (!row.children.length && !toc) return;
    var after = note || sw || anchor;
    after.parentNode.insertBefore(tools, after.nextSibling);
    document.body.classList.add('tl-has-tools');

    var wide = matchMedia('(min-width: 1200px)');
    function fit() { if (toc) toc.open = wide.matches; }
    fit();
    if (wide.addEventListener) wide.addEventListener('change', fit); else if (wide.addListener) wide.addListener(fit);

    // which section is on screen
    if (links.length && window.IntersectionObserver) {
      var cur = null;
      var io = new IntersectionObserver(function () {
        var y = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tl-topbar-h')) || 0) + 90, best = null;
        links.forEach(function (l) { if (l.t.getBoundingClientRect().top <= y) best = l; });
        if (best !== cur) { if (cur) cur.a.classList.remove('on'); if (best) best.a.classList.add('on'); cur = best; }
      }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
      links.forEach(function (l) { io.observe(l.t); });
    }

    window.TLFormat.formats = F.map(function (f) { return f.id; });
    // links from the skill tree land on lessons/<slug>.html#practice; the id only exists once this has run
    if (location.hash === '#practice' && quizTarget) jump(quizTarget);
  }

  var used = {};
  function ensureId(n, label) {
    if (n.id) return n.id;
    var base = 'sec-' + (String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'part'), id = base, i = 2;
    while (document.getElementById(id) || used[id]) id = base + '-' + i++;
    used[id] = 1; n.id = id; return id;
  }

  window.TLFormat = { key: KEY, pref: pref, formats: [] };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
