// js/terminal/helixLiveView.js: the Desk Terminal's HELIX LIVE tab (preview, surface tab.live; owner 2026-12-22: "like a Bloomberg YouTube news
// channel ... commentating on news as it arrives and the changes of the day", "flipping between charts as big moves happen").
// A rolling channel built on what the terminal already polls: /api/market-live (every minute) and /api/desk-news (every 90 s). The pure half
// (helixLiveCore.js) turns what changed between two polls into broadcast items; this file puts them on a screen: a chart that cuts to the market
// in the news, a lower third, a ticker crawl, a rundown of everything said, and a voice that reads each item (off, the browser's own voice, or
// Helix's neural voice from jarvisVoiceClient.js).
// NO MODEL CALL: every line is a template over the numbers, so the channel costs nothing to leave running. The browser voice is free; the Helix
// voice uses whatever engine the owner has picked in Helix (Kokoro in the browser is free; the server voice counts against its own daily budget).
// ON AIR keeps running when another tab is open, so the voice follows you round the terminal. DESCRIPTION ONLY: never a forecast or a trade.
import * as H from './helixLiveCore.js';
import { marketName } from './jarvisNames.js';

const LS = 'helixLive:v1', POLL_MS = 60_000, NEWS_MS = 90_000, EVENTS_MS = 10 * 60_000, BARS_MS = 60_000, IDLE_GAP_MS = 22_000, MAX_LOG = 150, REVEAL_MS = 900;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
const safeHref = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : null);

