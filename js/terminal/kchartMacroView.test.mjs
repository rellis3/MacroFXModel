// node js/terminal/kchartMacroView.test.mjs: the Chart tab's macro overlays wired to a stand-in chart (no browser, no canvas): the Overlay menu, the pane made
// through the library's indicator mechanism (createIndicator on pane kc_macro), the steps the registered indicator computes, the desk band, and the
// per-market choice. Data: tests/fixtures/macro_overlay/overlay_inputs.json (real, trimmed). The drawing itself was checked live with Playwright.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachMacroOverlays, overlayToolbar, MACRO_PANE } from './kchartMacroView.js';
import { availableAt, PUB, CHOICE_KEY } from './macroOverlayCore.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/macro_overlay/overlay_inputs.json'), 'utf8'));

const el = () => { const h = {}; return { innerHTML: '', value: '', hidden: false, attrs: {}, h, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; }, addEventListener(t, f) { h[t] = f; }, removeEventListener(t) { delete h[t]; } }; };
const els = { '#kc-ov': el(), '#kc-cmp': el(), '#kc-win': el(), '#kc-bias': el(), '#kc-ovnote': el() };
const sec = { querySelector: s => els[s] ?? null };
const templates = {}, K = { registerIndicator: t => { templates[t.name] = t; } };
const calls = [];
const bars = []; for (let t = Date.parse('2026-11-16T00:00:00Z'); t < Date.parse('2026-11-28T00:00:00Z'); t += 3_600_000) bars.push({ timestamp: t, open: 1, high: 1, low: 1, close: 1 + (t % 7) / 1000 });
const chart = { createIndicator: (v, stack) => { calls.push(['create', v.name, v.paneId, stack]); return v.name; }, removeIndicator: f => { calls.push(['remove', f.name]); return true; }, overrideIndicator: o => { calls.push(['override', o.name]); return true; },
  getVisibleRange: () => ({ from: 10, to: bars.length }), getDataList: () => bars, getBarSpace: () => ({ bar: 6 }), subscribeAction: (t, f) => { calls.push(['sub', t]); }, unsubscribeAction: () => {} };
const mem = new Map(), store = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => mem.delete(k) };
const urls = [];
const yieldsAnswer = { ok: true, series: FX.yields.series };
const getJson = async u => {
  urls.push(u);
  if (u.startsWith('/api/global-yields/series')) return yieldsAnswer;
  if (u.startsWith('/api/drill-series')) return FX.drill;
  if (u.startsWith('/api/cot-extremes')) return { ok: true, history: FX.cot.AUD };
  if (u.startsWith('/api/desk-history')) return { ok: true, rows: FX.deskHistory.rows };
  if (u.startsWith('/api/desk-run/index')) return { ok: true, days: FX.deskRuns.days };
  if (u.startsWith('/api/desk-bars')) return { ok: true, bars: bars.map(b => ({ time: b.timestamp / 1000, open: 1, high: 1, low: 1, close: 2 + (b.timestamp % 5) / 100 })) };
  return { ok: false };
};
let inst = 'EURUSD';
const tc = k => `tok-${k}`;
const mac = attachMacroOverlays({ K, chart, sec, getJson, store, tc, known: ['EURUSD', 'AUDUSD', 'COPPER', 'USDJPY'], inst: () => inst, tf: () => '1h', bars: () => bars });
ok(templates.deskMacro && templates.deskBias && typeof templates.deskMacro.draw === 'function', 'two indicators registered with the library: the macro pane and the desk band');
ok(calls.some(c => c[0] === 'sub' && c[1] === 'onVisibleRangeChange'), 'compare mode listens for scrolling and zooming (rebases at the left edge)');

// nothing chosen: no pane
await mac.reload();
ok(!calls.some(c => c[0] === 'create') && /<option value="none" selected>/.test(els['#kc-ov'].innerHTML) && els['#kc-cmp'].hidden === true, 'nothing remembered: no overlay, no pane, compare list hidden');
ok(/DE 2y − US 2y/.test(els['#kc-ov'].innerHTML) && /<optgroup label="Yield spread">/.test(els['#kc-ov'].innerHTML), 'EUR/USD menu offers the DE − US spreads');

// the person picks the 2y spread and the desk view
els['#kc-ov'].value = 'sp2'; els['#kc-ov'].h.change();
await new Promise(r => setTimeout(r, 20));
ok(calls.some(c => c[0] === 'create' && c[1] === 'deskMacro' && c[2] === MACRO_PANE && c[3] === false), 'the spread gets its own pane through createIndicator, like RSI and MACD');
ok(urls.includes('/api/global-yields/series'), 'spread legs from /api/global-yields/series');
ok(JSON.parse(mem.get(CHOICE_KEY)).EURUSD.ov === 'sp2', 'the choice is remembered for EUR/USD');
const res = templates.deskMacro.calc(bars);
const firstIdx = res.findIndex(r => r.v != null);
ok(firstIdx === 0 && res.every(r => Number.isFinite(r.v)), 'the pane has a value on every bar (the spread history starts months before the view)');
ok(mac.state.ov.pub === 'fred' && mac.state.ov.label === 'DE 2y − US 2y (bp)', 'the spread is public when its later (US, FRED) leg is');
ok(/as of 20\d\d-\d\d-\d\d/.test(els['#kc-ovnote'].innerHTML) && /Bundesbank/.test(els['#kc-ovnote'].innerHTML) && /corr 60 days/.test(els['#kc-ovnote'].innerHTML), 'the note names source, as-of and the correlation');
ok(mac.state.corr && mac.state.corr.n === 60, 'correlation over 60 days of daily changes');
// steps never ahead of publication: each bar's value is the newest one public at its open (recomputed independently from the fixture)
const tip = templates.deskMacro.createTooltipDataSource({ indicator: { result: res }, crosshair: { dataIndex: bars.length - 1 } });
const dated = tip.legends[0].value.text.match(/dated (\d{4}-\d{2}-\d{2})/)?.[1];
ok(dated && availableAt(dated, PUB.fred) <= bars.at(-1).timestamp, `the tooltip names the value's date (${dated}), public before the bar opened`);

