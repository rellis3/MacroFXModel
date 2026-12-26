// node js/terminal/stateEnginesView.test.mjs
import assert from 'node:assert/strict';
import { panelHtml, rowsOf, stockBondRow } from './stateEnginesView.js';
import { STOCK_BOND, stockBondOf, WORDS } from '../core/stateRisk.js';
const now = Date.parse('2026-12-26T16:00:00Z'), c = (id, o = {}) => ({ id, name: id, held: true, value: 1, unit: '', state: null, window: 'w', asOf: '2026-12-24', ...o });
const env = (data, o = {}) => ({ ok: true, asOf: '2026-12-24T00:00:00Z', stale: false, data: { falsifier: 'wrong if x', changed: null, ...data }, ...o });
const vol = Array.from({ length: 20 }, (_, i) => ({ id: `M${i}`, name: `M${i}`, components: [c('richCheap', { value: i * 5 })] }));
const envs = {
  'state-risk': env({ words: WORDS, state: 'risk-on', changed: { from: 'neutral', on: '2026-12-24' }, stockBond: stockBondOf({ corr: 0.5, stocksPct: -4, bondsPct: -2, n: 20, asOf: '2026-12-24' }), components: [c('vixLevel', { state: 'risk-on', reading: 'VIX <b>14.8' }), c('spxTrend', { state: 'neutral' })] }),
  'state-policy': env({ state: null, items: [{ id: 'USD', name: 'Fed', state: 'priced-to-hike', components: [c('next', { read: 'priced to hike', date: '2027-01-27' })] }, { id: 'GBP', name: 'BoE', state: 'live-hike', components: [c('next', { read: 'live', asOf: '2026-12-17' })] }] }, { stale: true }),
  'state-liquidity': env({ state: 'TIGHT', trend: 'STEADY', components: [c('banking', { state: 'NEUTRAL' })] }),
  'state-catalyst': env({ state: 'quiet', today: '2026-12-26', components: [c('next5', { value: 0 }), c('next20', { decisions: 1, window: 'today to x; the calendar is held to 2026-12-25, so' })] }),
  'state-vol': env({ state: null, items: vol }),
  'state-horizon': env({ state: null, items: [{ name: 'Gold', state: 'driver-led', score: 1.5, explainedPct: 60, lead: 'dollar', asOf: '2026-12-24' }, { name: 'NQ', state: 'noise', score: 0.1, explainedPct: 8, lead: null, asOf: '2026-12-24' }] }),
};
const R = Object.fromEntries(rowsOf(envs, now).map(r => [r.id, r])), h = panelHtml(envs, { now });
assert.deepEqual(Object.keys(R), ['state-risk', 'stock-bond', 'state-policy', 'state-liquidity', 'state-catalyst', 'state-vol', 'state-horizon']);
assert.equal(R['state-risk'].word, 'Risk-on'); assert.match(R['state-risk'].say, /^The VIX calm; shares neutral\./); assert.equal(R['state-risk'].changed, 'since 24 Dec, was neutral');
assert.equal(R['stock-bond'].word, 'Inflation fear'); assert.match(R['stock-bond'].say, /Shares −4\.0%, long US bonds −2\.0%/); assert.match(R['stock-bond'].note, /not proof of the cause/);
for (const w of STOCK_BOND.words) assert.ok(stockBondRow({ held: true, state: w, corr: 0.1, flag: 0.3, move: 1 }).word, `every engine word has a line: ${w}`);
assert.equal(R['state-policy'].warn, 'BoE from 17 Dec'); assert.match(R['state-policy'].say, /Hike priced: Fed\. Hike possible: BoE/);
assert.equal(R['state-catalyst'].word, 'Not listed yet', 'an empty list past the end of the calendar is not a quiet day');
assert.equal(rowsOf({ 'state-catalyst': env({ state: 'quiet', today: '2026-12-22', components: envs['state-catalyst'].data.components }) }, now).find(r => r.id === 'state-catalyst').word, 'Quiet today');
assert.match(R['state-vol'].say, /highest in M19 \(95\), M18 \(90\), M17 \(85\) and lowest in M0 \(0\), M1 \(5\)/); assert.equal(R['state-horizon'].word, '1 of 2 driver-led');
assert.ok(!h.includes('<b>14.8')); assert.match(h, /not added into one score/); assert.doesNotMatch(h.replace(/long US (government )?bonds/g, ''), /\b(buy|sell|long|short|bullish|bearish)\b/i); assert.doesNotMatch(h, /undefined|NaN|\[object/);
// an engine that did not answer keeps its line and says why; one still loading says so; an older server without the stock-bond line does not break the panel
const g = panelHtml({ 'state-risk': env({ state: null, components: [] }), 'state-vol': { ok: false, error: 'the server answered 502' } }, { now });
assert.match(g, /Not read: the server answered 502/); assert.match(g, /Not read: loading/); assert.match(g, /Not read: not served yet/); assert.match(g, /Withheld/); assert.equal((g.match(/data-e=/g) ?? []).length, 7);
assert.match(panelHtml(envs, { now, open: new Set(['stock-bond']) }), /data-e="stock-bond" open/);
// the page loads this panel and still loads the market-clock module (marketStateView.js, a different thing with a similar name)
const page = (await import('node:fs')).readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
for (const m of ['stateEnginesView', 'marketStateView']) assert.equal(page.split(`src="js/terminal/${m}.js"`).length, 2, m);
console.log('state engines panel: ok');
