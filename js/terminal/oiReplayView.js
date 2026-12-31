// js/terminal/oiReplayView.js: the OI REPLAY tab. Owner 2026-12-20: oi-replay.html rebuilt inside the Desk Terminal, on the terminal's themes, with the
// frame of C.OG's Forecast Terminal around the same OI data (a levels panel, a replay clock, a blind day, a capture-days strip) and the book by strike
// beside the price axis. The data is /api/oi-replay (js/oiReplay.js), the candles /api/ohlc-range or /api/oi-replay/futures, exactly as the old page
// reads them; the rules (07:00 -> 07:00 London days, a line counts from the capture, touch, reaction, ghosts) are ports in oiReplayCore.js.
// The old page stays as it is: its flip-retest replay and wall-naming compare are not here.
//
// It DESCRIBES the option book on past days. The real-against-ghost comparison sits in the side panel on every load, so the page never implies the
// lines predict anything. Colours are theme tokens read at draw time and repainted on 'themechange'.
// The practice ticket (oiPracticeView.js, owner 2026-12-20) trades practice pounds on the day being replayed, in this browser only: no real orders, no
// network request. This file tells it when the clock moves (prac.clock), goes back (prac.rewind) or leaves the day (prac.leaveDay).
// A PREVIEW feature (registry id tab.oireplay): js/terminal/terminalFeel.js loads this file only when the session may see that surface.
import * as K from './oiReplayCore.js';
import { lwcOptions, TOKENS as LWC_TOKENS } from './kchartCore.js';
import { attachOiPractice } from './oiPracticeView.js';
import { attachOiFlow } from './oiFlowView.js';
import { attachOiDock } from './oiDock.js';
import * as B from './oiBot.js';
import { linkedMarket } from './pairPlanCore.js';
import { idOf } from './optionsView.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tv = tone => 'var(' + '--' + tone + ')';   // a theme token chosen in code (every tone is a token: oiReplayCore.test.mjs)
const FALLBACK_PAIRS = ['XAU/USD', 'NAS100_USD', 'SPX500_USD', 'US30_USD', 'US2000_USD', 'EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF'];
const OUTCOME = { reacted: ['reacted', 'or-up'], through: ['through', 'or-dn'], touched: ['', ''], unsettled: ['neither', ''], untouched: ['', ''] };

export function mountOiReplay({ doc = document, win = window, fetchJson = null, store = null } = {}) {
  const sec = doc.getElementById('oireplay');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const ls = store ?? (() => { try { return win.localStorage ?? null; } catch { return null; } })();
  const getJson = fetchJson ?? (async url => { const r = await win.fetch(url, { credentials: 'same-origin' }); try { return await r.json(); } catch { return { ok: false, error: `The server answered ${r.status}.` }; } });
  const tc = n => win.themeColor?.(n) ?? win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  let _tok = null;
  const tok = () => (_tok ??= Object.fromEntries([...new Set([...K.TONES, ...LWC_TOKENS])].map(k => [k, tc(k) || 'gray'])));
  const cfg = K.loadCfg(ls), save = () => K.saveCfg(ls, cfg);

  const seg = (id, opts, cur, label) => `<span class="or-seg" data-seg="${id}" role="group" aria-label="${esc(label)}">${opts.map(([v, lab, title]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}"${title ? ` title="${esc(title)}"` : ''}>${esc(lab)}</button>`).join('')}</span>`;
  sec.innerHTML = `<p class="lnk-say" data-or-say>Did the big option strikes matter? Pick a market and a past day, and see whether price stopped at them or went straight through.</p><p class="muted" style="margin:0 0 10px">When we tested it, price held at these strikes no more often than at made-up prices beside them. This page is for looking at past days, not for picking a side.</p><div class="or-bar" role="toolbar" aria-label="OI Replay tools">
<label class="or-l" for="or-pair">Market</label><select id="or-pair"></select>
<span id="or-tf"></span><span id="or-src"></span><span id="or-span"></span>
<span class="or-sep"></span><span id="or-mode"></span>
<span class="or-sep"></span>
<details class="or-menu" id="or-layers"><summary class="btn">Layers</summary><div class="or-pop" id="or-pop"></div></details>
<button type="button" class="btn" id="or-fit" title="Fit every loaded day (or the day being replayed) and reset the price scale">Fit</button>
<span class="or-status" id="or-status" role="status" aria-live="polite"></span>
</div>
<div class="or-grid" id="or-grid">
<div class="or-main">
<div class="or-chips" id="or-chips"></div>
<div class="or-wrap" id="or-wrap"><div class="or-chart" id="or-chart"></div><canvas class="or-ov" id="or-ov"></canvas><div class="or-tip" id="or-tip" hidden></div><div class="or-ctx" id="or-ctx" role="menu" hidden></div><div class="or-hint" id="or-hint">Loading the option book…</div></div>
<div class="or-play" id="or-play" hidden></div>
<section class="or-flow" id="or-flow" aria-label="Strikes through the day"></section>
<div class="or-strip"><div class="or-striphead"><span class="or-k">Capture days</span><span class="muted" id="or-stripnote"></span><span class="or-legend"><i class="or-sw or-bg-up"></i>long gamma<i class="or-sw or-bg-flat"></i>neutral<i class="or-sw or-bg-dn"></i>short gamma<i class="or-sw or-bg-none"></i>not loaded</span></div><div class="or-days" id="or-days"></div></div>
</div>
<div class="or-size" role="separator" aria-orientation="vertical" tabindex="0" title="Drag to change the width of the panels" aria-label="Width of the panels"></div>
<div class="or-right"><div class="or-pane" data-pane="ticket"><div class="or-ph"><span class="or-k">Practice ticket</span><span class="or-pb"><button type="button" data-dock="float"></button><button type="button" data-dock="close" title="Close: the tab on the right edge opens it again" aria-label="Close this panel">×</button></span></div><section class="or-prac" id="or-prac" aria-label="Practice ticket" hidden></section></div>
<div class="or-pane" data-pane="day"><div class="or-ph"><span class="or-k">Selected day</span><span class="or-pb"><button type="button" data-dock="float"></button><button type="button" data-dock="close" title="Close: the tab on the right edge opens it again" aria-label="Close this panel">×</button></span></div><aside class="or-side" id="or-side" aria-label="The selected day"></aside></div></div>
<div class="or-rail" role="group" aria-label="Panels"><button type="button" data-rail="ticket">Ticket</button><button type="button" data-rail="day">Day</button></div>
</div>
<p class="or-foot muted">Days run 07:00 to 07:00 London. A line counts from 07:00 or the capture, whichever is later, and nothing before it is used. The capture lands about 06:45 UTC from the prior session's CME settlement, so it describes yesterday's session; Monday's capture is Friday's book, and a weekend day with no capture carries the last one. Line colour is the kind of level, line weight its strength, line style how far out the book is (solid 0 to 1 days, dashed 2 to 7, dotted longer, dash-dot the OI WALLS export). This describes the option book on past days. It is not a signal. The practice ticket trades practice pounds, in this browser only; no real order is ever sent. The flip-retest replay and the wall-naming compare are on the full OI Replay page.</p>
<div class="pp-hand" role="navigation" aria-label="Where the next question is answered"><span class="lbl">Next</span><button type="button" class="btn" data-or-go="g:record" title="How the calls and the lines have done: the Record tab">Were the reads right: Record ›</button><button type="button" class="btn" data-or-go="options" title="Where the option book sits this morning: the Options tab">Where the book sits today: Options ›</button><button type="button" class="btn" data-or-go="pos" title="Funds, retail and options skew, one line per market: the Positioning tab">Who is crowded: Positioning ›</button></div>`;
  const $ = s => sec.querySelector(s);
  const box = $('#or-chart'), cv = $('#or-ov'), wrap = $('#or-wrap'), tipEl = $('#or-tip'), hintEl = $('#or-hint'), sideEl = $('#or-side'), playEl = $('#or-play'), statusEl = $('#or-status');
  const ctx = cv.getContext?.('2d') ?? null;

  let list = null, open = false, chart = null, series = null, ro = null, raf = 0, sig = '', seq = 0, loading = false;
  let days = [], barTimes = [], rows = [], meta = null, selDate = null, ghost = null, regAgg = {};
  let mode = 'explore', clockI = 0, i0 = 0, i1 = 0, playing = false, speed = 5, timer = null, blind = false, sidePending = false;
  const hidden = new Set();
  let flow = null;   // strikes through the day (oiFlowView.js, owner 2026-12-23): the 15-minute option captures, up to the clock
  let dock = null, keepRange = null;   // the right-hand dock (oiDock.js, owner 2026-12-23)
  let bot = null;    // the hedging-playbook bot's backtest trades (oiBot.js, owner 2026-12-27): a committed study file, drawn up to the clock
  let prac = null;   // the practice ticket (attached below, once the helpers it reads exist)
  const say = t => { statusEl.textContent = t || ''; };
  const selDay = () => days.find(d => d.date === selDate) ?? null;
  const replay = () => mode === 'replay';
  const clockT = () => (replay() && barTimes.length ? barTimes[clamp(clockI, 0, barTimes.length - 1)] : Infinity);
  const dp = () => K.priceDp(meta?.pair ?? cfg.pair, { futures: meta?.source === 'futures', inverted: !!meta?.inverted });
  const fmt = v => (Number.isFinite(+v) ? (+v).toLocaleString('en-GB', { minimumFractionDigits: dp(), maximumFractionDigits: dp() }) : '–');
  const pairDates = k => { const r = list?.ranges?.[k]; return (list?.dates || []).filter(d => !r || (d >= r.first && d <= r.last)); };

  // ── toolbar ──
  function paintBar() {
    $('#or-tf').innerHTML = seg('tf', K.TFS, cfg.tf, 'Candle size');
    // the History buttons load the latest N capture days; the two dates load any stretch of the archive (none of the buttons is lit then)
    const ds = pairDates(cfg.pair), mine = meta?.pair === cfg.pair, from = mine ? meta.from : K.spanFrom(ds, cfg.span), to = mine ? meta.to : ds.at(-1);
    const custom = mine && ds.length && !(to === ds.at(-1) && from === K.spanFrom(ds, cfg.span));
    const lim = ds.length ? ` min="${ds[0]}" max="${ds.at(-1)}"` : '';
    $('#or-span').innerHTML = seg('span', K.SPANS, custom ? null : cfg.span, 'History loaded')
      + `<span class="or-dates" title="Load any stretch of the capture archive${ds.length ? `, ${ds[0]} to ${ds.at(-1)}` : ''}"><input type="date" id="or-from" aria-label="Load from"${lim} value="${esc(from ?? '')}"><span class="muted">to</span><input type="date" id="or-to" aria-label="Load to"${lim} value="${esc(to ?? '')}"><button type="button" class="btn" id="or-go" title="Load the days between the two dates">Load</button></span>`;
    const fut = !!list?.futRoots?.[cfg.pair];
    $('#or-src').innerHTML = seg('source', [['oanda', 'Spot', 'OANDA spot candles, the lines in spot terms'], ['futures', 'Futures', fut ? `CME ${list.futRoots[cfg.pair]} one-minute bars, the lines at their raw strikes` : 'No futures bars for this market']], cfg.source, 'Candles');
    const fb = $('#or-src [data-v="futures"]'); if (fb) fb.disabled = !fut;
    $('#or-mode').innerHTML = seg('mode', [['explore', 'Explore', 'Every loaded day at once'], ['replay', 'Replay', 'Play the selected day forward, candle by candle']], mode, 'View');
  }
  const chip = (attr, val, on, lab, title = '') => `<button type="button" class="or-chip" data-${attr}="${esc(val)}" aria-pressed="${!!on}"${title ? ` title="${esc(title)}"` : ''}>${lab}</button>`;
  function paintLayers() {
    const r = cfg.regime, sw = t => `<i class="or-ln" style="border-top-color:${tv(K.typeTone(t))}"></i>`;
    const dteKey = `${cfg.dteMin ?? ''},${cfg.dteMax ?? ''}`;
    $('#or-pop').innerHTML = `
