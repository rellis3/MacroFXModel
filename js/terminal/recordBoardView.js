// js/terminal/recordBoardView.js: draws the one records table (js/terminal/recordBoardCore.js) into [data-recb], the first block of Record > Calls (panel.ov.records),
// folds the call panels that are empty when no market carries a call to one line (Record > Calls, Analytics and Book & history), and draws the "Studies and reference"
// fold at the foot of Record > Calls, where Evidence week now lives (site map change 3; its surface id panel.insight.evidence and its Access switch are kept).
// Reads only what the site already serves, each asked for at most once in 15 minutes and only while Record > Calls is on screen. Nothing is posted. Nothing is worked out here.
import { leansOn } from './leansOff.js'; import { biasHtml } from './macroBiasCard.js'; import { dueHtml } from './morningLetter.js';
import { build, html, callsTableHtml, CSS, EMPTY_CALLS, EMPTY_LS, emptyShut, emptyBarHtml, studiesHtml } from './recordBoardCore.js';
import { sidedCalls } from '../publishedBook.js';
import { memFold } from './memFold.js'; import { sayShock } from '../core/dayShock.js';
import { dayWords, lastDay } from './shutDay.js';

if (typeof document !== 'undefined' && !globalThis.deskRecordBoard) {
  const PAGE_CSS = `${CSS}
#overview > .sfc[data-surface="panel.ov.records"], #overview > .rb-studies, #overview > .rb-emptybar { display: none; }
#overview.ovs-on[data-ovs-sub="desk"] > .sfc[data-surface="panel.ov.records"] { display: contents; }
#overview.ovs-on[data-ovs-sub="desk"] > .sfc[data-surface="panel.ov.records"] > * { order: 4; }
#overview.ovs-on[data-ovs-sub="desk"] > .rb-emptybar { display: flex; order: 6; }
/* the day-against-the-call chips repeat a column of the calls table, so they fold with the tape they belong to */
#overview.ovs-on[data-ovs-sub="desk"] .sfc.ovs-shut[data-surface="panel.ov.booktape"] + [data-lv-against] { display: none !important; }
/* on Record the answer comes first: the Overview's own map strip and the data-age line sit at the foot of the page here (order only, nothing is hidden) */
#overview#overview.ovs-on[data-ovs-sub="desk"] .ovs-herobar, #overview#overview.ovs-on[data-ovs-sub="desk"] .sfc[data-surface="panel.ov.hero"] > *, #overview#overview.ovs-on[data-ovs-sub="desk"] > [data-lv-speeds] { order: 13; }
#overview.ovs-on[data-ovs-sub="desk"] > .rb-studies { display: block; order: 12; }
#overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] .sfc[data-surface="panel.ov.playbooks"], #overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] .sfc[data-surface="panel.ov.riskwarn"],
#overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] .sfc[data-surface="panel.ov.bookintel"], #overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] .sfc[data-surface="panel.ov.exposure"],
#overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] .sfc[data-surface="panel.ov.booktape"], #overview.ovs-on[data-ovs-sub="desk"][data-rb-empty="shut"] [data-lv-against] { display: none !important; }
#ana[data-rb-empty="shut"] .sfc[data-surface="panel.ana.risk"], #ana[data-rb-empty="shut"] .sfc[data-surface="panel.ana.scenmap"], #ana[data-rb-empty="shut"] .sfc[data-surface="panel.ana.web"],
#charts[data-rb-empty="shut"] .sfc[data-surface="panel.charts.bookflow"] { display: none !important; }`;
  if (!document.getElementById('rb-css')) { const st = document.createElement('style'); st.id = 'rb-css'; st.textContent = PAGE_CSS; document.head.appendChild(st); }
  const KEEP = 15 * 60_000, S = { at: 0, busy: false, raw: null, view: undefined, market: null, ev: null };
  const on = id => globalThis.deskSurfaceOn?.(id) ?? true;
  const vis = e => !!e && e.offsetParent !== null;
  const $ = id => document.getElementById(id);
  const j = async u => { try { const r = await fetch(u, { credentials: 'same-origin' }); return r.ok ? await r.json() : null; } catch { return null; } };
  // the page script's own `let D` (the desk run, its cards, the weekly view, the day forecast and the desk run's own record): a module can read it
  const page = () => { try { return typeof D === 'undefined' ? globalThis.D ?? null : D; } catch { return null; } };
  const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
  const stored = () => { try { const x = JSON.parse(store()?.getItem(EMPTY_LS) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
  /** The bias system's live count: how many markets carry a long or short call now. null when the cards are not in, or the bias system did not answer. */
  function liveCalls() {
    const c = page()?.cards; if (!c || !Object.keys(c).length) return null;
    if (Object.values(c).every(x => x?.call === 'UNAVAILABLE')) return null;
    try { return sidedCalls(c).length; } catch { return null; }
  }
  const linked = () => { try { const s = globalThis.deskSelection; return s?.get?.()?.inst ?? null; } catch { return null; } };
  const nice = n => (/^[A-Z]{6}$/.test(String(n ?? '')) ? `${n.slice(0, 3)}/${n.slice(3)}` : n);
  const host = () => document.querySelector('#overview [data-recb]');

  function make() {
    const d = page(), r = S.raw ?? {};
    S.view = S.raw ? build({ ...r, calls: on('panel.ov.callrecord') ? r.calls : null, pressure: on('panel.ov.sizesignals') ? r.pressure : null, lines: on('panel.macro.rangecoverage') ? r.lines : null,
      volName: nice(S.market), market: S.market, news: on('tab.news') ? r.news : null, analysts: on('panel.ana.analysts') ? r.analysts : null,
      book: on('panel.insight.evidence') ? r.book : null, desk: on('panel.ov.record') ? d?.rec?.record ?? null : null, wk: d?.wk ?? null, dfc: d?.dfc ?? null, liveCalls: liveCalls() }) : undefined;
  }
  function paint() {
    const h = host(); if (!h) return;
    make(); const t = html(S.view, { market: nice(S.market) }) + callsNow() + leansNow();
    if (h.innerHTML !== t) h.innerHTML = t;
  }
  const NAME = { NQ: 'Nasdaq 100', SPX500: 'S&P 500', US30: 'Dow 30', US2000: 'Russell 2000', DE30: 'DAX', UK100: 'FTSE 100', GOLD: 'Gold', SILVER: 'Silver', COPPER: 'Copper', PLATINUM: 'Platinum', PALLADIUM: 'Palladium', BRENT: 'Brent oil', WTI: 'US oil', NATGAS: 'Natural gas', SUGAR: 'Sugar', WHEAT: 'Wheat', CORN: 'Corn', SOYBEAN: 'Soybeans', BTCUSD: 'Bitcoin' };
  /** The calls in one table (the cards, the tape, the warnings and the book panels under it are folded). The Access switch is the call cards' own. */
  function callsNow() {
    const c = page()?.cards, L = globalThis.liveLayer?.payload?.(); if (!on('panel.ov.playbooks') || !c || !liveCalls()) return '';
    return callsTableHtml({ cards: c, live: L?.markets ?? {}, when: lastDay(L) ?? 'So far today', nice: n => NAME[n] ?? nice(n) });
  }
  /** This morning's leans and what would turn them, whole (owner, 2027-01-01: off the main pages, kept here beside their own score). */
  function leansNow() {
    const env = S.raw?.leans, i = globalThis.deskStoryInputs?.(); if (!env?.ok || leansOn()) return '';
    // copper up because of a US import tax is not a fact about Australia's exports: the lean is a frozen rule and keeps its vote, so the page says what the vote rests on
    const sh = (globalThis.stateEngines?.envs?.()?.['day-drivers']?.data?.shocks?.COPPER ?? [])[0], tax = sh?.cause?.short ? `<p class="muted" style="margin:0 0 10px">${sayShock(sh, 'Copper')}. The lean counts that as good news for the Australian dollar; a tax on US imports is not.</p>` : '';
    return memFold({ id: 'rec.leans', attrs: 'style="margin-bottom:14px"', title: 'The leans: which way the macro facts point', preview: 'over 8 years of past mornings, following them lost money after costs', body: dayWords(`${tax}${biasHtml(env, i?.live?.markets)}${dueHtml(i?.cal ?? [], env)}`, i?.live ?? globalThis.liveLayer?.payload?.()) });
  }
  async function load() {
    if (S.busy) return; S.busy = true;
    try {
      const m = linked() ?? 'EURUSD';
      const [bias, calls, pressure, news, touch, release, analysts, book, leans, lr] = await Promise.all([j('/api/core/macro-bias/record'), j('/api/core/bias-call/record'), j('/api/core/range-pressure'),
        j('/api/desk-news/record'), j('/api/core/line-touch'), j('/api/release-reactions?n=1'), j('/api/analyst-scorecard'), j('/api/evidence-week?days=30'), j('/api/core/macro-bias'), j('/api/core/line-record')]);
      S.raw = { bias, calls, pressure, news, touch, release, analysts, book, leans, lines: lr?.data ?? null }; S.market = m;
    } finally { S.busy = false; S.at = Date.now(); }
    paint();
  }
  function draw() {
    const h = host(); if (!vis(h) || !on('panel.ov.records')) return;
    paint();
    if (!S.raw || Date.now() - S.at > KEEP || (linked() && linked() !== S.market && Date.now() - S.at > 5000)) load();
  }

  // ── the empty call panels as one line ──
  function emptyBars() {
    const n = liveCalls(), st = stored(), pairs = n ? sidedCalls(page().cards).filter(([m]) => /^[A-Z]{6}$/.test(m) && !/^(SILVER|COPPER|NATGAS|BTCUSD|ETHUSD)$/.test(m)).length : 0;
    for (const [where, ids] of Object.entries(EMPTY_CALLS)) {
      const sec = $(where); if (!sec) continue;
      const first = ids.map(id => sec.querySelector(`.sfc[data-surface="${id}"]`)).find(Boolean), bar = sec.querySelector(`.rb-emptybar[data-rb-empty="${where}"]`);
      // Analytics shows the bar only on its "calls' risk" section (its pills hide the blocks of the other sections)
      const none = n === 0 || (where === 'charts' && n > 0 && !pairs), shown = !!first && none && (where !== 'ana' || !first.hidden);
      if (!shown) { bar?.remove(); if (sec.dataset.rbEmpty) delete sec.dataset.rbEmpty; continue; }
      const shut = emptyShut(where, 0, st), want = emptyBarHtml(where, shut, { calls: n });
      if (!bar || bar.outerHTML !== want) { const w = document.createElement('div'); w.innerHTML = want; const el = w.firstChild; bar?.remove(); if (where === 'overview') sec.appendChild(el); else first.parentNode.insertBefore(el, first); }
      const v = shut ? 'shut' : 'open'; if (sec.dataset.rbEmpty !== v) sec.dataset.rbEmpty = v;
    }
  }

  // ── studies and reference, with Evidence week inside it ──
  function studies() {
    const sec = $('overview'); if (!sec || !sec.querySelector('[data-recb]')) return;
    if (sec.querySelector(':scope > .rb-studies')) return;
    const el = document.createElement('div'); el.className = 'rb-studies';
    el.innerHTML = memFold({ id: 'rec.studies', title: 'Studies and reference', preview: 'records and studies that are not a morning read: Evidence week, the morning thesis, paper trades, closed tests, seasonality, replay', body: studiesHtml(on) });
    sec.appendChild(el);
  }
  async function openEvidence(body) {
    if (!body || body.dataset.rbMounted) return; body.dataset.rbMounted = '1';
    if (!document.getElementById('inCss')) { const l = document.createElement('link'); l.id = 'inCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/insight.css'; document.head.appendChild(l); }
    try { const m = await import('./evidenceWeekView.js'); S.ev = m.mountEvidenceWeek(body, { fetchJson: async u => (await j(u)) ?? { ok: false, error: 'The Evidence Book week did not answer' } }); }
    catch (e) { body.innerHTML = `<p class="muted">Evidence week could not load (${String(e?.message ?? e).replace(/</g, '&lt;')}).</p>`; delete body.dataset.rbMounted; }
  }
  // the SKEW study: the same card Macro drew (js/terminal/paperBoardsView.js), from the same feed
  async function openSkew(body) {
    if (globalThis.deskSurfaceOn?.('panel.macro.skewhist') === false) return;
    if (!body || body.dataset.rbMounted) return; body.dataset.rbMounted = '1';
    const mx = await j('/api/markets-extra').catch(() => null), t = mx ? globalThis.paperBoardById?.('panel.macro.skewhist', { 'markets-extra': mx }) : null;
    body.innerHTML = t || '<p class="muted">The SKEW history did not load. Close this and open it again to retry.</p>'; if (!t) delete body.dataset.rbMounted;
  }
  // moved here on 2 Jan 2027 (panel review): records and closed tests, each drawn by the code that drew it on its old tab, when it is first opened
  const once = (surface, fn) => async body => {
    if (!body || body.dataset.rbMounted || globalThis.deskSurfaceOn?.(surface) === false) return; body.dataset.rbMounted = '1';
    try { await fn(body); } catch { body.innerHTML = '<p class="muted">This did not load. Close it and open it again to retry.</p>'; delete body.dataset.rbMounted; }
  };
  const need = x => { if (!x) throw new Error('not loaded'); return x; };
  const openThesis = once('panel.changed.thesis', b => { b.innerHTML = '<div class="sfc" data-surface="panel.changed.thesis"><div class="card"><p class="muted">Opening\u2026</p></div></div>'; return need(globalThis.deskStudyDraw).thesis(b.querySelector('.card')); }), openPaper = once('panel.changed.paper', b => { b.innerHTML = '<div class="sfc" data-surface="panel.changed.paper"><div class="card"><p class="muted">Opening\u2026</p></div></div>'; return need(globalThis.deskStudyDraw).paper(b.querySelector('.card')); });
  const openNulls = once('tab.assets', async b => { const [ac, ll] = await Promise.all([j('/api/autocorrelation'), j('/api/lead-lag')]); b.innerHTML = need(`${ac ? globalThis.acBoardHtml?.(ac) ?? '' : ''}${ll ? globalThis.llGridHtml?.(ll) ?? '' : ''}`); });
  const openTrend = once('panel.macro.trendbasket', async b => { if (globalThis.deskSurfaceOn?.('panel.macro.trendbasket') === false) return; const mx = need(await j('/api/markets-extra')); b.innerHTML = need(globalThis.paperBoardById?.('panel.macro.trendbasket', { 'markets-extra': mx })); });
  const STUDY = { evidence: openEvidence, skewhist: openSkew, thesis: openThesis, paper: openPaper, nulls: openNulls, trendbasket: openTrend };
  /** Open Record > Calls on the records table; with an id, on that row (the hand-off other tabs use: deskRecordBoard.open('size')). 'evidence' opens Evidence week. */
  function open(id = null) {
    document.querySelector('#tabsMerged button[data-g="record"]')?.click();
    setTimeout(() => {
      // the Record button opens the page last used under it, so ask for Calls by name
      document.querySelector('#tabPills button[data-p="overview@desk"]')?.click();
      try { globalThis.deskOverviewSections?.show?.('desk'); } catch { /* the nav already opened it */ }
      setTimeout(() => {
        sync();
        if (STUDY[id]) { const out = document.querySelector('#overview > .rb-studies > details'), d = document.querySelector(`#overview [data-rb-study="${id}"]`); if (out) out.open = true; if (d) { d.open = true; STUDY[id](d.querySelector('[data-rb-study-body]')); for (const ms of [0, 900, 2200]) setTimeout(() => { if (d.open && vis(d)) window.scrollTo({ top: d.getBoundingClientRect().top + scrollY - (document.querySelector('header')?.offsetHeight ?? 0) - 12, behavior: ms ? 'auto' : 'smooth' }); }, ms); } return; }
        const row = id ? document.getElementById(`rb-${id}`) : host(); row?.scrollIntoView({ block: id ? 'center' : 'start', behavior: 'smooth' });
        if (id && row) { row.classList.add('rb-flash'); setTimeout(() => row.classList.remove('rb-flash'), 2400); }
      }, 400);
    }, 60);
    return true;
  }
  function go(to) {
    const [kind, ...rest] = String(to ?? '').split(':'), v = rest.join(':');
    const tab = t => document.querySelector(`#tabs [data-t="${t}"]`)?.click();
    if (kind === 'tab') return tab(v);
    if (kind === 'group') return document.querySelector(`#tabsMerged button[data-g="${v}"]`)?.click();
    if (kind === 'macro') return globalThis.openMacroBoard?.(v);
    if (kind === 'pair') return globalThis.openPairPage ? globalThis.openPairPage(S.market ?? linked() ?? 'EURUSD') : tab('pair');
    if (kind === 'fold') return open(v);
    if (kind === 'hash') {
      const m = /^#(\w+)/.exec(v)?.[1];
      if (m === 'ana' || m === 'charts') { tab(m); setTimeout(() => { try { location.hash = v; } catch { /* no history */ } }, 80); return; }
      if (v === '#overview/sizesignals') document.querySelector('#tabsMerged button[data-g="today"]')?.click();
      setTimeout(() => { try { location.hash = v; } catch { /* no history */ } }, v === '#overview/sizesignals' ? 120 : 0);
    }
  }
  document.addEventListener('click', e => {
    const g = e.target.closest?.('[data-rb-go]'); if (g) { e.preventDefault(); go(g.dataset.rbGo); return; }
    const cd = e.target.closest?.('[data-rb-card]'); if (cd) { globalThis.openAsset?.(cd.dataset.rbCard); return; }
    const jp = e.target.closest?.('[data-rb-jump]'); if (jp) { const row = document.getElementById(`rb-${jp.dataset.rbJump}`); row?.scrollIntoView({ block: 'center', behavior: 'smooth' }); row?.classList.add('rb-flash'); setTimeout(() => row?.classList.remove('rb-flash'), 2400); return; }
    const eb = e.target.closest?.('[data-rb-empty]'); if (eb && eb.classList.contains('rb-emptybar')) { const st = stored(), w = eb.dataset.rbEmpty; if (st[w] === 'open') delete st[w]; else st[w] = 'open'; try { store()?.setItem(EMPTY_LS, JSON.stringify(st)); } catch { /* private window */ } emptyBars(); try { dispatchEvent(new Event('resize')); } catch { /* no window */ } return; }
    const sm = e.target.closest?.('summary'), d = sm?.parentElement;
    if (STUDY[d?.dataset?.rbStudy]) setTimeout(() => { if (d.open) STUDY[d.dataset.rbStudy](d.querySelector('[data-rb-study-body]')); }, 0);
  });

  let t = null;
  function sync() { studies(); emptyBars(); draw(); }
  const later = (ms = 150) => { if (t) return; t = setTimeout(() => { t = null; sync(); }, ms); };
  addEventListener('ovsection', () => later(60)); addEventListener('marketlive', () => later()); addEventListener('hashchange', () => later());
  document.addEventListener('click', () => later(400), true);
  for (const id of ['overview', 'ana', 'charts']) { const sec = $(id); if (sec) new MutationObserver(() => later()).observe(sec, { childList: true }); }
  globalThis.deskRecordBoard = { open, draw: sync, held: () => S.view };
  later(800);
}
