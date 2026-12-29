// js/terminal/globe3dView.js: THE MONEY GLOBE IN THE DESK TERMINAL (widget.globe3d, preview). Owner, 2026-12-21: "bring the same 3D style globe into desk terminal,
// keep the colours we have on show in desk". A fold under the World stress strip, on every tab: open it and the SAME globe H.E.L.I.X. draws (jarvisViewMoneyGlobe.js
// setupMoneyGlobe: policy rates, BIS bank credit, rate gaps, over land lit by the real day and night, the open centres ringed, today's currency strength glowing) is
// drawn here, in the terminal's own theme colours. Nothing about the globe is copied: this file is only a HOST for it (a WebGL layer with a 2D label layer over it,
// a frame loop, and drag / click), the way the HUD is one. The colours are the same theme tokens the HUD reads, so a theme change repaints it.
//
// It costs nothing until it is opened (three.js loads on the first open) and it stops drawing when it is folded, scrolled out of view, or while H.E.L.I.X. itself is
// open over the page. Open or folded is remembered in this browser. DESCRIPTION ONLY, like the globe it hosts.
const on = id => (globalThis.deskSurfaceOn ? globalThis.deskSurfaceOn(id) === true : false);
const LS = 'deskGlobe3d:v1';
const CSS = `
#g3d{margin:0 0 12px;scroll-margin-top:170px}
#g3d>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#g3d>summary::-webkit-details-marker{display:none}
#g3d .g3d-note{font-size:12px;color:var(--tx2)}
#g3d .g3d-open{margin-left:auto;font:600 10px var(--mono);letter-spacing:.12em;color:var(--tx3)}
#g3d[open] .g3d-open::after{content:"HIDE"}#g3d:not([open]) .g3d-open::after{content:"SHOW"}
#g3d-rates{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin-top:10px;font:12.5px var(--mono)}
#g3d-stage{position:relative;height:min(72vh,680px);min-height:420px;margin-top:10px;border-radius:10px;overflow:hidden;background:black;--jvtop:1px;touch-action:pan-y}
#g3d-stage canvas.g3d-2d{position:absolute;inset:0;width:100%;height:100%;cursor:grab}
#g3d-stage canvas.g3d-2d:active{cursor:grabbing}
#g3d-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 13px var(--mono);color:var(--tx2);pointer-events:none;text-align:center;padding:20px}
`;
/** The palette a hologram view draws in, from the terminal's theme tokens: the same mapping the HUD uses (jarvisView.js readTheme), so both globes match. */
export function themePalette(tok) {
  return { up: tok('up', 'green'), dn: tok('dn', 'red'), gold: tok('gold', 'orange'), blue: tok('blue2', 'dodgerblue'), tx: tok('tx', 'white'), tx2: tok('tx2', 'gray'), cy: tok('teal', 'teal') };
}
/** The click target under a point: the nearest registered hit within `reach` px, or null. hits = [[key, x, y], ...]. */
export function hitAt(hits, x, y, reach = 26) {
  let best = null, bd = reach * reach;
  for (const [k, hx, hy] of hits ?? []) { const d = (hx - x) ** 2 + (hy - y) ** 2; if (d <= bd) { bd = d; best = k; } }
  return best;
}

