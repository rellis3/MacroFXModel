// js/terminal/fxMorningView.js: draws the morning question (js/terminal/fxMorningCore.js) into [data-fxm], the first block of Today (panel.ov.fxmorning).
// Reads the site already serves: the one strength read (the same core answer every other strength display uses), /api/core/range-used, /api/core/bias-call,
// /api/cot-state, the desk run's currency views (the page's own D.ccy) and, for the listed markets only, /api/core/morning-sheet. Nothing is posted.
// Redrawn with the live layer, asked for again at most once a minute.
import { fromCore } from './ccyStrengthRead.js';
import { build, html, CSS } from './fxMorningCore.js';
import { world, whys, worldHtml, whyHtml, CSS as WCSS } from './worldStoryCore.js';

if (typeof document !== 'undefined') {
  if (!document.getElementById('fxm-css')) { const st = document.createElement('style'); st.id = 'fxm-css'; st.textContent = CSS + WCSS; document.head.appendChild(st); }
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
    paint(); sheets().catch(e => console.warn('currencies and pairs: sheets', e)); story().catch(e => console.warn('world story', e));
  }
  // THE WORLD STORY and the why of each currency (owner, 2026-12-30; js/terminal/worldStoryCore.js): the routes behind the Rates, Macro, Positioning, News and Calendar tabs, read
  // together every ten minutes (the live prices every minute). A route that does not answer leaves its sentence out; nothing here can start a paid call.
  const W = { at: 0, busy: false, raw: {} }, LONG = 10 * 60_000, PATHS = { rates: 'world-rates', priced: 'priced-vs-desk', risk: 'core/risk-state', stress: 'world-stress', yields: 'global-yields', news: 'desk-news', cal: 'core/event-calendar', rr: 'core/rates-read', sz: 'core/surprise-z', cot: 'core/cot', live: 'market-live' };
  async function story() {
    if (W.busy) return; const old = Date.now() - W.at > LONG, ks = Object.keys(PATHS).filter(k => old || k === 'live' || k === 'news'); W.busy = true;
    try { await Promise.all(ks.map(async k => { const r = await j(`/api/${PATHS[k]}`).catch(() => null); if (r) W.raw[k] = r; })); if (old) W.at = Date.now(); } finally { W.busy = false; }
    paint();
  }
  const extras = () => {
    const r = W.raw; if (!W.at || !S.raw?.strength) return {};
    try {
      const i = { ...r, news: r.news?.items ?? [], cal: r.cal?.data?.rows ?? null, now: Date.now() }, H = S.raw.strength.horizons ?? {}, wk = Object.fromEntries((H['1W']?.scores ?? []).map(s => [s.ccy, s.score]));
      return { world: worldHtml(world(i), { at: `read ${new Date(W.at).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })} London` }), whys: H.TODAY?.available ? whys(H.TODAY.scores, wk, i) : null, whyHtml };
    } catch (e) { console.warn('world story', e); return {}; }
  };
  const TABS = { rates: ['macro', '#macro/policy'], yields: ['macro', '#macro/rates'], news: ['news'], cal: ['cal'], risk: ['overview', '#overview/risk'] };
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ws-go]'), g = b && TABS[b.dataset.wsGo]; if (!g) return; if (g[0] === 'overview') { globalThis.openOverviewSection?.('risk'); return; } document.querySelector(`#tabs [data-t="${g[0]}"]`)?.click(); if (g[1]) location.hash = g[1]; });
  function paint() { const box = document.querySelector('[data-fxm]'); if (box && S.view) { put(box, html(S.view, S.pick, extras())); box.classList.add('ready'); } }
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
