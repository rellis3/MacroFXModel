// js/terminal/kchartMacroView.js: the Chart tab's macro overlays (price against its drivers), the DOM and library half. The pure half is macroOverlayCore.js.
//
// One "Overlay" menu beside the indicators puts ONE macro series in a pane under the candles, through KLineChart's own indicator-pane mechanism
// (a registered indicator 'deskMacro' on pane 'kc_macro', created and removed like RSI and MACD):
//   the pair's 2y or 10y yield spread (/api/global-yields/series), the US 2y, 10y or real 10y (/api/drill-series, FRED), COT speculators' net
//   (/api/cot-extremes?history=), or "compare with" another market (its own bars, same timeframe) or a daily macro series, both rebased to 100 at
//   the left edge of the view together with this market's price.
// Daily series are drawn as steps from the moment they were published (macroOverlayCore PUB rules: no value appears on a bar that opened before it
// was public). The pane's corner gives the correlation of daily changes over 20 or 60 days. "Desk view" paints the desk's bias for the pair from its saved
// morning books (/api/desk-history + /api/desk-run/index) as a faint band behind the candles, labelled as the desk's view, not a signal.
// The choice is remembered per market in this browser (deskKchartOverlay, every access in try/catch).
import {
  PUB, YIELD_CCYS, MACRO, DAILY_KEY, overlaysFor, compareTargets, biasAvailable, pairCcys, spreadLabel, laterPub, alignStep, alignBars, spreadOf, rebase, dailyFromBars,
  obsFromBundle, corrLatest, biasBands, bandAt, biasWords, loadChoice, saveChoice, sourceLine, corrWords, cotObs, yieldObs, lastDate, WINDOWS,
} from './macroOverlayCore.js';
import { COT_ROW_FOR } from '../cotState.js';
import { toKline } from './kchartCore.js';
import { tfOf } from '../deskBarsCore.js';

export const MACRO_PANE = 'kc_macro';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = v => v != null && Number.isFinite(+v);

/** The toolbar group (Overlay menu, compare target, correlation window, desk view) as HTML, for the Chart tab's toolbar. */
export const overlayToolbar = () => `<span class="kc-ovg"><label class="kc-l" for="kc-ov">Overlay</label><select id="kc-ov" title="A macro series in a pane under the candles: yield spreads, US rates, COT positioning, or another market rebased to 100"></select><select id="kc-cmp" aria-label="Compare with" hidden></select><select id="kc-win" aria-label="Correlation window" title="Correlation of daily changes over this many days (weeks for COT)">${WINDOWS.map(w => `<option value="${w}">${w}d</option>`).join('')}</select><button type="button" class="btn" id="kc-bias" aria-pressed="false" title="The desk's bias for this pair each morning (base currency minus quote, from the saved books), as a faint band behind the candles. The desk's view, not a signal.">Desk view</button></span>`;

/**
 * Wire the overlays to a mounted chart. ctx = { K, chart, sec, getJson, store, tc, known, inst(), tf(), bars() } where bars() is the chart's candles.
 * Returns { reload(), destroy() }; reload() is called by the view when the market or the timeframe changes.
 */