/** The eight policy rates in words above the globe. rows = [[ccy, 'x.xx%', asOf], ...] from the page's policy-rate read. */
export function ratesRow(rows) {
  const r = (rows ?? []).filter(x => x[1] && x[1] !== '–'); if (!r.length) return '';
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<span class="lbl">Policy rates</span> ${r.map(([c, t, d]) => `<span${d ? ` title="as of ${e(d)}"` : ''}><b>${e(c)}</b> ${e(t)}</span>`).join(' ')} <span class="g3d-note">Pillars stop at 20%: a bank above that is marked "above 20%" and is not drawn to scale.</span>`;
}
export function mountGlobe3d({ doc = document, win = window } = {}) {
  if (!on('widget.globe3d') || doc.getElementById('g3d')) return false;
  const anchor = doc.getElementById('wstrip'); if (!anchor) return false;
  const style = doc.createElement('style'); style.id = 'globe3dStyle'; style.textContent = CSS; doc.head.appendChild(style);
  let open = false; try { open = win.localStorage.getItem(LS) === '1'; } catch (e) { open = false; }
  anchor.insertAdjacentHTML('afterend', `<details class="card" id="g3d" data-surface="widget.globe3d" style="padding:10px 14px"><summary><span class="lbl">The money globe · 3D</span><span class="g3d-note">policy rates, bank credit and rate gaps on a live Earth: day and night, who is open, who is strong today</span><span class="g3d-open"></span></summary><div id="g3d-rates"></div><div id="g3d-stage"><canvas class="g3d-2d" aria-label="The money globe: drag to turn, click a country or a button"></canvas><div id="g3d-msg"></div></div></details>`);
  const box = doc.getElementById('g3d'), stage = doc.getElementById('g3d-stage'), cv = stage.querySelector('canvas.g3d-2d'), ctx = cv.getContext('2d'), msgEl = doc.getElementById('g3d-msg');
  const say = t => { msgEl.textContent = t || ''; };
  const tok = (n, d) => win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim() || d;
  const getJson = async u => { const r = await win.fetch(u, { credentials: 'same-origin' }); if (r.ok) return r.json(); const j = await r.json().catch(() => null); if (j?.ok === false && j.error) return j; throw new Error(`The server answered ${r.status}`); };
  const st = { yaw: 0.35, pitch: -0.45, zoom: 1, sel: null, drag: null, spin: false, pan: null };
  const api = { ID: 'g3d-stage', st, win, doc, jf: getJson, blip() { /* the terminal is silent */ }, setView() { /* one view only */ } };
  let H = null, pipe = null, building = null, raf = 0, last = 0, t0 = 0, C = themePalette(tok), cAt = 0, hits = [], failed = false, seen = true;

  async function build() {
    if (H || building || failed) return building;
    say('Loading the globe…');
    building = (async () => {
      try {
        const [GL, MG] = await Promise.all([import('./jarvisGL.js'), import('./jarvisViewMoneyGlobe.js')]);
        await GL.loadThree();
        const h = GL.glStandalone({ win, doc, mount: stage }); if (!h) throw new Error('This browser has no WebGL, so the globe cannot be drawn.');
        MG.moneyGlobeEnter(api);
        const inst = await MG.setupMoneyGlobe(GL.threeLib(), h, api);
        H = h; pipe = h.pipeline(inst); say('');
      } catch (e) { failed = true; say(`The globe could not start: ${e?.message ?? e}`); }
      building = null;
    })();
    return building;
  }
  const helixOpen = () => { const j = doc.getElementById('jarvis'); return !!j && j.isConnected && !j.hidden && win.getComputedStyle(j).display !== 'none'; };
  function frame(now) {
    raf = 0;
    if (!box.open || !H || !pipe) return;
    if (!seen || helixOpen() || doc.visibilityState === 'hidden') { raf = win.requestAnimationFrame(frame); return; }      // folded away, off screen, or under the HUD: nothing is drawn
    const w = stage.clientWidth, h = stage.clientHeight; if (w < 40 || h < 40) { raf = win.requestAnimationFrame(frame); return; }
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    if (H.resize(pipe, w, h, dpr) || cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (now - cAt > 1000) { cAt = now; C = themePalette(tok); }
    if (!t0) { t0 = now; last = now; }
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; hits = [];
    const g = { t, dt, W: w, H: h, C, fade: 1, compact: w < 720, cinema: false, cx: w / 2, top: 0, hit: (k, x, y) => hits.push([k, x, y]) };
    try {
      H.kit.tick(t); pipe.inst.update(t, dt, api, g); pipe.composer.render();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); pipe.inst.overlay(ctx, g, api, H);
    } catch (e) { failed = true; say(`The globe stopped: ${e?.message ?? e}`); return; }
    raf = win.requestAnimationFrame(frame);
  }
  // the rates wanted first stay in view whichever way the globe is turned (review 2026-12-29: USD and JPY sat on the far side); the site's one policy-rate read
  const pin = () => { const el = doc.getElementById('g3d-rates'); if (el) el.innerHTML = ratesRow(win.deskPolicyRow?.() ?? []); };
  const kick = () => { if (box.open) pin(); if (box.open && !raf && !failed) build().then(() => { if (box.open && H && !raf) raf = win.requestAnimationFrame(frame); }); };

  // drag to turn; a press that does not move is a click on the nearest button, pillar or label
  let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, moved: false }; st.drag = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* old browser */ } });
  cv.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
    if (down.moved) { st.yaw -= dx * 0.008; st.pitch = Math.max(-1.6, Math.min(0.9, st.pitch - dy * 0.006)); down.x = e.clientX; down.y = e.clientY; }
  });
  const up = e => {
    if (!down) return; const was = down; down = null; st.drag = null;
    if (!was.moved) { const r = cv.getBoundingClientRect(), k = hitAt(hits, e.clientX - r.left, e.clientY - r.top); st.sel = k ?? null; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { down = null; st.drag = null; });
  cv.addEventListener('dblclick', () => { st.zoom = st.zoom > 1.2 ? 1 : 1.7; });      // the wheel stays the page's: a double click zooms in and back out

  box.open = open;
  box.addEventListener('toggle', () => { try { win.localStorage.setItem(LS, box.open ? '1' : '0'); } catch (e) { /* private window */ } kick(); });
  try { new win.IntersectionObserver(es => { seen = es.some(x => x.isIntersecting); }).observe(stage); } catch (e) { seen = true; }
  kick();
  win.deskGlobe3d = { open: () => { box.open = true; box.scrollIntoView({ block: 'start', behavior: 'smooth' }); kick(); return true; }, isOpen: () => box.open };
  return true;
}

if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { mountGlobe3d(); } catch (e) { console.warn('globe 3d', e); } };
  if (globalThis.deskAccessState) go(); else addEventListener('deskaccess', go, { once: true });
}