<div class="or-row"><span class="or-k">Levels</span>${Object.keys(K.TYPES).map(t => chip('type', t, cfg.types[t], sw(t) + esc(K.typeLabel(t)))).join('')}${chip('alltypes', '1', false, 'all')}${chip('alltypes', '0', false, 'none')}</div>
<div class="or-row"><span class="or-k">Books</span>${K.SOURCES.map(s => chip('src', s.id, cfg.src[s.id], esc(s.label))).join('')}</div>
<div class="or-row"><span class="or-k">Strength</span><label class="or-rng">at least <input type="range" id="or-min" min="0" max="1" step="0.05" value="${cfg.minStrength}"> <b id="or-minv">${(+cfg.minStrength).toFixed(2)}</b></label><span class="muted">a line's gamma against the biggest in its book; the export's lines have none and always pass</span></div>
<div class="or-row"><span class="or-k">Zones</span>${seg('zones', K.ZONE_STEPS.map(z => [z, z ? `${z} dm` : 'off']), cfg.zones, 'Merge nearby lines')}<span class="muted">lines closer than this share of a day-move are drawn as one band</span></div>
<div class="or-row"><span class="or-k">Show</span>${seg('labels', [['top', 'top labels'], ['all', 'all labels'], ['off', 'no labels']], cfg.labels, 'Labels on the chart')}
${chip('opt', 'hilo', cfg.hilo, 'day high / low')}${chip('opt', 'capLine', cfg.capLine, 'capture time')}${chip('opt', 'sessions', cfg.sessions, 'sessions')}${chip('opt', 'drift', cfg.drift, 'day-to-day drift', 'A dotted step where a headline level (call wall, put wall, flip, max pain, largest gamma strike) moved from one day to the next')}${chip('opt', 'ghostDraw', cfg.ghostDraw, 'ghost lines', 'Draw the comparison lines: each shown line moved by a quarter and a half of a day-move')}</div>
<div class="or-row"><span class="or-k">Regime</span>${chip('opt', 'regime.on', r.on, 'gamma regime strip', 'A strip under each day: did price open above the flip (long gamma), below it (short gamma), or inside the neutral band')}${seg('regime.flip', [['gamma', 'strike by strike'], ['gex', 're-priced']], r.flip, 'Which flip')}${seg('regime.book', [['main', 'main book'], ['day', 'day book'], ['range', 'DTE range']], r.book, 'Which book')}<label class="or-rng">neutral ± <input type="number" class="or-num" id="or-band" min="0" step="0.05" value="${r.band}"> dm</label></div>
<div class="or-row"><span class="or-k">Expiries</span>${seg('dte', [[',', 'all'], ['0,1', '0–1 d'], ['0,3', '0–3 d'], ['0,7', '0–7 d'], ['2,7', '2–7 d'], ['8,45', '8–45 d'], ['46,', '46+ d']], dteKey, 'Days to expiry')}<span class="muted">rebuilds each day's gamma book from those expiries only; max pain, the GEX, vanna and charm flips, volume and the implied-move edges stay on the main expiry</span></div>
<div class="or-row"><span class="or-k">Walls named by</span>${seg('wallSide', [['price', 'price side', 'As the live Profile: call walls above the capture price, put walls below it'], ['book', 'calls / puts', 'The biggest call gamma and the biggest put gamma wherever they sit']], cfg.wallSide, 'Wall naming')}</div>`;
  }
  function paintChips() {
    $('#or-chips').innerHTML = K.FAMILIES.map(([f, lab]) => {
      const ts = Object.keys(K.TYPES).filter(t => K.TYPES[t][2] === f), on = ts.some(t => cfg.types[t]);
      return `<button type="button" class="or-chip" data-fam="${f}" aria-pressed="${on}"${f === 'flips' ? ' title="Each flip line comes from a single expiry: a line on the map, not a second gamma state. The one gamma state, and the price where its sign changes over the whole listed book, is on the Options tab."' : ''}><i class="or-ln" style="border-top-color:${tv(K.typeTone(ts[0]))}"></i>${esc(lab)}</button>`;
    }).join('')   // owner, 2026-12-21: touched only as one click on the chart, not inside Layers
      + `<button type="button" class="or-chip or-chip-t" data-opt="touchOnly" aria-pressed="${!!cfg.touchOnly}" title="Hide every line price did not trade through that day (after the capture). In a replay, only touches up to the clock count.">Touched only</button>`
      + `<button type="button" class="or-chip or-chip-t" data-opt="bot" aria-pressed="${!!cfg.bot}" title="A backtest, not orders: where a bot trading the textbook dealer-hedging playbook would have entered and exited on these days, with its result. The record of the whole test is in the Selected day panel.">Bot trades</button>`;
  }

  // ── chart ──
  const timeOpts = () => ({ timeScale: { tickMarkFormatter: (t, type) => K.tickLabel(t, type, blind) }, localization: { locale: 'en-GB', timeFormatter: t => K.timeLabel(t, blind) } });
  function chartOpts() {
    const { candles, ...o } = lwcOptions(tok()), t = timeOpts();
    return { candles, opts: { ...o, timeScale: { ...o.timeScale, ...t.timeScale }, localization: t.localization } };
  }
  function ensureChart() {
    if (chart) return true;
    const L = win.LightweightCharts; if (!L?.createChart) return false;
    const { candles, opts } = chartOpts();
    chart = L.createChart(box, { autoSize: true, ...opts });
    series = chart.addCandlestickSeries(candles);
    chart.subscribeCrosshairMove(onHover);
    chart.subscribeClick(p => { const d = dayAtParam(p); if (d && !blind && d.date !== selDate) select(d.date); });
    if (win.ResizeObserver) { ro = new win.ResizeObserver(() => { sizeOverlay(); draw(); if (needFit) win.setTimeout(() => { if (needFit && chart?.timeScale().width?.() > 0) { fitView(); redraw(); } }, 0); }); ro.observe(wrap); }
    sizeOverlay();
    return true;
  }
  function paintTheme() { _tok = null; if (!chart) return; const { candles, opts } = chartOpts(); chart.applyOptions(opts); series.applyOptions(candles); draw(); }
  let dpr = 1, needFit = false;
  function sizeOverlay() { const w = wrap.clientWidth, h = wrap.clientHeight; dpr = win.devicePixelRatio || 1; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  function loop() {
    if (!open) { raf = 0; return; }
    if (chart && series && days.length) {
      const r = chart.timeScale().getVisibleLogicalRange(), y = series.priceToCoordinate(rows[0]?.close ?? 0);
      const s = r ? `${r.from.toFixed(2)}_${r.to.toFixed(2)}_${y}_${cv.width}_${cv.height}` : 'x';
      if (s !== sig) { sig = s; draw(); }
    }
    raf = win.requestAnimationFrame(loop);
  }
  // every loaded bar (or a..b), leaving room at the right for the book by strike so it never sits on the last candles
  function fitAll(a = 0, b = rows.length - 1, lead = 1) {
    if (!chart || !rows.length) return;
    needFit = !(chart.timeScale().width?.() > 0);   // not laid out yet (a hidden tab, a slow first paint): fitted again when it has a width
    const { pw } = geom(), room = cfg.profile !== 'off' ? profW(pw) * 2 + 16 : 0, n = Math.max(1, b - a + lead);
    chart.timeScale().setVisibleLogicalRange({ from: a - lead, to: b + (pw > room + 80 ? n * room / (pw - room) : 0) + 1 });
    chart.priceScale('right').applyOptions({ autoScale: true });
  }
  const fitView = () => (replay() ? fitAll(i0, i1, Math.max(6, Math.round((i1 - i0) * 0.35))) : fitAll());
  const redraw = () => draw();   // drawn at once (a hidden or throttled page gets no animation frames); the loop repaints when the chart is scrolled or scaled

  // ── data ──
  async function fetchOi(pair, from, to) {
    const out = { days: {}, errors: {} };
    let a = from;
    while (a <= to) {   // ~14 days a request, so a long range shows progress and no single request runs long
      const b = new Date(Math.min(Date.parse(to), Date.parse(a) + 13 * 864e5)).toISOString().slice(0, 10);
      say(`Rebuilding the option book, ${a} to ${b}…`);
      const dq = (cfg.dteMin != null ? `&dteMin=${cfg.dteMin}` : '') + (cfg.dteMax != null ? `&dteMax=${cfg.dteMax}` : '');
      const j = await getJson(`/api/oi-replay?pair=${encodeURIComponent(pair)}&from=${a}&to=${b}${dq}${cfg.wallSide === 'book' ? '&walls=book' : ''}`);
      if (!j?.ok) throw new Error(j?.error || 'the option book did not load');
      Object.assign(out.days, j.days || {}); Object.assign(out.errors, j.errors || {});
      a = K.addDay(b, 1);
    }
    return out;
  }
  // the Options tab's book for the same market (the core option book), asked once a load: today's capture is put on the futures-to-spot gap that tab is using (K.onLiveBasis)
  async function liveBook(pair) {
    try {
      const m = (await getJson('/api/core/oi'))?.data?.markets?.[pair];
      return m ? { basis: m.basis, capturedAt: m.gamma?.capturedAt ?? Date.parse(m.savedAt ?? ''), at: m.basisAt, anchors: [m.callWall, m.putWall, m.maxPain] } : null;
    } catch { return null; }
  }
  async function fetchCandles(pair, from, to, gran, source) {
    if (source === 'futures') {
      const j = await getJson(`/api/oi-replay/futures?pair=${encodeURIComponent(pair)}&from=${from}&to=${to}&granularity=${gran}`);
      if (!j?.ok) throw new Error(j?.error || 'the futures bars did not load');
      return { values: j.values || [], error: j.values?.length ? null : j.error, root: j.root };
    }
    const j = await getJson(`/api/ohlc-range?symbol=${encodeURIComponent(pair)}&from=${from}&to=${K.addDay(to, 1)}&granularity=${gran}`);
    return { values: j?.values || [], error: j?.error || (j?.values?.length ? null : 'no candles for those days') };
  }
  async function load({ from = null, to = null, select: want = null } = {}) {
    const my = ++seq, pair = cfg.pair, dates = pairDates(pair);
    to ??= meta?.pair === pair ? meta.to : dates.at(-1) ?? new Date().toISOString().slice(0, 10);
    from ??= meta?.pair === pair ? meta.from : K.spanFrom(dates, cfg.span) ?? K.addDay(to, -10);
    stop(); prac?.leaveDay(); loading = true; tipEl.hidden = true;
    try {
      say('Loading candles…');
      const [cr, oi, lb] = await Promise.all([fetchCandles(pair, from, to, cfg.tf, cfg.source), fetchOi(pair, from, to), liveBook(pair)]);
      if (my !== seq) return;
      // only a day still running: a finished day keeps the gap of its own capture
      if (lb) for (const k of Object.keys(oi.days)) if (k >= K.sessOf(K.wallSec(Date.now()))) oi.days[k] = K.onLiveBasis(oi.days[k], lb);
      const vals = cr.values.filter(c => { const s = K.sessOf(K.chartT(c)); return s >= from && s <= to; });
      if (cr.error || !vals.length) { const m = (cr.error || 'No candles for those days.') + (cfg.source === 'futures' ? ' Switch the candles to Spot to see these days.' : ''); say(m); days = []; barTimes = []; rows = []; hintEl.hidden = false; hintEl.textContent = m; paintStrip(); paintSide(); return; }
      const built = K.buildDays(vals, oi.days, { futures: cfg.source === 'futures' });
      days = built.days; barTimes = built.barTimes;
      const seen = new Set();
      rows = days.flatMap(d => d.bars).map(b => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] })).filter(b => !seen.has(b.time) && seen.add(b.time));
      barTimes = rows.map(b => b.time);
      meta = { pair, from, to, gran: cfg.tf, source: cfg.source, root: cr.root || list?.futRoots?.[pair] || null, inverted: !!Object.values(oi.days).find(d => d.futures)?.futures?.inverted };
      hintEl.hidden = true;
      if (!ensureChart()) { say('The chart library did not load. Refresh the page.'); return; }
      const p = dp(); series.applyOptions({ priceFormat: { type: 'price', precision: p, minMove: 10 ** -p } });
      mode = 'explore'; blind = false; playing = false;
      series.setData(rows); fitAll();
      win.setTimeout(() => { if (my === seq && !replay()) { fitAll(); redraw(); } }, 80);   // again once the chart has measured its box
      const withOi = days.filter(d => d.oi && !d.carried);
      selDate = (want && days.some(d => d.date === want) ? want : null) ?? (days.some(d => d.date === selDate) ? selDate : null) ?? withOi.at(-1)?.date ?? days.at(-1)?.date ?? null;
      recompute(); paintAll();
    } catch (e) { if (my === seq) { say(`Could not load: ${e.message}`); hintEl.hidden = !!days.length; hintEl.textContent = `Could not load: ${e.message}`; } }
    finally { if (my === seq) loading = false; }
  }
  function recompute() { regAgg = K.regimes(days, cfg.regime); ghost = K.ghostStats(days, cfg, hidden); }
  function status() {
    if (!meta) return;
    let shown = 0, touched = 0, all = 0;
    for (const d of days) for (const l of d.lines) { all++; if (K.shownLine(l, cfg, hidden)) { shown++; if (l.touchT != null) touched++; } }
    const miss = days.filter(d => !d.oi && !K.isWeekend(d.date)).map(d => d.date.slice(5)).join(', ');
    const dte = cfg.dteMin != null || cfg.dteMax != null ? ` · expiries ${cfg.dteMin ?? 0} to ${cfg.dteMax ?? '∞'} days` : '';
    say(blind ? `${K.nameOf(meta.pair)} · blind day` : `${K.nameOf(meta.pair)}${meta.source === 'futures' ? ` (${meta.root} futures)` : ''} · ${days.length} days, ${days.filter(d => d.oi).length} with a book · ${shown} of ${all} lines shown · ${shown ? Math.round(touched / shown * 100) : 0}% of shown touched${dte}${miss ? ` · no capture: ${miss}` : ''}${!blind && meta.source === 'futures' ? ` · futures one-minute bars end ${days.length ? K.dayLabel(days.at(-1).date, { year: false }) : 'earlier'}, so fewer days than spot` : ''}`);
  }
  function paintAll() { paintBar(); paintChips(); paintPlay(); paintStrip(); paintSide(); prac?.paint(); flow?.sync(); status(); redraw(); }
  function changed({ stats = true } = {}) { save(); if (stats) recompute(); paintLayers(); paintChips(); paintStrip(); paintSide(); status(); redraw(); }

  // ── selection, replay clock ──
  /** Bring a loaded day into view at the current zoom (explore only); a day already on screen is left where it is. */
  function reveal(date) {
    const d = days.find(x => x.date === date), ts = chart?.timeScale(), r = ts?.getVisibleLogicalRange(); if (!d || !r || replay()) return;
    const a = K.barIndexAt(barTimes, d.tStart), b = K.barIndexAt(barTimes, d.tEnd), span = r.to - r.from, { pw } = geom();
    const usable = span * (1 - (cfg.profile !== 'off' && pw > 0 ? Math.min(0.5, (profW(pw) * 2 + 16) / pw) : 0));   // the strike bars cover the right edge
    if (a >= r.from && b <= r.from + usable) return;
    const from = b - a > usable ? a - 1 : (a + b) / 2 - usable / 2;
    ts.setVisibleLogicalRange({ from, to: from + span });
    chart.priceScale('right').applyOptions({ autoScale: true });
  }
  function select(date) {
    if (!days.some(d => d.date === date)) {
      const w = K.windowAround(pairDates(cfg.pair), date); if (!w) return;
      load({ from: w.from, to: w.to, select: date }); return;
    }
    selDate = date;
    if (replay()) enterReplay(); else { reveal(date); paintStrip(); paintSide(); flow?.sync(); redraw(); }
  }
  function stop() { playing = false; if (timer) { win.clearInterval(timer); timer = null; } }
  function play() {
    if (!replay()) return;
    if (clockI >= i1) setClock(i0);
    stop(); playing = true;
    timer = win.setInterval(() => { if (clockI >= i1) { stop(); paintPlay(); return; } setClock(clockI + 1, true); }, Math.max(16, Math.round(1000 / speed)));
    paintPlay();
  }
  function setClock(i, step = false) {
    const prev = clockI, next = clamp(i, i0, i1);
    if (next < prev) prac?.rewind(next);   // nothing stays open across a step back in time
    clockI = next;
    // the library slides the view along with each new candle; a replay keeps the day where it is, so the candles fill the empty space instead
    const ts = chart.timeScale(), keep = needFit ? null : ts.getVisibleLogicalRange();
    if (step && clockI === prev + 1) series.update(rows[clockI]); else series.setData(rows.slice(0, clockI + 1));
    if (keep) ts.setVisibleLogicalRange(keep);
    const sl = playEl.querySelector('#or-slider'); if (sl) sl.value = String(clockI);
    const ck = playEl.querySelector('#or-clock'); if (ck) ck.textContent = `${K.hhmm(barTimes[clockI])} London`;
    if (next > prev) prac?.clock(prev, next); else prac?.paint();   // each new candle is played into the practice account once, in order
    if (!sidePending) { sidePending = true; win.requestAnimationFrame(() => { sidePending = false; paintSide(); flow?.sync(); }); }
    redraw();
  }
  function enterReplay({ startAt = null } = {}) {
    const d = selDay(); if (!d || !chart) return;
    stop(); prac?.leaveDay(); mode = 'replay';
    i0 = Math.max(0, K.barIndexAt(barTimes, d.tStart)); i1 = Math.max(i0, K.barIndexAt(barTimes, d.tEnd));
    clockI = i0; series.setData(rows.slice(0, i0 + 1));
    fitAll(i0, i1, Math.max(6, Math.round((i1 - i0) * 0.35)));
    chart.applyOptions(timeOpts());
    prac?.startDay(); dock?.open('ticket');
    if (startAt != null) setClock(K.barIndexAt(barTimes, startAt));
    paintAll();
  }
  function leaveReplay() {
    stop(); prac?.leaveDay(); mode = 'explore'; blind = false;
    if (series) { series.setData(rows); chart.applyOptions(timeOpts()); }
    paintAll();
  }
  function blindDay() {
    const full = Math.max(0, ...days.map(d => d.bars.length));   // a full session only: not a Sunday-evening stub or a half day
    const pool = days.filter(d => d.oi && !d.carried && d.live.length > 10 && d.bars.length >= 0.6 * full && d.date !== selDate);
    if (!pool.length) { say('No other loaded day has a book to hide. Load more days from the strip first.'); return; }
    selDate = pool[Math.floor(Math.random() * pool.length)].date; blind = true;
    enterReplay();
  }
  function paintPlay() {
    playEl.hidden = !replay();
    if (!replay()) return;
    const d = selDay(), jump = (t, lab, title) => (d && t > d.tStart && t <= d.tEnd ? `<button type="button" class="btn" data-jump="${t}" title="${esc(title)}">${lab}</button>` : '');
    const ny = d ? Math.floor(d.w0 / K.DAY) * K.DAY + 13 * 3600 : 0;
    playEl.innerHTML = `<button type="button" class="btn" data-play="restart" title="Back to 07:00">⟲</button><button type="button" class="btn" data-play="back" title="One candle back">◀</button><button type="button" class="btn or-go" data-play="toggle" aria-pressed="${playing}">${playing ? 'Pause' : 'Play'}</button><button type="button" class="btn" data-play="fwd" title="One candle forward">▶</button>
