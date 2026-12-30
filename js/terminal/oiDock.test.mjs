// node js/terminal/oiDock.test.mjs
import assert from 'node:assert/strict';
import { cleanDock, floatBox, toggled, WIDTH } from './oiDock.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const d = cleanDock(null);
// 2026-12-30 (site map 2.20): this pinned both panels docked; the Practice ticket now starts folded until Replay is pressed, and a saved place still wins
ok(d.w === WIDTH.def && d.panes.day.state === 'dock' && d.panes.ticket.state === 'off' && d.panes.ticket.auto === true && toggled(d.panes.ticket).state === 'dock', 'the selected day starts docked, the practice ticket starts folded and opens docked');
ok(cleanDock({ panes: { ticket: { state: 'dock' } } }).panes.ticket.state === 'dock' && cleanDock({ panes: { ticket: { state: 'off' } } }).panes.ticket.auto === false, 'a place the reader chose is kept, and a ticket the reader closed is not reopened');
const o = cleanDock({ w: 9999, panes: { day: { state: 'gone', x: 'a' }, ticket: { state: 'off', back: 'float' } } });
ok(o.w === WIDTH.max && o.panes.day.state === 'dock' && o.panes.day.x === null && o.panes.ticket.state === 'off', 'odd saved settings are repaired');
ok(toggled(o.panes.ticket).state === 'float' && toggled(toggled(d.panes.day)).state === 'dock', 'a closed panel reopens where it was');
const b = floatBox({ x: 5000, y: -300, w: 420, h: 500 }, 1200, 800);
ok(b.x === 1200 - 420 - 8 && b.y === 8, 'a floating panel can always be reached, even on a smaller screen');
ok(floatBox({ w: 4000, h: 4000 }, 1200, 800).w === 1184 && floatBox({ w: 4000, h: 4000 }, 1200, 800).h === 784, 'and never outgrows the page');
console.log(`oiDock: ${n} checks OK`);
