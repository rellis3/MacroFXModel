// node js/terminal/kchartView.test.mjs: the Chart tab's wiring. Owner 2026-12-17: TradingView Lightweight Charts (already on the page) replaced KLineChart;
// the only extra feature is the forecast lines switch. The chart itself (drawing on a canvas) is not run here: there is no browser in the repo's tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mountKChart } from './kchartView.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

{ // a page without the Chart section mounts nothing
  const doc = { getElementById: () => null };
  ok(mountKChart({ doc, win: {} }) === null, 'no #kchart section: nothing mounted');
}
const html = read('desk-terminal.html'), feel = read('js/terminal/terminalFeel.js'), src = read('js/terminal/kchartView.js'), core = read('js/terminal/kchartCore.js');
ok(/<button role="tab"[^>]*data-t="kchart"[^>]*data-surface="tab\.kchart"/.test(html) && /<section id="kchart" hidden data-surface="tab\.kchart">/.test(html), 'tab button and section are registered surfaces');
ok(/import\('\.\/kchartView\.js'\)/.test(feel) && !/^import .*kchartView/m.test(feel), 'the loader imports the view dynamically, never statically (a desk login with the switch off gets no code)');
ok(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/lightweight-charts@4\.2\.0\//.test(html) && src.includes('win.LightweightCharts') && src.includes('addCandlestickSeries'), 'the chart is the page\'s own Lightweight Charts');
ok(!/klinecharts|KLineChart|registerOverlay|createIndicator/i.test(src.replace(/^\/\/.*$/gm, '')) && !/klinecharts/i.test(html) && !/KLINE\b/.test(core), 'KLineChart is gone from the code and the page');
ok(!fs.existsSync(path.join(ROOT, 'js/terminal/kchartMacroView.js')) && !fs.existsSync(path.join(ROOT, 'js/terminal/macroOverlayCore.js')), 'the macro overlays went with it');
ok(!/data-ind=|kc-pop|kc-ov|kc-legend/.test(src), 'no indicators, settings popover or overlay menu');
ok(src.includes('id="kc-lv"') && src.includes('aria-pressed="${lvOn}"') && src.includes('saveLinesOn(ls, lvOn)') && src.includes('loadLinesOn(ls)'), 'the forecast lines switch: pressed state, remembered in this browser');
ok(/* 2026-12-29 (B04-031): the forecast of record first, the QLIKE board as a named variant */ src.includes('forecastLines(') && core.includes('chartLines(') && src.includes('qlike-today?track=cfd') && src.includes('removePriceLine'), 'the lines are the QLIKE board, drawn as price lines and cleared on change');
const css = read('js/terminal/kchart.css');
ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'the stylesheet uses theme tokens only');
console.log(`kchartView: ${n} checks OK`);
