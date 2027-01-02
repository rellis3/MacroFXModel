// js/terminal/kchartView.js: the CHART tab, a TradingView Lightweight Charts candle chart on OUR bars (/api/desk-bars), the same library as the rest of the site
// (desk-terminal.html loads it). Owner 2026-12-17: the KLineChart chart was removed and swapped for this one; its one extra feature is the QLIKE volatility lines,
// switched on and off ("Forecast lines", remembered in this browser). 2026-12-18: a practice trading account under the chart (practiceView.js; no real orders). The pure half (bars, theme options, London time, the lines) is kchartCore.js.
//
// Colours are theme tokens read at draw time and repainted on 'themechange'. The linked selection (js/terminal/selectionCore.js) drives the market and the candle
// size when linking is on. A PREVIEW feature (registry id tab.kchart): js/terminal/terminalFeel.js only loads this file when the session may see that surface.
import { TOKENS, toLwc, lwcOptions, precisionFor, forecastLines, outOfView, tagRoom, cleanSymbol, loadLinesOn, saveLinesOn, loadVariantOn, saveVariantOn, shutCard, dayLineText } from './kchartCore.js';
import { lastDay } from './shutDay.js';
import { mountTfBar } from './timeframePills.js';
import { ALL_INSTRUMENTS, instLabel } from './commandCore.js';
import { practiceButton, practiceHtml, attachPractice } from './practiceView.js';
import { LAYERS, loadLayers, saveLayers, releaseMarkers, sessionMarkers, touchMarkers, mergeMarkers, eventLines, nextRelease } from './kchartEvents.js';
import { londonDate } from '../replayCore.js';
import { recordFor, readDay } from './forecastRecord.js';
import { idOf } from './optionsView.js';
import { linkedMarket } from './pairPlanCore.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LAST_KEY = 'deskKchartInst';
const QLIKE_URL = '/api/vol-forecast/ladder-v2/qlike-today?track=cfd&day=today';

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
  let bookAt = null, lvOn = loadLinesOn(ls), vrOn = loadVariantOn(ls), layers = loadLayers(ls);

  // every switch says on or off in words (2026-12-29: the only mark of "on" was a faint border, and four presses changed no words)
  const st = on => `<span class="kc-st">${on ? 'on' : 'off'}</span>`;
  const press = (b, on) => { b.setAttribute('aria-pressed', String(on)); const s = b.querySelector('.kc-st'); if (s) s.textContent = on ? 'on' : 'off'; };
  sec.innerHTML = `<div class="kc-bar" role="toolbar" aria-label="Chart tools">
<label class="kc-l" for="kc-sym">Market</label><input id="kc-sym" list="kc-syms" autocomplete="off" spellcheck="false" maxlength="12"><datalist id="kc-syms">${ALL_INSTRUMENTS.map(k => `<option value="${k}">${esc(instLabel(k))}</option>`).join('')}</datalist>
<div id="kc-tf" class="kc-tf"></div>
<span class="kc-sep"></span>
<button type="button" class="btn" id="kc-lv" aria-pressed="${lvOn}" title="Today's forecast lines: the QLIKE lines, how far the day's high and low usually reach from the 00:00 London open (p50, p75, p90), each tagged with its date. The same prices as the Morning sheet and the chart on the Pair page. On a market the QLIKE lines do not cover these are the desk card's lines, and the note under the chart says so.">Forecast lines ${st(lvOn)}</button><button type="button" class="btn" id="kc-vr" aria-pressed="${vrOn}" title="The QLIKE lines' other lines: where the day closes, up and down (p50, p75), and the projected high and low. On a market the QLIKE lines do not cover, this draws the best-per-line set as a variant, each tag starting with 'variant'.">Best per line · variant ${st(vrOn)}</button><button type="button" class="btn" id="kc-fit">Latest</button>
<span class="kc-sep"></span>
${practiceButton()}
</div><div class="kc-layers" role="group" aria-label="Events on the chart"><span class="kc-l">On the chart</span>${LAYERS.map(l => `<button type="button" class="btn" data-kcl="${l.id}" aria-pressed="${!!layers[l.id]}" title="${esc(l.title)}">${esc(l.label)} ${st(!!layers[l.id])}</button>`).join('')}<span class="kc-layernote muted" id="kc-layernote"></span></div><p id="kc-say" class="kc-say" hidden></p><div id="kc-info" class="kc-info" role="status" aria-live="polite"></div><div id="kc-chart" class="kc-chart"></div>${practiceHtml()}
<p class="kc-foot muted">Candles are the terminal's own OANDA mid-price bars, in London time. The forecast lines say how big the day is likely to be, not which way it goes. The market is the linked market (the chip under the tab bar names it): one pressed on Today, Currencies or Pair opens here; pick another in the Market box and the link moves with it. The switches under the market mark where things happened (releases, session opens, a line reached, today's range, option walls); none is a level to trade from. Chart by TradingView Lightweight Charts.</p>`;
  const $ = s => sec.querySelector(s);
  const symEl = $('#kc-sym'), infoEl = $('#kc-info'), box = $('#kc-chart');

  win.addEventListener?.('qlikeday', () => { if (open) loadLines(); });
  let rowsNow = [], prac = null, chart = null, series = null, tfbar = null, open = false, inst = null, lastTime = null, priceLines = [], lvTimer = null, lvSeq = 0, err = '', lvNote = '', viewNote = '', dp = null, shown = null, drawn = null, tfNow = null, pairSeen = null;
  const drawInfo = () => { infoEl.innerHTML = [err && `<span>${esc(err)}</span>`, (lvOn || vrOn) && viewNote && `<span class="kc-view">${esc(viewNote)}</span>`, (lvOn || vrOn) && lvNote && `<span class="muted">${esc(lvNote)}</span>`].filter(Boolean).join(' '); };
  const say = t => { err = t || ''; drawInfo(); };

  // ── the chart ──
  function ensureChart() {
    if (chart) return true;
    const L = win.LightweightCharts; if (!L?.createChart) return false;
    const { candles, ...opts } = lwcOptions(tokens());
    chart = L.createChart(box, { autoSize: true, ...opts });
    series = chart.addCandlestickSeries(candles);
    // the session labels follow the zoom (drawMarkers picks the short form when candles are narrow)
    try { let zt = 0; chart.timeScale().subscribeVisibleLogicalRangeChange(() => { win.clearTimeout(zt); zt = win.setTimeout(() => { let t = false; try { t = (chart.timeScale().options().barSpacing ?? 6) < 9; } catch { t = false; } if (layers.sessions && t !== drawMarkers.tight) drawMarkers(); redrawLines(); }, 150); }); } catch { /* an older library build: the labels keep their first form */ }
    return true;
  }
  function paintTheme() {
    if (!chart) return;
    const { candles, ...opts } = lwcOptions(tokens());
    chart.applyOptions(opts); series.applyOptions(candles); loadLines(); loadEvents();
  }

  // ── data ──
  function apply(bars, { fit, tf }) {
    tfNow = tf ?? tfNow;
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
    win.setTimeout(sayView, 60);
  }
  function mountTf() {
    tfbar?.stop();
    const fresh = doc.createElement('div'); fresh.id = 'kc-tf'; fresh.className = 'kc-tf'; $('#kc-tf').replaceWith(fresh);   // a fresh host each time: the pills attach their listeners to it
    lastTime = null;
    tfbar = mountTfBar(fresh, { family: 'kchart', inst, days: { '1h': 20 }, fetchJson: getJson, apply, onError: m => say(m) });
  }

  // ── the QLIKE lines ──
  function clearLines() { for (const p of priceLines) { try { series?.removePriceLine(p); } catch { /* gone */ } } priceLines = []; }
  // the price range the scale shows now, and the price height of one axis label (labels closer than that are drawn as one)
  function scaleNow() {
    try {
      const h = box.clientHeight - (chart.timeScale().height?.() ?? 26), hi = series.coordinateToPrice(0), lo = series.coordinateToPrice(h);
      return Number.isFinite(hi) && Number.isFinite(lo) && h > 0 && hi > lo ? { lo, hi, perPx: (hi - lo) / h } : null;
    } catch { return null; }
  }
  function sayView() { const s = drawn?.lines?.length ? scaleNow() : null, t = s ? outOfView(drawn.lines, s.lo, s.hi, rowsNow.at(-1)?.close) : ''; if (t !== viewNote) { viewNote = t; drawInfo(); } }
  // the live read says which day it is (a shut market keeps its last day); a past view goes by its own clock
  // 2026-12-30 (owner): today's lines are the QLIKE lines, the page's one copy (js/terminal/qlikeDay.js), so this chart and the Pair page draw the same prices. A past view
  // (the time machine) and a market the QLIKE lines do not cover keep the desk card's lines, and the note says which.
  const recordArgs = () => {
    const base = { card: win.deskCardOf?.(inst) ?? null, runDate: win.deskRunDate?.() ?? null, move: win.__deskAsof?.active ? null : win.liveLayer?.move?.(inst) ?? null };
    if (win.__deskAsof?.active) return base;
    if (past?.card && past.sym === inst && shutNow()?.date === past.date) return { ...base, card: past.card, runDate: past.date };
    const q = win.deskQlike?.cardOf?.(inst, base.card) ?? null;
    return q?.qlike ? { ...base, card: q.card, runDate: q.card.levels.date } : { ...base, why: q?.covered === false ? q.why : '' };
  };
  // shut: the last session's own lines, asked for once a day and market. The reason is the one the asset card prints (js/terminal/linkStoryView.js)
  const shutNow = () => { if (win.__deskAsof?.active) return null; const p = win.liveLayer?.payload?.() ?? null, name = lastDay(p); return name ? { name, date: p.date, m: p.markets?.[inst] ?? null } : null; };
  let past = null;
  const sayDay = () => { const e = $('#kc-say'); if (!e) return; const s = shutNow(), m = win.__deskAsof?.active ? null : win.liveLayer?.payload?.()?.markets?.[inst], t = m ? dayLineText(instLabel(inst), m, { day: s?.name ?? null, card: s ? past?.sym === inst ? past.card : null : recordArgs().card }) : '', w = t ? win.linkStory?.dayWhy?.(inst) ?? '' : ''; e.textContent = [t, w].filter(Boolean).join(' '); e.hidden = !t; };
  async function loadPast(sym) {
    const s = shutNow(); if (!s?.m || (past?.sym === sym && past.date === s.date)) return; const a = await Promise.resolve().then(() => getJson(`/api/vol-forecast/ladder-v2/levels?pair=${encodeURIComponent(sym)}&from=${s.date}&to=${s.date}&calc=qlike&track=cfd`)).catch(() => null), c = shutCard(a, sym, s.date, s.m.open);
    past = { sym, date: s.date, card: c };
  }
  function drawLines() {
    clearLines(); if (!drawn?.input || !series) return;
    const { sym, b5, qb } = drawn.input; if (sym !== inst) return;
    drawn.px = scaleNow()?.perPx ?? 0;
    const r = forecastLines(sym, b5?.ok ? b5.bars : null, qb, clockNow(), tokens(), { ...recordArgs(), showRecord: lvOn, showVariant: vrOn, pxTol: drawn.px * 15 });
    { const s = $('#kc-vr .kc-st'); if (s) s.textContent = vrOn ? 'on' : r.standsIn ? 'standing in' : 'off'; }
    { const b = $('#kc-vr'); if (b && b.firstChild && b.dataset.q !== String(!!r.qlike)) { b.dataset.q = String(!!r.qlike); b.firstChild.textContent = r.qlike ? 'Close and projected lines ' : 'Best per line · variant '; } }
    const ra = recordArgs(), nq = !r.qlike && ra.why ? ` ${ra.why.replace(/^./, c => c.toUpperCase())}: the lines here are not QLIKE lines.` : '';
    drawn.lines = r.lines; lvNote = (r.lines.length ? r.note : r.note.replace('this market', instLabel(sym))) + nq; drawInfo();
    priceLines = r.lines.map(({ set, ...l }) => series.createPriceLine({ ...l, axisLabelVisible: true, lineVisible: true }));
    evKey = null; drawEvLines();
    sayView();
  }
  // a zoom that changes the scale by a third or more merges the labels again for the new scale; any zoom checks what is in view
  function redrawLines() { if (!drawn?.input) { drawEvLines(); return; } const p = scaleNow()?.perPx ?? 0; if (p > 0 && (!drawn.px || p / drawn.px > 1.33 || drawn.px / p > 1.33)) drawLines(); else sayView(); drawEvLines(); }
  async function loadLines() {
    const my = ++lvSeq;
    clearInterval(lvTimer); lvTimer = null;
    clearLines(); drawn = null; lvNote = ''; viewNote = ''; drawInfo();
    sayDay();
    if ((!lvOn && !vrOn) || !series || !inst) return;
    const sym = inst;
    const [b5, qb] = await Promise.all([`/api/desk-bars?inst=${sym}&tf=5m&days=2`, QLIKE_URL].map(u => Promise.resolve().then(() => getJson(u)).catch(() => null)));
    if (my !== lvSeq || !series || sym !== inst) return;
    await loadPast(sym); if (my !== lvSeq || !series || sym !== inst) return;
    drawn = { input: { sym, b5, qb }, lines: [], px: 0 };
    drawLines(); sayDay();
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
  // each marked line keeps its line; a name tag is drawn only where it fits beside its own price (kchartCore.tagRoom), and the note counts the ones left without
  let evKey = '', untagged = 0;
  function drawEvLines() {
    if (!series) return;
    const ev = evDay?.lines ?? [], fl = drawn?.lines ?? [], old = ev.length ? fl.map((l, i) => ({ l, i })).filter(o => o.l.set === 'old') : [];
    const s = scaleNow(), all = tagRoom([...ev, ...old.map(o => ({ ...o.l, layer: 'old' }))], { taken: [...fl.filter(l => !(ev.length && l.set === 'old')).map(l => l.price), rowsNow.at(-1)?.close], room: (s?.perPx ?? 0) * 17, lo: s?.lo, hi: s?.hi }), rows = all.slice(0, ev.length), key = all.map(l => `${l.price}|${l.title}|${l.tag}`).join();
    if (key === evKey) return;
    evKey = key; clearEvLines();
    evLines = rows.map(({ layer, tag, ...l }) => series.createPriceLine({ ...l, title: tag ? l.title : '', axisLabelVisible: tag, lineVisible: true }));
    old.forEach((o, j) => { const g = all[ev.length + j]; try { priceLines[o.i]?.applyOptions({ axisLabelVisible: g.tag, title: g.tag ? o.l.title : '' }); } catch { /* the line went */ } });
    if (!ev.length) fl.forEach((l, i) => { if (l.set === 'old') try { priceLines[i]?.applyOptions({ axisLabelVisible: true, title: l.title }); } catch { /* the line went */ } });
    const n = all.filter(l => !l.tag).length; if (n !== untagged) { untagged = n; if (evDay) sayLayers(); }
  }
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
      if (layers.walls && !evDay?.hasBook) layerNote('Loading the option lines…');
      // today's option lines are the core option book's (the list the Options tab draws); a past view reads the Replay's stored day
      const past = !!win.__deskAsof?.active;
      const [b5, qb, rd, co] = await Promise.all([`/api/desk-bars?inst=${sym}&tf=5m&days=2`, QLIKE_URL, layers.walls ? `/api/replay/day?inst=${sym}&date=${londonDate(now)}` : null, layers.walls && !past ? '/api/core/oi' : null]
        .map(u => (u ? Promise.resolve().then(() => getJson(u)).catch(() => null) : null)));
      if (my !== evSeq || sym !== inst || !series) return;
      const mk = Object.values(co?.data?.markets ?? {}).find(m => idOf(m.key) === sym && !m.withheld) ?? null; bookAt = mk?.savedAt ?? null;
      evDay = eventLines(sym, b5?.ok ? b5.bars : null, qb, now, rd, layers, tokens(), mk);
      // a line is "reached" when the forecast of record's line is: the lines the switch above draws (the best-per-line set only when there is no record today)
      // before the morning run there is no record for today: the variant's lines count only when its switch draws them, and the note says so
      const ra = recordArgs(), rec = recordFor(ra.card, ra.runDate, readDay(ra.move, now)); evDay.waiting = !rec.ok && rec.old.length > 0;
      if (rec.ok) evDay.ql = rec.lines; else if (evDay.waiting && !vrOn) evDay.ql = [];
    } else evDay = null;
    evKey = ''; drawEvLines();
    sayLayers();
    drawMarkers();
    evTimer = win.setInterval(() => { if (open && doc.visibilityState !== 'hidden') loadEvents(); }, 5 * 60_000);
  }
  // what each switched-on layer has to show, in words, so an empty chart never leaves the reader guessing whether the switch works
  function sayLayers() {
    const out = [], when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    if (layers.releases && evRows && rowsNow.length && !releaseMarkers(evRows, inst, rowsNow).length) {
      const nx = nextRelease(evRows, inst, clockNow());
      out.push(`No high-impact release for ${instLabel(inst)} falls on the candles loaded.${nx ? ` Next: ${nx.name}, ${when(nx.ms)} London.` : ''}`);
    }
    if (layers.touches && evDay?.ql?.length && !touchMarkers(evDay.ql, evDay.dayBars, rowsNow).length) out.push(tfNow === '1d' || tfNow === '4h' ? 'Lines reached are marked on candles of an hour or less.' : evDay.waiting ? 'No line of today\'s variant forecast has been reached yet.' : 'No forecast line has been reached yet today.');
    const walls = (layers.walls && evDay && !evDay.hasBook ? `No option book is held for ${instLabel(inst)}, so there are no option walls to draw.` : layers.touches && evDay?.waiting && !evDay.ql.length ? 'Lines reached: today\'s forecast lines come with the morning desk run, about 06:55 London, so none is marked yet.' : layers.touches && evDay && !evDay.ql.length ? 'The forecast lines are not ready for this session, so no line has been reached yet.' : '');
    if (walls) out.push(walls);
    if (layers.walls && evDay?.hasBook && bookAt) out.push(`Option lines: the Options tab's list, CME open interest saved ${new Date(bookAt).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London, moved from the futures to this price scale; a number in a name is the strike. ★ = headline. Tested: price held at them no more often than at made-up levels.`);
    if (untagged) out.push(`${untagged} marked line${untagged === 1 ? ' is' : 's are'} drawn without a name because another tag is in the way: zoom in to read ${untagged === 1 ? 'it' : 'them'}${layers.walls && evDay?.hasBook ? ', or see the list on the Options tab' : ''}.`);
    layerNote(out.join(' '));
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
  const pairNow = () => win.deskPairMarket?.() || doc.getElementById('tt-sel')?.value || null;
  const startInst = () => { let w = null; try { w = ls?.getItem(LAST_KEY); } catch { /* */ } const s = sel(); return (s?.linked?.() && s.get().inst && known(s.get().inst) ? s.get().inst : null) ?? (known(pairNow()) ? pairNow() : null) ?? (known(w) ? w : 'EURUSD'); };

  // ── the page ──
  function enter() {
    if (open) return; open = true;
    if (!ensureChart()) { say('The chart library did not load. Refresh the page.'); open = false; return; }
    // the tab follows the market chosen on Pair: whenever that has changed since the last visit, the chart opens on it (2026-12-29: Gold on Pair, still EURUSD here).
    // A market typed here stays until Pair's changes.
    const p = pairNow();
    if (inst && known(p) && p !== pairSeen) { const was = inst; setInst(p, true); if (was !== inst) shown = null; }
    if (known(p)) pairSeen = p;
    // approved change 5 (2026-12-30): the linked market wins. A market pressed on Today or Currencies is the one this tab opens on, even when the link arrived
    // after this tab was built; with the link off, or nothing linked, the tab keeps its own market as before.
    const lm = linkedMarket(win); if (inst && lm && known(lm) && lm !== inst) { setInst(lm, true); shown = null; }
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
  $('#kc-lv').addEventListener('click', e => { lvOn = !lvOn; saveLinesOn(ls, lvOn); press(e.currentTarget, lvOn); loadLines(); });
  $('#kc-vr').addEventListener('click', e => { vrOn = !vrOn; saveVariantOn(ls, vrOn); press(e.currentTarget, vrOn); loadLines(); if (layers.touches) loadEvents(); });
  $('.kc-layers').addEventListener('click', e => {
    const b = e.target.closest?.('[data-kcl]'); if (!b) return;
    const id = b.getAttribute("data-kcl"); layers = { ...layers, [id]: !layers[id] }; saveLayers(ls, layers); press(b, layers[id]); if (!layers[id]) sayLayers(); loadEvents();
  });
  win.addEventListener?.('themechange', paintTheme);
  $('.kc-bar').addEventListener('click', e => { const b = e.target.closest?.('#kc-tf [data-tf]'); if (b && sel()?.linked?.()) sel().set({ tf: b.dataset.tf }, 'kchart'); });
  const unsub = sel()?.subscribe?.(({ changed, source }) => {
    if (source === 'kchart' || !sel().linked()) return;
    if (changed.includes('inst') && sel().get().inst) setInst(sel().get().inst, true);
    if (changed.includes('tf') && sel().get().tf) $('#kc-tf').querySelector(`[data-tf="${sel().get().tf}"]`)?.click();
  });
  if (doc.querySelector('#tabs [data-t="kchart"]')?.getAttribute('aria-selected') === 'true') win.setTimeout(enter, 0);

  win.deskKchart = { show: (w, tf) => { doc.querySelector('#tabs [data-t="kchart"]')?.click(); if (w) { if (known(pairNow())) pairSeen = pairNow(); inst = inst ?? startInst(); setInst(w); } if (tf) sel()?.set({ tf }, 'kchart'); return true; } };
  return {
    enter, leave,
    destroy() { leave(); prac?.destroy(); unsub?.(); clearLines(); clearEvLines(); chart?.remove(); chart = series = null; for (const b of tabBtns) b.removeEventListener('click', onTab); win.removeEventListener?.('themechange', paintTheme); delete win.deskKchart; sec.innerHTML = ''; delete sec.dataset.mounted; },
    get chart() { return chart; }, get linesOn() { return lvOn; }, get variantOn() { return vrOn; }, get layers() { return { ...layers }; }, get practice() { return prac; },
  };
}
