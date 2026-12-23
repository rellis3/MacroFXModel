// node js/terminal/oiReplayView.test.mjs: the OI Replay tab's wiring. The drawing (a canvas over the chart) is not run here: there is no browser in the
// repo's tests; the rules it draws from are pinned in oiReplayCore.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mountOiReplay } from './oiReplayView.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

ok(mountOiReplay({ doc: { getElementById: () => null }, win: {} }) === null, 'no #oireplay section: nothing mounted');

const html = read('desk-terminal.html'), feel = read('js/terminal/terminalFeel.js'), src = read('js/terminal/oiReplayView.js'), css = read('js/terminal/oi-replay.css'), old = read('oi-replay.html');
const code = src.replace(/^\s*\/\/.*$/gm, '');
ok(/<button role="tab"[^>]*data-t="oireplay"[^>]*data-surface="tab\.oireplay"/.test(html) && /<section id="oireplay" hidden data-surface="tab\.oireplay">/.test(html), 'tab button and section are registered surfaces');
ok(/import\('\.\/oiReplayView\.js'\)/.test(feel) && !/^import .*oiReplayView/m.test(feel) && feel.includes("'js/terminal/oi-replay.css'"), 'the loader imports the view dynamically and adds its stylesheet (a desk login with the switch off gets no code)');
ok(src.includes('win.LightweightCharts') && src.includes('addCandlestickSeries'), 'the chart is the page\'s own Lightweight Charts');
// the same feeds as the old page, so the two show the same book
for (const u of ['/api/oi-replay?list=1', '/api/oi-replay?pair=', '/api/oi-replay/futures?pair=', '/api/ohlc-range?symbol=']) ok(src.includes(u) && old.includes(u), `reads ${u}, as oi-replay.html does`);
ok(old.includes('Flip retest') && old.includes('Wall naming compare'), 'the old page still holds the flip-retest replay and the wall-naming compare');
// the practice ticket is practice: its two files make no network request at all, and the tab feeds it the clock
const prac = read('js/terminal/oiPracticeView.js') + read('js/terminal/oiPracticeCore.js');
ok(!/\bfetch\b|getJson|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\/api\//.test(prac.replace(/^\s*\/\/.*$/gm, '')), 'the practice ticket never talks to the server: no real order can leave the browser');
ok(code.includes('if (next < prev) prac?.rewind(next);') && code.includes('if (next > prev) prac?.clock(prev, next);'), 'each new candle is played into the practice account once; a step back closes what is open first');
ok(['stop(); prac?.leaveDay(); mode = \'replay\';', 'stop(); prac?.leaveDay(); mode = \'explore\';', 'stop(); prac?.leaveDay(); loading = true;'].every(s => code.includes(s)), 'leaving a day (another day, explore, a reload of the data) closes its open practice trade');
ok(prac.includes("placeOrder(acc, draft(), v.T, cur)") && prac.includes('x.placedT < b.time'), 'an order is stamped with the clock and can only fill on a later candle');
ok(code.includes('K.ghostRead(') && code.includes('Real lines against ghosts'), 'the real-against-ghost comparison is always in the side panel');
// the replay clock: every reader of a line passes the clock, and a blind day hides its date
ok(code.includes('K.visibleLine(l, cfg, hidden, Td)') && code.includes('K.touchedBy(l, Td)') && code.includes('K.outcomeAt(l, d, Td)') && code.includes('K.levelRows(d, cfg, { T,'), 'drawing and the levels panel read lines as known at the clock');
ok(code.includes("if (!d.oi || !landed) continue;") && code.includes('T >= sel.act'), 'nothing of the book is drawn before the capture has landed');
ok(code.includes('Hidden during a blind day') && code.includes("blind ? 'Blind day'") && code.includes('K.tickLabel(t, type, blind)'), 'a blind day shows no date: strip, panel, axis');
ok(code.includes('{ hidden, T: clockT() }'), 'the day strip shows nothing of a day the clock has not finished');
// strikes through the day (oiFlowView.js): follows the clock, names no trade, keeps a blind day blind
const flow = read('js/terminal/oiFlowView.js');
ok(code.includes('T: clockT(), replay: replay(), blind })') && flow.includes('F.indexAt(d.s, v.T)') && (code.match(/flow\?\.sync\(\)/g) || []).length >= 4, 'the strike captures are read up to the replay clock only');
ok(flow.includes('This is not a signal') && flow.includes('does not say who started the trade') && flow.includes("Future${blind ? '' :"), 'the panel says what it cannot show, and hides the contract month on a blind day');
// the dock: both panels have a place to live and a way back, and the chart is told when its room changes
const dk = read('js/terminal/oiDock.js');
ok(['ticket', 'day'].every(p => code.includes(`data-pane="${p}"`) && code.includes(`data-rail="${p}"`)) && code.includes("phase === 'before'"), 'the day and the ticket are dockable panels, each with a rail button');
ok(!/fetch|\/api\//.test(dk) && code.includes('reveal(date)'), 'the dock talks to nothing; picking a day brings it into view');
// theme
ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'the stylesheet uses theme tokens only');
ok(code.includes("'themechange'") && !/var\(--\$\{/.test(code), 'canvas colours are read from the theme and repainted on a theme change');
console.log(`oiReplayView: ${n} checks OK`);
