// js/terminal/fxMorningView.js: draws the morning question (js/terminal/fxMorningCore.js) into [data-fxm], the first block of Today (panel.ov.fxmorning).
// Reads the site already serves: the one strength read (the same core answer every other strength display uses), /api/core/range-used, /api/core/bias-call,
// /api/cot-state, the desk run's currency views (the page's own D.ccy) and, for the listed markets only, /api/core/morning-sheet. Nothing is posted.
// Redrawn with the live layer, asked for again at most once a minute.
import { fromCore } from './ccyStrengthRead.js';
import { build, html, CSS } from './fxMorningCore.js';

if (typeof document !== 'undefined') {
  if (!document.getElementById('fxm-css')) { const st = document.createElement('style'); st.id = 'fxm-css'; st.textContent = CSS; document.head.appendChild(st); }
  const KEEP = 60_000, S = { at: 0, busy: false, view: null, pick: null, raw: null, sheets: {} };
  const on = id => globalThis.deskSurfaceOn?.(id) ?? true;
  const vis = e => !!e && e.offsetParent !== null;
  const j = async u => { const r = await fetch(u, { cache: 'no-store', credentials: 'same-origin' }); return r.ok ? r.json() : null; };
  const put = (e, t) => { if (e.innerHTML !== t) e.innerHTML = t; };
  // the page script's own `let D` (the desk run and its currency views); a module can read it, and a page without one has no desk column
  const desk = () => { try { return (typeof D === 'undefined' ? globalThis.D : D)?.ccy ?? null; } catch { return null; } };
  const make = () => { if (S.raw) S.view = build({ ...S.raw, desk: desk(), sheets: S.sheets }); };
  const wanted = () => { const v = S.view; if (!v?.ok) return []; const pk = S.pick ? v.all.filter(p => p.base === S.pick || p.quote === S.pick) : []; return [...new Set([...v.pairs, ...v.others, ...pk].map(p => p.name))]; };
  async function sheets() {
    const need = wanted().filter(n => !S.sheets[n] || Date.now() - S.sheets[n]._at > KEEP); if (!need.length) return;
    const r = await j(`/api/core/morning-sheet?markets=${encodeURIComponent(need.join(','))}`).catch(() => null);
    for (const [n, s] of Object.entries(r?.sheets ?? {})) S.sheets[n] = { ...s, _at: Date.now() };
    make(); paint();
  }
  async function load() {
    if (S.busy) return; S.busy = true;
    try {
      const [cs, ru, bc, cot] = await Promise.all([j('/api/core/ccy-strength').catch(() => null), j('/api/core/range-used').catch(() => null), j('/api/core/bias-call').catch(() => null), j('/api/cot-state').catch(() => null)]);
      S.raw = { strength: fromCore(cs), used: ru?.data ?? null, calls: bc?.data?.calls ?? null, cot: cot?.ok ? cot : null }; make();
    } catch (e) { console.warn('currencies and pairs', e); } finally { S.busy = false; S.at = Date.now(); }
    paint(); sheets().catch(e => console.warn('currencies and pairs: sheets', e));
  }
  function paint() { const box = document.querySelector('[data-fxm]'); if (box && S.view) { put(box, html(S.view, S.pick)); box.classList.add('ready'); } }
  function draw() {
    const box = document.querySelector('[data-fxm]'); if (document.hidden || !box || !on('panel.ov.fxmorning') || !vis(box)) return;
    paint(); if (Date.now() - S.at > KEEP) load();
  }
  // the hand-off to Currencies (site map 2.1): the chip's small "why" opens that tab on the currency; the chip itself still lists the currency's pairs
  document.addEventListener('click', e => { const w = e.target.closest?.('[data-fxm-why]'); if (w) globalThis.openCurrency?.(w.dataset.fxmWhy); });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxm-ccy]'); if (b) { S.pick = S.pick === b.dataset.fxmCcy ? null : b.dataset.fxmCcy; paint(); sheets().catch(() => {}); } });
  const open = e => { const r = e.target.closest?.('[data-fxm-open]'); if (r && (e.type === 'click' || e.key === 'Enter')) globalThis.openPairPage?.(r.dataset.fxmOpen); };
  document.addEventListener('click', open); document.addEventListener('keydown', open);
  addEventListener('marketlive', draw); addEventListener('ovsection', () => setTimeout(draw, 60));
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; const b = document.querySelector('[data-fxm]:not(.ready)'); if (vis(b)) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  globalThis.fxMorning = { draw, view: () => S.view };
  draw();
}