export function mountHelixLive({ doc = document, win = window, fetchJson = null, now = () => Date.now() } = {}) {
  const sec = doc.getElementById('live');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const getJson = fetchJson ?? (async url => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return await r.json(); } catch { return { ok: false, error: 'The server did not answer.' }; } });
  const tc = n => win.themeColor?.(n) || win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  const prefs = (() => { try { return { voice: 'off', chime: true, auto: true, ...(JSON.parse(win.localStorage.getItem(LS) || '{}') || {}) }; } catch { return { voice: 'off', chime: true, auto: true }; } })();
  const save = () => { try { win.localStorage.setItem(LS, JSON.stringify(prefs)); } catch { /* storage blocked */ } };

  sec.innerHTML = `<div class="hl-bar">
<button type="button" class="hl-air" id="hl-air" aria-pressed="false" title="Start or stop the channel. On air, it keeps running while you use other tabs."><span class="dot"></span><span id="hl-air-t">GO ON AIR</span></button>
<span class="hl-clock" id="hl-clock">--:--:--</span><span class="hl-sess" id="hl-sess"></span>
<label>Voice <select id="hl-voice"><option value="off">Off (captions only)</option><option value="browser">Browser voice (free)</option><option value="helix">Helix voice</option></select></label>
<label><input type="checkbox" id="hl-chime"> Chime on breaking items</label>
<label title="The screen cuts to the market each item is about. Click a market chip to hold the screen on one."><input type="checkbox" id="hl-auto"> Cut to the market in the news</label>
<span class="hl-st" id="hl-st" role="status" aria-live="polite"></span></div>
<div class="hl-grid">
<div class="hl-screen" id="hl-screen">
<canvas id="hl-cv" aria-label="The day so far for the market on screen, against the open"></canvas>
<div class="hl-mkt"><span class="n" id="hl-mn"></span><span class="p" id="hl-mp"></span><span class="v" id="hl-mv"></span></div>
<div class="hl-next" id="hl-next"></div>
<div class="hl-side" id="hl-side"></div>
<div class="hl-sting" id="hl-sting"><span id="hl-sting-t"></span></div>
<button type="button" class="hl-fs" id="hl-fs" title="Full screen" aria-label="Full screen">⛶</button>
<div class="hl-bug"><b>●</b> H.E.L.I.X. LIVE</div><div class="hl-hold">HELD · click the chip again to release</div>
<div class="hl-l3" id="hl-l3"><div class="k" id="hl-k"></div><div class="h" id="hl-h"></div><div class="s" id="hl-s"></div><div class="cap" id="hl-cap"></div></div>
<div class="hl-crawl"><div class="hl-crawl-in" id="hl-crawl"></div></div>
<div class="hl-off" id="hl-off"><h3>OFF AIR</h3><p>Helix Live reads the day as it happens: headlines as they arrive, markets crossing their forecast lines, data and the first minutes after it, the risk tape and currency strength. Press GO ON AIR.</p></div>
</div>
<aside class="hl-run"><h3>RUNDOWN</h3><ol id="hl-log"><li class="e" style="display:block;cursor:default">Nothing yet. Items appear here as they are read; click one to put its market back on screen.</li></ol></aside>
</div>
<div class="hl-board" id="hl-board" aria-label="Markets: click one to hold the screen on it"></div>
<p class="hl-note">What this is: a rolling description of today, from the live layer and the news wire the terminal already holds. u is each market's own unit, the distance the morning forecast gives even odds of reaching from the open, so moves compare across markets. What it is not: a forecast, a signal or advice. No line says which way next. Headlines are read as written and are context only. Nothing here calls a model, so it costs nothing to leave on.</p>`;
  const $ = id => sec.querySelector(`#${id}`);
  $('hl-voice').value = prefs.voice; $('hl-chime').checked = !!prefs.chime; $('hl-auto').checked = !!prefs.auto;

  const S = { on: false, visible: !sec.hidden, snap: null, news: [], seenM: {}, seenN: {}, firstM: true, firstN: true, queue: [], log: [], focus: null, hold: null, speaking: false,
    current: null, idleIdx: 0, lastEndAt: 0, timers: [], ctl: null, voice: null, actx: null, err: null, spoken: 0, bars: {}, events: [], cutAt: 0, raf: 0 };

  // ── the picture ──
  const sideW = w => (w >= 780 ? 236 : 0);
  function paint() {
    if (!S.visible) return;
    const cv = $('hl-cv'), r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2.5, win.devicePixelRatio || 1), W = Math.round(r.width * dpr), Hh = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
    const m = S.snap?.markets?.[S.focus], kd = H.candlesOf(S.bars[S.focus]?.bars, m), ln = kd ? null : H.chartOf(m), c = kd ?? ln;
    $('hl-mn').textContent = S.focus ? marketName(S.focus) : ''; $('hl-mp').textContent = m ? H.fmtPx(m.last) : '';
    const mv = $('hl-mv'); mv.textContent = m ? `${sg(m.nowU)}u from the open · ${sg(m.chgPct)}%${m.dayType ? ` · ${m.dayType}` : ''}` : ''; mv.className = `v ${fin(m?.nowU) ? (m.nowU > 0.05 ? 'up' : m.nowU < -0.05 ? 'dn' : '') : ''}`;
    if (!c) { g.fillStyle = tc('tx3'); g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText(S.on ? (S.focus ? 'No path for this market yet today.' : 'Waiting for the live layer…') : '', (r.width - sideW(r.width)) / 2, r.height / 2); return; }
    const t = now(), mono = 'ui-monospace,SFMono-Regular,Menlo,monospace', rev = Math.min(1, (t - S.cutAt) / REVEAL_MS), ease = 1 - (1 - rev) ** 3;
    const L = 20, R = 106 + sideW(r.width), T = 104, B = 192, w = r.width - L - R, h = r.height - T - B, y = u => T + h / 2 - (u / c.yMax) * (h / 2);
    // the frame: soft horizontal bands at each unit, the open as the spine, prices on the right
    g.font = `11px ${mono}`; g.textBaseline = 'middle';
    const ticks = c.yMax < 1 ? [0, 0.5, -0.5] : [0, 1, -1, ...(c.yMax >= 2.25 ? [2, -2] : []), ...(c.yMax >= 3.25 ? [3, -3] : [])];
    for (const u of ticks) { g.strokeStyle = u === 0 ? tc('line3') : tc('line2'); g.globalAlpha = u === 0 ? 1 : 0.7; g.lineWidth = 1; g.setLineDash(u === 0 ? [] : [3, 6]); g.beginPath(); g.moveTo(L, y(u)); g.lineTo(L + w, y(u)); g.stroke(); }
    g.globalAlpha = 1; g.setLineDash([]);
    const col = c.nowU >= 0 ? tc('up') : tc('dn'), rgb = tc(c.nowU >= 0 ? 'uprgb' : 'dnrgb');
    let ex, ey;
    if (kd) {
      const n = kd.cs.length, slot = w / Math.max(n, 40), bw = Math.max(1.5, Math.min(11, slot * 0.64)), shown = Math.max(1, Math.ceil(n * ease)), x = i => L + slot * (i + 0.5);
      // a faint area under the closes gives the day its shape before the eye reads the candles
      const grad = g.createLinearGradient(0, y(Math.max(0, kd.hiU)), 0, y(Math.min(0, kd.loU))); grad.addColorStop(0, `rgba(${rgb},${c.nowU >= 0 ? 0.16 : 0.01})`); grad.addColorStop(1, `rgba(${rgb},${c.nowU >= 0 ? 0.01 : 0.16})`);
      g.beginPath(); g.moveTo(x(0), y(0)); for (let i = 0; i < shown; i++) g.lineTo(x(i), y(kd.cs[i].c)); g.lineTo(x(shown - 1), y(0)); g.closePath(); g.fillStyle = grad; g.fill();
      for (let i = 0; i < shown; i++) {
        const k = kd.cs[i], up = k.c >= k.o, cc = up ? tc('up') : tc('dn');
        g.strokeStyle = cc; g.lineWidth = Math.max(1, bw * 0.16); g.beginPath(); g.moveTo(x(i), y(k.h)); g.lineTo(x(i), y(k.l)); g.stroke();
        const y0 = y(Math.max(k.o, k.c)), y1 = y(Math.min(k.o, k.c)); g.fillStyle = cc; g.fillRect(x(i) - bw / 2, y0, bw, Math.max(1, y1 - y0));
      }
      ex = x(shown - 1); ey = y(kd.cs[shown - 1].c);
      g.fillStyle = tc('tx3'); g.textAlign = 'center'; g.textBaseline = 'top'; const every = Math.max(1, Math.ceil(n / 7));
      kd.cs.forEach((k, i) => { if (i % every === 0 && i < shown) g.fillText(H.londonTime(k.t), x(i), T + h + 8); });
    } else {
      const n = ln.pts.length, shown = Math.max(2, Math.ceil(n * ease)), x = i => L + (n > 1 ? (i / (n - 1)) * w : 0);
      const grad = g.createLinearGradient(0, y(Math.max(0, ln.hiU)), 0, y(Math.min(0, ln.loU))); grad.addColorStop(0, `rgba(${rgb},${c.nowU >= 0 ? 0.28 : 0.02})`); grad.addColorStop(1, `rgba(${rgb},${c.nowU >= 0 ? 0.02 : 0.28})`);
      g.beginPath(); g.moveTo(x(0), y(0)); for (let i = 0; i < shown; i++) g.lineTo(x(i), y(ln.pts[i].u)); g.lineTo(x(shown - 1), y(0)); g.closePath(); g.fillStyle = grad; g.fill();
      g.beginPath(); for (let i = 0; i < shown; i++) (i ? g.lineTo(x(i), y(ln.pts[i].u)) : g.moveTo(x(i), y(ln.pts[i].u))); g.strokeStyle = col; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
      ex = x(shown - 1); ey = y(ln.pts[shown - 1].u);
      g.fillStyle = tc('tx3'); g.textAlign = 'center'; g.textBaseline = 'top'; const every = Math.max(1, Math.ceil(n / 7));
      ln.pts.forEach((p, i) => { if (p.t && i < shown && (i % every === 0 || i === n - 1)) g.fillText(H.londonTime(p.t), x(i), T + h + 8); });
    }
    g.font = `11px ${mono}`; g.textBaseline = 'middle'; g.fillStyle = tc('tx3'); g.textAlign = 'left';
    for (const u of ticks) if (Math.abs(y(u) - ey) > 15) g.fillText(`${u === 0 ? 'open' : `${u > 0 ? '+' : '−'}${Math.abs(u)}u`}  ${H.fmtPx(m.open + u * m.u)}`, L + w + 10, y(u));
    // the last price: a hairline across, a breathing ring, and its tag on the price axis
    g.textBaseline = 'middle'; g.strokeStyle = `rgba(${rgb},.55)`; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(ex, ey); g.lineTo(L + w, ey); g.stroke(); g.setLineDash([]);
    const ph = (t % 1800) / 1800; g.strokeStyle = `rgba(${rgb},${0.6 * (1 - ph)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(ex, ey, 4 + ph * 12, 0, 7); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(ex, ey, 3.6, 0, 7); g.fill();
    const tag = `${H.fmtPx(m.last)}`; g.font = `600 11.5px ${mono}`; const tw = g.measureText(tag).width + 14;
    g.fillStyle = col; g.beginPath(); g.roundRect?.(L + w + 4, ey - 10, tw, 20, 4); g.fill(); g.fillStyle = tc('bg'); g.textAlign = 'left'; g.fillText(tag, L + w + 11, ey + 0.5);
    g.font = `11px ${mono}`; g.fillStyle = tc('tx3'); g.textAlign = 'right'; g.fillText(`day high ${sg(c.hiU)}u · low ${sg(c.loU)}u${kd ? ' · 5-minute candles' : ' · 15-minute closes'}`, L + w, T - 14);
  }
  function loop() {   // the picture only animates while it is on air and on screen
    S.raf = 0; if (!S.on || !S.visible) return;
    paint(); S.raf = win.requestAnimationFrame(loop);
  }
  const startLoop = () => { if (!S.raf && S.on && S.visible) S.raf = win.requestAnimationFrame(loop); };
  async function fetchBars(inst) {
    if (!inst) return; const hit = S.bars[inst]; if (hit && now() - hit.at < BARS_MS) return;
    S.bars[inst] = { at: now(), bars: hit?.bars ?? null };
    const j = await getJson(`/api/desk-bars?inst=${encodeURIComponent(inst)}&tf=5m&days=1`);
    if (j?.ok && Array.isArray(j.bars)) { S.bars[inst] = { at: now(), bars: j.bars }; if (inst === S.focus) paint(); }
  }
  function side() {
    const el = $('hl-side'), rows = H.ticker(S.snap).filter(x => fin(x.u)).sort((a, b) => Math.abs(b.u) - Math.abs(a.u)).slice(0, 6), cc = (S.snap?.ccy ?? []).filter(x => fin(+x?.score));
    if (!rows.length) { el.innerHTML = ''; return; }
    const mx = Math.max(1, ...rows.map(x => Math.abs(x.u))), cm = Math.max(0.3, ...cc.map(x => Math.abs(+x.score)));
    el.innerHTML = `<div class="hl-pan"><h4>FURTHEST FROM THE OPEN</h4>${rows.map(x => `<div class="row${x.key === S.focus ? ' on' : ''}"><span class="n">${esc(x.label)}</span><span class="bar"><i class="${x.u >= 0 ? 'up' : 'dn'}" style="width:${Math.round(Math.abs(x.u) / mx * 100)}%"></i></span><span class="v ${x.u >= 0 ? 'up' : 'dn'}">${sg(x.u)}u</span></div>`).join('')}</div>
