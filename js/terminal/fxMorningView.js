// js/terminal/fxMorningView.js: draws the morning question (js/terminal/fxMorningCore.js) into [data-fxm], the first block of Today (panel.ov.fxmorning).
// Three reads the site already serves: the one strength read (ccyStrengthRead.load, shared with every other strength display, so the numbers match at any
// moment), /api/core/range-used and /api/core/bias-call. Nothing is posted. Redrawn with the live layer, asked for again at most once a minute.
import { fromCore } from './ccyStrengthRead.js';
import { build, html, CSS } from './fxMorningCore.js';

if (typeof document !== 'undefined') {
  if (!document.getElementById('fxm-css')) { const st = document.createElement('style'); st.id = 'fxm-css'; st.textContent = CSS; document.head.appendChild(st); }
  const KEEP = 60_000, S = { at: 0, busy: false, view: null, pick: null };
  const on = id => globalThis.deskSurfaceOn?.(id) ?? true;
  const vis = e => !!e && e.offsetParent !== null;
  const j = async u => { const r = await fetch(u, { cache: 'no-store', credentials: 'same-origin' }); return r.ok ? r.json() : null; };
  const put = (e, t) => { if (e.innerHTML !== t) e.innerHTML = t; };
  async function load() {
    if (S.busy) return; S.busy = true;
    try {
      const [cs, ru, bc] = await Promise.all([j('/api/core/ccy-strength').catch(() => null), j('/api/core/range-used').catch(() => null), j('/api/core/bias-call').catch(() => null)]);
      S.view = build({ strength: fromCore(cs), used: ru?.data ?? null, calls: bc?.data?.calls ?? null });
    } catch (e) { console.warn('currencies and pairs', e); } finally { S.busy = false; S.at = Date.now(); }
    paint();
  }
  function paint() { const box = document.querySelector('[data-fxm]'); if (box && S.view) { put(box, html(S.view, S.pick)); box.classList.add('ready'); } }
  function draw() {
    const box = document.querySelector('[data-fxm]'); if (document.hidden || !box || !on('panel.ov.fxmorning') || !vis(box)) return;
    paint(); if (Date.now() - S.at > KEEP) load();
  }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxm-ccy]'); if (b) { S.pick = S.pick === b.dataset.fxmCcy ? null : b.dataset.fxmCcy; paint(); } });
  const open = e => { const r = e.target.closest?.('[data-fxm-open]'); if (r && (e.type === 'click' || e.key === 'Enter')) globalThis.openPairPage?.(r.dataset.fxmOpen); };
  document.addEventListener('click', open); document.addEventListener('keydown', open);
  addEventListener('marketlive', draw); addEventListener('ovsection', () => setTimeout(draw, 60));
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; const b = document.querySelector('[data-fxm]:not(.ready)'); if (vis(b)) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  globalThis.fxMorning = { draw, view: () => S.view };
  draw();
}