${seg('speed', K.SPEEDS.map(s => [s, `${s}×`, `${s} candle${s > 1 ? 's' : ''} a second`]), speed, 'Speed')}
<span class="or-clock" id="or-clock">${K.hhmm(barTimes[clockI])} London</span>
<input type="range" id="or-slider" class="or-slider" min="${i0}" max="${i1}" step="1" value="${clockI}" aria-label="Time of day">
${d ? jump(d.act, 'Capture', 'The moment the book landed: the lines count from here') : ''}${jump(ny - 5 * 3600, 'London', '08:00 London, the open')}${jump(ny, 'New York', '13:00 London')}<button type="button" class="btn" data-play="end" title="The end of the day">End</button>
<span class="or-sep"></span>${blind ? '<button type="button" class="btn or-go" data-play="reveal" title="Show which day this was">Reveal the day</button>' : ''}<button type="button" class="btn" data-play="blind" title="A random loaded day with its date hidden, played from 07:00">${blind ? 'Another blind day' : 'Blind day'}</button>`;
  }

  // ── day strip ──
  function paintStrip() {
    const el = $('#or-days'), note = $('#or-stripnote');
    if (blind) { el.innerHTML = '<p class="muted or-none">Hidden during a blind day.</p>'; note.textContent = ''; return; }
    const xs = K.stripDays(pairDates(cfg.pair), days, cfg, { hidden, T: clockT() });   // in a replay the day being played shows nothing of how it ended
    note.textContent = xs.length ? 'Click a day to open it. Height: the day\'s range in day-moves (full height = 2). Grey days load when clicked, or pick a longer History above.' : '';
    let lastM = '';
    el.innerHTML = xs.map(x => {
      const m = x.date.slice(0, 7), head = m !== lastM ? `<span class="or-mon">${esc(K.dayLabel(x.date + '', { year: false }).split(' ')[2])}</span>` : ''; lastM = m;
      const cls = !x.loaded || x.future ? 'or-bg-none' : x.regime ? `or-bg-${x.tone}` : 'or-bg-tx';
      const title = !x.loaded ? `${K.dayLabel(x.date)}: not loaded, click to load` : x.future ? `${K.dayLabel(x.date)}: not finished at the replay clock` : `${K.dayLabel(x.date)}${x.regime ? ` · ${x.regime}` : ''}${x.range != null ? ` · range ${x.range.toFixed(2)} day-moves` : ''} · ${x.touched} of ${x.lines} shown lines touched`;
      return `${head}<button type="button" class="or-day${x.date === selDate ? ' sel' : ''}" data-day="${x.date}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${x.date === selDate}"><i class="${cls}" style="height:${Math.round((x.loaded && !x.future ? x.h : x.future ? 0.3 : 0.22) * 100)}%"></i></button>`;
    }).join('') || '<p class="muted or-none">No capture days listed for this market.</p>';
    // scroll the strip only: scrollIntoView would also pull the page down to it, away from the chart
    const on = el.querySelector('.or-day.sel'), x = on ? on.offsetLeft - el.offsetLeft : 0;
    if (on && (x < el.scrollLeft || x + on.offsetWidth > el.scrollLeft + el.clientWidth)) el.scrollLeft = x - el.clientWidth / 2;
  }

  // ── side panel ──
  function paintSide() {
    const d = selDay();
    if (!d) { sideEl.innerHTML = '<p class="muted">No day selected.</p>'; return; }
    const T = clockT(), at = K.dayAt(d, T), price = replay() ? at.last : d.close, oi = d.oi;
    const reg = d.reg && T >= d.act ? `<span class="or-tag or-bd-${K.REGIME_TONE[d.reg.label]}" title="Where this day's open sat against the main expiry's flip, strike by strike. A label for the replay day, not the dealer gamma state on the Options read (that is the whole book, now).">open vs the main-expiry flip: ${esc(d.reg.label === 'neutral' ? 'near it' : d.reg.label === 'long γ' ? 'above' : 'below')}</span>` : '';
    const head = `<div class="or-h"><span class="or-k">Selected day</span>${reg}</div>