${cc.length >= 4 ? `<div class="hl-pan"><h4>CURRENCY STRENGTH TODAY</h4>${cc.map(x => `<div class="row"><span class="n">${esc(x.ccy)}</span><span class="bar mid"><i class="${+x.score >= 0 ? 'up' : 'dn'}" style="width:${Math.round(Math.abs(+x.score) / cm * 50)}%;${+x.score >= 0 ? 'left:50%' : 'right:50%'}"></i></span><span class="v ${+x.score >= 0 ? 'up' : 'dn'}">${sg(+x.score)}</span></div>`).join('')}</div>` : ''}`;
  }
  function nextUp() {
    const up = H.comingUp(S.events, now(), 1)[0];
    $('hl-next').innerHTML = up ? `<b>NEXT</b> ${esc(up.at)} ${esc(up.who)} ${esc(up.name)} <span>${esc(H.inWords(up.inMin))}</span>` : '';
  }
  function sting(text) { const el = $('hl-sting'); $('hl-sting-t').textContent = text; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
  function cut(inst, { force = false } = {}) {
    if (!inst || !S.snap?.markets?.[inst]) return;
    if (S.hold && !force) return;
    if (S.focus !== inst) { S.focus = inst; S.cutAt = now(); const sc = $('hl-screen'); sc.classList.remove('cut'); void sc.offsetWidth; sc.classList.add('cut'); }
    fetchBars(inst); paint(); board(); side();
  }
  function lowerThird(it) {
    const el = $('hl-l3'), brk = (it?.pri ?? 0) >= H.PRI.tape;
    $('hl-k').textContent = it?.kicker ?? ''; const href = safeHref(it?.link);
    const hEl = $('hl-h'); hEl.textContent = '';
    if (href) { const a = doc.createElement('a'); a.href = safeHref(it.link); a.target = '_blank'; a.rel = 'noopener'; a.textContent = it?.headline ?? ''; hEl.appendChild(a); }   // an http(s) news source only (safeHref), built as a node
    else hEl.textContent = it?.headline ?? '';
    $('hl-s').textContent = it?.sub ?? ''; $('hl-cap').textContent = it?.say ?? '';
    el.classList.toggle('brk', brk); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  function crawl() {
    const t = H.ticker(S.snap); if (!t.length) return;
    const html = t.map(x => `<span>${esc(x.label)} <b class="${fin(x.u) ? (x.u > 0.05 ? 'up' : x.u < -0.05 ? 'dn' : '') : ''}">${fin(x.u) ? `${sg(x.u)}u` : ''}</b> ${fin(x.pct) ? `${sg(x.pct)}%` : ''}</span>`).join('');
    const el = $('hl-crawl'); if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html + html; el.style.animationDuration = `${Math.max(40, t.length * 5)}s`; }
  }
  function board() {
    const t = H.ticker(S.snap).sort((a, b) => Math.abs(b.u ?? 0) - Math.abs(a.u ?? 0));
    $('hl-board').innerHTML = t.map(x => `<button type="button" class="hl-chip" data-inst="${esc(x.key)}" aria-pressed="${S.hold === x.key}" title="Hold the screen on ${esc(marketName(x.key))}"><b>${esc(x.label)}</b> <span class="${fin(x.u) ? (x.u > 0.05 ? 'up' : x.u < -0.05 ? 'dn' : '') : ''}">${fin(x.u) ? `${sg(x.u)}u` : sg(x.pct) + '%'}</span></button>`).join('');
    $('hl-screen').classList.toggle('held', !!S.hold);
  }
  function rundown() {
    const el = $('hl-log'); if (!S.log.length) return;
    el.innerHTML = S.log.map((it, i) => `<li data-i="${i}" class="${it === S.current ? 'now ' : ''}${(it.pri ?? 0) >= H.PRI.tape ? 'brk ' : ''}${it.earlier ? 'old' : ''}"><span class="t">${it.timed === false ? '' : esc(H.londonTime(it.at))}</span><span><div class="k">${esc(it.kicker)}</div><div class="h">${esc(it.headline)}</div></span></li>`).join('');
  }
  const logItem = it => { S.log.unshift(it); if (S.log.length > MAX_LOG) S.log.length = MAX_LOG; };

  // ── the sound ──
  function actx() { try { S.actx ??= new (win.AudioContext || win.webkitAudioContext)(); if (S.actx.state === 'suspended') S.actx.resume(); } catch { S.actx = null; } return S.actx; }
  function chime() {
    if (!prefs.chime) return; const a = actx(); if (!a) return;
    [[880, 0], [1174.7, 0.16]].forEach(([f, t]) => { const o = a.createOscillator(), gn = a.createGain(); o.type = 'sine'; o.frequency.value = f; gn.gain.setValueAtTime(0, a.currentTime + t); gn.gain.linearRampToValueAtTime(0.07, a.currentTime + t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.5); o.connect(gn).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.55); });
  }
  const dwell = text => Math.max(6000, Math.min(20_000, String(text ?? '').split(/\s+/).length * 380));
  function stopVoice() { try { S.ctl?.stop?.(); } catch { /* idle */ } S.ctl = null; try { win.speechSynthesis?.cancel(); } catch { /* none */ } }
  function browserSay(text, done) {
    const ss = win.speechSynthesis; if (!ss || !win.SpeechSynthesisUtterance) return false;
    const u = new win.SpeechSynthesisUtterance(text), v = ss.getVoices().find(x => /en-GB/i.test(x.lang)) ?? ss.getVoices().find(x => /^en/i.test(x.lang));
    if (v) u.voice = v; u.rate = 1.03; u.onend = done; u.onerror = done; ss.speak(u); return true;
  }
  async function say(text, done) {
    let ended = false; const end = () => { if (ended) return; ended = true; win.clearTimeout(guard); done(); };
    const guard = win.setTimeout(end, dwell(text) + 25_000);   // a voice that never reports its end must not stop the channel
    if (prefs.voice === 'helix') {
      try {
        S.voice ??= (await import('./jarvisVoiceClient.js')).makeNeuralVoice(win);
        const ctl = await S.voice.play(text, 1, end);
        if (ctl) { S.ctl = ctl; return; }
      } catch (e) { S.err = `Helix voice: ${e?.message ?? e}`; }
      if (browserSay(text, end)) return;
    } else if (prefs.voice === 'browser' && browserSay(text, end)) return;
    win.clearTimeout(guard); win.setTimeout(end, dwell(text));   // captions only: hold the item for as long as it takes to read
  }

  // ── the director ──
  function present(it) {
    S.current = it; S.speaking = true; S.spoken += 1;
    if (!S.log.includes(it)) logItem(it);
    lowerThird(it); if (prefs.auto && it.focus) cut(it.focus); rundown();
    if ((it.pri ?? 0) >= H.PRI.tape) { chime(); sting(it.kind === 'news' ? 'HEADLINE' : it.kind === 'release' ? 'DATA' : it.kicker); }
    say(it.say, () => { S.speaking = false; S.lastEndAt = now(); S.ctl = null; });
  }
  function tick() {
    const t = now();
    $('hl-clock').textContent = new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Europe/London' }); $('hl-sess').textContent = H.sessionLabel(t);
    if (!S.on || S.speaking) return;
    const { item, rest } = H.nextUp(S.queue, t); S.queue = rest;
    if (item) { if (t - S.lastEndAt >= 1200) present(item); else S.queue.unshift(item); return; }
    if (t - S.lastEndAt < IDLE_GAP_MS || !S.snap) return;
    const ahead = H.aheadSegment(S.events, t), seg = [...H.segments(S.snap, { news: S.news, now: t }), ...(ahead ? [ahead] : [])]; if (!seg.length) return;
    present({ ...seg[S.idleIdx++ % seg.length], id: `idle|${t}` });
  }
  const status = () => { $('hl-st').textContent = S.err ? S.err : S.on ? `on air · live layer ${S.snap?.at ? H.londonTime(Date.parse(S.snap.at)) : '–'} · ${S.queue.length} waiting` : ''; };
  async function pollMarkets() {
    const j = await getJson('/api/market-live'), t = now();
    if (!j?.ok || !j.markets) { S.err = j?.error ? `Live layer: ${j.error}` : 'The live layer did not answer.'; status(); return; }
    S.err = null;
    const r = H.detect(S.firstM ? null : S.snap, j, S.seenM, t); S.seenM = r.seen; const first = S.firstM; S.firstM = false; S.snap = j;
    for (const e of H.rankEvents(r.events)) { const it = H.lineFor(e, j); if (it) { S.queue.push({ ...it, queuedAt: t }); warm(it.say); } }
    if (first) {
      for (const b of H.backlog(j, S.news, t).reverse()) logItem({ ...b, earlier: true, pri: 0 });
      const open = H.segments(j, { news: S.news, now: t })[0]; if (open) S.queue.push({ ...open, id: `open|${t}`, kicker: 'ON AIR', queuedAt: t }); S.idleIdx = 1;
      if (!S.focus) cut(open?.focus ?? Object.keys(j.markets)[0], { force: true });
      rundown();
    }
    if (!S.focus || !j.markets[S.focus]) S.focus = Object.keys(j.markets)[0] ?? null;
    fetchBars(S.focus); crawl(); board(); side(); nextUp(); paint(); status();
  }
  async function pollEvents() { const j = await getJson('/api/events'); S.events = Array.isArray(j) ? j : Array.isArray(j?.events) ? j.events : []; nextUp(); }
  const warm = text => { if (prefs.voice === 'helix') try { S.voice?.prefetch?.(text); } catch { /* the line is fetched when it is read */ } };   // the next line is rendered while this one plays, so there is no gap
  async function pollNews() {
    const j = await getJson('/api/desk-news?hours=12&tier=2'), t = now();
    if (!j?.ok || !Array.isArray(j.items)) return;
    const r = H.detectNews(j.items, S.seenN, t, { first: S.firstN }); S.seenN = r.seen; S.firstN = false; S.news = j.items;
    for (const e of r.events) { const it = H.lineFor(e, S.snap); if (it) { S.queue.push({ ...it, queuedAt: t }); warm(it.say); } }
    status();
  }
  function goOn() {
    if (S.on) return; S.on = true; actx();
    $('hl-air').setAttribute('aria-pressed', 'true'); $('hl-air-t').textContent = 'ON AIR'; $('hl-off').style.display = 'none';
    S.firstM = true; S.firstN = true; S.queue = []; S.lastEndAt = 0;
    pollNews().then(pollMarkets).then(startLoop); pollEvents();
    S.timers = [win.setInterval(pollMarkets, POLL_MS), win.setInterval(pollNews, NEWS_MS), win.setInterval(pollEvents, EVENTS_MS), win.setInterval(nextUp, 30_000)];
    status();
  }
  function goOff() {
    if (!S.on) return; S.on = false; S.timers.forEach(t => win.clearInterval(t)); S.timers = []; stopVoice(); S.speaking = false; S.queue = [];
    $('hl-air').setAttribute('aria-pressed', 'false'); $('hl-air-t').textContent = 'GO ON AIR'; $('hl-off').style.display = ''; status();
  }

  $('hl-air').addEventListener('click', () => (S.on ? goOff() : goOn()));
  $('hl-voice').addEventListener('change', e => { prefs.voice = e.target.value; save(); stopVoice(); if (prefs.voice === 'browser') try { win.speechSynthesis?.getVoices(); } catch { /* none */ } });
  $('hl-chime').addEventListener('change', e => { prefs.chime = e.target.checked; save(); });
  $('hl-auto').addEventListener('change', e => { prefs.auto = e.target.checked; save(); });
  $('hl-board').addEventListener('click', e => { const b = e.target.closest('[data-inst]'); if (!b) return; const k = b.dataset.inst; S.hold = S.hold === k ? null : k; if (S.hold) cut(k, { force: true }); else board(); });
  $('hl-log').addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (!li) return; const it = S.log[+li.dataset.i]; if (!it) return; lowerThird(it); if (it.focus) cut(it.focus, { force: true }); });
  for (const b of doc.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', e => { S.visible = (e.currentTarget ?? e.target).dataset.t === 'live'; if (S.visible) win.setTimeout(() => { paint(); rundown(); startLoop(); }, 0); });
  win.addEventListener('resize', () => paint());
  $('hl-fs').addEventListener('click', () => { const sc = $('hl-screen'); try { if (doc.fullscreenElement) doc.exitFullscreen(); else sc.requestFullscreen?.(); } catch { /* not allowed here */ } });
  doc.addEventListener('fullscreenchange', () => win.setTimeout(paint, 60));
  win.setInterval(tick, 1000); tick();
  win.deskHelixLive = { on: goOn, off: goOff, state: () => ({ on: S.on, focus: S.focus, hold: S.hold, queued: S.queue.length, logged: S.log.length, spoken: S.spoken, speaking: S.speaking, current: S.current?.headline ?? null }) };
  return true;
}