els['#kc-bias'].h.click(); await new Promise(r => setTimeout(r, 20));
ok(calls.some(c => c[0] === 'create' && c[1] === 'deskBias' && c[2] === 'candle_pane' && c[3] === true) && mac.state.bands > 0, 'Desk view: a band on the candle pane from the saved books');
ok(/not a signal/.test(els['#kc-ovnote'].innerHTML), 'labelled as the desk\'s view, not a signal');
const bt = templates.deskBias.createTooltipDataSource({ crosshair: { timestamp: bars.at(-1).timestamp } });
ok(bt.name === 'Desk view (not a signal)' && /EUR .* USD /.test(bt.legends[0].value.text), 'the band\'s tooltip gives that morning\'s two biases');

// another market remembers its own choice; COT is weekly
inst = 'AUDUSD'; await mac.reload();
ok(/<option value="none" selected>/.test(els['#kc-ov'].innerHTML) && /AU 2y − US 2y/.test(els['#kc-ov'].innerHTML) && els['#kc-bias'].attrs['aria-pressed'] === 'false', 'AUD/USD starts from its own (empty) choice and offers AU − US');
ok(calls.some(c => c[0] === 'remove' && c[1] === 'deskMacro') && calls.some(c => c[0] === 'remove' && c[1] === 'deskBias'), 'switching market takes the other market\'s pane and band away');
els['#kc-ov'].value = 'cot'; els['#kc-ov'].h.change(); await new Promise(r => setTimeout(r, 20));
ok(urls.includes('/api/cot-extremes?history=AUD') && mac.state.ov.pub === 'cot' && /weeks/.test(els['#kc-ovnote'].innerHTML) && /Weekly values/.test(els['#kc-ovnote'].innerHTML), 'COT: weekly history, shown from Friday, correlation in weeks');
// compare with copper: two lines rebased to 100 at the view's left edge (index 10 here)
els['#kc-ov'].value = 'cmp'; els['#kc-ov'].h.change(); await new Promise(r => setTimeout(r, 20));
ok(els['#kc-cmp'].hidden === false && /i:COPPER" selected/.test(els['#kc-cmp'].innerHTML), 'compare: the target list shows, copper by default');
const cr = templates.deskMacro.calc(bars);
ok(Math.abs(cr[10].p - 100) < 1e-9 && Math.abs(cr[10].v - 100) < 1e-9 && Number.isFinite(cr[50].v), 'both lines are 100 at the left edge of the view');
ok(urls.some(u => u.startsWith('/api/desk-bars?inst=COPPER&tf=1h')), 'another market: its own bars at the same timeframe');
els['#kc-cmp'].value = 'm:us10y'; els['#kc-cmp'].h.change(); await new Promise(r => setTimeout(r, 20));
ok(mac.state.ov.kind === 'compare' && mac.state.ov.pub === 'fred' && JSON.parse(mem.get(CHOICE_KEY)).AUDUSD.cmp === 'm:us10y', 'a daily macro series to compare, stepped, remembered for AUD/USD');
inst = 'EURUSD'; await mac.reload();
ok(mac.state.choice.ov === 'sp2' && mac.state.choice.bias === true, 'back on EUR/USD: its own choice comes back');
// a dead yields route says so in words, and draws no pane
yieldsAnswer.ok = false; yieldsAnswer.series = {}; yieldsAnswer.error = 'HTTP 404';
const mac2 = attachMacroOverlays({ K, chart, sec, getJson, store, tc, known: ['EURUSD'], inst: () => 'EURUSD', tf: () => '1h', bars: () => bars });
await mac2.reload();
ok(/did not load \(HTTP 404\)/.test(els['#kc-ovnote'].innerHTML) && mac2.state.ov === null, 'no yield series: a plain message, no pane');
// the toolbar
const tb = overlayToolbar();
ok(/id="kc-ov"/.test(tb) && /id="kc-cmp"[^>]*hidden/.test(tb) && /<option value="20">20d<\/option><option value="60">60d<\/option>/.test(tb) && /not a signal/.test(tb), 'toolbar: Overlay menu, hidden compare list, 20 / 60 day window, the desk view button says it is not a signal');
console.log(`kchartMacroView: ${n} checks OK`);