export function attachMacroOverlays(ctx) {
  const { K, chart, sec, getJson, store, tc, known } = ctx;
  const $ = s => sec.querySelector(s), ovEl = $('#kc-ov'), cmpEl = $('#kc-cmp'), winEl = $('#kc-win'), biasEl = $('#kc-bias'), noteEl = $('#kc-ovnote');
  let choice = null, choiceInst = null, seq = 0, ov = null, bands = [], corr = null, paneOn = false, biasOn = false, from = -1, rangeTimer = null;
  const cache = new Map();
  const cached = (url, ttl = 10 * 60_000) => { const h = cache.get(url); if (h && Date.now() - h.at < ttl) return h.p; const p = Promise.resolve().then(() => getJson(url)).catch(e => ({ ok: false, error: e?.message ?? 'failed' })); cache.set(url, { at: Date.now(), p }); return p; };

  // ── the pane: one registered indicator, steps drawn by hand so a daily value is flat until the next one is published ──
  const result = dataList => {
    const times = dataList.map(d => d.timestamp);
    if (!ov) return times.map(() => ({}));
    if (ov.kind === 'compare') {
      const st = ov.bars ? null : alignStep(ov.obs, times, PUB[ov.pub]), other = st ? st.values : alignBars(ov.bars, times);
      const vr = chart.getVisibleRange?.(), f = Math.max(0, Math.min(times.length - 1, vr ? Math.floor(vr.from) : 0)); from = f;
      ov.dates = st ? st.dates : null;
      const p = rebase(dataList.map(d => d.close), f), v = rebase(other, f);
      return times.map((_, i) => ({ p: p[i], v: v[i] }));
    }
    const a = alignStep(ov.obs, times, PUB[ov.pub]); ov.dates = a.dates;
    return a.values.map(v => ({ v }));
  };
  const fmtV = v => (!fin(v) ? '–' : ov?.unit === 'bp' ? `${(+v).toFixed(1)} bp` : ov?.unit === '%' ? `${(+v).toFixed(2)}%` : ov?.unit === 'contracts' ? Math.round(v).toLocaleString('en-GB') : (+v).toFixed(2));
  K.registerIndicator({
    name: 'deskMacro', shortName: 'Macro', precision: 2, calcParams: [0], shouldFormatBigNumber: true,
    figures: [{ key: 'p', title: '', type: 'line' }, { key: 'v', title: '', type: 'line' }],
    calc: dataList => result(dataList),
    createTooltipDataSource: ({ indicator, crosshair }) => {
      const i = crosshair?.dataIndex, r = indicator.result?.[i] ?? {}, d = ov?.dates?.[i];
      if (!ov) return { name: '', calcParamsText: '', features: [], legends: [] };
      const legends = ov.kind === 'compare'
        ? [{ title: { text: `${ctx.inst()} `, color: tc('tx2') }, value: { text: fin(r.p) ? (+r.p).toFixed(1) : '–', color: tc('tx2') } }, { title: { text: `  ${ov.label} `, color: tc('gold') }, value: { text: `${fin(r.v) ? (+r.v).toFixed(1) : '–'}${d ? ` (${d})` : ''}`, color: tc('gold') } }]
        : [{ title: { text: '', color: tc('gold') }, value: { text: `${fmtV(r.v)}${d ? `  dated ${d}` : ''}`, color: tc('gold') } }];
      return { name: ov.kind === 'compare' ? 'Rebased to 100 at the left edge' : ov.label, calcParamsText: '', features: [], legends };
    },
    draw: ({ ctx: g, bounding, xAxis, yAxis, indicator }) => {
      const res = indicator.result ?? [], vr = chart.getVisibleRange?.(); if (!vr || !ov) return true;
      const line = (key, color, width) => {
        g.save(); g.strokeStyle = color; g.lineWidth = width; g.beginPath(); let prev = null;
        for (let i = Math.max(0, Math.floor(vr.from) - 1); i < Math.min(res.length, Math.ceil(vr.to) + 1); i++) {
          const v = res[i]?.[key]; if (!fin(v)) { prev = null; continue; }
          const x = xAxis.convertToPixel(i), y = yAxis.convertToPixel(v);
          if (prev == null) g.moveTo(x, y); else if (ov.kind === 'compare' && ov.bars) g.lineTo(x, y); else { g.lineTo(x, prev); g.lineTo(x, y); }
          prev = y;
        }
        g.stroke(); g.restore();
      };
      if (ov.kind === 'compare') line('p', tc('tx2'), 1.25);
      line('v', tc('gold'), 1.5);
      // the correlation in the pane's corner: top right on a wide chart, a short form bottom left on a phone (the legend owns the top left)
      const narrow = bounding.width < 460;
      g.save(); g.font = '600 11px JetBrains Mono, monospace'; g.textAlign = narrow ? 'left' : 'right'; g.textBaseline = narrow ? 'bottom' : 'top'; g.fillStyle = tc('tx2');
      g.fillText(corrWords(corr, choice?.win ?? 60, !!ov.weekly, narrow), narrow ? 8 : bounding.width - 8, narrow ? bounding.height - 4 : 6); g.restore();
      return true;
    },
  });
  // ── the desk's bias: a band behind the candles, never a line or an arrow ──
  K.registerIndicator({
    name: 'deskBias', shortName: 'Desk view', calcParams: [0], figures: [], zLevel: -1,
    calc: dataList => dataList.map(() => ({})),
    createTooltipDataSource: ({ crosshair }) => {
      const t = crosshair?.timestamp ?? crosshair?.kLineData?.timestamp, b = fin(t) ? bandAt(bands, t) : null;
      return { name: 'Desk view (not a signal)', calcParamsText: '', features: [], legends: b ? [{ title: '', value: { text: biasWords(b, ctx.inst()).replace(/^Desk's view /, ''), color: tc('tx2') } }] : [] };
    },
    draw: ({ ctx: g, bounding, xAxis }) => {
      const vr = chart.getVisibleRange?.(), data = chart.getDataList?.() ?? []; if (!vr || !bands.length) return true;
      const half = (chart.getBarSpace?.()?.bar ?? 6) / 2;   // the full bar space, so neighbouring bars join into one band
      g.save();
      for (let i = Math.max(0, Math.floor(vr.from)); i < Math.min(data.length, Math.ceil(vr.to)); i++) {
        const b = bandAt(bands, data[i].timestamp); if (!b || !b.value) continue;
        g.globalAlpha = Math.min(0.16, 0.05 + 0.03 * Math.abs(b.value)); g.fillStyle = b.value > 0 ? tc('up') : tc('dn');
        const x = xAxis.convertToPixel(i); g.fillRect(Math.floor(x - half), 0, Math.ceil(half * 2) + 1, bounding.height);
      }
      g.globalAlpha = 0.9; g.fillStyle = tc('tx3'); g.font = '600 10.5px JetBrains Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'bottom';
      const p = pairCcys(ctx.inst()); g.fillText(bounding.width < 460 ? 'Desk\'s view, not a signal' : `Desk's view, not a signal: green = prefers ${p?.[0] ?? 'base'}, red = prefers ${p?.[1] ?? 'quote'}`, 8, bounding.height - 6);
      g.restore(); return true;
    },
  });

  const recalc = () => { seq++; if (paneOn) chart.overrideIndicator({ name: 'deskMacro', calcParams: [seq] }); if (biasOn) chart.overrideIndicator({ name: 'deskBias', calcParams: [seq] }); };
  const showPane = on => {
    if (on && !paneOn) { chart.createIndicator({ name: 'deskMacro', calcParams: [++seq], paneId: MACRO_PANE }, false); paneOn = true; }
    else if (!on && paneOn) { chart.removeIndicator({ name: 'deskMacro' }); paneOn = false; }
    else if (on) recalc();
  };
  const showBias = on => {
    if (on && !biasOn) { chart.createIndicator({ name: 'deskBias', calcParams: [++seq], paneId: 'candle_pane' }, true); biasOn = true; }
    else if (!on && biasOn) { chart.removeIndicator({ name: 'deskBias', paneId: 'candle_pane' }); biasOn = false; }
    else if (on) recalc();
  };
  // compare mode rebases at the left edge: recompute when the view scrolls or zooms (throttled)
  const onRange = () => { if (ov?.kind !== 'compare' || !paneOn) return; clearTimeout(rangeTimer); rangeTimer = setTimeout(() => { const vr = chart.getVisibleRange?.(); if (vr && Math.floor(vr.from) !== from) recalc(); }, 120); };
  chart.subscribeAction?.('onVisibleRangeChange', onRange);

  // ── the menu ──
  const opt = (o, sel) => `<option value="${esc(o.id)}"${o.id === sel ? ' selected' : ''}>${esc(o.label)}</option>`;
  const grouped = (list, sel) => { const out = [], groups = [...new Set(list.map(o => o.group))]; for (const gname of groups) { const xs = list.filter(o => o.group === gname); out.push(gname ? `<optgroup label="${esc(gname)}">${xs.map(o => opt(o, sel)).join('')}</optgroup>` : xs.map(o => opt(o, sel)).join('')); } return out.join(''); };
  function drawMenu() {
    const inst = ctx.inst();
    ovEl.innerHTML = grouped(overlaysFor(inst), choice.ov);
    cmpEl.innerHTML = grouped(compareTargets(inst, known), choice.cmp); cmpEl.hidden = choice.ov !== 'cmp';
    winEl.value = String(choice.win); winEl.hidden = choice.ov === 'none';
    biasEl.hidden = !biasAvailable(inst); biasEl.setAttribute('aria-pressed', String(!!choice.bias));
  }
  const note = parts => { noteEl.innerHTML = parts.filter(Boolean).map(p => `<span>${p}</span>`).join(''); };
  const save = () => saveChoice(store, ctx.inst(), choice, known);

  async function priceDaily(inst) {
    const k = DAILY_KEY[inst];
    if (k) { const j = await cached(`/api/drill-series?keys=${k}&tail=400`); const o = obsFromBundle(j, k); if (o.length > 30) return { obs: o, note: '' }; }
    return { obs: dailyFromBars(ctx.bars()), note: ' (daily closes taken from this chart\'s own bars, so the window may be short)' };
  }
  /** Load the chosen series for the current market and timeframe, then (re)draw. */
  async function build(my) {
    const inst = ctx.inst(), c = choice, id = c.ov;
    if (id === 'none') return null;
    if (id === 'sp2' || id === 'sp10') {
      const [a, b] = pairCcys(inst), tenor = id === 'sp10' ? '10y' : '2y', gy = await cached('/api/global-yields/series');
      if (my !== seqLoad) return undefined;
      const la = yieldObs(gy, a, tenor), lb = yieldObs(gy, b, tenor);
      if (!la.length || !lb.length) return { error: `${spreadLabel(a, b, tenor)}: ${!gy?.ok ? `the dated yield series did not load (${esc(gy?.error ?? 'no answer')})` : `no ${!la.length ? YIELD_CCYS[a].short : YIELD_CCYS[b].short} ${tenor} series right now`}.` };
      const obs = spreadOf(la, lb);
      return { kind: 'line', label: `${spreadLabel(a, b, tenor)} (bp)`, unit: 'bp', mode: 'diff', obs, pub: laterPub(YIELD_CCYS[a].pub, YIELD_CCYS[b].pub), src: `${YIELD_CCYS[a].src}; ${YIELD_CCYS[b].src} (/api/global-yields)`, asOf: lastDate(obs) };
    }
    if (MACRO[id]) {
      const j = await cached(`/api/drill-series?keys=${id}&tail=400`); if (my !== seqLoad) return undefined;
      const obs = obsFromBundle(j, id); if (!obs.length) return { error: `${MACRO[id].label}: not in the daily bundle right now.` };
      return { kind: 'line', label: MACRO[id].label, unit: MACRO[id].unit, mode: MACRO[id].mode, obs, pub: MACRO[id].pub, src: MACRO[id].src, asOf: lastDate(obs) };
    }
    if (id === 'cot') {
      const sym = COT_ROW_FOR[inst], j = await cached(`/api/cot-extremes?history=${sym}`, 60 * 60_000); if (my !== seqLoad) return undefined;
      const obs = cotObs(j?.history); if (!obs.length) return { error: 'COT: no weekly history for this market right now.' };
      return { kind: 'line', label: `COT speculators' net (contracts, ${inst} terms)`, unit: 'contracts', mode: 'diff', weekly: true, obs, pub: 'cot', src: `CFTC Commitments of Traders, ${sym} contract, speculators' net (/api/cot-extremes)`, asOf: lastDate(obs) };
    }
    if (id === 'cmp') {
      const [kind, key] = String(c.cmp ?? '').split(':');
      if (kind === 'm' && MACRO[key]) {
        const j = await cached(`/api/drill-series?keys=${key}&tail=400`); if (my !== seqLoad) return undefined;
        const obs = obsFromBundle(j, key); if (!obs.length) return { error: `${MACRO[key].label}: not in the daily bundle right now.` };
        return { kind: 'compare', label: MACRO[key].label, mode: MACRO[key].mode, obs, pub: MACRO[key].pub, src: MACRO[key].src, asOf: lastDate(obs) };
      }
      if (kind === 'i' && known.includes(key)) {
        const tf = tfOf(ctx.tf()), j = await cached(`/api/desk-bars?inst=${key}&tf=${tf.key}&days=${tf.maxDays}`, Math.max(60_000, tf.ttlMs)); if (my !== seqLoad) return undefined;
        const bars = toKline(j?.bars ?? []); if (!bars.length) return { error: `${key}: no ${tf.key} bars right now${j?.error ? ` (${esc(j.error)})` : ''}.` };
        const dk = DAILY_KEY[key]; let daily = [];
        if (dk) daily = obsFromBundle(await cached(`/api/drill-series?keys=${dk}&tail=400`), dk);
        if (daily.length < 30) daily = dailyFromBars(bars);
        return { kind: 'compare', label: key, mode: 'log', bars, daily, pub: 'close', src: `OANDA ${tf.key} mid bars (/api/desk-bars)`, asOf: new Date(bars.at(-1).timestamp).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', live: true };
      }
    }
    return null;
  }
  let seqLoad = 0;
  async function reload() {
    const inst = ctx.inst(); if (!inst) return;
    if (choiceInst !== inst) { choice = loadChoice(store, inst, known); choiceInst = inst; }
    drawMenu();
    const my = ++seqLoad;
    ov = null; corr = null;
    if (choice.ov === 'none') { showPane(false); }
    else note([`<span class="muted">Loading ${esc(overlaysFor(inst).find(o => o.id === choice.ov)?.label ?? 'overlay')}…</span>`]);
    const [built, bias] = await Promise.all([build(my).catch(e => ({ error: e?.message ?? 'failed' })), choice.bias ? loadBias() : Promise.resolve([])]);
    if (my !== seqLoad || built === undefined) return;
    bands = bias;
    const parts = [];
    if (built?.error) { showPane(false); parts.push(`<span class="kc-ovwarn">${built.error}</span>`); }
    else if (built) {
      ov = built;
      const px = await priceDaily(inst); if (my !== seqLoad) return;
      const ovDaily = ov.bars ? ov.daily : ov.obs;
      corr = corrLatest(px.obs, ovDaily, choice.win, { priceMode: 'log', overlayMode: ov.mode });
      showPane(true);
      parts.push(ov.live ? `${esc(ov.label)}: ${esc(ov.src)}, last bar ${esc(ov.asOf)}. Both lines rebased to 100 at the left edge of the view.` : esc(sourceLine(ov)) + (ov.kind === 'compare' ? ' Both lines rebased to 100 at the left edge of the view.' : ''));
      parts.push(`<span class="muted">${esc(corrWords(corr, choice.win, !!ov.weekly))}${esc(px.note)}. A description of how they have moved together, not a forecast.</span>`);
    }
    showBias(!!choice.bias && biasAvailable(inst));
    if (choice.bias && biasAvailable(inst)) {
      const last = bands.at(-1);
      parts.push(bands.length ? `<span class="muted">${esc(biasWords(last, inst))} Band from each saved morning book (${bands.length} days), shown from the time that run finished.</span>` : '<span class="muted">Desk view: no saved books with a bias for both currencies yet.</span>');
    }
    note(parts);
  }
  async function loadBias() {
    const [h, idx] = await Promise.all([cached('/api/desk-history?days=90', 15 * 60_000), cached('/api/desk-run/index', 15 * 60_000)]);
    return biasBands(h?.rows ?? [], idx?.days ?? [], ctx.inst());
  }

  const onOv = () => { choice = { ...choice, ov: ovEl.value }; save(); reload(); };
  const onCmp = () => { choice = { ...choice, cmp: cmpEl.value }; save(); reload(); };
  const onWin = () => { choice = { ...choice, win: +winEl.value }; save(); reload(); };
  const onBias = () => { choice = { ...choice, bias: !choice.bias }; save(); reload(); };
  ovEl.addEventListener('change', onOv); cmpEl.addEventListener('change', onCmp); winEl.addEventListener('change', onWin); biasEl.addEventListener('click', onBias);
  return {
    reload,
    get state() { return { choice, ov: ov ? { kind: ov.kind, label: ov.label, asOf: ov.asOf, pub: ov.pub, n: ov.obs?.length ?? ov.bars?.length ?? 0 } : null, corr, bands: bands.length, paneOn, biasOn }; },
    destroy() { clearTimeout(rangeTimer); chart.unsubscribeAction?.('onVisibleRangeChange', onRange); ovEl.removeEventListener('change', onOv); cmpEl.removeEventListener('change', onCmp); winEl.removeEventListener('change', onWin); biasEl.removeEventListener('click', onBias); },
  };
}
