/* Theory Lab — Read · Slides · Watch · Practice on a slide deck and on the class page (redesign phase 2, 2026-11-30).
 *
 * A lesson page has its own switch (assets/lessonfmt.js). This is the same choice from the other two formats, so a
 * reader can always get back: loaded by topbar.js on lessons/<slug>-micro.html (Slides) and class.html?l=<slug> (Watch).
 *   Read      lessons/<slug>.html
 *   Slides    lessons/<slug>-micro.html   on class.html only when the all-lessons list the server filtered for this
 *                                         reader still carries the card's visual-guide badge (TLTopbar.lessons().micro)
 *   Watch     class.html?l=<slug>         on a deck only when class/<slug>.json answers: server.js 404s every
 *                                         class/* path for a reader who may not see classes, and a lesson with no
 *                                         class has no file. Nothing is shown until that check passes.
 *   Practice  lessons/<slug>.html#practice (lessonfmt.js scrolls to the self-test)
 * A pick is remembered in localStorage theoryLabFormat, the key the lesson page's switch uses.
 */
(function () {
  'use strict';
  if (window.TLFmtStrip) return;
  var me = document.currentScript;
  var src = (me && me.src) || '';
  var base = src ? src.replace(/assets\/[^\/]*$/, '') : (/\/lessons\//.test(location.pathname) ? '../' : '');
  var KEY = 'theoryLabFormat';
  var NAMES = { read: 'Read', slides: 'Slides', watch: 'Watch', practice: 'Practice' };
  var ORDER = ['read', 'slides', 'watch', 'practice'];
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var file = (location.pathname.split('/').pop() || '').toLowerCase();
  var deck = document.getElementById('deck');
  var here, slug;
  if (deck && /-micro(\.html?)?$/.test(file)) { here = 'slides'; slug = file.replace(/\.html?$/, '').replace(/-micro$/, ''); }
  else if (file === 'class.html') { here = 'watch'; slug = (new URLSearchParams(location.search).get('l') || '').replace(/[^a-z0-9-]/g, ''); }
  if (!here || !slug || !/^[a-z0-9-]+$/.test(slug)) return;
  window.TLFmtStrip = { slug: slug, here: here };

  var HREF = {
    read: base + 'lessons/' + slug + '.html',
    slides: base + 'lessons/' + slug + '-micro.html',
    watch: base + 'class.html?l=' + slug,
    practice: base + 'lessons/' + slug + '.html#practice'
  };

  if (src && !document.querySelector('link[data-tl-fmtstrip]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('data-tl-fmtstrip', '');
    l.href = src.replace(/[^\/?#]+(\?.*)?$/, 'fmtstrip.css?v=1');
    document.head.appendChild(l);
  }

  function build() {
    if (document.querySelector('.tl-fmtstrip')) return;
    var nav = document.createElement('nav'); nav.className = 'tl-fmtstrip'; nav.setAttribute('aria-label', 'Ways to learn this lesson');
    var h = '<span class="tl-fmtstrip-lbl" aria-hidden="true">Format</span><span class="tl-fmtstrip-seg">';
    ORDER.forEach(function (f) {
      var on = f === here;
      // the format nobody has confirmed for this reader yet starts hidden (and is never shown if the check fails)
      var hide = !on && (f === 'slides' || f === 'watch');
      h += '<a class="tl-fmtstrip-btn' + (on ? ' on' : '') + '" data-f="' + f + '" href="' + HREF[f] + '"' +
        (on ? ' aria-current="page"' : '') + (hide ? ' hidden' : '') + '>' + NAMES[f] + '</a>';
    });
    nav.innerHTML = h + '</span>';
    nav.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.tl-fmtstrip-btn'); if (!a) return;
      var f = a.getAttribute('data-f');
      put(KEY, f);
      if (f === here) e.preventDefault();
    });

    if (here === 'slides') {
      var top = deck.querySelector('.sl-topbar');
      if (top) top.parentNode.insertBefore(nav, top.nextSibling); else deck.insertBefore(nav, deck.firstChild);
    } else {
      var page = document.getElementById('cl-page') || document.body;
      var crumb = page.querySelector('.cl-crumb');
      if (crumb) crumb.parentNode.insertBefore(nav, crumb.nextSibling); else page.insertBefore(nav, page.firstChild);
    }
    document.body.classList.add('tl-has-fmtstrip');

    function reveal(f) { var a = nav.querySelector('[data-f="' + f + '"]'); if (a) a.hidden = false; }
    if (here === 'slides') {
      // Watch: only when the class file answers for this reader (404 when classes are hidden or it does not exist)
      if (window.fetch) fetch(base + 'class/' + slug + '.json', { method: 'HEAD', credentials: 'same-origin', cache: 'no-cache' })
        .then(function (r) { if (r.ok && !/text\/html/i.test(r.headers.get('content-type') || '')) reveal('watch'); })
        .catch(function () {});
    } else {
      // Slides: only when the server left the deck's badge on this reader's all-lessons list
      var tries = 0;
      (function check() {
        if (window.TLTopbar && window.TLTopbar.lessons) {
          window.TLTopbar.lessons().then(function (list) {
            for (var i = 0; i < (list || []).length; i++) if (list[i].slug === slug && list[i].micro) { reveal('slides'); return; }
          });
        } else if (tries++ < 40) setTimeout(check, 50);
      })();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
