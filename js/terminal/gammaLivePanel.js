/**
 * The live gamma chart on the Desk Terminal's Options tab (owner, 2026-12-17: the OI Lab v2 chart "with the gamma bands and the call walls, put walls").
 * The maths and the drawing are js/gammaLiveChart.js, shared with oi-dashboard-v2.html; this file is only the panel: controls, data and refreshes.
 *
 * Data: the stored OI entry the tab already holds (/api/oi-store), /api/oi-profile/export (the lines and the by-price rows, the same paste the TradingView
 * indicator takes), /api/oanda_ohlc5m (candles with the forming bar), and for the "Forecast lines" switch the best-per-line board the Chart tab draws
 * (levelsFromDay in kchartCore.js), so the volatility lines here and there are one calculation.
 * Nothing is fetched while the tab or the page is hidden.
 */
import { plainLines } from './fxMorningCore.js';
import { OANDA, LINE_STYLE, MINOR_LINES, CHART_LOOK, deriveBook, gexCurve, parseProfileText, profileBars, gammaField, paintBands, paintCurve, paintStrengthBars, candleRows } from '../gammaLiveChart.js';
import { alignFlow, flowAt, paintFlow, laneWidth, stripRows, flowWords, fetchFlow, FLOW_ROOT, FLOW_MODES, STRIP, STRIP_SCALE } from '../futuresFlow.js';
import { gammaLine, gammaPx, londonTime } from '../gammaWords.js';
import { levelsFromDay, dayFromBars, mergeNearLines, groupTitle } from './kchartCore.js';
import { recordFor, readDay, oldLinesNote } from './forecastRecord.js';
import { levelsOf, namedAt, profileLineName, bookWords, mainNow } from '../optionLevels.js';
import { liveBook, finishedWords } from '../liveBook.js';

const TFS = [['M5', '5m'], ['M15', '15m'], ['M30', '30m'], ['H1', '1h'], ['H4', '4h']];
const SWITCHES = [['bands', 'Gamma bands', 'Estimated dealer gamma by price: green long, red short'], ['lines', 'Option lines', 'Call and put walls, the flips, max pain and the expected move, as OI Lab and the TradingView indicator draw them'],
  ['vol', 'Forecast lines', 'Today\'s forecast lines of record: the same prices as the Pair page\'s ladder and the Chart tab. Before the morning run they are the last run\'s, greyed and dated'], ['bars', 'Strength bars', 'Net gamma and option volume at each price, on the left edge'],
  ['flow', 'Futures flow', 'Futures bought against sold at each price today, and the net through the day under the candles. Who traded where, not a forecast']];
const OFF_FIRST = new Set(['flow']);
const LS = 'deskGammaLive:v1', POLL_MS = 15_000, PROFILE_MS = 180_000, VOL_MS = 300_000, FLOW_MS = 30_000;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fin = Number.isFinite;

