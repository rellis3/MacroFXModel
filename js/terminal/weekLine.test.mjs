import test from 'node:test'; import assert from 'node:assert/strict';
import { weekRows, weekSay, weekLineHtml } from './weekLine.js';
const s = (kind, change, z, x = {}) => ({ kind, years: 30.2, latest: { date: '2027-01-01', value: 5, change, z, ...x } });
const d = { series: { us2y: s('bp', -2, -0.2), us10y: s('bp', 2, 0.2), vix: s('pt', 2, 0.6), oil: s('pct', -2.7, -0.5), gold: s('pct', -1.6, -0.8), copper: s('pct', 9.6, 2.6), spx: s('pct', -2.4, -1.2), credit: s('pct', 0.1, 0.1, { obsDate: '2026-12-20' }), netliq: s('bn', 1, 3) } };
test('only plain-named markets, and nothing older than the week', () => { assert.deepEqual(weekRows(d).map(r => r.k), ['us2y', 'us10y', 'vix', 'oil', 'gold', 'copper', 'spx']); });
test('the answer names what was unusual and counts the rest', () => { const t = weekSay(weekRows(d)); assert.equal(t, 'The one unusual move this week: copper (up 9.6%). A bit bigger than most weeks: US shares (down 2.4%). The other 5 had an ordinary week.'); });
test('every market is a dot with its words, and a thin feed draws nothing', () => { const h = weekLineHtml(d); assert.equal((h.split('wkl-x')[0].match(/<i class=/g) ?? []).length, 7); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(weekLineHtml({ series: { oil: d.series.oil } }), ''); });
