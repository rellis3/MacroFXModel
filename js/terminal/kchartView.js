// js/terminal/kchartView.js: the CHART tab, a TradingView Lightweight Charts candle chart on OUR bars (/api/desk-bars), the same library as the rest of the site
// (desk-terminal.html loads it). Owner 2026-12-17: the KLineChart chart was removed and swapped for this one; its one extra feature is the QLIKE volatility lines,
// switched on and off ("Forecast lines", remembered in this browser). 2026-12-18: a practice trading account under the chart (practiceView.js; no real orders). The pure half (bars, theme options, London time, the lines) is kchartCore.js.
//
// Colours are theme tokens read at draw time and repainted on 'themechange'. The linked selection (js/terminal/selectionCore.js) drives the market and the candle
// size when linking is on. A PREVIEW feature (registry id tab.kchart): js/terminal/terminalFeel.js only loads this file when the session may see that surface.
import { TOKENS, toLwc, lwcOptions, precisionFor, chartLines, cleanSymbol, loadLinesOn, saveLinesOn } from './kchartCore.js';
import { mountTfBar } from './timeframePills.js';
import { ALL_INSTRUMENTS, instLabel } from './commandCore.js';
import { practiceButton, practiceHtml, attachPractice } from './practiceView.js';
import { LAYERS, loadLayers, saveLayers, releaseMarkers, sessionMarkers, touchMarkers, mergeMarkers, eventLines } from './kchartEvents.js';
import { londonDate } from '../replayCore.js';
import { idOf } from './optionsView.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LAST_KEY = 'deskKchartInst';
const QLIKE_URL = '/api/vol-forecast/ladder-v2/qlike-today?track=cfd';