/** Decimals for a price: FX five (three for the yen), cheap commodities three, the rest one or two. */
export const dpFor = (sym, p) => (/JPY/.test(sym) ? 3 : Math.abs(p) < 10 ? (/\//.test(sym) && !/^X/.test(sym) ? 5 : 3) : Math.abs(p) < 1000 ? 2 : 1);
/** What this browser remembers, cleaned: the bar size and the switches. */
export function readPrefs(raw) {
  let j = null; try { j = JSON.parse(raw); } catch { /* nothing saved */ }
  return { tf: TFS.some(([k]) => k === j?.tf) ? j.tf : 'M15', flowMode: FLOW_MODES[j?.flowMode] ? j.flowMode : 'net', ...Object.fromEntries(SWITCHES.map(([k]) => [k, typeof j?.[k] === 'boolean' ? j[k] : !OFF_FIRST.has(k)])) };
}
/** The option lines to draw: the Profile's (its minor ones left to OI Lab), or the stored entry's four when the Profile has not loaded. */
const cut = s => String(s ?? '').replace(' expiries', '').replace('expiries within', 'within').replace(/^main expiry (\S+), /, 'main ');
/** The site's headline levels for this market (js/core/oiLevels.js), drawn on the chart too: the whole-book sign change the headline state turns at, the main expiry's walls and max pain. */
export function headlineLines(core) {
  const spot = core?.gamma?.price ?? core?.spot;
  return levelsOf(core).filter(l => l.headline).map(l => { const n = namedAt(l, spot), k = l.kind === 'gamma_switch' ? 'zero_gamma' : l.kind;
    return { kind: l.kind, price: l.price, title: `★ ${n.short} · ${cut(bookWords(l.book, l))}`, color: (LINE_STYLE[k] ?? LINE_STYLE.oi_volume)[0], lineStyle: 0, lineWidth: 2 }; });
}
const onePrice = (a, b) => Math.abs(a / b - 1) < 1e-4;
export function optionLines(profile, D, core = null) {
  const head = headlineLines(core), main = core?.expiry ? { code: core.expiry, dte: mainNow(core).dte } : null;
  // a Profile line at a headline price joins its label, and the main expiry's max pain is not listed twice
  const join = own => { const H = head.map(h => ({ ...h })), rest = []; for (const l of own) { const h = H.find(x => onePrice(x.price, l.price)); if (!h) rest.push(l); else if (l.type !== h.kind || l.type !== 'max_pain') h.title += ` · ${l.title}`; } return [...H, ...rest]; };
  if (profile?.lines?.length) return join(profile.lines.filter(l => !MINOR_LINES.has(l.type)).map(l => ({ price: l.price, type: l.type, title: (() => { const n = profileLineName(l.type, { rank: +(/(\d)$/.exec(l.label ?? '')?.[1] ?? 0) || null, group: profile.meta?.book, main }); return [n.short, cut(n.book)].filter(Boolean).join(' · ') || l.label; })(), color: (LINE_STYLE[l.type] ?? LINE_STYLE.oi_volume)[0], lineStyle: (LINE_STYLE[l.type] ?? LINE_STYLE.oi_volume)[1], lineWidth: l.strength >= 0.7 ? 2 : 1 })));
  if (!D) return head;
  return join([['gex_flip', D.flip, 'Gamma flip · main expiry'], ['max_pain', D.mp, 'Max pain · main expiry'], ['call_wall', D.cw, 'Call wall · main expiry'], ['put_wall', D.pw, 'Put wall · main expiry']].filter(([, p]) => fin(p) && Math.abs(p - D.spot) < 3 * D.rm)
    .map(([k, price, title]) => ({ price, type: k, title, color: LINE_STYLE[k][0], lineStyle: LINE_STYLE[k][1], lineWidth: 1 })));
}
/** Today's forecast lines for the chart, near ones sharing a label: the forecast of record (js/terminal/forecastRecord.js, as the Pair ladder and the Chart tab), else the best-per-line variant. */
export function volLines(inst, bars, qb, now, { card = null, runDate = null, move = null } = {}) {
  // 2026-12-30 (owner: "use the qlike export lines"): a card carrying today's QLIKE lines is today's whatever day the desk run is, the same prices as Pair and the Chart tab
  const ql0 = card?.levels?.source === 'qlike', rec = recordFor(card, ql0 ? card.levels.date : runDate, readDay(move, now));
  // 2026-12-30: an earlier day's lines are drawn dotted, faint and dated, as on the Pair page and the Chart tab; no variant stands in for them
  if (rec.old.length) {
    const op = rec.old.map(l => l.price), ot = (Math.max(...op) - Math.min(...op)) / 60;
    return { lines: mergeNearLines(rec.old, ot).map(l => ({ price: l.price, title: plainLines(groupTitle(l.parts)), color: CHART_LOOK.options.layout.textColor, lineStyle: 4, lineWidth: 1 })), note: '', old: true, words: oldLinesNote(runDate) };
  }
  if (rec.ok) {
    const rp = rec.lines.map(l => l.price), rt = (Math.max(...rp) - Math.min(...rp)) / 60;
    return { lines: mergeNearLines(rec.lines, rt).map(l => ({ price: l.price, title: plainLines(groupTitle(l.parts)), color: CHART_LOOK.vol, lineStyle: 1, lineWidth: 1 })), note: '', words: `${ql0 ? 'the QLIKE lines, set at the 00:00 London open' : `today's forecast of record (the ${rec.family})`}, the same prices as the Pair page's ladder and the Chart tab.` };
  }
  const L = levelsFromDay(dayFromBars(inst, bars, now), now, qb?.ok ? qb : null), ql = L.lines.filter(l => l.kind === 'ql');
  if (!ql.length) return { lines: [], note: qb?.ok && !qb.levels?.[inst] ? 'This market has no forecast lines.' : 'The forecast lines are not ready for this session.' };
  const ps = ql.map(l => l.price), tol = (Math.max(...ps) - Math.min(...ps)) / 60;
  return { lines: mergeNearLines(ql, tol).map(l => ({ price: l.price, title: l.parts?.length > 1 ? l.parts.map(p => p.label).join(' · ') : l.label, color: CHART_LOOK.vol, lineStyle: 1, lineWidth: 1 })).map(l => ({ ...l, title: l.title.replace(/ \((low|high) so far [^)]*\)/g, '') })), note: '', words: `the best-per-line variant, standing in for the forecast of record: ${rec.why}.` };
}

/** Is the newest candle a live price? The market is shut when it is older than a bar plus 20 minutes. */
export function priceWord(rows, now = Date.now()) {
  const n = rows?.length, last = rows?.at(-1)?.time; if (!fin(last)) return '';
  const bar = n > 1 ? Math.min(14400, last - rows[n - 2].time) : 900;
  return now / 1000 - (last + bar) < 1200 ? 'The price is live.' : `The market looks shut: the price is the last one traded, ${new Date((last + bar) * 1000).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London.`;
}
/** The line over the chart. Two prices stood side by side with nothing to tell them apart ("7425.8 · dealers estimated long gamma at 7427.9",
 *  site review 2026-12-28): the first is the newest candle, the second the price the gamma state was worked out at, with its time. */
export function statLine(close, dp, g, live = true) {
  const px = live && fin(close) ? `live price ${close.toFixed(dp)}` : '';   // shut: the page's one last price is at the top of the tab; the candles' own last close is a hair off it and read as a second answer
  const gm = !g ? '' : g.state === 'long' || g.state === 'short' ? `dealers estimated ${g.state} gamma, read at ${gammaPx(g.price)}${fin(g.priceAt) ? ` (${londonTime(g.priceAt)} London)` : ''}` : gammaLine(g);
  return [px, gm].filter(Boolean).join(' · ');
}
export function gammaLiveHtml() {
  return `<div class="card" id="gl-card" style="padding:14px 14px 10px">
<div style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-bottom:8px">
<b id="gl-name" style="font-size:13px"></b><span class="chip dn" style="font-size:9px" title="In our tests price held at these option lines no more often than at made-up lines beside them (wall-placebo): a map of positioning, not a signal.">TESTED: NO BETTER THAN CHANCE</span><span id="gl-stat" class="mono" style="font-size:12.5px" role="status"></span>
<span id="gl-tf" class="tt-pills" role="group" aria-label="Bar size" style="margin-left:auto">${TFS.map(([k, t]) => `<button type="button" data-tf="${k}" aria-pressed="false">${t}</button>`).join('')}</span>
<span id="gl-sw" class="tt-pills" role="group" aria-label="What the chart shows">${SWITCHES.map(([k, t, n]) => `<button type="button" data-sw="${k}" aria-pressed="false" title="${esc(n)}">${t}</button>`).join('')}<button type="button" id="gl-fm" hidden title="What the futures side bars show: the difference between bought and sold at each price, or both sides"></button></span></div>
<details class="muted" style="font-size:12.5px;margin-bottom:8px"><summary>How to read the colours: <b style="color:var(--up)">green</b> long gamma, <b style="color:var(--dn)">red</b> short gamma, a star for the four headline levels</summary><b style="color:var(--up)">Green</b>: prices where the open positions are modelled as long gamma for dealers. <b style="color:var(--dn)">Red</b>: short gamma. Brighter means more. The curve on the right is the gamma if price were at each level. The note under the chart says which expiries each part is read from. The colours come from one group of expiries, so the price can stand in a green band while the whole book is short gamma, or the other way round: the market's one state is the whole book's, written above the chart, and it turns at the line marked ★ Gamma flip · whole book. A star marks the site's four headline levels.</details>
<p class="muted" style="margin:0 0 8px;font-size:12.5px">The words at the top of the page add up every option on the book. The colours here show one price at a time, so the price can stand in a green patch while the whole book is short gamma. In our tests neither told you what price would do next.</p>
<div style="display:flex;gap:10px;align-items:stretch;height:clamp(400px,60vh,600px)">
<div id="gl-host" style="position:relative;flex:1;min-width:0;background:${CHART_LOOK.bg};border-radius:10px;overflow:hidden"><canvas id="gl-bg" style="position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none"></canvas><div id="gl-lw" style="position:absolute;inset:0;z-index:1"></div><canvas id="gl-bars" style="position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none"></canvas><div id="gl-msg" role="status" style="position:absolute;inset:0;z-index:3;display:none;align-items:center;justify-content:center;text-align:center;padding:20px;pointer-events:none;color:${CHART_LOOK.options.layout.textColor}"></div></div>
<canvas id="gl-curve" role="img" aria-label="Dealer gamma if price were at each level" style="width:clamp(64px,15%,210px);height:100%;border-radius:10px;background:${CHART_LOOK.bg}"></canvas></div>
<p id="gl-flow" class="muted" role="status" style="margin:8px 0 0;font-size:12.5px" hidden></p>
<p class="muted" style="margin:8px 0 0;font-size:12.5px">A <b>put wall</b> is a price below with a lot of puts, a <b>call wall</b> a price above with a lot of calls, and the <b>gamma flip</b> is where dealers' hedging is estimated to switch from calming moves to adding to them. Options with different end dates have different walls, so each name ends with the dates it covers.</p>
<details style="margin-top:8px;font-size:12px"><summary class="muted">Which expiries each line is read from, and how old the book is</summary><div id="gl-note" class="muted" style="margin-top:6px"></div></details></div>`;
}

/**
 * Fill the panel for the tab's market. S = the session object the caller keeps (one chart, reused on every market change and tab refresh);
 * store = the /api/oi-store entries; idOf maps a stored key to the terminal's market id.
 */
export async function mountGammaLive(root, S, { id, store, gamma = null, core = null, idOf = k => k, nameOf = x => x, win = globalThis.window, now = () => Date.now() } = {}) {
  const $ = q => root.querySelector(q), host = $('#gl-host'); if (!host) return;
  const doc = root.ownerDocument;
  const shown = () => host.isConnected && host.offsetParent !== null && !doc.hidden;
  const sym = Object.keys(store ?? {}).find(k => store[k]?.spot > 0 && idOf(k) === id) ?? null, D = sym ? deriveBook(liveBook(sym, store[sym], now()), true) : null;
  const msg = t => { const m = $('#gl-msg'); if (m) { m.style.display = t ? 'flex' : 'none'; m.textContent = t || ''; } };
  $('#gl-name').textContent = nameOf(id);
  S.prefs ??= readPrefs((() => { try { return win.localStorage.getItem(LS); } catch { return null; } })());
  S.gamma = gamma; S.core = core;
  const P = S.prefs, save = () => { try { win.localStorage.setItem(LS, JSON.stringify(P)); } catch { /* private window */ } };
  if (!win.LightweightCharts) { msg('The chart library did not load.'); return; }

  if (!S.chart || S.host !== host) {
    S.host = host; S.lines = [];
    S.chart = win.LightweightCharts.createChart($('#gl-lw'), { autoSize: true, ...CHART_LOOK.options, localization: { locale: 'en-GB' } });
    S.series = S.chart.addCandlestickSeries(CHART_LOOK.candles);
    S.strip = S.chart.addHistogramSeries(STRIP); S.chart.priceScale('flow').applyOptions(STRIP_SCALE);
    S.chart.subscribeCrosshairMove(e => { const t = e?.point ? e.time ?? null : null; if (t !== S.hover) { S.hover = t; S.flowRev = (S.flowRev ?? 0) + 1; } });
    // the bands, bars and curve follow the chart's own price scale: redrawn only when it (or the data) changed
    const loop = () => {
      if (!host.isConnected) return;
      win.requestAnimationFrame(loop);
      if (!shown() || !S.D?.L) return;
      const w = host.clientWidth, h = host.clientHeight, plotW = w - S.chart.priceScale('right').width(), cu = $('#gl-curve'); if (!w || !h) return;
      const a = S.series.priceToCoordinate(S.D.spot), b = S.series.priceToCoordinate(S.D.spot + S.D.rm);
      const bars = P.bars && w >= 520;      // on a phone the bars would cover half the candles
      const sig = [w, h, plotW, cu.clientWidth, a?.toFixed(1), b?.toFixed(1), S.rev, P.bands, bars, P.flow, P.flowMode, S.flowRev].join('|'); if (sig === S.sig) return; S.sig = sig;
      paintBands($('#gl-bg'), { series: S.series, w, h, plotW, field: a == null ? [] : S.field, peaks: S.peaks, on: P.bands, fmt: v => v.toFixed(S.dp), labelX: (bars && S.bars ? 206 : 10) + (P.flow && S.flowOn ? laneWidth(plotW) + 6 : 0) });
      paintCurve(cu, { series: S.series, h, curve: a == null ? null : S.curve, spot: S.D.spot });
      paintStrengthBars($('#gl-bars'), { series: S.series, w, h, plotW, bars: bars && a != null ? S.bars : null, show: { gex: true, vol: true }, stack: false });
      if (P.flow && a != null) paintFlow($('#gl-bars'), { series: S.series, h, plotW, x0: bars && S.bars ? 200 : 6, flow: flowAt(S.flowOn, S.hover) ?? S.flowOn, mode: P.flowMode });
    };
    win.requestAnimationFrame(loop);
  }
  const drawLines = () => {
    for (const l of S.lines) S.series.removePriceLine(l);
    S.lines = [...(P.vol ? S.vol?.lines ?? [] : []), ...(P.lines ? optionLines(S.profile, S.D, S.core) : [])].map(({ price, title, color, lineStyle, lineWidth }) => S.series.createPriceLine({ price, title, color, lineStyle, lineWidth, axisLabelVisible: true }));
  };
  const rebuild = () => { const f = gammaField(S.D, S.bars); S.field = f.field; S.peaks = f.peaks; S.rev = (S.rev ?? 0) + 1; };
  /** Put the day's futures trades in this chart's prices; redone when the candles, the bar size or the day change. */
  const drawFlow = () => {
    S.flowOn = P.flow && S.flow && S.rows ? alignFlow(S.sym, S.flow, S.rows) : null; S.flowRev = (S.flowRev ?? 0) + 1;
    S.strip.setData(stripRows(S.flowOn));
  };
  const stat = () => {
    const c = S.rows?.at(-1)?.close, M = S.profile?.meta ?? {};
    $('#gl-stat').textContent = statLine(c, S.dp, S.gamma, /is live/.test(priceWord(S.rows, now())));
    const fl = $('#gl-flow'); fl.hidden = !(P.flow && S.sym); fl.textContent = fl.hidden ? '' : flowWords(S.sym, S.flow, S.flowOn, S.flowErr, P.flowMode);
    $('#gl-note').textContent = [S.D?.L ? `Open interest saved ${M.saved ?? S.D.e.savedAt ?? 'at an unknown time'}${M.book ? `; the bands, the numbered walls and the gamma strikes are from the ${M.book} expiries only (the group with the most gamma near the price; it can change from one day to the next, and the lines move with it). A wall marked "by gamma" is counted by gamma, not by open contracts: wall 1 is the strike with the most call gamma above the price, or the most put gamma below it, in those expiries, and wall 2 the next, so a wall can change number as the price crosses a strike` : ''}. ${priceWord(S.rows, now())}${S.curve?.length ? S.curve[0].near != null ? ' The curve uses the expiries within 3 days.' : ' The curve uses the whole book: nothing in it expires within 3 days.' : ''}` : '',
      finishedWords(S.D?.e),
      S.profileErr ? 'The full set of option lines did not load, so only the stored ones are shown.' : '', P.vol && S.vol?.note ? S.vol.note : P.vol && S.vol?.lines?.length ? (S.vol.old ? S.vol.words : `Blue dotted lines: ${S.vol.words}`) : '',
      'In our tests price held at these option lines no more often than at made-up lines beside them: a map of positioning, not a signal.'].filter(Boolean).join(' ');
  };
  const text = async u => { const r = await win.fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };

  async function candles(first) {
    const k = S.key, j = await (await text(`/api/oanda_ohlc5m?symbol=${OANDA[S.sym] ?? S.sym.replace('/', '_')}&granularity=${P.tf}&incomplete=1`)).json(), rows = candleRows(j.values);
    if (k !== S.key) return;
    if (!rows.length) throw new Error('no candles');
    const lastT = S.rows?.at(-1)?.time ?? 0;
    if (first || !S.rows?.length) {
      S.series.setData(rows); S.chart.priceScale('right').applyOptions({ autoScale: true });
      const small = host.clientWidth < 520, n = small ? 60 : 180;      // room on the right, so the line labels do not sit on the newest candles
      S.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, rows.length - n), to: rows.length + (small ? 30 : 36) });
    } else for (const b of rows.filter(r => r.time >= lastT)) S.series.update(b);
    const moved = rows.length !== S.rows?.length || rows.at(-1).time !== lastT;
    S.rows = rows; S.rev = (S.rev ?? 0) + 1; msg(''); if (P.flow && (first || moved)) drawFlow(); stat();
  }
  async function profile() {
    const k = S.sym; S.profileAt = now();
    try {
      const p = parseProfileText(await (await text(`/api/oi-profile/export?pair=${encodeURIComponent(S.sym)}&reach=0`)).text()); if (k !== S.sym) return;
      if (!p.lines.length) throw new Error('no lines');
      S.profile = p; S.profileErr = null; S.bars = profileBars(p, now());
    } catch (e) { if (k !== S.sym) return; S.profileErr = e.message; }
    rebuild(); drawLines(); stat();
    // the bar at the top of the tab names the nearest line each side from these lines too
    try { S.onProfile?.(S.id); } catch { /* the bar redraws on its own refresh */ }
  }
  async function vol() {
    const k = S.sym; S.volAt = now(); if (!P.vol) return;
    const [b, q] = await Promise.all([`/api/desk-bars?inst=${S.id}&tf=5m&days=2`, '/api/vol-forecast/ladder-v2/qlike-today?track=cfd&day=today'].map(u => text(u).then(r => r.json()).catch(() => null)));
    if (k !== S.sym) return;
    S.vol = volLines(S.id, b?.bars, q, now(), { card: globalThis.deskQlike?.cardOf?.(S.id, globalThis.deskCardOf?.(S.id) ?? null)?.card ?? globalThis.deskCardOf?.(S.id) ?? null, runDate: globalThis.deskRunDate?.() ?? null, move: globalThis.__deskAsof?.active ? null : globalThis.liveLayer?.move?.(S.id) ?? null }); drawLines(); stat();
  }
  async function flow() {
    const k = S.sym; if (!P.flow || !k) return; S.flowAt = now();
    if (!FLOW_ROOT[k]) { S.flow = null; drawFlow(); stat(); return; }
    try { const f = await fetchFlow(k, win.fetch.bind(win)); if (k !== S.sym) return; S.flow = f; S.flowErr = null; } catch (e) { if (k !== S.sym) return; if (!S.flow) S.flowErr = e.message; }
    drawFlow(); stat();
  }
  function load() {
    S.key = `${S.sym}|${P.tf}`; S.rows = null; S.series.setData([]); S.flowOn = null; S.strip.setData([]); msg(`Loading ${nameOf(S.id)} candles…`);
    candles(true).catch(() => msg('The candles did not load. Trying again in a few seconds.'));
  }
  const marks = () => { root.querySelectorAll('#gl-tf button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tf === P.tf))); root.querySelectorAll('#gl-sw button').forEach(b => b.setAttribute('aria-pressed', String(P[b.dataset.sw])));
    const m = $('#gl-fm'); m.hidden = !P.flow; m.textContent = `Side bars: ${FLOW_MODES[P.flowMode]}`; };
  $('#gl-tf').onclick = e => { const b = e.target.closest('[data-tf]'); if (!b || b.dataset.tf === P.tf) return; P.tf = b.dataset.tf; save(); marks(); if (S.D?.L) load(); };
  $('#gl-sw').onclick = e => { if (e.target.closest('#gl-fm')) { P.flowMode = P.flowMode === 'net' ? 'both' : 'net'; save(); marks(); stat(); return; } const b = e.target.closest('[data-sw]'); if (!b) return; P[b.dataset.sw] = !P[b.dataset.sw]; save(); marks(); if (!S.D?.L) return; drawLines(); stat(); if (b.dataset.sw === 'vol' && P.vol && !S.vol?.lines?.length) vol(); if (b.dataset.sw === 'flow') { drawFlow(); stat(); flow(); } };
  marks();

  const stamp = D ? `${sym}|${store[sym].savedAtMs ?? store[sym].savedAt ?? ''}|${D.spot}|${D.e.finished?.length ?? 0}` : null;
  if (!D?.L) {
    win.clearInterval(S.timer); Object.assign(S, { sym: null, D: null, key: null, stamp: null, rows: null, profile: null, bars: null, vol: null, field: [], peaks: [], curve: null, sig: '' });
    S.flow = null; S.flowOn = null; S.strip.setData([]);
    drawLines(); S.series.setData([]); for (const q of ['#gl-bg', '#gl-bars', '#gl-curve']) { const c = $(q); c.width = c.clientWidth || 1; }
    msg(`No option book with strikes for ${nameOf(id)} today.`); stat(); return;
  }
  if (S.stamp === stamp) { drawLines(); stat(); return; }          // the tab redrew itself with the same market and the same book: keep the reader's zoom
  const same = S.sym === sym;
  Object.assign(S, { id, sym, D, stamp, curve: gexCurve(sym, D.e, D.spot - 3 * D.rm, D.spot + 3 * D.rm, 180) });
  if (!same) Object.assign(S, { profile: null, profileErr: null, bars: null, vol: null, flow: null, flowErr: null, flowOn: null });
  S.dp = dpFor(sym, D.spot); S.series.applyOptions({ priceFormat: { type: 'price', precision: S.dp, minMove: 10 ** -S.dp } });
  rebuild(); drawLines();
  if (!same) load();
  win.clearInterval(S.timer);
  S.timer = win.setInterval(() => {
    if (!host.isConnected) { win.clearInterval(S.timer); return; }
    if (!shown()) return;
    candles(false).catch(() => { if (!S.rows) msg('The candles did not load. Trying again in a few seconds.'); });
    if (now() - S.profileAt > PROFILE_MS) profile();
    if (now() - S.volAt > VOL_MS) vol();
    if (P.flow && now() - (S.flowAt ?? 0) > FLOW_MS) flow();
  }, POLL_MS);
  await Promise.all([profile(), vol(), flow()]);
}
