/* Theory Lab — Class player (class.html).
 *
 * A teacher talks a lesson through while the whiteboard (assets/whiteboard.js) draws in step with the voice.
 *
 * A class is theory-lab/class/<slug>.json:
 *   { "slug", "title", "lesson": "lessons/<slug>.html", "minutes",
 *     "scenes": [ { "title", "w": 800, "h": 450, "steps": [ { "say": "subtitle text", "speak": "optional TTS text", "do": [whiteboard ops] } ] } ] }
 * The narration (education/tools/build_class.py, local Kokoro voice, free) is class/audio/<slug>.m4a with
 * class/<slug>.timing.json: per step its start / end and per sentence its start / end / text. The board and the subtitles
 * follow the audio clock, so pausing, seeking and speed all stay in sync. With no audio (or a script edited since it
 * was rendered) the browser's own voice reads it instead, step by step.
 *
 * A scene with "motion": "<name>" shows a moving picture (assets/motion.js) in place of its whiteboard while the recorded
 * narration is used; its whiteboard ops stay as the fallback.
 *
 * ?video=1 is the recording layout (education/tools/render_class.py): no controls, a 1280x720 frame, and a clock the
 * recorder starts with window.__classGo() so the narration can be laid under the capture afterwards.
 * Description only: the classes teach the ideas and quote the desk's own tests; nothing here is a trade signal.
 */
