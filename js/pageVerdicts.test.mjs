// js/pageVerdicts.test.mjs: the standing line comes from the menu itself. Run: node js/pageVerdicts.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pageStandings, standingLine, withStanding, notFoundPage } from './pageVerdicts.js';
const hub = fs.readFileSync(new URL('./commandHub.js', import.meta.url), 'utf8'), S = pageStandings(hub);
assert.ok(S.size > 40, `the Null and Retired menus were read (${S.size})`);
assert.equal(S.get('band-fade.html').standing, 'null'); assert.match(standingLine(S.get('band-fade.html')), /did not pass.*no edge found/);
assert.equal(S.get('trend.html').standing, 'retired'); assert.match(standingLine(S.get('trend.html')), /Trend v2/);
for (const live of ['desk-terminal.html', 'today.html', 'oi-dashboard-v2.html', 'letter.html']) assert.ok(!S.has(live), `${live} is live`);
for (const [f, s] of S) if (s.successor?.href) assert.ok(fs.existsSync(new URL(`../${s.successor.href}`, import.meta.url)), `${f} points at a page that exists`);
// every page that gets the line can carry it
for (const f of S.keys()) { const u = new URL(`../${f}`, import.meta.url); if (fs.existsSync(u)) assert.match(withStanding(fs.readFileSync(u, 'utf8'), S.get(f)), /data-page-standing/, `${f} has a body tag`); }
assert.ok(!notFoundPage('/<script>x').includes('<script>'));
console.log('pageVerdicts.test.mjs: all checks passed');
