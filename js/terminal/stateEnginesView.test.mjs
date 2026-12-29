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
const end = (key, dir, text, asOf) => ({ key, label: key, dir, text, asOf, moved: true }), lk = (short, verdict, a, b) => ({ short, verdict, a, b, textbook: 'Dearer oil lifts inflation expectations' });
envs.chain = { ok: true, asOf: '2026-12-24', data: { links: [lk('q', 'quiet', end('real', 'up', '+7bp', '2026-12-22'), end('gold', 'down', '-1.0%', '2026-12-22')), lk('h', 'holding', end('dxy', 'up', '+1.9%', '2026-12-18'), end('audusd', 'down', '-3.0%', '2026-12-24')), lk('oil → inflation pricing', 'broken', end('oil', 'down', '-5.1%', '2026-12-24'), end('bei', 'up', '+5bp', '2026-12-24'))] } };
const R = Object.fromEntries(rowsOf(envs, now).map(r => [r.id, r])), h = panelHtml(envs, { now });
assert.deepEqual(Object.keys(R), ['state-risk', 'stock-bond', 'state-policy', 'state-liquidity', 'state-catalyst', 'state-vol', 'chain', 'state-horizon']);
assert.equal(R['state-risk'].word, 'Risk-on'); assert.match(R['state-risk'].say, /^The VIX calm; shares neutral\./); assert.equal(R['state-risk'].changed, 'first read 24 Dec, was neutral');   // 2026-12-29: "since" read as a change dated after the data
assert.equal(R['stock-bond'].word, 'Inflation fear'); // 2026-12-29: the row names the two funds it is measured on (SPY, TLT), so its share figure is not taken for the S&P 500 index's
assert.match(R['stock-bond'].say, /Shares \(the SPY fund\) −4\.0%, long US bonds \(the TLT fund\) −2\.0% over 20 sessions/); assert.match(R['stock-bond'].note, /not proof of the cause/);
for (const w of STOCK_BOND.words) assert.ok(stockBondRow({ held: true, state: w, corr: 0.1, flag: 0.3, move: 1 }).word, `every engine word has a line: ${w}`);
assert.equal(R['state-policy'].warn, 'BoE from 17 Dec'); assert.match(R['state-policy'].say, /Hike priced: Fed\. Hike possible: BoE/);
assert.equal(R['state-catalyst'].word, 'Not listed yet', 'an empty list past the end of the calendar is not a quiet day');
assert.equal(rowsOf({ 'state-catalyst': env({ state: 'quiet', today: '2026-12-22', components: envs['state-catalyst'].data.components }) }, now).find(r => r.id === 'state-catalyst').word, 'Quiet today');
assert.match(R['state-vol'].say, /highest in M19 \(95\), M18 \(90\), M17 \(85\) and lowest in M0 \(0\), M1 \(5\)/); assert.equal(R['state-horizon'].word, '1 of 2 driver-led');
assert.equal(R.chain.word, '1 of 2 broken'); assert.equal(R.chain.say, 'Broken: oil → inflation pricing. 1 holding, 1 too quiet to judge.');
// 2026-12-29: a link nothing measured is counted apart from a quiet one, and a link whose ends stop early says which day both share
const un = structuredClone(envs.chain); un.data.links.push(lk('z', 'unknown', end('a', 'up', '+1bp', '2026-12-18'), { key: 'b' }));
assert.equal(rowsOf({ chain: un }, now).find(r => r.id === 'chain').say, 'Broken: oil → inflation pricing. 1 holding, 1 too quiet to judge, 1 not measured.');
assert.match(R.chain.parts[1].window, /both ends measured to 18 Dec/); assert.equal(R.chain.parts[0].window, ''); assert.match(R.chain.note, /broad index, 26 currencies/);
// the events are named, and a count that runs past the calendar held says so
const cat = rowsOf({ 'state-catalyst': env({ state: 'quiet', today: '2026-12-29', components: [c('next5', { value: 1, window: 'today to 2027-01-04' }), c('next20', { value: 1, decisions: 1, window: 'today to 2027-01-25; the calendar is held to 2027-01-01, so' })], items: [{ name: 'USD', components: [c('next5', { top: ['12-30 FOMC Meeting Minutes'] })] }] }) }, now).find(r => r.id === 'state-catalyst');
assert.match(cat.parts[1].val, /^1 big event so far: USD FOMC Meeting Minutes, 30 Dec; 1 rate decision$/); assert.match(cat.parts[1].window, /calendar held ends on 1 Jan/);
assert.match(R.chain.parts[0].val, /^Broken\. Oil fell 5\.1% and expected inflation rose 5 basis points/); assert.equal(R.chain.parts[1].asOf, '2026-12-18', 'a link is as old as its older end');
assert.equal(rowsOf({ chain: { data: { links: envs.chain.data.links.slice(0, 2) } } }, now).find(r => r.id === 'chain').word, 'None broken');
assert.ok(!h.includes('<b>14.8')); assert.match(h, /not added into one score/); assert.doesNotMatch(h.replace(/long US (government )?bonds/g, ''), /\b(buy|sell|long|short|bullish|bearish)\b/i); assert.doesNotMatch(h, /undefined|NaN|\[object/);
// an engine that did not answer keeps its line and says why; one still loading says so; an older server without the stock-bond line does not break the panel
const g = panelHtml({ 'state-risk': env({ state: null, components: [] }), 'state-vol': { ok: false, error: 'the server answered 502' } }, { now });
assert.match(g, /Not read: the server answered 502/); assert.match(g, /Not read: loading/); assert.match(g, /Not read: not served yet/); assert.match(g, /Withheld/); assert.equal((g.match(/data-e=/g) ?? []).length, 8);
assert.match(panelHtml(envs, { now, open: new Set(['stock-bond']) }), /data-e="stock-bond" open/);
// the page loads this panel and still loads the market-clock module (marketStateView.js, a different thing with a similar name)
const page = (await import('node:fs')).readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
for (const m of ['stateEnginesView', 'marketStateView']) assert.equal(page.split(`src="js/terminal/${m}.js"`).length, 2, m);
console.log('state engines panel: ok');