<div class="or-date">${blind ? 'Blind day' : esc(K.dayLabel(d.date))}</div>
<div class="muted or-sub">${esc(K.nameOf(meta.pair))}${!oi ? ' · no capture for this day' : T < d.act ? ' · the book has not landed yet' : ` · one-day move ${fmt(d.dm)} (${esc(K.dayMoveWords(oi, blind ? null : d.oiKey) || oi.dayMoveSource)}) · ${d.carried ? `capture carried from ${blind ? 'an earlier day' : esc(d.carried.slice(5))}` : `capture ${K.hhmm(d.capT)}`}${oi.strongBook ? ` · strongest book ${esc(K.SOURCES.find(s => s.id === oi.strongBook)?.label.replace(' book', '') ?? oi.strongBook)}` : ''}`}</div>
${d.spreadNote && T >= d.act ? `<div class="or-warn">${esc(blind ? K.noCodes(d.spreadNote) : d.spreadNote)}</div>` : ''}${d.oi?.rollNote && T >= d.act ? `<div class="or-warn">${esc(blind ? K.noCodes(d.oi.rollNote) : d.oi.rollNote)}</div>` : ''}${oi && T >= d.act && !blind && cfg.source !== 'futures' && K.basisWords(oi, fmt) ? `<div class="muted or-sub" data-or-basis>${esc(K.basisWords(oi, fmt))}</div>` : ''}
<div class="or-acts">${replay() ? '<button type="button" class="btn" data-act="explore">Back to every day</button>' : '<button type="button" class="btn or-go" data-act="replay">Replay this day</button><button type="button" class="btn" data-act="blind" title="A random loaded day with its date hidden, played from 07:00">Blind day</button>'}</div>`;
    const lv = K.levelRows(d, cfg, { T, price, hidden, all: true });
    // every wall says which expiry group it is read from: a line of the strongest group carried no tag, so "CALL WALL 1" here read as the same thing as the main-expiry call wall of the Options read
    const strong = oi?.strongBook ? (K.SOURCES.find(s => s.id === oi.strongBook)?.label.replace(' book', '') ?? null) : null;
    // the label itself names the book now (js/terminal/oiReplayCore.js siteLabel); this covers a line that came without one
    const bookTag = l => (strong && l?.src === 'profile' && !l.wholeBook && !/·|\+/.test(String(l.label ?? '')) ? ` <span class="muted">· ${esc(strong)}</span>` : '');
    let body = '';
    if (!oi) body = '<p class="muted">No option book was captured for this day.</p>';
    else if (T < d.act) body = `<p class="muted">The book lands at ${K.hhmm(d.act)}. Nothing is drawn before it.</p>`;
    else if (!lv.length) body = '<p class="muted">No line passes the Layers settings on this day.</p>';
    else {
      let placed = false;
      const tr = r => {
        const [olab, ocls] = OUTCOME[r.outcome] ?? ['', ''];
        const mark = !placed && Number.isFinite(price) && r.cp < price ? (placed = true, `<tr class="or-now"><td colspan="4">price ${replay() ? 'now' : 'at the day end'} ${fmt(price)}</td></tr>`) : '';
        return `${mark}<tr class="${r.off ? 'off' : ''}" data-line="${esc(r.key)}" title="${esc(`${r.label} · ${K.srcLabel(r.line)}${r.strength != null ? ` · strength ${r.strength}` : ''}${r.line.expect ? ` · ${r.line.expect}` : ''} · click to hide or show`)}"><td><i class="or-ln or-${r.dash}" style="border-top-color:${tv(r.tone)}"></i>${esc(r.label)}${bookTag(r.line)}</td><td class="num">${fmt(r.cp)}</td><td class="num">${r.away == null ? '' : `${r.away >= 0 ? '+' : ''}${r.away.toFixed(2)}`}</td><td class="num ${ocls}">${r.touchT != null ? `${K.hhmm(r.touchT)}${olab ? ` <span class="or-out">${olab}</span>` : ''}` : '–'}</td></tr>`;
      };
      body = `<div class="or-tblwrap"><table class="or-tbl"><colgroup><col><col class="or-c-px"><col class="or-c-aw"><col class="or-c-rx"></colgroup><thead><tr><th>Level</th><th class="num">Price</th><th class="num" title="Distance from the price, in day-moves (that day's expected one-day move)">Away</th><th class="num" title="The first candle after the capture that traded through the level, and what came next: reacted = a quarter of a day-move back the way price came, through = a quarter of a day-move on, neither = not settled by the day end">First reached</th></tr></thead><tbody>${lv.map(tr).join('')}</tbody></table></div>
