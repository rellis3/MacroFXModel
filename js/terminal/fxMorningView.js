// js/terminal/fxMorningView.js: draws the morning question (js/terminal/fxMorningCore.js) into [data-fxm], the first block of Today (panel.ov.fxmorning).
// Reads the site already serves: the one strength read (the same core answer every other strength display uses), /api/core/range-used, /api/core/bias-call,
// /api/cot-state, the desk run's currency views (the page's own D.ccy) and, for the listed markets only, /api/core/morning-sheet. Nothing is posted.
// Redrawn with the live layer, asked for again at most once a minute.
import { dayWords } from './shutDay.js';
import { fromCore, endsOf } from './ccyStrengthRead.js';
import { build, html, CSS } from './fxMorningCore.js';
import { loadStory, storyInputs } from './storyData.js';
import { world, whys, worldHtml, CSS as WCSS } from './worldStoryCore.js';
import { brief, briefHtml, plainWhyHtml, moreHtml, shutToday, CSS as PCSS } from './todayPlain.js'; import { newsSay } from './tabsPlain.js';
import { together, togetherLine, togetherHtml } from './togetherCore.js';
import { farLine, boardNow } from './howFar.js'; import { driversHtml, CSS as DCSS } from './driversPicture.js';
import { leansOn } from './leansOff.js'; import { biasHtml, CSS as BCSS } from './macroBiasCard.js'; import { CSS as SCSS } from './storyChangeCard.js'; import { positionedHtml, dueHtml, pastWanted, CSS as LCSS } from './morningLetter.js'; import { pastLoader } from './pastPrints.js';

