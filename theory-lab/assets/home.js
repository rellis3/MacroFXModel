/* Theory Lab — the start page (index.html): count tiles and the third door.
 *
 * Counts come from data, never typed in: lessons from hub.html as the server served it to this reader (via
 * TLTopbar.lessons(), so a shared reader never counts admin-only lessons), routes and the core from paths-data.js,
 * formats from the chips the server left on this page. "Done" and the Continue door read the reading progress
 * progress.js keeps (localStorage theoryLabProgress; a lesson counts as done at 90%, full lesson or its visual
 * guide, the same rule as paths.js). No progress yet: the door stays "New here? Start with Core".
 */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(id, v) { var e = $(id); if (e) e.textContent = v; }

  var P = window.TL_PATHS || null;
  var prog = get('theoryLabProgress', {});
  // one record per lesson: the better of the full lesson and its visual guide, and when it was last touched
  var rec = {};
  Object.keys(prog).forEach(function (k) {
    var slug = k.replace(/-micro$/, ''); if (!/^[a-z0-9-]+$/.test(slug)) return;
    var r = prog[k] || {}, o = rec[slug] || (rec[slug] = { slug: slug, pct: 0, at: 0 });
    o.pct = Math.max(o.pct, Number(r.percent) || 0);
    o.at = Math.max(o.at, Number(r.updatedAt) || Number(r.completedAt) || Number(r.firstVisit) || 0);
  });
  function isDone(slug) { return rec[slug] && rec[slug].pct >= 90; }

  // formats: whatever chips survived the server's strip for this reader
  var nf = document.querySelectorAll('.tl-formats .tl-chip').length;
  txt('tl-n-formats', nf);
  var words = { 2: 'two', 3: 'three', 4: 'four' };
  txt('tl-formats-note', 'every lesson, up to ' + (words[nf] || nf) + ' ways');

  if (P) {
    txt('tl-n-routes', P.paths.length);
    txt('tl-n-routes-sub', '+ ' + P.core.lessons.length + '-lesson core');
    txt('tl-n-routes-door', P.paths.length);
  }

  function run(list) {
    var bySlug = {};
    list.forEach(function (l) { bySlug[l.slug] = l; });
    if (list.length) {
      txt('tl-n-lessons', list.length);
      var lv = {}; list.forEach(function (l) { var k = (l.level || '').toLowerCase(); if (k) lv[k] = 1; });
      if (lv.beginner && lv.advanced) txt('tl-n-lessons-sub', 'beginner → advanced');
    }
    var mine = Object.keys(rec).map(function (k) { return rec[k]; })
      .filter(function (r) { return !list.length || bySlug[r.slug]; });   // only lessons this reader can open
    var done = mine.filter(function (r) { return r.pct >= 90; }).length;
    txt('tl-n-done', done);

    var tree = window.TLTopbar && window.TLTopbar.treeHref;
    if (tree && $('tl-door-tree')) $('tl-door-tree').href = tree;
    if (!mine.length) return;   // first visit: the door stays "New here? Start with Core"

    mine.sort(function (a, b) { return b.at - a.at; });
    var last = mine[0], pick = null, why = '';
    function title(slug) { return (bySlug[slug] && bySlug[slug].title) || (P && P.lessons[slug] && P.lessons[slug].t) || slug.replace(/-/g, ' '); }
    function section(slug) { return (bySlug[slug] && bySlug[slug].section) || ''; }
    function order(p) { var o = []; var own = [].concat.apply([], p.stages.map(function (s) { return s.lessons; })); (p.ownFirst ? own.concat(P.core.lessons) : P.core.lessons.concat(own)).forEach(function (l) { if (o.indexOf(l) < 0) o.push(l); }); return o; }
    if (last.pct < 90) { pick = last.slug; why = Math.round(last.pct) + '% read'; }
    else if (P) {
      var chosen = null, id = get('theoryLabPath', null);
      P.paths.forEach(function (p) { if (p.id === id) chosen = p; });
      var seq = chosen ? order(chosen) : P.core.lessons;
      for (var i = 0; i < seq.length; i++) if (!isDone(seq[i]) && (!list.length || bySlug[seq[i]])) { pick = seq[i]; break; }
      why = chosen ? 'next on ' + chosen.name : 'next in the Core';
    }
    if (!pick) return;
    var door = $('tl-door-next'); if (!door) return;
    door.href = (bySlug[pick] && bySlug[pick].href) || ('lessons/' + pick + '.html');
    txt('tl-door-next-k', 'Continue');
    txt('tl-door-next-t', title(pick));
    var r = rec[pick], m = $('tl-door-next-m');
    if (m && r && r.pct > 0 && r.pct < 90) { m.hidden = false; m.firstChild.style.width = Math.round(r.pct) + '%'; }
    $('tl-door-next-p').innerHTML = esc([section(pick), why].filter(Boolean).join(' · ')) + '. ' + done + ' lesson' + (done === 1 ? '' : 's') + ' done so far.';
    txt('tl-door-next-go', r && r.pct > 0 && r.pct < 90 ? 'Resume ▸' : 'Next lesson ▸');
  }

  function start() { window.TLTopbar.lessons().then(run, function () { run([]); }); }
  if (window.TLTopbar) start(); else document.addEventListener('tl-topbar-ready', start, { once: true });
})();
