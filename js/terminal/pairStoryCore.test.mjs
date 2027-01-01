import test from 'node:test'; import assert from 'node:assert/strict';
import { pairStory, storyHtml, drivers } from './pairStoryCore.js';
import { loadStory, storyInputs } from './storyData.js';

const now = Date.parse('2026-12-30T12:30:00Z');
const gap = (d5, d20, date = '2026-12-29', stale = false) => ({ data: { ccys: {}, pairs: { USDJPY: { ok: true, bp: 296, date, stale, chg: { d5: { bp: d5 }, d20: { bp: d20 } } } } } });
const base = { inst: 'USDJPY', name: 'USD/JPY', legs: ['USD', 'JPY'], now, today: { USD: 1.1, JPY: 2.3 }, week: {}, live: { markets: { USDJPY: { chgPct: -0.15 } } } };

test('which side is moving, what pulls each way, and a move the facts do not explain is said to be one', () => {
  const s = pairStory({ ...base, rr: gap(0, 8) });
  assert.equal(s.lead, 'USD/JPY is down 0.1% today.'.replace('0.1', (0.15).toFixed(1))); assert.equal(s.side, 'It is a stronger yen; the dollar is strong too, but less so.');
  assert.equal(s.up.length, 1); assert.match(s.up[0], /0\.08 points towards the dollar in about a month/); assert.equal(s.down.length, 0); assert.match(s.verdict, /point the other way, so they do not explain this move/);
  assert.equal(pairStory({ ...base, rr: gap(0, -8) }).verdict, 'The facts point the way it has moved.');
});
test('a gap up to a week old carries its date; an older one argues for neither side; a month and a week that disagree cancel', () => {
  assert.match(pairStory({ ...base, rr: gap(0, 8, '2026-12-24', true) }).up[0], /\(to 24 Dec\)$/);
  const o = pairStory({ ...base, rr: gap(0, 8, '2026-12-10', true) }); assert.equal(o.up.length, 0); assert.match(o.both[0], /too old to explain today/);
  const m = pairStory({ ...base, rr: gap(5, -11) }); assert.equal(m.up.length + m.down.length, 0); assert.match(m.both[0], /but 0\.05 points back/);
});
test('what a market has moved with, and whether today follows it', () => {
  const L = { pct: 35, sessions: 63, by: 'Risk mood (S&P 500)', link: 'rises on days the S&P 500 rises' };
  assert.match(drivers(L, { name: 'Gold', chg: -0.4, spx: 0.3 }).now, /not following that|not following it/); assert.match(drivers(L, { name: 'Gold', chg: 0.4, spx: 0.3 }).now, /following that link/);
  assert.equal(drivers({ ...L, stale: true }, {}), null);
  const g = pairStory({ inst: 'GOLD', name: 'Gold', legs: null, now, lead: L, today: { USD: 1 }, live: { markets: { GOLD: { chgPct: -0.4 }, SPX500: { chgPct: 0.3 } } }, news: [{ title: 'Gold <i>slips</i> before minutes', ms: now - 36e5, tier: 2, source: 'FXStreet' }] });
  assert.equal(g.fx, false); const h = storyHtml(g); assert.match(h, /the dollar is stronger today/i); assert.doesNotMatch(h, /<i>slips/); assert.doesNotMatch(h, /undefined|NaN/);
});
test('with nothing loaded the card still stands, and never prints undefined', () => {
  assert.doesNotMatch(storyHtml(pairStory({ inst: 'EURNOK', name: 'EUR/NOK', legs: ['EUR', 'NOK'], now })), /undefined|NaN|null/);
});
test('the loader keeps slow figures, and a route that fails leaves the last answer', async () => {
  let n = 0; const ok = async u => { n++; return { ok: true, json: async () => (/ccy-strength/.test(u) ? { ok: false } : { ok: true, items: [], u }) }; };
  assert.equal(storyInputs(now), null); await loadStory({ now, fetcher: ok }); assert.equal(n, 19); assert.ok(storyInputs(now));
  await loadStory({ now: now + 61_000, fetcher: async () => { n++; throw new Error('down'); } }); assert.equal(n, 23); assert.ok(storyInputs(now).rates);
});
test("a link to companies' borrowing costs is never judged by the S&P 500's move", () => {
  assert.equal(drivers({ pct: 46, sessions: 63, by: 'Risk mood', link: 'falls on days corporate credit spreads widen' }, { name: 'Nasdaq', chg: -0.8, spx: -0.9 }).now, '');
});
