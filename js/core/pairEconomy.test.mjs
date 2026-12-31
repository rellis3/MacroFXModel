import test from 'node:test'; import assert from 'node:assert/strict';
import { build, coreStore, legsOf, rateMove, word } from './pairEconomy.js';
import { checkEnvelope } from './registry.js';
const now = Date.parse('2027-01-04T08:00:00Z'), P = (l, g, d, x, i = 0.3) => ({ pillars: { labour: { score: l }, growth: { score: g }, demand: { score: d }, external: { score: x }, inflation: { score: i } }, dims: {} });
const gap = (d20, d5, date = '2027-01-01') => ({ ok: true, bp: 50, date, chg: { d20: { bp: d20 }, d5: { bp: d5 } } });
const win = (b, q) => ({ data: { windows: { w1: { available: true } }, ccys: { EUR: { w1: { score: b } }, USD: { w1: { score: q } } } } });
const O = (o = {}) => ({ fund: { data: { currencies: { EUR: P(-0.5, 0.1, -0.6, 0.2), USD: P(0.4, 0.5, 0.2, 0.1) } } }, rr: { data: { pairs: { EURUSD: gap(-20, -5) } } }, cs: win(-1, 1), ...o });
test('only a pair of two covered currencies has two economies', () => { assert.deepEqual(legsOf('EURUSD'), ['EUR', 'USD']); for (const m of ['GOLD', 'SPX500', 'UK100', 'USDCNH', null]) assert.equal(legsOf(m), null); assert.equal(build('GOLD', {}, now), null); });
test('each topic favours the higher score by a clear gap; inflation never does; economy, rates and price are joined', () => {
  const d = build('EURUSD', O(), now), s = Object.fromEntries(d.rows.map(r => [r.id, r.side]));
  assert.deepEqual([s.jobs, s.growth, s.spending, s.trade, s.inflation, s.rates], [-1, -1, -1, 0, null, -1]); assert.deepEqual(d.economy, { up: 0, down: 3, of: 4, side: -1 });
  assert.match(d.text.join(' '), /The US has the stronger economy.*3 of 4.*towards the dollar.*Both usually help the dollar.*price agrees/); assert.equal(d.agrees, true);
});
test('economy against rates says they pull apart and claims no agreement; price going the other way is said', () => {
  const a = build('EURUSD', O({ rr: { data: { pairs: { EURUSD: gap(20, 5) } } } }), now); assert.match(a.text.join(' '), /pull against each other/); assert.equal(a.agrees, null);
  const b = build('EURUSD', O({ cs: win(1, -1) }), now); assert.match(b.text.join(' '), /going against this/); assert.equal(b.agrees, false);
});
test('the rate rule: opposite moves cancel, a small move is no side, an old gap says nothing', () => {
  assert.equal(rateMove(gap(20, -10), now).side, 0); assert.equal(rateMove(gap(4, 2), now).side, 0); assert.equal(rateMove(gap(4, -3), now).side, -1); assert.equal(rateMove(gap(20, 5, '2026-12-20'), now), null);
});
test('a score of two readings names both; a missing source is named, not guessed', () => {
  const f = O(); f.fund.data.currencies.EUR.dims = { gdp: -0.3, ism: 0.8 }; const d = build('EURUSD', f, now); assert.equal(d.rows.find(r => r.id === 'growth').base.text, 'growth soft; business surveys strong');
  assert.ok(d.missing.includes('policy rates')); const none = build('EURUSD', {}, now); assert.match(none.text[0], /cannot be compared/); assert.equal(coreStore(none, { now }).ok, false);
});
test('dollar funding: only for a dollar pair, favours the dollar only when the swap lines are not quiet', () => {
  const f = st => ({ items: [{ id: 'swaplines', state: st, text: '$90bn drawn' }] }), side = (m, st) => build(m, O({ funding: f(st) }), now).rows.find(r => r.id === 'funding')?.side;
  assert.equal(side('EURUSD', 'quiet'), 0); assert.equal(side('EURUSD', 'stress'), -1); assert.equal(side('USDJPY', 'stress'), 1); assert.equal(side('EURJPY', 'stress'), undefined);
});
test('the funding line gives the strain at home and the quiet abroad together, so it never argues with the stress strip', () => {
  const t = build('EURUSD', O({ funding: { items: [{ id: 'swaplines', state: 'quiet' }] }, stress: { tiles: [{ id: 'funding', level: 'stress' }] } }), now).rows.find(r => r.id === 'funding').shared; assert.match(t, /strained.*red on the stress strip.*Abroad it is quiet/);
});
test('words and envelope', () => { assert.deepEqual([-0.6, -0.3, 0, 0.3, 0.9, null].map(x => word(x)), ['weak', 'soft', 'about usual', 'firm', 'strong', null]); const e = coreStore(build('EURUSD', O(), now), { now }); assert.equal(e.ok, true); checkEnvelope(e); });
test('ahead on a single topic is called close, never the stronger economy', () => {
  const d = build('EURUSD', O({ fund: { data: { currencies: { EUR: P(0.6, 0, 0, 0), USD: P(0, 0, 0, 0) } } } }), now); assert.equal(d.economy.side, 0); assert.match(d.text[0], /economies are close.*ahead only on jobs/); assert.doesNotMatch(d.text.join(' '), /stronger economy/);
});
