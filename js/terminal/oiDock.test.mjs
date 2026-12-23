// node js/terminal/oiDock.test.mjs
import assert from 'node:assert/strict';
import { cleanDock, floatBox, toggled, WIDTH } from './oiDock.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const d = cleanDock(null);
ok(d.w === WIDTH.def && d.panes.day.state === 'dock' && d.panes.ticket.state === 'dock', 'both panels start docked');
const o = cleanDock({ w: 9999, panes: { day: { state: 'gone', x: 'a' }, ticket: { state: 'off', back: 'float' } } });
ok(o.w === WIDTH.max && o.panes.day.state === 'dock' && o.panes.day.x === null && o.panes.ticket.state === 'off', 'odd saved settings are repaired');
ok(toggled(o.panes.ticket).state === 'float' && toggled(toggled(d.panes.day)).state === 'dock', 'a closed panel reopens where it was');
const b = floatBox({ x: 5000, y: -300, w: 420, h: 500 }, 1200, 800);
ok(b.x === 1200 - 420 - 8 && b.y === 8, 'a floating panel can always be reached, even on a smaller screen');
ok(floatBox({ w: 4000, h: 4000 }, 1200, 800).w === 1184 && floatBox({ w: 4000, h: 4000 }, 1200, 800).h === 784, 'and never outgrows the page');
console.log(`oiDock: ${n} checks OK`);
