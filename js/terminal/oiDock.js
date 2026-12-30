// js/terminal/oiDock.js: the OI Replay tab's right-hand dock (owner 2026-12-23: a bigger chart, with the selected day and the practice ticket as
// dockable panels). Each panel is docked beside the chart, floating over the page, or closed; a rail on the right edge opens and closes them, and the
// chart takes whatever room the dock gives up. The places are kept in this browser. No data and no network here.
const KEY = 'deskOiDock.v1';
export const PANES = [['ticket', 'Practice ticket'], ['day', 'Selected day']];
export const WIDTH = { min: 300, max: 680, def: 420 };
const STATES = ['dock', 'float', 'off'];
// 2026-12-30 (site map 2.20): the Practice ticket starts folded to its tab on the right edge and opens when Replay is pressed; a place the reader chose is kept
export const START = { ticket: 'off', day: 'dock' };
const clamp = (v, lo, hi) => Math.min(Math.max(lo, hi), Math.max(lo, v)), num = (v, d) => (Number.isFinite(v) ? v : d);

/** Saved settings -> valid ones (anything odd falls back to docked). */
export function cleanDock(s) {
  const o = { w: clamp(num(s?.w, WIDTH.def), WIDTH.min, WIDTH.max), panes: {} };
  for (const [id] of PANES) {
    const p = s?.panes?.[id] ?? {}, own = STATES.includes(p.state), st = own ? p.state : START[id] ?? 'dock';
    o.panes[id] = { state: st, auto: !own || p.auto === true, back: p.back === 'float' ? 'float' : 'dock', x: num(p.x, null), y: num(p.y, null), w: num(p.w, null), h: num(p.h, null) };
  }
  return o;
}
/** A floating panel's box, kept where its header can always be reached. */
export function floatBox(p, vw, vh, i = 0) {
  const w = clamp(p.w ?? 420, 280, vw - 16), h = clamp(p.h ?? Math.round(vh * 0.6), 160, vh - 16);
  return { w, h, x: clamp(p.x ?? vw - w - 70 - i * 36, 8, vw - w - 8), y: clamp(p.y ?? 90 + i * 44, 8, vh - 60) };
}
/** The rail's button: close what is open, reopen it where it was. */
export const toggled = p => (p.state === 'off' ? { ...p, state: p.back } : { ...p, back: p.state, state: 'off' });

