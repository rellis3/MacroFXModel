// node js/jarvis/helixLetterCore.test.mjs
import assert from 'node:assert/strict';
import { publicText, marketRows, sectionsFromPlan, buildEdition, validEdition, indexEntry, calendarRows, oddsRows, expiryBlock } from './helixLetterCore.js';

assert.equal(publicText('Gold rose 1 percent. The desk is long gold here. Dealers sell rallies near the strike.'), 'Gold rose 1 percent. Dealers sell rallies near the strike.', 'a desk call goes, a mechanism stays');
assert.equal(publicText('We are bullish. Yields fell.'), 'Yields fell.');

const rows = [{ key: 'gold', oc: 1.234, noise: 0.6, ratio: 2.06, hi: 2.3, lo: -0.4, tone: 'up', call: 1, ev: 0.3, haveCall: true }, { key: 'eurusd', oc: -0.1, noise: 0.3, ratio: -0.33, tone: 'quiet', call: -1 }];
const m = marketRows(rows, k => k.toUpperCase());
assert.deepEqual(m.map(x => x.key), ['gold', 'eurusd'], 'biggest against usual first');
assert.equal(m[0].name, 'GOLD'); assert.ok(!('call' in m[0]) && !('ev' in m[0]), 'never the desk call');

const items = [
  { kind: 'open', text: 'Good morning. This is Helix.' }, { kind: 'headline', text: 'Gold leads.' }, { kind: 'lead', text: 'First, gold rallied 1.2 percent. We are long gold.' },
  { kind: 'bumper', seg: { id: 'ahead', name: 'The Outlook' }, text: '' },
  { kind: 'scene', scene: { id: 'dayahead' }, title: 'Day ahead', view: 'dayahead', text: 'Two releases today.', figure: { value: '2', label: 'releases' } },
  { kind: 'bumper', seg: { id: 'empty', name: 'Empty' }, text: '' },
  { kind: 'close', text: 'That is the briefing.' },
];
const s = sectionsFromPlan(items);
assert.deepEqual(s.standfirst, ['Good morning. This is Helix.', 'Gold leads.']); assert.deepEqual(s.lead, ['First, gold rallied 1.2 percent.']);
assert.equal(s.sections.length, 1, 'an empty chapter is dropped'); assert.equal(s.sections[0].items[0].figure.value, '2');

const odds = { events: [{ country: 'US', event: 'CPI m/m', ms: Date.parse('2026-12-10T13:30:00Z'), phase: 'upcoming', odds: { liquid: true, kind: 'ladder', middle: 0.2, range80: [0.1, 0.3], buckets: [{ lo: 0.1, hi: 0.2, p: 0.4 }] }, say: { pre: 'The prediction markets put...' } }, { country: 'US', event: 'Claims', ms: Date.parse('2026-12-10T13:30:00Z'), odds: { liquid: false } }] };
const dateOf = ms => new Date(ms).toISOString().slice(0, 10);
assert.equal(oddsRows(odds, '2026-12-10', dateOf).length, 1, 'thin markets never published');
const exp = { ok: true, note: 'n', today: { date: '2026-12-10', list: [{ pair: 'EURUSD', k: 1.09, n: 1e9 }], say: 'Option expiries today...' }, spot: { EURUSD: 1.091 }, days: [{ date: '2026-12-10', pairs: { EURUSD: { strikes: [{ k: 1.09, n: 1e9 }] } } }] };
assert.equal(expiryBlock(exp).ladders.EURUSD.spot, 1.091); assert.equal(expiryBlock({ ok: false }), null);
assert.equal(calendarRows([{ time: '13:30', country: 'US', event: 'CPI', forecast: '0.2%' }])[0].forecast, '0.2%');

const e = buildEdition({ inp: { rows, board: { n: 2, up: 1, dn: 0, quiet: 1, long: 1, short: 1 }, events: [{ time: '13:30', country: 'US', event: 'CPI' }], story: { thesis: { headline: 'Gold leads', say: 'Gold rallied.' }, against: 'If yields rise.', stories: [{ title: 'Gold', say: 'Gold up.', figure: '1.2%' }] } }, items, part: 'morning', date: '2026-12-10', now: Date.parse('2026-12-10T07:05:00Z'), dateOf, extras: { odds, expiries: exp } });
assert.equal(e.id, '2026-12-10-morning'); assert.equal(e.markets.length, 2); assert.equal(e.odds.length, 1); assert.ok(e.expiries); assert.equal(e.story.stories[0].text, 'Gold up.');
assert.ok(!('long' in e.board), 'the board never carries the desk long/short count');
assert.deepEqual(validEdition(e), { ok: true, id: '2026-12-10-morning' });
assert.equal(validEdition({ ...e, markets: [{ key: 'x', call: 1 }] }).ok, false, 'a call field is refused');
assert.equal(validEdition({ ...e, part: 'noon' }).ok, false);
assert.equal(indexEntry(e).headline, 'Gold leads.');
assert.equal(buildEdition({ inp: {}, items, part: 'evening', date: '2026-12-10' }).expiries, null, 'expiries are a morning block');
console.log('helixLetterCore: ok');
