/* Theory Lab — prerequisites: "Before this lesson" on lesson pages, and window.TLPrereq for the skill tree
 * and practice.html.
 *
 * The prerequisite map comes from each lesson's own "Prereqs:" line, resolved to slugs by
 * js/buildPracticeIndex.mjs into lesson-index.js (TL_LESSONS[slug].p = needed, .h = helpful).
 * A prerequisite counts as mastered at 70%+ on its self-test (the same bar as vark.js and practice.html).
 * Nothing is locked: an unmet prerequisite is a warning, with a one-question check you can take here.
 * The check is a real self-test question from that lesson, and your grade is saved under that lesson
 * (localStorage theoryLabQuiz), so it counts there too and in "Due for review".
 *
 * Lesson pages get this script from vark.js; tree.html and practice.html load it themselves.
 */
(function () {
  'use strict';
  var QK = 'theoryLabQuiz', PK = 'theoryLabProgress', BAR = 0.7;
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function L() { return window.TL_LESSONS || {}; }

  // state(slug) → { k: 'mastered' | 'low' | 'read' | 'started' | 'new', got, q, pct, read }
  function state(slug, quiz, prog) {
    quiz = quiz || get(QK); prog = prog || get(PK);
    var info = L()[slug] || {}, m = quiz[slug] || {}, got = 0, n = 0;
    Object.keys(m).forEach(function (i) { if (m[i]) { n++; got += Number(m[i].g) || 0; } });
    var q = info.q || n, read = Math.max(Number((prog[slug] || {}).percent) || 0, Number((prog[slug + '-micro'] || {}).percent) || 0);
    var pct = q ? got / q : 0;
    var k = n && pct >= BAR ? 'mastered' : n ? 'low' : read >= 90 ? 'read' : read > 0 ? 'started' : 'new';
    return { k: k, got: got, n: n, q: q, pct: pct, read: read };
  }
  function needs(slug) { return ((L()[slug] || {}).p || []).filter(function (s) { return L()[s]; }); }
  function helps(slug) { return ((L()[slug] || {}).h || []).filter(function (s) { return L()[s]; }); }
  function unmet(slug, quiz, prog) { quiz = quiz || get(QK); prog = prog || get(PK); return needs(slug).filter(function (s) { return state(s, quiz, prog).k !== 'mastered'; }); }
  // How many lessons list this one as needed, directly or further down the chain.
  function dependents(slug) {
    var all = L(), seen = {}, queue = [slug];
    while (queue.length) {
      var cur = queue.shift();
      Object.keys(all).forEach(function (s) { if (!seen[s] && (all[s].p || []).indexOf(cur) >= 0) { seen[s] = 1; queue.push(s); } });
    }
    return Object.keys(seen);
  }
  function label(st) {
    return st.k === 'mastered' ? '✓ mastered (' + st.got + ' / ' + st.q + ')'
      : st.k === 'low' ? 'self-test ' + st.got + ' / ' + st.q + ', below 70%'
      : st.k === 'read' ? 'read, not tested'
      : st.k === 'started' ? 'started, ' + Math.round(st.read) + '% read'
      : 'not started';
  }
  window.TLPrereq = { state: state, needs: needs, helps: helps, unmet: unmet, dependents: dependents, label: label, BAR: BAR };

  // ── Lesson page box ───────────────────────────────────────────────────────────
  var meta = document.querySelector('#page .tl-meta');
  var slug = (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  if (!meta || !/\/theory-lab\/lessons\//.test(location.pathname) || /-micro$/.test(slug)) return;

  function paint() {
    var need = needs(slug), help = helps(slug);
    if (!need.length && !help.length) return;
    var quiz = get(QK), prog = get(PK), miss = need.filter(function (s) { return state(s, quiz, prog).k !== 'mastered'; });
    var box = document.getElementById('tl-prereq') || document.createElement('div');
    box.id = 'tl-prereq';
    box.className = 'tl-prereq' + (miss.length ? '' : ' ok');
    function row(s, soft) {
      var st = state(s, quiz, prog), t = L()[s].t;
      return '<li class="tl-prereq-row is-' + st.k + '" data-slug="' + esc(s) + '"><a href="' + esc(s) + '.html">' + t + '</a>' + (soft ? ' <span class="tl-prereq-soft">helpful</span>' : '') +
        ' <span class="tl-prereq-st">' + esc(label(st)) + '</span>' +
        (st.k !== 'mastered' && !soft ? ' <button type="button" class="tl-btn tl-prereq-check" data-check="' + esc(s) + '">Quick check</button>' : '') +
        '<div class="tl-prereq-q" hidden></div></li>';
    }
    box.innerHTML = '<div class="tl-prereq-head">' + (miss.length ? '⚠ Before this lesson' : '✓ Before this lesson') + '</div>' +
      (need.length ? '<p class="tl-prereq-sub">' + (miss.length
        ? 'This lesson builds on ' + (need.length === 1 ? 'the lesson below' : 'these lessons') + '. ' + miss.length + ' of ' + need.length + ' not mastered yet (70%+ on its self-test). Take a quick check, or go back and close the gap first: an 80% grasp of the step before turns into a 60% grasp of this one.'
        : 'You have mastered everything this lesson builds on.') + '</p>' : '') +
      '<ul class="tl-prereq-list">' + need.map(function (s) { return row(s, false); }).join('') + help.map(function (s) { return row(s, true); }).join('') + '</ul>';
    if (!box.parentNode) meta.parentNode.insertBefore(box, meta.nextSibling);
  }

  function mathjax(node) {
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([node]).catch(function () {});
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-check]');
    if (b) {
      var s = b.getAttribute('data-check'), slot = b.parentNode.querySelector('.tl-prereq-q');
      if (!slot.hidden) { slot.hidden = true; return; }
      slot.hidden = false; slot.innerHTML = '<p class="tl-hint">Loading a question from that lesson…</p>';
      fetch(s + '.html', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
        var d = t && new DOMParser().parseFromString(t, 'text/html'), qs = d ? d.querySelectorAll('details.tl-quiz') : [];
        if (!qs.length) { slot.innerHTML = '<p class="tl-hint">That lesson has no self-test to draw from. Open it and skim the TL;DR.</p>'; return; }
        // Ask the first question you have not yet got right, so repeated checks move through the test.
        var mine = get(QK)[s] || {}, i = 0;
        while (i < qs.length - 1 && mine[i] && mine[i].g >= 1) i++;
        var q = qs[i], sum = q.querySelector('summary'), ans = q.querySelector('.tl-answer');
        slot.innerHTML = '<details class="tl-quiz"><summary>' + esc(sum ? sum.textContent.replace(/^\s*Q\d+\.\s*/, '').trim() : 'Question') + '</summary>' +
          '<div class="tl-answer">' + (ans ? ans.innerHTML : '') + '</div></details>' +
          '<div class="tl-btnrow"><span class="tl-hint">Answer it in your head first, then open it. How did you do?</span>' +
          '<button type="button" class="tl-btn" data-grade="1" data-s="' + esc(s) + '" data-i="' + i + '">✓ Got it</button>' +
          '<button type="button" class="tl-btn" data-grade="0.5" data-s="' + esc(s) + '" data-i="' + i + '">~ Partly</button>' +
          '<button type="button" class="tl-btn" data-grade="0" data-s="' + esc(s) + '" data-i="' + i + '">✗ Missed it</button></div>';
        mathjax(slot);
      }).catch(function () { slot.innerHTML = '<p class="tl-hint">Could not load that lesson just now.</p>'; });
      return;
    }
    var g = e.target.closest && e.target.closest('[data-grade]');
    if (g && g.closest('#tl-prereq')) {
      var all = get(QK), ps = g.getAttribute('data-s'), pi = g.getAttribute('data-i');
      all[ps] = all[ps] || {}; all[ps][pi] = { g: Number(g.getAttribute('data-grade')), a: '', at: Date.now() };
      try { localStorage.setItem(QK, JSON.stringify(all)); } catch (e2) {}
      paint();
    }
  });

  if (window.TL_LESSONS) paint();
  else {
    var sc = document.createElement('script');
    sc.src = (document.currentScript && document.currentScript.src || '../assets/prereq.js').replace(/prereq\.js(\?.*)?$/, 'lesson-index.js');
    sc.onload = paint; document.head.appendChild(sc);
  }
})();
