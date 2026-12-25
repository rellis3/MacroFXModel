// js/learn/kit.js: the few page helpers the five Education Terminal games share (canvas, lines, formatting).
export const $ = id => document.getElementById(id);
export const C = { bg: '#0a0f21', mute: '#a3abcb', ink: '#eef0fb', you: '#a596ff', gold: '#e9bd62', up: '#3fcf8e', down: '#f0697a', faint: '#4a5690' };
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const show = (...ids) => ids.forEach(i => { $(i).hidden = false; });
export const hide = (...ids) => ids.forEach(i => { $(i).hidden = true; });
export const money = v => (Math.round(v) < 0 ? '−' : '') + '£' + Math.abs(Math.round(v)).toLocaleString('en-GB');
export const signed = (v, d = 1) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d);

/** A canvas that is sharp on any screen. draw(ctx, w, h) runs on each call of the returned paint(), and when the width changes. */
export function board(cv, height, draw) {
  const g = cv.getContext('2d');
  const paint = () => {
    const w = cv.clientWidth, h = typeof height === 'function' ? height(innerWidth) : height, r = Math.min(devicePixelRatio || 1, 2);
    if (!w) return;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px'; }
    g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, w, h); draw(g, w, h);
  };
  new ResizeObserver(paint).observe(cv.parentElement);
  return paint;
}
export function line(g, pts, color, width = 2, dash = []) {
  if (!pts.length) return;
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.setLineDash(dash); g.stroke(); g.setLineDash([]);
}
export function text(g, s, x, y, color = C.mute, align = 'left', size = 13, weight = 500) {
  g.fillStyle = color; g.font = `${weight} ${size}px Inter,system-ui,sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
/** Runs step(0..1) over ms, then resolves. With reduced motion it jumps to the end. */
export const play = (ms, step) => new Promise(done => {
  if (calm) { step(1); done(); return; }
  const t0 = performance.now(), f = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); step(k); if (k < 1) requestAnimationFrame(f); else done(); };
  requestAnimationFrame(f);
});
export const wait = ms => new Promise(r => setTimeout(r, ms));
/** A row of choices: <fieldset class="seg" id data-v="chosen"><legend/><div><button data-v>. Returns a function that reads the choice. */
export function seg(id, onPick) {
  const f = $(id), set = v => { f.dataset.v = v; f.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); };
  set(f.dataset.v);
  f.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); onPick?.(b.dataset.v); } });
  return () => f.dataset.v;
}
/** A fresh game each visit; ?seed=123 repeats one. */
export const seed = () => { const s = +new URLSearchParams(location.search).get('seed'); return s > 0 ? s : Math.floor(Math.random() * 1e9) + 1; };
export const reveal = id => { show(id); $(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); };