export function mountKChart({ doc = document, win = window, fetchJson = null, store = null } = {}) {
  const sec = doc.getElementById('kchart');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const ls = store ?? (() => { try { return win.localStorage ?? null; } catch { return null; } })();
  const getJson = fetchJson ?? (async url => { const r = await win.fetch(url, { credentials: 'same-origin' }); try { return await r.json(); } catch { return { ok: false, error: `The server answered ${r.status}.` }; } });
  const known = w => ALL_INSTRUMENTS.includes(w);
  const clockNow = () => (win.__deskAsof?.active && Number.isFinite(win.__deskAsof.t) ? win.__deskAsof.t : Date.now());   // a past view (the time machine) reads that day's walls and lines, not today's
  const sel = () => win.deskSelection ?? null;
  const tc = n => win.themeColor?.(n) ?? win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  const tokens = () => Object.fromEntries(TOKENS.map(k => [k, tc(k)]));
  let bookAt = null, lvOn = loadLinesOn(ls), layers = loadLayers(ls);

  sec.innerHTML = `<div class="kc-bar" role="toolbar" aria-label="Chart tools">
<label class="kc-l" for="kc-sym">Market</label><input id="kc-sym" list="kc-syms" autocomplete="off" spellcheck="false" maxlength="12"><datalist id="kc-syms">${ALL_INSTRUMENTS.map(k => `<option value="${k}">${esc(instLabel(k))}</option>`).join('')}</datalist>
<div id="kc-tf" class="kc-tf"></div>
<span class="kc-sep"></span>
<button type="button" class="btn" id="kc-lv" aria-pressed="${lvOn}" title="Today's best-per-line forecast lines: how far the day usually reaches from the 00:00 London open (high and low p50, p75, p90; close up and down p50, p75; projected high and low), each line from the method that has scored best for it. A different ladder from the desk card's on the Pair page and the standard one in the S/R zones, so the same rung can sit a little apart.">Forecast lines · best per line</button><button type="button" class="btn" id="kc-fit">Latest</button>
<span class="kc-sep"></span>
${practiceButton()}
</div><div class="kc-layers" role="group" aria-label="Events on the chart"><span class="kc-l">On the chart</span>${LAYERS.map(l => `<button type="button" class="btn" data-kcl="${l.id}" aria-pressed="${!!layers[l.id]}" title="${esc(l.title)}">${esc(l.label)}</button>`).join('')}<span class="kc-layernote muted" id="kc-layernote"></span></div><div id="kc-info" class="kc-info" role="status" aria-live="polite"></div><div id="kc-chart" class="kc-chart"></div>${practiceHtml()}
<p class="kc-foot muted">Candles are the terminal's own OANDA mid-price bars, in London time. The forecast lines say how big the day is likely to be, not which way it goes. The switches under the market mark where things happened (releases, session opens, a line reached, the session range, option walls); none is a level to trade from. Chart by TradingView Lightweight Charts.</p>`;
  const $ = s => sec.querySelector(s);
  const symEl = $('#kc-sym'), infoEl = $('#kc-info'), box = $('#kc-chart');

  let rowsNow = [], prac = null, chart = null, series = null, tfbar = null, open = false, inst = null, lastTime = null, priceLines = [], lvTimer = null, lvSeq = 0, err = '', lvNote = '', dp = null, shown = null;
  const drawInfo = () => { infoEl.innerHTML = [err && `<span>${esc(err)}</span>`, lvOn && lvNote && `<span class="muted">${esc(lvNote)}</span>`].filter(Boolean).join(' '); };
  const say = t => { err = t || ''; drawInfo(); };

  // ── the chart ──
  function ensureChart() {
    if (chart) return true;
    const L = win.LightweightCharts; if (!L?.createChart) return false;
    const { candles, ...opts } = lwcOptions(tokens());
    chart = L.createChart(box, { autoSize: true, ...opts });
    series = chart.addCandlestickSeries(candles);
    // the session labels follow the zoom (drawMarkers picks the short form when candles are narrow)
    try { let zt = 0; chart.timeScale().subscribeVisibleLogicalRangeChange(() => { win.clearTimeout(zt); zt = win.setTimeout(() => { let t = false; try { t = (chart.timeScale().options().barSpacing ?? 6) < 9; } catch { t = false; } if (layers.sessions && t !== drawMarkers.tight) drawMarkers(); }, 150); }); } catch { /* an older library build: the labels keep their first form */ }
    return true;
  }
  function paintTheme() {
    if (!chart) return;
    const { candles, ...opts } = lwcOptions(tokens());
    chart.applyOptions(opts); series.applyOptions(candles); loadLines(); loadEvents();
  }

  // ── data ──
  function apply(bars, { fit }) {
    const rows = toLwc(bars); if (!rows.length || !series) return;
    rowsNow = rows;
    const want = precisionFor(inst, rows.at(-1).close);
    if (want !== dp) { dp = want; series.applyOptions({ priceFormat: { type: 'price', precision: dp, minMove: 10 ** -dp } }); }
    if (fit || shown !== inst || lastTime == null) {
      series.setData(rows); shown = inst;
      chart.timeScale().scrollToRealTime(); chart.priceScale('right').applyOptions({ autoScale: true });
      loadLines(); loadEvents();
    } else for (const b of rows) if (b.time >= lastTime) series.update(b);   // the last held bar is re-sent: it may still be forming
    lastTime = rows.at(-1).time;
    prac?.onBars();
    drawMarkers();
  }
  function mountTf() {
    tfbar?.stop();
    const fresh = doc.createElement('div'); fresh.id = 'kc-tf'; fresh.className = 'kc-tf'; $('#kc-tf').replaceWith(fresh);   // a fresh host each time: the pills attach their listeners to it
    lastTime = null;
    tfbar = mountTfBar(fresh, { family: 'kchart', inst, fetchJson: getJson, apply, onError: m => say(m) });
  }

  // ── the QLIKE lines ──
  function clearLines() { for (const p of priceLines) { try { series?.removePriceLine(p); } catch { /* gone */ } } priceLines = []; }
  async function loadLines() {
    const my = ++lvSeq;
    clearInterval(lvTimer); lvTimer = null;
    clearLines(); lvNote = ''; drawInfo();
    if (!lvOn || !series || !inst) return;
    const sym = inst;
    const [b5, qb] = await Promise.all([`/api/desk-bars?inst=${sym}&tf=5m&days=2`, QLIKE_URL].map(u => Promise.resolve().then(() => getJson(u)).catch(() => null)));
    if (my !== lvSeq || !series || sym !== inst) return;
    const r = chartLines(sym, b5?.ok ? b5.bars : null, qb, clockNow(), tokens());
    lvNote = r.lines.length ? r.note : r.note.replace('this market', instLabel(sym)); drawInfo();
    priceLines = r.lines.map(l => series.createPriceLine({ ...l, axisLabelVisible: true, lineVisible: true }));
    lvTimer = win.setInterval(() => { if (open && doc.visibilityState !== 'hidden') loadLines(); }, 5 * 60_000);
  }

  // ── the event layers (kchartEvents.js): markers on the candles and level lines, each with its own switch under the market ──
  let evRows = null, evAt = 0, evDay = null, evLines = [], evSeq = 0, evTimer = null;
  const layerNote = t => { const n = $('#kc-layernote'); if (n) n.textContent = t || ''; };
  function drawMarkers() {
    if (!series) return;
    const out = [];
    if (layers.releases && evRows) out.push(...releaseMarkers(evRows, inst, rowsNow, tc('gold')));
    // zoomed out, a candle is a few pixels wide and a full word covers its neighbours: the session labels shorten to L and NY (the switch's title names them)
    let tight = false; try { tight = (chart?.timeScale().options().barSpacing ?? 6) < 9; } catch { tight = false; }
    if (layers.sessions) out.push(...sessionMarkers(rowsNow, tc('tx3')).map(m => (tight ? { ...m, text: m.text === 'London' ? 'L' : 'NY' } : m)));
    drawMarkers.tight = tight;
    if (layers.touches && evDay) out.push(...touchMarkers(evDay.ql, evDay.dayBars, rowsNow, { touch: tc('pur2') }));
    try { series.setMarkers(mergeMarkers(out)); } catch { /* an older library build without markers: the lines still draw */ }
  }
  function clearEvLines() { for (const p of evLines) { try { series?.removePriceLine(p); } catch { /* gone */ } } evLines = []; }
  async function loadEvents() {
    const my = ++evSeq; clearInterval(evTimer); evTimer = null;
    if (!series || !inst) return;
    const sym = inst, needDay = layers.touches || layers.range || layers.walls, now = clockNow();
    if (layers.releases && (!evRows || Math.abs(now - evAt) > 10 * 60_000)) {
      const j = await Promise.resolve().then(() => getJson('/api/events')).catch(() => null);
      if (my !== evSeq) return;
      evRows = Array.isArray(j) ? j : Array.isArray(j?.events) ? j.events : []; evAt = now;
    }
    if (needDay) {
      // today's option lines are the core option book's (the list the Options tab draws); a past view reads the Replay's stored day
      const past = !!win.__deskAsof?.active;
      const [b5, qb, rd, co] = await Promise.all([`/api/desk-bars?inst=${sym}&tf=5m&days=2`, QLIKE_URL, layers.walls ? `/api/replay/day?inst=${sym}&date=${londonDate(now)}` : null, layers.walls && !past ? '/api/core/oi' : null]
        .map(u => (u ? Promise.resolve().then(() => getJson(u)).catch(() => null) : null)));
      if (my !== evSeq || sym !== inst || !series) return;
      const mk = Object.values(co?.data?.markets ?? {}).find(m => idOf(m.key) === sym && !m.withheld) ?? null; bookAt = mk?.savedAt ?? null;
      evDay = eventLines(sym, b5?.ok ? b5.bars : null, qb, now, rd, layers, tokens(), mk);
    } else evDay = null;
    clearEvLines();
    evLines = (evDay?.lines ?? []).map(({ layer, ...l }) => series.createPriceLine({ ...l, axisLabelVisible: true, lineVisible: true }));
    layerNote(layers.walls && evDay && !evDay.hasBook ? `No option book is held for ${instLabel(sym)}, so there are no option walls to draw.` : layers.touches && evDay && !evDay.ql.length ? 'The forecast lines are not ready for this session, so no line has been reached yet.' : layers.walls && bookAt ? `Option lines: the Options tab's list, CME open interest saved ${new Date(bookAt).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London, moved from the futures to this price scale. ★ = headline. Tested: price held at them no more often than at made-up levels.` : '');
    drawMarkers();
    evTimer = win.setInterval(() => { if (open && doc.visibilityState !== 'hidden') loadEvents(); }, 5 * 60_000);
  }

  // ── choosing the market ──
  function setInst(w, fromLink = false) {
    const next = cleanSymbol(w, known); if (!next) { say(`"${w}" is not a market on this terminal.`); symEl.value = inst ?? ''; return false; }
    say('');
    if (next === inst) return true;
    inst = next; symEl.value = inst; clearLines(); clearEvLines(); evDay = null; layerNote(''); try { series?.setMarkers([]); } catch { /* no markers */ } rowsNow = []; prac?.onInst();
    try { ls?.setItem(LAST_KEY, inst); } catch { /* blocked */ }
    if (!fromLink && sel()?.linked?.()) sel().set({ inst }, 'kchart');
    if (chart) mountTf();
    return true;
  }
  // the market the Pair page is on, so the chart opens on it when nothing is picked (review 2026-11-27: Chart on EURUSD while Pair showed USDCAD)
  const pairNow = () => doc.getElementById('tt-sel')?.value || null;
  const startInst = () => { let w = null; try { w = ls?.getItem(LAST_KEY); } catch { /* */ } const s = sel(); return (s?.linked?.() && s.get().inst && known(s.get().inst) ? s.get().inst : null) ?? (known(pairNow()) ? pairNow() : null) ?? (known(w) ? w : 'EURUSD'); };

  // ── the page ──
  function enter() {
    if (open) return; open = true;
    if (!ensureChart()) { say('The chart library did not load. Refresh the page.'); open = false; return; }
    if (!inst) inst = startInst();
    symEl.value = inst;
    prac ??= attachPractice({ sec, win, doc, getJson, store: ls, tc, series: () => series, chart: () => chart, inst: () => inst, bars: () => rowsNow, dp: () => dp });
    prac.enter();
    mountTf();
  }
  function leave() { prac?.leave(); open = false; tfbar?.stop(); tfbar = null; clearInterval(lvTimer); lvTimer = null; clearInterval(evTimer); evTimer = null; }
  const tabBtns = [...doc.querySelectorAll('#tabs [data-t]')], onTab = e => { const b = e.currentTarget ?? e.target; if (b.dataset.t === 'kchart') win.setTimeout(enter, 0); else leave(); };
  for (const b of tabBtns) b.addEventListener('click', onTab);

  symEl.addEventListener('change', () => setInst(symEl.value));
  symEl.addEventListener('keydown', e => { if (e.key === 'Enter') setInst(symEl.value); });
  $('#kc-fit').addEventListener('click', () => { chart?.timeScale().scrollToRealTime(); chart?.priceScale('right').applyOptions({ autoScale: true }); });
  $('#kc-lv').addEventListener('click', e => { lvOn = !lvOn; saveLinesOn(ls, lvOn); e.currentTarget.setAttribute('aria-pressed', String(lvOn)); loadLines(); });
  $('.kc-layers').addEventListener('click', e => {
    const b = e.target.closest?.('[data-kcl]'); if (!b) return;
    const id = b.getAttribute("data-kcl"); layers = { ...layers, [id]: !layers[id] }; saveLayers(ls, layers); b.setAttribute('aria-pressed', String(layers[id])); loadEvents();
  });
  win.addEventListener?.('themechange', paintTheme);
  $('.kc-bar').addEventListener('click', e => { const b = e.target.closest?.('#kc-tf [data-tf]'); if (b && sel()?.linked?.()) sel().set({ tf: b.dataset.tf }, 'kchart'); });
  const unsub = sel()?.subscribe?.(({ changed, source }) => {
    if (source === 'kchart' || !sel().linked()) return;
    if (changed.includes('inst') && sel().get().inst) setInst(sel().get().inst, true);
    if (changed.includes('tf') && sel().get().tf) $('#kc-tf').querySelector(`[data-tf="${sel().get().tf}"]`)?.click();
  });
  if (doc.querySelector('#tabs [data-t="kchart"]')?.getAttribute('aria-selected') === 'true') win.setTimeout(enter, 0);

  win.deskKchart = { show: (w, tf) => { doc.querySelector('#tabs [data-t="kchart"]')?.click(); if (w) { inst = inst ?? startInst(); setInst(w); } if (tf) sel()?.set({ tf }, 'kchart'); return true; } };
  return {
    enter, leave,
    destroy() { leave(); prac?.destroy(); unsub?.(); clearLines(); clearEvLines(); chart?.remove(); chart = series = null; for (const b of tabBtns) b.removeEventListener('click', onTab); win.removeEventListener?.('themechange', paintTheme); delete win.deskKchart; sec.innerHTML = ''; delete sec.dataset.mounted; },
    get chart() { return chart; }, get linesOn() { return lvOn; }, get layers() { return { ...layers }; }, get practice() { return prac; },
  };
}