/** grid holds [data-pane] shells, a .or-right column, a .or-rail and a .or-size handle. onLayout(phase) is called 'before' and 'after' the chart's room changes. */
export function attachOiDock({ grid, win = window, store = null, onLayout = () => {} }) {
  let saved = null; try { saved = JSON.parse(store?.getItem(KEY) || 'null'); } catch { /* defaults */ }
  const st = cleanDock(saved), rail = grid.querySelector('.or-rail'), size = grid.querySelector('.or-size');
  const pane = id => grid.querySelector(`[data-pane="${id}"]`), save = () => { try { store?.setItem(KEY, JSON.stringify({ ...st, panes: Object.fromEntries(Object.entries(st.panes).map(([k, p]) => [k, p.auto && p.opened ? { ...p, state: START[k] ?? 'dock', opened: undefined } : p])) })); } catch { /* private window */ } };   // a panel opened by Replay, not by the reader, is saved as it starts
  const small = () => !!win.matchMedia?.('(max-width: 1100px)').matches;   // a narrow page stacks everything: nothing floats there
  let drag = null, seen = null;

  function apply() {
    PANES.forEach(([id], i) => {
      const el = pane(id), p = st.panes[id], fl = p.state === 'float' && !small();
      el.hidden = p.state === 'off'; el.classList.toggle('float', fl);
      const b = fl ? floatBox(p, win.innerWidth, win.innerHeight, i) : null;
      Object.assign(el.style, b ? { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' } : { left: '', top: '', width: '', height: '' });
      const f = el.querySelector('[data-dock="float"]'); f.textContent = fl ? '⇥' : '⧉'; f.title = fl ? 'Dock it on the right' : 'Float it over the page'; f.setAttribute('aria-label', f.title);
      const r = rail.querySelector(`[data-rail="${id}"]`); r.setAttribute('aria-pressed', String(p.state !== 'off')); r.title = p.state === 'off' ? 'Open this panel' : 'Close this panel';
    });
    const docked = PANES.some(([id]) => { const s = st.panes[id].state; return s === 'dock' || (s === 'float' && small()); });
    grid.classList.toggle('nodock', !docked); grid.style.setProperty('--or-dock-w', st.w + 'px');
  }
  function change(fn) { onLayout('before'); fn(); save(); apply(); onLayout('after'); }
  function onClick(e) {
    const r = e.target.closest?.('[data-rail]'), b = e.target.closest?.('[data-dock]');
    if (r) { const id = r.dataset.rail; change(() => { st.panes[id] = { ...toggled(st.panes[id]), auto: false }; }); }
    else if (b) { const id = b.closest('[data-pane]').dataset.pane, p = st.panes[id]; change(() => { p.auto = false; if (b.dataset.dock === 'close') st.panes[id] = toggled(p); else p.state = p.state === 'float' ? 'dock' : 'float'; }); }
  }
  function onDown(e) {
    if (e.button) return;
    if (e.target === size) { onLayout('before'); drag = { kind: 'size', x: e.clientX, w: st.w }; }
    else {
      const h = e.target.closest?.('.or-ph'), el = h?.closest('[data-pane].float'); if (!el || e.target.closest('button')) return;
      const r = el.getBoundingClientRect(); drag = { kind: 'move', id: el.dataset.pane, dx: e.clientX - r.left, dy: e.clientY - r.top };
    }
    e.preventDefault(); try { grid.setPointerCapture(e.pointerId); } catch { /* fine */ }
  }
  function onMove(e) {
    if (!drag) return;
    if (drag.kind === 'size') st.w = clamp(drag.w + drag.x - e.clientX, WIDTH.min, Math.min(WIDTH.max, win.innerWidth * 0.5));
    else { const p = st.panes[drag.id]; p.x = e.clientX - drag.dx; p.y = e.clientY - drag.dy; const b = floatBox(p, win.innerWidth, win.innerHeight); p.x = b.x; p.y = b.y; }
    apply();
  }
  function onUp() {
    if (drag) { const was = drag.kind; drag = null; save(); if (was === 'size') onLayout('after'); return; }
    // the browser's own corner grip resized a floating panel: remember the size
    for (const [id] of PANES) { const el = pane(id), p = st.panes[id]; if (!el.classList.contains('float')) continue; const w = el.offsetWidth, h = el.offsetHeight; if (w && h && (w !== p.w || h !== p.h)) { p.w = w; p.h = h; save(); } }
  }
  const onKey = e => { if (e.target !== size || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); change(() => { st.w = clamp(st.w + (e.key === 'ArrowLeft' ? 20 : -20), WIDTH.min, WIDTH.max); }); };
  const onResize = () => { const k = `${win.innerWidth}x${win.innerHeight}`; if (k !== seen) { seen = k; apply(); } };
  grid.addEventListener('click', onClick); grid.addEventListener('pointerdown', onDown); grid.addEventListener('pointermove', onMove);
  grid.addEventListener('pointerup', onUp); grid.addEventListener('pointercancel', onUp); grid.addEventListener('keydown', onKey); win.addEventListener?.('resize', onResize);
  apply();
  /** Open a panel that is still shut only because it starts that way (never one the reader closed). Not saved: it starts shut again next visit. */
  function open(id) { const p = st.panes[id]; if (!p || p.state !== 'off' || !p.auto) return false; onLayout('before'); st.panes[id] = { ...toggled(p), auto: true, opened: true }; apply(); onLayout('after'); return true; }
  return { apply, open, get state() { return st; }, destroy() { win.removeEventListener?.('resize', onResize); for (const [t, f] of [['click', onClick], ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['keydown', onKey]]) grid.removeEventListener(t, f); } };
}
