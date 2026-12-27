/* Theory Lab learning paths.
 *
 * Data: window.TL_PATHS (assets/paths-data.js). Reading progress comes from the same
 * localStorage key progress.js writes (theoryLabProgress[slug].percent); a lesson counts
 * as done when its full lesson OR its visual guide reached 90%. The chosen path and the
 * capstone checklist are per-browser conveniences in localStorage; everything renders
 * fine without storage.
 *
 * - On a lesson (full or visual guide): an "On your path" bar with stage, progress and
 *   previous/next within the path, inserted before the footer nav (or on the last slide).
 * The paths page itself moved into the skill tree on 2026-11-30: tree.html / assets/tree.js hold the route
 * picker, the stages, each capstone (steps, ticks, workbench, cheat sheet, Anki export) and device sync, and
 * paths.html only forwards there, keeping its hash.
 */
(function () {
  var D = window.TL_PATHS; if (!D) return;
  var K_PROG = 'theoryLabProgress', K_PATH = 'theoryLabPath';
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var prog = get(K_PROG, {});
  function pct(slug) { var a = prog[slug] || {}, b = prog[slug + '-micro'] || {}; return Math.max(+a.percent || 0, +b.percent || 0); }
  function done(slug) { return pct(slug) >= 90; }
  function path(id) { for (var i = 0; i < D.paths.length; i++) if (D.paths[i].id === id) return D.paths[i]; return null; }
  // A path's full reading order: the shared core first, then its own stages.
  function stages(p) { var core = [{ name: 'Core (shared by every path)', lessons: D.core.lessons }]; return p.ownFirst ? p.stages.concat(core) : core.concat(p.stages); }
  function order(p) { var o = []; stages(p).forEach(function (s) { s.lessons.forEach(function (l) { if (D.lessons[l] && o.indexOf(l) < 0) o.push(l); }); }); return o; }
  function onPath(p, slug) { return order(p).indexOf(slug) >= 0; }
  function stats(p) { var o = order(p), n = 0; o.forEach(function (l) { if (done(l)) n++; }); return { done: n, total: o.length }; }
  var base = /\/lessons\//.test(location.pathname) ? '' : 'lessons/';
  var home = /\/lessons\//.test(location.pathname) ? '../tree.html' : 'tree.html';

  // ── Lesson pages ──────────────────────────────────────────────────────────
  var slug = (location.pathname.split('/').pop() || '').replace(/\.html?$/, '').replace(/-micro$/, '');
  if (D.lessons[slug]) {
    var chosen = path(get(K_PATH, null));
    var member = D.paths.filter(function (p) { return onPath(p, slug); });
    var box = document.createElement('div'); box.className = 'tl-pathbar';
    var h = '';
    if (chosen && onPath(chosen, slug)) {
      var o = order(chosen), i = o.indexOf(slug), st = stats(chosen), sg = stages(chosen), si = 0;
      sg.forEach(function (s, k) { if (s.lessons.indexOf(slug) >= 0 && !si) si = k + 1; });
      h += '<div class="tl-pathbar-k">On your path · ' + esc(chosen.icon + ' ' + chosen.name) + '</div>' +
        '<div class="tl-pathbar-stage">Stage ' + si + ' of ' + sg.length + ': ' + esc(sg[si - 1].name) + ' · ' + st.done + ' of ' + st.total + ' lessons done</div>' +
        '<div class="tl-pathbar-meter"><i style="width:' + Math.round(100 * st.done / st.total) + '%"></i></div><div class="tl-pathbar-nav">' +
        (i > 0 ? '<a href="' + base + o[i - 1] + '.html">← ' + esc(D.lessons[o[i - 1]].t) + '</a>' : '<span></span>') +
        (i < o.length - 1 ? '<a href="' + base + o[i + 1] + '.html">' + esc(D.lessons[o[i + 1]].t) + ' →</a>'
          : '<a href="' + home + '#' + chosen.id + '/capstone">Your capstone: ' + esc(chosen.deliverable.title) + ' →</a>') + '</div>';
      var others = member.filter(function (p) { return p !== chosen; });
      if (others.length) h += '<div class="tl-pathbar-also">Also on: ' + others.map(function (p) { return esc(p.icon + ' ' + p.name); }).join(' · ') + '</div>';
    } else if (member.length) {
      h += '<div class="tl-pathbar-k">Learning paths</div><div class="tl-pathbar-stage">' +
        (D.core.lessons.indexOf(slug) >= 0 ? 'Part of the core every path shares.' : 'This lesson is on: ' + member.map(function (p) { return esc(p.icon + ' ' + p.name); }).join(' · ')) +
        '</div><div class="tl-pathbar-nav"><span></span><a href="' + home + '">' + (chosen ? 'Your path doesn\'t include this one. See every route on the skill tree →' : 'Choose a route on the skill tree, with a finish line →') + '</a></div>';
    } else return;
    box.innerHTML = h;
    var nav = document.querySelector('.tl-footer-nav');
    var slides = document.querySelectorAll('.sl-slide');
    if (nav) nav.parentNode.insertBefore(box, nav);
    else if (slides.length) { box.classList.add('in-deck'); slides[slides.length - 1].appendChild(box); }
    else document.body.appendChild(box);
    return;
  }
})();