<p class="muted or-note" data-or-walls>Wall 1 and wall 2 are the two strikes with the most call gamma above the capture price (the most put gamma below it) in the expiry group named beside them. Lines marked "main" are the main expiry's, the book the Options tab's headline walls and max pain use, where the walls are chosen by open interest instead (Layers, Books, OI WALLS export draws those). "0–1d" adds today's and tomorrow's expiry together, so its max pain can differ from today's alone. The flip "next 3 days" is read from whatever expires within three days, so it can jump when a day's expiry leaves the book. The site's headline flip, the whole-book gamma sign change, is not kept day by day and is not drawn here.</p>`;
    }
    const prof = `<div class="or-h"><span class="or-k">Book by strike</span></div>${seg('profile', K.PROFILE_MODES, cfg.profile, 'Book by strike')}
<p class="muted or-note">${cfg.profile === 'oi' ? 'Bars at the right of the chart: open interest at each strike, puts to the left and calls to the right, as on the Terrain.' : cfg.profile === 'gex' ? 'Bars at the right of the chart: net dealer gamma at each strike, long (positive) to the right and short (negative) to the left.' : cfg.profile === 'chg' ? 'Bars at the right of the chart: the change in open interest over yesterday\'s session, puts left and calls right. A hollow bar fell.' : 'The strike bars are off.'}${oi && cfg.profile !== 'off' && !(cfg.profile === 'chg' ? oi.positioning : oi.strikes)?.length ? ' This capture has none to draw.' : ''}</p>`;
    const g = ghost, grow = (lab, a) => `<tr><td>${lab}</td><td class="num">${a.n}</td><td class="num">${K.pct(a.t, a.n)}</td><td class="num">${K.pct(a.r, a.t)}</td></tr>`;
    const gh = blind ? '' : `<div class="or-h"><span class="or-k">Real lines against ghosts</span></div>
<table class="or-tbl"><thead><tr><th>Lines, ${days.filter(x => x.oi).length} days</th><th class="num">n</th><th class="num">Touched</th><th class="num">Reacted</th></tr></thead><tbody>${g ? grow('<b>Real</b>', g[0]) + K.GHOST_OFFS.map(o => grow(`Moved ${o > 0 ? '+' : '−'}${Math.abs(o)} dm`, g[o])).join('') : ''}</tbody></table>
<p class="muted or-note">${esc(g ? K.ghostRead(g) : '')} A ghost is the same line moved by a quarter or a half of a day-move. Reacted = ${K.REACT_DM} day-move back the way price came before ${K.REACT_DM} through. Unless real lines react more often than ghosts, the lines add nothing on these days.${meta?.source === 'futures' ? ' These counts are from futures candles, which hold fewer days than spot, so they differ from the spot table: with so few days neither is a result.' : ' Switching to futures candles covers fewer days and changes these counts.'}</p>`;
    const rg = blind || !cfg.regime.on || !Object.keys(regAgg).length ? '' : `<div class="or-h"><span class="or-k">Gamma regime at the capture</span></div>
<table class="or-tbl"><thead><tr><th>Opened</th><th class="num">Days</th><th class="num">Range, dm</th><th class="num">Crossed flip</th></tr></thead><tbody>${['long γ', 'neutral', 'short γ'].filter(k => regAgg[k]).map(k => { const a = regAgg[k]; return `<tr><td>${esc(k.replace('γ', 'gamma'))}</td><td class="num">${a.n}</td><td class="num">${(a.r / a.n).toFixed(2)}</td><td class="num">${K.pct(a.x, a.n)}</td></tr>`; }).join('')}</tbody></table>
<p class="muted or-note">A count over the loaded days, not a tested rule.</p>`;
    const bt = B.botSideHtml({ data: bot, pair: meta.pair, date: d.date, T, fmt, hhmm: K.hhmm, wallSec: K.wallSec, on: !!cfg.bot, spot: meta.source !== 'futures', blind, loaded: meta });
    // 2026-12-30 (site map 2.20): the real-against-ghost count leads the card, above the day's own levels, so the first thing read is whether the lines mattered
    sideEl.innerHTML = `${head}${gh}<div class="or-h"><span class="or-k">Levels</span><span class="muted">away in day-moves · London time</span></div>${body}${bt}${prof}${rg}`;
  }

  // ── drawing ──
  const dayAtIndex = i => { const t = barTimes[clamp(Math.round(i), 0, barTimes.length - 1)]; return days.find(d => t >= d.tStart && t <= d.tEnd) ?? null; };
  const dayAtParam = p => (p?.point && Number.isFinite(p.logical) && days.length ? dayAtIndex(p.logical) : null);
  function geom() {
    const ts = chart.timeScale(), W = cv.width / dpr, H = cv.height / dpr;
    const tw = ts.width?.() || 0;   // the plot's own width: the price axis sits to its right
    return { ts, W, H, pw: tw > 0 ? Math.min(W, tw) : W - (chart.priceScale('right').width?.() || 0), ph: H - (ts.height?.() || 0) };
  }
  const profW = pw => clamp(Math.round(pw * 0.09), 34, 64);
  function draw() {
    if (!ctx || !chart || !series) return;
    const { ts, W, H, pw, ph } = geom(), C = tok(), T = clockT(), sel = selDay(), rp = replay();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!days.length || !barTimes.length) return;
    const xI = i => ts.logicalToCoordinate(i), xT = t => xI(Math.max(0, K.barIndexAt(barTimes, t))), Y = p => series.priceToCoordinate(p);
    const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pw, ph); ctx.clip();
    ctx.font = `11px ${tc('mono') || 'monospace'}`; ctx.textBaseline = 'middle';
    const tMax = rp && sel ? sel.tEnd : barTimes.at(-1);
    // sessions: Asia and New York lightly shaded, each named at its start
    if (cfg.sessions) for (const s of K.sessionBands(barTimes[0], tMax)) {
      const xa = xT(s.a), xb = xT(Math.min(s.b, tMax)); if (xa == null || xb == null || xb - xa < 2 || xb < 0 || xa > pw) continue;
      if (s.shade) { ctx.globalAlpha = 0.045; ctx.fillStyle = C.tx; ctx.fillRect(xa, 0, xb - xa, ph); }
      if (xb - xa > 46) { ctx.globalAlpha = 0.7; ctx.fillStyle = C.tx3; ctx.textAlign = 'left'; ctx.fillText(s.label, xa + 4, 26); }
    }
    ctx.globalAlpha = 1;
    const shownDays = days.filter(d => !(rp && d.tStart > T && d !== sel));
    const pwid = cfg.profile !== 'off' && sel?.oi ? profW(pw) * 2 + 10 : 0;
    for (const d of shownDays) {
      const xa = xI(K.barIndexAt(barTimes, d.tStart)), xb = xI(K.barIndexAt(barTimes, d.tEnd));
      if (xa == null || xb == null || xb < 0 || xa > pw) continue;
      const isSel = d === sel, Td = rp ? T : Infinity, landed = Td >= d.act, xs = d.act > d.tStart ? xT(d.act) : xa, wide = xb - xa > 60;
      // the 07:00 separator, the date, the selected day's bar
      ctx.save(); ctx.strokeStyle = C.line2; ctx.lineWidth = 1; line(xa, 0, xa, ph);
      if (isSel && !blind) { ctx.fillStyle = C.pur2; ctx.globalAlpha = 0.9; ctx.fillRect(xa, 0, xb - xa, 2); }
      if (wide && !blind) {
        ctx.beginPath(); ctx.rect(xa, 0, xb - xa - 4, 20); ctx.clip();
        ctx.globalAlpha = 1; ctx.fillStyle = isSel ? C.tx : C.tx3; ctx.textAlign = 'left';
        ctx.fillText(K.dayLabel(d.date, { year: false }) + (!d.oi ? ' · no capture' : d.carried ? ' · carried' : ''), xa + 4, 11);
      }
      ctx.restore();
      if (!d.oi || !landed) continue;
      if (cfg.capLine && d.capT && !d.carried && d.capT >= d.tStart - 3600 && d.capT <= d.tEnd) {
        const xc = xT(d.capT);
        ctx.save(); ctx.strokeStyle = C.gold; ctx.globalAlpha = 0.5; ctx.setLineDash([3, 3]); line(xc, 0, xc, ph);
        if (wide) { ctx.setLineDash([]); ctx.globalAlpha = 0.9; ctx.fillStyle = C.gold; ctx.textAlign = 'left'; ctx.fillText(`capture ${K.hhmm(d.capT)}`, xc + 3, ph - 14); }
        ctx.restore();
      }
      if (d.reg) {   // a thin strip under the day, and the flip itself
        ctx.save(); ctx.fillStyle = C[K.REGIME_TONE[d.reg.label]]; ctx.globalAlpha = 0.85; ctx.fillRect(xs, ph - 4, xb - xs, 4);
        const yF = Y(d.reg.fc); if (yF != null) { ctx.strokeStyle = C.pur; ctx.globalAlpha = 0.55; ctx.setLineDash([8, 3, 2, 3]); ctx.lineWidth = 1; line(xs, yF, xb, yF); }
        ctx.restore();
      }
      const shown = d.lines.filter(l => K.visibleLine(l, cfg, hidden, Td));
      const zones = cfg.zones > 0 && d.dm > 0 ? K.clusterLines(shown, cfg.zones * d.dm, cfg.zones * d.dm) : shown.map(l => ({ hi: l.cp, lo: l.cp, mid: l.cp, n: 1, lines: [l], strength: l.strength ?? 0.5, top: l }));
      const labelX = Math.min(xb, pw - (isSel ? pwid : 0)) - 4, used = [];
      for (const z of zones) {
        const yh = Y(z.hi), yl = Y(z.lo); if (yh == null || yl == null) continue;
        const w = K.lineWeight(z.strength), col = C[K.typeTone(z.top.type)];
        ctx.save();
        if (z.n > 1) {
          const top = Math.min(yh, yl) - 1.5, hgt = Math.max(3, Math.abs(yl - yh) + 3);
          ctx.fillStyle = col; ctx.globalAlpha = 0.05 + 0.11 * w.s; ctx.fillRect(xs, top, xb - xs, hgt);
          for (const l of z.lines) { const y = Y(l.cp); if (y == null) continue; const lw = K.lineWeight(l.strength); ctx.strokeStyle = C[K.typeTone(l.type)]; ctx.globalAlpha = Math.min(0.9, lw.alpha * 0.8); ctx.lineWidth = Math.max(0.6, lw.width * 0.6); ctx.setLineDash(K.dashOf(l)); line(xs, y, xb, y); }
        } else {
          ctx.strokeStyle = col; ctx.globalAlpha = w.alpha; ctx.lineWidth = w.width; ctx.setLineDash(K.dashOf(z.top)); line(xs, yh, xb, yh);
        }
        ctx.setLineDash([]);
        if (cfg.ghostDraw && d.dm > 0) {
          ctx.setLineDash([1, 4]); ctx.lineWidth = 0.8; ctx.globalAlpha = 0.3; ctx.strokeStyle = C.flat;
          for (const l of z.lines) for (const o of K.GHOST_OFFS) { const yg = Y(l.cp + o * d.dm); if (yg != null) line(xs, yg, xb, yg); }
          ctx.setLineDash([]);
        }
        for (const l of z.lines) {   // the first touch, coloured by what happened next (as known at the clock)
          if (!K.touchedBy(l, Td)) continue;
          const xt = xT(l.touchT), y = Y(l.cp); if (xt == null || y == null) continue;
          const o = K.outcomeAt(l, d, Td);
          ctx.globalAlpha = 1; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(xt, y, 3.2, 0, Math.PI * 2);
          if (o === 'reacted' || o === 'through') { ctx.fillStyle = o === 'reacted' ? C.up : C.dn; ctx.fill(); ctx.strokeStyle = C.bg1; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = C.bg1; ctx.fill(); ctx.strokeStyle = C.tx2; ctx.stroke(); }
        }
        const ym = (yh + yl) / 2, want = cfg.labels === 'all' || (cfg.labels === 'top' && (z.n > 1 || w.s >= 0.6));
        if (want && wide && labelX - xs > 90 && used.every(u => Math.abs(u - ym) > 12)) {
          // the longest wording that fits inside the day, so a label never runs into the day before
          const name = z.top.label || K.typeLabel(z.top.type), room = labelX - xs - 6;
          const text = (z.n > 1 ? [...K.zonePrices(z, fmt).map(p => `${K.zoneShort(z)}  ${p}`), `${K.typeLabel(z.top.type)} +${z.n - 1}  ${fmt(z.top.cp)}`, `${K.typeLabel(z.top.type)} +${z.n - 1}`] : [`${name}  ${fmt(z.top.cp)}`, `${K.typeLabel(z.top.type)}  ${fmt(z.top.cp)}`, K.typeLabel(z.top.type)]).find(s => ctx.measureText(s).width <= room);
          if (text) { used.push(ym); ctx.globalAlpha = 0.5 + 0.5 * w.s; ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.fillText(text, labelX, ym - 8); }
        }
        ctx.restore();
      }
      if (cfg.hilo) {
        const hl = Td === Infinity ? { high: d.high, low: d.low } : K.dayAt(d, Td), xe = Td === Infinity || Td >= d.tEnd ? xb : xT(Td);
        for (const v of [hl.high, hl.low]) { const y = Number.isFinite(v) ? Y(v) : null; if (y == null) continue; ctx.save(); ctx.strokeStyle = C.tx; ctx.globalAlpha = 0.45; ctx.setLineDash([1, 3]); line(xs, y, xe, y); ctx.restore(); }
      }
    }
    // drift: a headline level stepping from one day to the next
    if (cfg.drift) for (const s of K.driftSteps(shownDays, cfg, hidden)) {
      if (rp && T < s.to.day.act) continue;
      const x1 = xI(K.barIndexAt(barTimes, s.from.day.tEnd)), x2 = s.to.day.act > s.to.day.tStart ? xT(s.to.day.act) : xI(K.barIndexAt(barTimes, s.to.day.tStart)), y1 = Y(s.from.cp), y2 = Y(s.to.cp);
      if ([x1, x2, y1, y2].some(v => v == null)) continue;
      ctx.save(); ctx.strokeStyle = C[K.typeTone(s.type)]; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); line(x1, y1, x2, y2); ctx.restore();
    }
    // the selected day's book by strike, against the price axis
    if (pwid && sel?.oi && T >= sel.act) {
      const pr = K.profileRows(sel, cfg.profile), half = profW(pw), x0 = pw - half - 4;
      if (pr.length) {
        const ys = pr.map(r => Y(r.cp)), gaps = ys.slice(1).map((y, i) => (y != null && ys[i] != null ? Math.abs(y - ys[i]) : null)).filter(v => v > 0).sort((a, b) => a - b);
        const bh = clamp((gaps[Math.floor(gaps.length / 2)] ?? 4) * 0.7, 1.5, 9), ca = cfg.profile === 'gex' ? C.pur2 : C.dn, cb = cfg.profile === 'gex' ? C.gold : C.up;
        ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = C.bg1; ctx.fillRect(x0 - half - 3, 12, half * 2 + 7, ph - 18);
        ctx.globalAlpha = 0.9; ctx.fillStyle = C.tx3; ctx.textAlign = 'center';
        ctx.fillText(cfg.profile === 'gex' ? 'short γ │ long γ' : cfg.profile === 'chg' ? 'Δ puts │ calls' : 'puts │ calls', x0, 34);
        if (!rp && !blind && days.length > 1) ctx.fillText(K.dayLabel(sel.date, { year: false }), x0, 21);   // whose book: the chart may be scrolled to other days
        ctx.strokeStyle = C.line2; ctx.globalAlpha = 1; line(x0, 44, x0, ph - 8);
        pr.forEach((r, i) => {
          const y = ys[i]; if (y == null || y < 44 || y > ph - 8) return;
          for (const [v, col, dir, fell] of [[r.a, ca, 1, r.aFell], [r.b, cb, -1, r.bFell]]) {
            if (!(v > 0)) continue;
            const w = Math.max(1, v * (half - 2)), x = dir < 0 ? x0 - w : x0;
            ctx.globalAlpha = 0.8;
            if (fell) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y - bh / 2 + 0.5, Math.max(1, w - 1), Math.max(1, bh - 1)); } else { ctx.fillStyle = col; ctx.fillRect(x, y - bh / 2, w, bh); }
          }
        });
        ctx.restore();
      }
    }
    if (cfg.bot && bot && cfg.source !== 'futures') B.drawBot({ ctx, Y, xT, pw, C, T }, { days: shownDays.filter(d => !(rp && blind && d !== sel)), data: bot, pair: meta?.pair ?? cfg.pair, wallSec: K.wallSec });
    prac?.draw({ ctx, Y, xT, pw, C, T });   // the practice ticket's lines: resting orders, open trades, closed trades so far
    ctx.restore();
  }

  // hover: the strike bars near the axis, else the nearest drawn line on that day
  function onHover(p) {
    const d = dayAtParam(p);
    if (!d || !d.oi || !p.point) { tipEl.hidden = true; return; }
    const T = clockT(), { pw } = geom(), sel = selDay();
    if (replay() && (d.tStart > T && d !== sel || T < d.act)) { tipEl.hidden = true; return; }
    let html = '';
    if (cfg.profile !== 'off' && sel?.oi && p.point.x > pw - profW(pw) * 2 - 10 && T >= sel.act) {
      let best = null, bd = 6;
      for (const r of K.profileRows(sel, cfg.profile)) { const y = series.priceToCoordinate(r.cp); if (y == null) continue; const dd = Math.abs(y - p.point.y); if (dd < bd) { bd = dd; best = r; } }
      if (best) {
        const n = v => (v == null ? '' : Math.round(v).toLocaleString('en-GB')), s = v => (v > 0 ? '+' : '') + n(v);
        html = `<b>strike ${fmt(best.cp)}</b><br>${cfg.profile === 'gex' ? `net dealer gamma ${s(best.va)}` : cfg.profile === 'chg' ? `change over yesterday's session: calls ${s(best.va)}, puts ${s(best.vb)}` : `open interest: calls ${n(best.va)}, puts ${n(best.vb)}`}<br><span class="muted">${blind ? 'the blind day' : esc(K.dayLabel(sel.date))}'s book</span>`;
      }
    }
    if (!html) {
      let best = null, bd = 7;
      for (const l of d.lines) { if (!K.visibleLine(l, cfg, hidden, T)) continue; const y = series.priceToCoordinate(l.cp); if (y == null) continue; const dd = Math.abs(y - p.point.y); if (dd < bd) { bd = dd; best = l; } }
      if (!best) { tipEl.hidden = true; return; }
      const near = cfg.zones > 0 && d.dm > 0 ? d.lines.filter(l => l !== best && K.visibleLine(l, cfg, hidden, T) && Math.abs(l.cp - best.cp) <= cfg.zones * d.dm).slice(0, 6) : [];
      const o = K.outcomeAt(best, d, T), [olab, ocls] = OUTCOME[o] ?? ['', ''];
      html = `<b style="color:${tv(K.typeTone(best.type))}">${esc(best.label || K.typeLabel(best.type))}</b> ${fmt(best.cp)}${meta.source === 'futures' ? ` <span class="muted">(spot ${(+best.price).toFixed(K.priceDp(meta.pair))})</span>` : ''}<br>${esc(K.srcLabel(best))}${best.alsoIn?.length ? ` · also in ${esc(best.alsoIn.map(b => K.SOURCES.find(s => s.id === b)?.label ?? b).join(', '))}` : ''}<br>` +
        `${best.sig >= 0 ? '+' : ''}${best.sig} day-moves from the capture price${best.strength != null ? ` · strength ${best.strength}` : ''}${best.tier ? ` · ${esc(best.tier)}` : ''}${best.chgPct != null ? ` · OI ${best.chgPct >= 0 ? '+' : ''}${best.chgPct}% on the day` : ''}` +
        `${best.expect ? `<br>${esc(best.expect)}` : ''}${best.wholeBook && d.oi.dteRange ? '<br><span class="or-warn">whole book: not cut by the expiry range</span>' : ''}<br>` +
        (K.touchedBy(best, T) ? `first reached ${K.hhmm(best.touchT)}${olab ? ` · <span class="${ocls}">${olab}</span>` : ''}` : `<span class="muted">not reached ${replay() ? 'so far' : 'after the capture'}</span>`) +
        (near.length ? `<br><span class="muted">in a zone with ${esc(near.map(l => l.label || K.typeLabel(l.type)).join(', '))}</span>` : '');
    }
    tipEl.innerHTML = html; tipEl.hidden = false;
    const w = wrap.clientWidth, h = wrap.clientHeight, tw = tipEl.offsetWidth || 260, th = tipEl.offsetHeight || 80;
    tipEl.style.left = clamp(p.point.x + 14 + tw > w ? p.point.x - tw - 14 : p.point.x + 14, 4, Math.max(4, w - tw - 4)) + 'px';
    tipEl.style.top = clamp(p.point.y + 12 + th > h ? p.point.y - th - 12 : p.point.y + 12, 4, Math.max(4, h - th - 4)) + 'px';
  }

  // ── events ──
  const getPath = p => p.split('.').reduce((o, k) => o?.[k], cfg);
  const setPath = (p, v) => { const ks = p.split('.'); let o = cfg; for (const k of ks.slice(0, -1)) o = o[k]; o[ks.at(-1)] = v; };
  function onClick(e) {
    const t = e.target, sb = t.closest?.('[data-seg] button');
    // the hand-off row at the foot: the next tab of the walk
    { const go = t.closest?.('[data-or-go]')?.dataset.orGo; if (go) { (go.startsWith('g:') ? doc.querySelector(`#tabsMerged button[data-g="${go.slice(2)}"]`) : doc.querySelector(`#tabs [data-t="${go}"]`))?.click(); return; } }
    if (t.id === 'or-go') {   // both dates are read on the button, so picking the first does not start a load of its own
      const r = K.dateRange(pairDates(cfg.pair), $('#or-from').value, $('#or-to').value);
      if (r) load({ from: r.from, to: r.to, select: selDate }); else say('Pick two dates inside the capture archive.');
      return;
    }
    if (sb) {
      if (sb.disabled) return;
      const id = sb.parentElement.dataset.seg, v = sb.dataset.v;
      if (id === 'tf') { cfg.tf = v; save(); paintBar(); if (meta) load({ select: selDate }); }
      else if (id === 'span') { cfg.span = +v; save(); paintBar(); const ds = pairDates(cfg.pair); if (ds.length) load({ from: K.spanFrom(ds, cfg.span), to: ds.at(-1), select: selDate }); }
      else if (id === 'source') { cfg.source = v; save(); paintBar(); if (meta) load({ select: selDate }); }
      else if (id === 'mode') { if (v === 'replay' && !replay()) enterReplay(); else if (v === 'explore' && replay()) leaveReplay(); }
      else if (id === 'speed') { speed = +v; if (playing) play(); else paintPlay(); }
      else if (id === 'dte') { const [a, b] = v.split(','); cfg.dteMin = a === '' ? null : +a; cfg.dteMax = b === '' ? null : +b; save(); paintLayers(); if (meta) load({ select: selDate }); }
      else if (id === 'wallSide') { cfg.wallSide = v; save(); paintLayers(); if (meta) load({ select: selDate }); }
      else if (id === 'zones') { cfg.zones = +v; changed({ stats: false }); }
      else if (id === 'profile') { const was = cfg.profile === 'off'; cfg.profile = v; if (was !== (v === 'off')) fitView(); changed({ stats: false }); }
      else { setPath(id, v); changed(); }
      return;
    }
    const c = t.closest?.('.or-chip');
    if (c) {
      if (c.dataset.type) cfg.types[c.dataset.type] = !cfg.types[c.dataset.type];
      else if (c.dataset.src) cfg.src[c.dataset.src] = !cfg.src[c.dataset.src];
      else if (c.dataset.alltypes) for (const k of Object.keys(K.TYPES)) cfg.types[k] = c.dataset.alltypes === '1';
      else if (c.dataset.fam) { const ts = Object.keys(K.TYPES).filter(k => K.TYPES[k][2] === c.dataset.fam), on = ts.some(k => cfg.types[k]); for (const k of ts) cfg.types[k] = !on; }
      else if (c.dataset.opt) { if (c.dataset.opt === 'bot') cfg.botPick = true; setPath(c.dataset.opt, !getPath(c.dataset.opt)); }
      changed(); return;
    }
    const pb = t.closest?.('[data-play]');
    if (pb) {
      const a = pb.dataset.play;
      if (a === 'toggle') { if (playing) { stop(); paintPlay(); } else play(); }
      else if (a === 'restart') { stop(); setClock(i0); paintPlay(); }
      else if (a === 'back') { stop(); setClock(clockI - 1); paintPlay(); }
      else if (a === 'fwd') { stop(); setClock(clockI + 1, true); paintPlay(); }
      else if (a === 'end') { stop(); setClock(i1); paintPlay(); }
      else if (a === 'blind') blindDay();
      else if (a === 'reveal') { blind = false; prac?.reveal(); chart.applyOptions(timeOpts()); paintAll(); }
      return;
    }
    const jb = t.closest?.('[data-jump]'); if (jb) { stop(); setClock(K.barIndexAt(barTimes, +jb.dataset.jump)); paintPlay(); return; }
    const db = t.closest?.('[data-day]'); if (db) { select(db.dataset.day); return; }
    const ab = t.closest?.('[data-act]');
    if (ab) { if (ab.dataset.act === 'replay') enterReplay(); else if (ab.dataset.act === 'explore') leaveReplay(); else blindDay(); return; }
    const lr = t.closest?.('tr[data-line]');
    if (lr) { const k = lr.dataset.line; if (hidden.has(k)) hidden.delete(k); else hidden.add(k); recompute(); paintStrip(); paintSide(); status(); redraw(); return; }
    if (t.id === 'or-fit') { fitView(); redraw(); }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'or-min') { cfg.minStrength = +t.value; const b = $('#or-minv'); if (b) b.textContent = cfg.minStrength.toFixed(2); save(); recompute(); paintStrip(); paintSide(); status(); redraw(); }
    else if (t.id === 'or-slider') { stop(); setClock(+t.value); const pb = playEl.querySelector('[data-play="toggle"]'); if (pb) { pb.textContent = 'Play'; pb.setAttribute('aria-pressed', 'false'); } }
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'or-pair') { cfg.pair = t.value; if (!list?.futRoots?.[cfg.pair]) cfg.source = 'oanda'; save(); meta = null; hidden.clear(); selDate = null; paintBar(); load(); }
    else if (t.id === 'or-band') { const v = +t.value; if (Number.isFinite(v) && v >= 0) { cfg.regime.band = v; changed(); } }
  }
  sec.addEventListener('click', onClick); sec.addEventListener('input', onInput); sec.addEventListener('change', onChange);
  const onDocClick = e => { const m = $('#or-layers'); if (m?.open && !m.contains(e.target)) m.open = false; };
  doc.addEventListener?.('click', onDocClick);

  prac = attachOiPractice({ host: $('#or-prac'), menu: $('#or-ctx'), wrap, win, store: ls, fmt, dp, series: () => series, redraw, barAt: i => rows[i] ?? null,
    levels: () => { const d = selDay(); return d ? K.levelRows(d, cfg, { T: clockT(), hidden }) : []; },
    view: () => ({ replay: replay(), blind, pair: meta?.pair ?? null, date: selDate, T: clockT(), i: clockI, i1,
      tradable: meta?.source === 'futures' && meta.inverted ? 'Practice trades need the Spot candles for this market.' : '' }) });

  flow = attachOiFlow({ host: $('#or-flow'), win, store: ls, getJson,
    view: () => ({ open, pair: meta?.pair ?? null, date: selDate, T: clockT(), replay: replay(), blind }) });

  // the chart keeps the candles it was showing when the dock gives it more or less room
  dock = attachOiDock({ grid: $('#or-grid'), win, store: ls, onLayout: phase => {
    if (phase === 'before') { keepRange = chart && !needFit ? chart.timeScale().getVisibleLogicalRange() : null; return; }
    const r = keepRange; keepRange = null;
    win.setTimeout(() => { if (chart && r) chart.timeScale().setVisibleLogicalRange(r); redraw(); }, 60);
  } });

  // ── the page ──
  // the market the walk is on (a pair pressed on Today, Currencies or Pair) is the one this tab opens on; the reader's own pick here then stands until the linked market changes (2026-12-31)
  let linkWas = null;
  const linkedPair = pairs => { const m = linkedMarket(win); if (!m || m === linkWas) return null; linkWas = m; return pairs.find(k => idOf(k) === m) ?? null; };
  async function init() {
    try { list = await getJson('/api/oi-replay?list=1'); if (!list?.ok) list = null; } catch { list = null; }
    const pairs = list?.pairs?.length ? list.pairs : FALLBACK_PAIRS, cm = new Set(list?.commodities || []);
    if (!pairs.includes(cfg.pair)) cfg.pair = pairs[0];
    { const p = linkedPair(pairs); if (p) cfg.pair = p; }
    $('#or-pair').innerHTML = [['FX, gold and indices', pairs.filter(k => !cm.has(k))], ['Commodities', pairs.filter(k => cm.has(k))]].filter(([, ks]) => ks.length)
      .map(([lab, ks]) => `<optgroup label="${esc(lab)}">${ks.map(k => `<option value="${esc(k)}"${k === cfg.pair ? ' selected' : ''}>${esc(K.nameOf(k))}</option>`).join('')}</optgroup>`).join('');
    if (!list?.futRoots?.[cfg.pair]) cfg.source = 'oanda';
    paintBar(); paintLayers(); paintChips();
    getJson(B.BOT_URL).then(j => { bot = B.botData(j); if (bot && days.length) { paintSide(); redraw(); } }).catch(() => {});   // a study file; the tab works without it
    if (!list) { say('The archive list did not load.'); hintEl.textContent = 'The archive of option captures did not load. Try again in a minute.'; return; }
    await load();
  }
  let inited = false;
  function enter() {
    if (open) return; open = true;
    if (!inited) { inited = true; init(); } else { const p = linkedPair([...sec.querySelectorAll('#or-pair option')].map(x => x.value)); if (p && p !== cfg.pair) { cfg.pair = p; save(); meta = null; hidden.clear(); selDate = null; $('#or-pair').value = p; if (!list?.futRoots?.[p]) cfg.source = 'oanda'; paintBar(); load(); } sizeOverlay(); redraw(); flow?.sync(); }
    if (!raf) raf = win.requestAnimationFrame(loop);
  }
  function leave() { open = false; stop(); if (replay()) paintPlay(); if (raf) { win.cancelAnimationFrame?.(raf); raf = 0; } tipEl.hidden = true; }
  const tabBtns = [...doc.querySelectorAll('#tabs [data-t]')], onTab = e => { const b = e.currentTarget ?? e.target; if (b.dataset.t === 'oireplay') win.setTimeout(enter, 0); else leave(); };
  for (const b of tabBtns) b.addEventListener('click', onTab);
  win.addEventListener?.('themechange', paintTheme);
  if (doc.querySelector('#tabs [data-t="oireplay"]')?.getAttribute('aria-selected') === 'true') win.setTimeout(enter, 0);

  win.deskOiReplay = { show: (pair, date) => { doc.querySelector('#tabs [data-t="oireplay"]')?.click(); if (pair && pair !== cfg.pair && inited) { cfg.pair = pair; save(); meta = null; const s = $('#or-pair'); if (s) s.value = pair; load({ select: date ?? null }); } else if (date && inited) select(date); return true; } };
  return {
    enter, leave, load, select, enterReplay, leaveReplay, blindDay, setClock,
    destroy() { leave(); seq++; prac?.destroy(); prac = null; flow?.destroy(); flow = null; dock?.destroy(); dock = null; ro?.disconnect?.(); chart?.remove(); chart = series = null; for (const b of tabBtns) b.removeEventListener('click', onTab); win.removeEventListener?.('themechange', paintTheme); doc.removeEventListener?.('click', onDocClick); sec.removeEventListener('click', onClick); sec.removeEventListener('input', onInput); sec.removeEventListener('change', onChange); delete win.deskOiReplay; sec.innerHTML = ''; delete sec.dataset.mounted; },
    get chart() { return chart; }, get series() { return series; }, get practice() { return prac; },
    get state() { return { mode, blind, playing, selDate, clockI, i0, i1, days: days.length, loading, cfg }; },
  };
}