// Cross-device sync (assets/sync.js) loads only once this browser has linked a sync code on tree.html, as on the lessons.
(function () { try {
  var me = document.currentScript;
  if (me && localStorage.getItem('theoryLabSyncCode') && !window.TLSync) {
    var s = document.createElement('script'); s.src = me.src.replace(/[^\/?#]+(\?.*)?$/, 'sync.js'); s.async = true;
    document.head.appendChild(s);
  }
} catch (e) {} })();
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var SLUG = (Q.get('l') || location.hash.slice(1) || '').replace(/[^a-z0-9-]/g, '');
  var VIDEO = Q.get('video') === '1';
  var $ = function (s) { return document.querySelector(s); };
  if (VIDEO) document.documentElement.classList.add('cl-video');

  function fnv(text) {   // 32-bit FNV-1a over UTF-16 code units (education/tools/build_class.py fnv1a)
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function askKey(t) { return t.ask ? '\n?' + t.ask.q + '|' + (t.ask.wait == null ? 6 : t.ask.wait) : ''; }
  function sayText(c) { return c.scenes.map(function (s) { return s.steps.map(function (t) { return (t.speak || t.say) + askKey(t); }).join('\n'); }).join('\n\n'); }
  function getJSON(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function mmss(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }

  if (!SLUG) { listClasses(); return; }

  Promise.all([getJSON('class/' + SLUG + '.json'), getJSON('class/' + SLUG + '.timing.json')]).then(function (r) {
    var C = r[0], TM = r[1];
    if (!C) { $('#cl-title').textContent = 'No class called "' + SLUG + '" yet.'; listClasses(); return; }
    start(C, TM && TM.hash === fnv(sayText(C)) ? TM : null);
  });

  function listClasses() {
    getJSON('class/index.json').then(function (ix) {
      var box = $('#cl-list'); if (!box) return;
      box.hidden = false;
      // The owner sees four sets, kept apart; a learner is only sent the first (js/learnClasses.js).
      var set = function (c) { return /^action-/.test(c.slug) ? 1 : /^institutional-/.test(c.slug) ? 2 : /^cog-/.test(c.slug) ? 3 : 0; };
      var all = ix && ix.classes || [], names = ['Theory Lab', 'Your own lessons · only you can see these', 'Institutional lessons · only you can see these', 'COG hub · only you can see these'], last = -1;
      var many = all.some(function (c) { return set(c) !== 0; });
      [0, 1, 2, 3].reduce(function (a, k) { return a.concat(all.filter(function (c) { return set(c) === k; })); }, []).forEach(function (c) {
        if (many && set(c) !== last) { last = set(c); var h = document.createElement('h2'); h.className = 'cl-group'; h.textContent = names[last]; box.appendChild(h); }
        var a = document.createElement('a'); a.className = 'cl-pick'; a.href = 'class.html?l=' + c.slug;
        a.innerHTML = '<b></b><span></span>'; a.querySelector('b').textContent = c.title; a.querySelector('span').textContent = c.minutes + ' min · ' + c.blurb;
        box.appendChild(a);
      });
    });
  }

  function start(C, TM) {
    document.title = C.title + ' · Class';
    $('#cl-title').textContent = C.title;
    $('#cl-lesson').href = C.lesson;
    window.TLWhiteboard.loadFont();
    // flatten the steps; one board per scene
    var steps = [], boards = [], motions = [], host = $('#cl-boards');
    C.scenes.forEach(function (sc, si) {
      var root = document.createElement('div'); root.className = 'wb cl-board'; root.setAttribute('data-manual', '');
      root.hidden = si !== 0;
      var js = document.createElement('script'); js.type = 'application/json';
      js.textContent = JSON.stringify({ w: sc.w || 800, h: sc.h || 450, steps: sc.steps.map(function (t) { return { cap: t.say, do: t.do || [] }; }) });
      root.appendChild(js); host.appendChild(root);
      boards.push(new window.TLWhiteboard.Board(root));
      if (TM && sc.motion && window.TLMotion) {
        var pic = document.createElement('div'); pic.className = 'wb-stage';
        var from = steps.length, told = TM.steps.slice(from, from + sc.steps.length), heardAt = told.reduce(function (a, s) { return a.concat(s.sents.map(function (x) { return x[0]; })); }, []);
        var mo = window.TLMotion.make(sc.motion, pic, heardAt, told.map(function (s) { return s.end; }));
        if (mo) { root.querySelector('.wb-stage').hidden = true; root.insertBefore(pic, root.firstChild); motions[si] = mo; }
      }
      sc.steps.forEach(function (t, k) { steps.push({ scene: si, k: k, say: t.say, speak: t.speak || t.say, ask: t.ask || null }); });
    });
    // scene chips
    var chips = $('#cl-scenes');
    C.scenes.forEach(function (sc, si) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cl-chip'; b.textContent = (si + 1) + '. ' + sc.title;
      b.addEventListener('click', function () { var j = steps.findIndex(function (s) { return s.scene === si; }); seekStep(j); });
      chips.appendChild(b);
    });

    var cur = -1, scene = 0, sub = $('#cl-sub'), sceneLbl = $('#cl-scene'), card = $('#cl-card');
    $('#cl-card-title').textContent = C.title;
    function showScene(si) {
      if (si === scene && !boards[si].root.hidden) return;
      boards.forEach(function (b, i) { b.root.hidden = i !== si; });
      scene = si; sceneLbl.textContent = (si + 1) + ' / ' + C.scenes.length + ' · ' + C.scenes[si].title;
      Array.prototype.forEach.call(chips.children, function (c, i) { c.classList.toggle('on', i === si); });
    }
    function enter(j, anim) {          // put the boards in the state of step j (animating it if anim)
      if (j === cur) return;
      if (j < 0) { cur = -1; showScene(0); boards[0].go(-1, false); return; }
      var s = steps[j];
      showScene(s.scene);
      // a scene entered fresh or jumped into: redraw from its start
      boards[s.scene].go(s.k, anim && (j === cur + 1));
      cur = j;
    }
    function setSub(t) { if (sub.textContent !== t) sub.textContent = t; }
    var askBox = $('#cl-ask'), askQ = $('#cl-ask-q'), askN = $('#cl-ask-n'), askGo = $('#cl-ask-go');
    function showAsk(q, n) { askQ.textContent = q; askN.textContent = n == null ? '' : n; askBox.hidden = false; }
    function hideAsk() { askBox.hidden = true; }

    // ── lesson progress: watching the class counts like reading the lesson (owner 2026-12-05) ────────────────
    // Same localStorage key and record as assets/progress.js and deck.js (theoryLabProgress[slug], percent is a
    // high-water mark), so the hub rings, paths and skill tree count a watched class as a read lesson. Credit is
    // what was actually heard: a step counts once ~80% of its narration has played (seeking past it earns nothing);
    // the steps heard are kept, so a class watched over several sittings adds up. 90% of the narration = complete.
    var PKEY = 'theoryLabProgress', heard = {}, stepDur = [], durAll = 0;
    function pstore() { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { return {}; } }
    (function () {
      var r = pstore()[SLUG] || {};
      (r.classSteps || []).forEach(function (j) { heard[j] = true; });
      steps.forEach(function (s, j) {
        var d = TM && TM.steps[j] ? Math.max(0.5, TM.steps[j].end - TM.steps[j].start) : Math.max(1, s.say.split(/\s+/).length * 0.36);
        stepDur.push(d); durAll += d;
      });
    })();
    function markHeard(j) { if (j >= 0 && j < steps.length && !heard[j]) { heard[j] = true; saveProgress(); } }
    function saveProgress() {
      if (VIDEO || !SLUG) return;
      var got = 0; Object.keys(heard).forEach(function (j) { got += stepDur[j] || 0; });
      var frac = durAll ? got / durAll : 0, live = frac >= 0.9 ? 100 : Math.round(100 * frac);
      var store = pstore(), r = store[SLUG] || {};
      var rec = { scrollPct: Number(r.scrollPct) || 0, activeSec: Number(r.activeSec) || 0, percent: Math.max(Number(r.percent) || 0, live),
        firstVisit: r.firstVisit || Date.now(), completedAt: r.completedAt || null, updatedAt: Date.now(),
        classSteps: Object.keys(heard).map(Number).sort(function (a, b) { return a - b; }) };
      if (rec.percent >= 100 && !rec.completedAt) rec.completedAt = Date.now();
      store[SLUG] = rec;
      try { localStorage.setItem(PKEY, JSON.stringify(store)); } catch (e) {}
    }
    window.addEventListener('pagehide', saveProgress);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') saveProgress(); });

    // ── phones: keep the screen awake while the class plays (Screen Wake Lock; iOS 16.4+, Android Chrome) ──────
    var wakeLock = null, wantAwake = false;
    function keepAwake(on) {
      wantAwake = on;
      if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then(function (l) {
          wakeLock = l; l.addEventListener('release', function () { wakeLock = null; });
          if (!wantAwake) { l.release(); }
        }).catch(function () {});
      } else if (!on && wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && wantAwake) keepAwake(true); });

    // ── full screen (turn the phone sideways for the big board; the landscape layout is in class.css) ─────────
    var fsBtn = $('#cl-fs'), fsRoot = document.documentElement;
    if (fsBtn && (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen)) {
      fsBtn.hidden = false;
      fsBtn.addEventListener('click', function () {
        if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot);
      });
    }

    var seekStep = function () {};
    if (TM) audioMode(); else voiceMode();

    // ── narration from the rendered audio file, or the recorder's virtual clock ─────────────────────────────
    function audioMode() {
      var A = $('#cl-audio'), total = TM.duration, t0 = null, vplay = false;
      var asked = [], waiting = null;
      // Parts of the recording this reader's copy leaves out: [[from, to], ...] (js/learnClasses.js). The player jumps them, and the clock and bar count without them.
      var skips = TM.skip || [];
      function shown(t) { return skips.reduce(function (a, s) { return a - Math.max(0, Math.min(t, s[1]) - s[0]); }, t); }
      function real(t) { skips.forEach(function (s) { if (t >= s[0]) t += s[1] - s[0]; }); return t; }
      function hop() { var t = A.currentTime; for (var i = 0; i < skips.length; i++) if (t >= skips[i][0] && t < skips[i][1] - 0.03) { A.currentTime = skips[i][1]; return true; } return false; }
      if (!VIDEO && skips.length) { A.addEventListener('timeupdate', hop); A.addEventListener('seeked', hop); }   // also with the tab in the background, where the drawing loop sleeps
      askGo.addEventListener('click', function () { if (!waiting) return; A.currentTime = waiting.at + waiting.wait; waiting = null; hideAsk(); play(); });
      A.src = 'class/audio/' + SLUG + '.m4a';
      function now() { return VIDEO ? (vplay ? (performance.now() - t0) / 1000 : 0) : A.currentTime; }
      function stepAt(t) { var j = -1; for (var i = 0; i < TM.steps.length; i++) if (t >= TM.steps[i].start) j = i; return j; }
      function subAt(t) {
        for (var i = 0; i < TM.steps.length; i++) { var ss = TM.steps[i].sents;
          for (var k = 0; k < ss.length; k++) if (t >= ss[k][0] - 0.05 && t < ss[k][1] + 0.6) return ss[k][2]; }
        return '';
      }
      var bar = $('#cl-prog i'), clock = $('#cl-time'), lastT = null, inStep = {};
      // moving scenes: painted from the clock; the zoom slider takes over while the class is paused, until it plays or seeks again
      var zBox = $('#cl-zoom'), zIn = $('#cl-zoom-in'), byHand = false, drawn = null, labelled = null;
      function motion(t) {
        var mo = motions[scene]; zBox.hidden = !(mo && mo.zoom) || VIDEO;
        if (!mo) { drawn = null; byHand = false; return; }
        if (mo !== labelled) {
          labelled = mo; drawn = null; byHand = false;
          if (mo.zoom) { $('#cl-zoom-t').textContent = mo.zoomTitle; $('#cl-zoom-a').textContent = mo.zoomEnds[0]; $('#cl-zoom-b').textContent = mo.zoomEnds[1]; zIn.value = mo.zoomAt; }
        }
        if (byHand && A.paused && t === drawn) return;
        byHand = false; if (t !== drawn) { mo.draw(t); drawn = t; }
      }
      zIn.addEventListener('input', function () { var mo = motions[scene]; if (!mo || !mo.zoom) return; A.pause(); drawn = now(); byHand = true; mo.zoom(+zIn.value); });
      A.addEventListener('play', function () { if (byHand) drawn = null; });
      (function tick() {
        if (!VIDEO) hop();
        var t = now();
        if (!VIDEO && !A.paused) {                 // count only narration actually played, not seeks
          var d = lastT === null ? 0 : t - lastT, js = stepAt(t);
          if (d > 0 && d < 1.5 && js >= 0) { inStep[js] = (inStep[js] || 0) + d; if (inStep[js] >= 0.8 * stepDur[js]) markHeard(js); }
          lastT = t;
        } else lastT = null;
        card.hidden = !(t < TM.steps[0].start - 0.05 || t > total - 0.4);
        var j = stepAt(t); if (j !== cur) enter(j, true);
        motion(t);
        var ak = null; for (var i2 = 0; i2 < TM.steps.length; i2++) { var a2 = TM.steps[i2].ask; if (a2 && t >= a2.at - 0.02 && t < a2.at + a2.wait) ak = a2; }
        if (ak && VIDEO) showAsk(ak.q, Math.max(1, Math.ceil(ak.at + ak.wait - t)));
        else if (ak && !VIDEO && !A.paused && asked.indexOf(ak.at) < 0) { asked.push(ak.at); A.pause(); A.currentTime = ak.at; waiting = ak; showAsk(ak.q, null); }
        else if (!ak && !waiting) hideAsk();
        setSub(subAt(t));
        bar.style.width = (100 * Math.min(1, shown(t) / shown(total))) + '%';
        clock.textContent = mmss(shown(t)) + ' / ' + mmss(shown(total));
        requestAnimationFrame(tick);
      })();
      seekStep = function (j) { if (j < 0) return; waiting = null; hideAsk(); asked = asked.filter(function (x) { return x < TM.steps[j].start; }); cur = -2; A.currentTime = TM.steps[j].start + 0.01; enter(j, false); cur = j; if (A.paused) play(); };
      function play() { A.play().catch(function () {}); }
      var pb = $('#cl-play');
      function sync() { pb.textContent = A.paused ? '▶' : '❚❚'; pb.setAttribute('aria-label', A.paused ? 'Play' : 'Pause'); }
      A.addEventListener('play', sync); A.addEventListener('pause', sync); A.addEventListener('ended', sync);
      A.addEventListener('play', function () { keepAwake(true); }); A.addEventListener('pause', function () { keepAwake(false); }); A.addEventListener('ended', function () { keepAwake(false); });
      pb.addEventListener('click', function () { A.paused ? play() : A.pause(); });
      $('#cl-prev').addEventListener('click', function () { seekStep(Math.max(0, cur - 1)); });
      $('#cl-next').addEventListener('click', function () { seekStep(Math.min(steps.length - 1, cur + 1)); });
      $('#cl-prog').addEventListener('click', function (e) { var r = e.currentTarget.getBoundingClientRect(); var t = real((e.clientX - r.left) / r.width * shown(total));
        cur = -2; A.currentTime = t; enter(stepAt(t), false); });
      var rates = [1, 1.25, 1.5, 0.85], ri = 0, rb = $('#cl-rate');
      rb.addEventListener('click', function () { ri = (ri + 1) % rates.length; A.playbackRate = rates[ri]; rb.textContent = rates[ri] + '×'; });
      $('#cl-mode').textContent = 'Narrated';
      if (VIDEO) { window.__classGo = function () { t0 = performance.now(); vplay = true; return TM.duration; }; window.__classSeek = function (t) { t0 = performance.now() - t * 1000; vplay = true; }; window.__classReady = true; }
    }

    // ── fallback: the browser's own voice, one step at a time ────────────────────────────────────────────────
    function voiceMode() {
      var syn = window.speechSynthesis, playing = false, tok = 0;
      $('#cl-mode').textContent = 'Browser voice (narration not rendered yet)';
      function run(j) {
        if (j >= steps.length) { playing = false; sync(); card.hidden = false; return; }
        var my = ++tok; enter(j, true); card.hidden = true;
        var parts = steps[j].say.match(/[\s\S]+?(?:[.!?]+["”’)]*(?=\s|$)|$)/g) || [steps[j].say], i = 0;
        $('#cl-prog i').style.width = (100 * (j + 1) / steps.length) + '%';
        $('#cl-time').textContent = 'step ' + (j + 1) + ' / ' + steps.length;
        (function next() {
          if (my !== tok || !playing) return;
          if (i >= parts.length) {
            markHeard(j);
            if (steps[j].ask) { showAsk(steps[j].ask.q, null); askGo.onclick = function () { hideAsk(); askGo.onclick = null; if (my === tok && playing) run(j + 1); }; return; }
            setTimeout(function () { if (my === tok && playing) run(j + 1); }, 700); return;
          }
          var txt = parts[i++].trim(); setSub(txt);
          if (!syn) { setTimeout(next, Math.max(1500, txt.split(/\s+/).length * 330)); return; }
          var u = new SpeechSynthesisUtterance(txt); u.lang = 'en-GB'; u.rate = 0.98; u.onend = next; u.onerror = next; syn.speak(u);
        })();
      }
      var pb = $('#cl-play');
      function sync() { pb.textContent = playing ? '❚❚' : '▶'; keepAwake(playing); }
      pb.addEventListener('click', function () { if (playing) { playing = false; tok++; if (syn) syn.cancel(); } else { playing = true; run(Math.max(0, cur)); } sync(); });
      seekStep = function (j) { if (syn) syn.cancel(); playing = true; cur = -2; enter(j, false); cur = j - 1; run(j); sync(); };
      $('#cl-prev').addEventListener('click', function () { seekStep(Math.max(0, cur - 1)); });
      $('#cl-next').addEventListener('click', function () { seekStep(Math.min(steps.length - 1, cur + 1)); });
      $('#cl-rate').hidden = true;
    }
    // keys: space play/pause, arrows step
    document.addEventListener('keydown', function (e) {
      if (e.target.closest('input,textarea')) return;
      if (e.key === ' ') { e.preventDefault(); $('#cl-play').click(); }
      else if (e.key === 'ArrowRight') $('#cl-next').click();
      else if (e.key === 'ArrowLeft') $('#cl-prev').click();
    });
    showScene(0);
  }
})();