if (typeof document !== 'undefined') {
  if (!document.getElementById('fxm-css')) { const st = document.createElement('style'); st.id = 'fxm-css'; st.textContent = CSS + WCSS + BCSS + SCSS + LCSS + PCSS + DCSS; document.head.appendChild(st); }
  const KEEP = 60_000, S = { at: 0, busy: false, view: null, pick: null, raw: null, sheets: {} };
  const on = id => globalThis.deskSurfaceOn?.(id) ?? true;
  const vis = e => !!e && e.offsetParent !== null;
  const j = async u => { const r = await fetch(u, { cache: 'no-store', credentials: 'same-origin' }); return r.ok ? r.json() : null; };
  const put = (e, t) => { if (e._t === t) return; const op = [...e.querySelectorAll('details[data-keep][open]')].map(d => d.dataset.keep); e._t = t; e.innerHTML = t; for (const k of op) e.querySelector(`details[data-keep="${k}"]`)?.setAttribute('open', ''); };
  // the desk's bullish / bearish mark on each currency left this block (owner, 2026-12-30, item 4 of the list: the analysts' up and down reads); its score is in Record
  const make = () => { if (S.raw) S.view = build({ ...S.raw, sheets: S.sheets }); };
  const wanted = () => { const v = S.view; if (!v?.ok) return []; const pk = S.pick ? v.all.filter(p => p.base === S.pick || p.quote === S.pick) : []; return [...new Set([...v.pairs, ...v.others, ...pk].map(p => p.name))]; };
  async function sheets() {
    const need = wanted().filter(n => !S.sheets[n] || Date.now() - S.sheets[n]._at > KEEP); if (!need.length) return;
    const r = await j(`/api/core/morning-sheet?markets=${encodeURIComponent(need.join(','))}`).catch(() => null);
    for (const [n, s] of Object.entries(r?.sheets ?? {})) S.sheets[n] = { ...s, _at: Date.now() };
    make(); paint();
  }
  async function load() {
    if (S.busy) return; S.busy = true;
    loadStory().catch(() => {});   // asked for at the same moment, not after the board has answered (1 Jan 2027)
    try {
      const [cs, ru, bc, cot] = await Promise.all([j('/api/core/ccy-strength').catch(() => null), j('/api/core/range-used').catch(() => null), j('/api/core/bias-call').catch(() => null), j('/api/cot-state').catch(() => null)]);
      S.raw = { strength: fromCore(cs), used: ru?.data ?? null, calls: bc?.data?.calls ?? null, cot: cot?.ok ? cot : null }; make();
    } catch (e) { console.warn('currencies and pairs', e); } finally { S.busy = false; S.at = Date.now(); }
    paint(); sheets().catch(e => console.warn('currencies and pairs: sheets', e)); story().catch(e => console.warn('world story', e));
  }
  // the Chain tab's "What is due" button (the week ahead moved here, 2 Jan 2027)
  document.addEventListener('click', e => { if (!e.target.closest?.('[data-week-go]')) return; document.querySelector('#tabs [data-t="overview"]')?.click(); globalThis.openOverviewSection?.('today'); setTimeout(() => document.querySelector('[data-fxm] [data-due]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 500); });
  // THE WORLD STORY and the why of each currency (owner, 2026-12-30; js/terminal/worldStoryCore.js): the routes behind the Rates, Macro, Positioning, News and Calendar tabs, read
  // together by js/terminal/storyData.js, which the Pair page shares. A route that does not answer leaves its sentence out; nothing here can start a paid call.
  const story = async () => { if (await loadStory()) paint(); };
  // WHICH MARKETS MOVE TOGETHER (js/terminal/togetherCore.js): the Correlations tab's own panel, finished daily closes, so asked for once every six hours
  const T = { at: 0, v: null }, corr = () => { if (Date.now() - T.at < (T.v ? 6 * 36e5 : 5 * 60_000)) return; T.at = Date.now(); j('/api/corr-terminal').then(r => { const v = together(r); if (v) { T.v = v; paint(); } }).catch(() => {}); };
  // a short line for each economy (/api/core/economy-line, drawn by economyLineHtml when its module is on the page): asked for every ten minutes, and nothing is drawn when it does not answer
  const EC = { at: 0, v: null }, econ = () => { if (!globalThis.economyLineHtml || Date.now() - EC.at < 10 * 60_000) return; EC.at = Date.now(); j('/api/core/economy-line').then(r => { if (r?.ok) { EC.v = r; paint(); } }).catch(() => {}); };
  const econHtml = () => { try { return EC.v ? globalThis.economyLineHtml?.(EC.v, { compact: true }) ?? '' : ''; } catch (e) { console.warn('economy line', e); return ''; } };
  // how the last prints of each release due landed (js/terminal/pastPrints.js): asked for once the calendar is in
  const PAST = pastLoader(u => j(u));
  const extras = () => {
    const i = storyInputs(); if (!i || !S.raw?.strength) return {};
    PAST.ask(pastWanted(i.cal, null), paint).catch(() => {});
    try {
      i.story = newsSay(i)?.rows ?? []; i.shut = shutToday(i.now ?? Date.now()); i.far = farLine(boardNow(), i.live, i.lines?.data); i.together = togetherLine(T.v, { gold: i.live?.markets?.GOLD?.chgPct, usd: i.today?.USD, live: i.live }); i.ends = S.raw.strength.horizons?.TODAY?.available ? endsOf(S.raw.strength.horizons.TODAY) : null;
      const H = S.raw.strength.horizons ?? {}, wk = Object.fromEntries((H['1W']?.scores ?? []).map(s => [s.ccy, s.score]));
      const ws = H.TODAY?.available ? whys(H.TODAY.scores, wk, i) : null; if (ws) for (const x of Object.values(ws)) x.sp = i.live?.markets?.SPX500?.chgPct ?? null;
      return { world: driversHtml(i.drivers) + briefHtml(brief(S.view, i), worldHtml(world(i), { at: `read ${new Date(i.readAt).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })} London` }) + togetherHtml(T.v)) + econHtml(), after: positionedHtml(i.cot) + (leansOn() ? biasHtml(i.bias, i.live?.markets) : '') + dueHtml(i.cal, leansOn() ? i.bias : null, Date.now(), PAST.get), whys: ws, whyHtml: plainWhyHtml, moreHtml };
    } catch (e) { console.warn('world story', e); return {}; }
  };
  const TABS = { rates: ['macro', '#macro/policy'], yields: ['macro', '#macro/rates'], news: ['news'], cal: ['cal'], world: ['world'], risk: ['overview', '#overview/risk'] };
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ws-go]'), g = b && TABS[b.dataset.wsGo]; if (!g) return; if (g[0] === 'overview') { globalThis.openOverviewSection?.('risk'); return; } document.querySelector(`#tabs [data-t="${g[0]}"]`)?.click(); if (g[1]) location.hash = g[1]; });
  // the first drawing waits for the story (eight seconds at most), so the page lands once in place of growing from the top (2026-12-30)
  const born = Date.now(), wait = () => { const on = !storyInputs() && Date.now() - born < 8000; if (on && !S.late) S.late = setTimeout(paint, 8100 - (Date.now() - born)); return on; };
  function paint() { const box = document.querySelector('[data-fxm]'); if (box && S.view && !wait()) { { const si = storyInputs(); put(box, (si ? '' : '<p class="muted" role="status" style="margin:0 0 10px">The reasons are still loading. They appear here as soon as the yields and headlines arrive.</p>') + dayWords(html(S.view, S.pick, extras()), si?.live, si?.now)); } box.classList.add('ready'); } }
  function draw() {
    const box = document.querySelector('[data-fxm]'); if (document.hidden || !box || !on('panel.ov.fxmorning') || !vis(box)) return;
    paint(); corr(); econ(); if (Date.now() - S.at > KEEP) load();
  }
  // the hand-off to Currencies (site map 2.1): the chip's small "why" opens that tab on the currency; the chip itself still lists the currency's pairs
  document.addEventListener('click', e => { const w = e.target.closest?.('[data-fxm-why]'); if (w) globalThis.openCurrency?.(w.dataset.fxmWhy); });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxm-ccy]'); if (b) { S.pick = S.pick === b.dataset.fxmCcy ? null : b.dataset.fxmCcy; paint(); sheets().catch(() => {}); } });
  const open = e => { const r = e.target.closest?.('[data-fxm-open]'); if (r && (e.type === 'click' || e.key === 'Enter')) globalThis.openPairPage?.(r.dataset.fxmOpen); };
  document.addEventListener('click', open); document.addEventListener('keydown', open);
  addEventListener('marketlive', draw); addEventListener('ovsection', () => setTimeout(draw, 60));
  let t = null; new MutationObserver(() => { const n = document.querySelector('[data-fxm]:not(.ready)'); if (n && S.view && vis(n)) paint(); if (t) return; t = setTimeout(() => { t = null; const b = document.querySelector('[data-fxm]:not(.ready)'); if (vis(b)) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  globalThis.fxMorning = { draw, view: () => S.view };
  draw();
}
