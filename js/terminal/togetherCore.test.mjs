import test from 'node:test'; import assert from 'node:assert/strict';
import { together, togetherLine, togetherHtml } from './togetherCore.js';
// 130 made-up days: a dollar factor drives the euro and pound; the yen and Aussie have their own; shares drive the Aussie; gold runs WITH the dollar (its usual link backwards)
let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
const n = 130, days = []; for (let t = Date.parse('2026-07-01T12:00:00Z'); days.length < n; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(new Date(t).toISOString().slice(0, 10));
const F = () => Array.from({ length: n }, rnd), px = f => { let p = 100; return f.map(x => (p *= Math.exp(x / 100))); }, mix = (a, w, own = 1) => a.map(x => x * w + rnd() * own);
const usd = F(), sh = F(), C = { EURUSD: px(mix(usd, -1, 0.2)), GBPUSD: px(mix(usd, -1, 0.2)), USDCHF: px(mix(usd, 1, 2)), USDCAD: px(mix(usd, 1, 2)), USDJPY: px(F()), AUDUSD: px(mix(sh, 1, 0.3)), NZDUSD: px(mix(usd, -1, 2)), XAUUSD: px(mix(usd, 1, 0.2)), SPX500_USD: px(sh), BCO_USD: px(F()), XCUUSD: px(F()) };
const resp = { ok: true, panel: { generated: `${days.at(-1)}T23:30:00Z`, syms: Object.keys(C), dates: days, closes: C, to: days.at(-1) } }, now = Date.parse(`${days.at(-1)}T23:40:00Z`);
test('currencies that move as one are named as one bet; a broken usual link is named', () => {
  const t = together(resp, now); assert.deepEqual(t.group, ['EUR', 'GBP']); assert.equal(t.links.find(l => l.a === 'GOLD').state, 'backwards'); assert.equal(t.links.find(l => l.b === 'AUD*' && l.a === 'SPX500').state, 'holding');
  const w = togetherLine(t); assert.match(w, /^Over the past three months the euro and the pound have moved almost as one against the dollar, so EUR\/USD and GBP\/USD together are close to one bigger bet, not two\./); assert.match(w, /gold and the dollar is running backwards/);
  assert.doesNotMatch(w + togetherHtml(t), /undefined|NaN|\bbuy\b|\bsell\b/i);
});
test('nothing is said from a missing, or an old, panel', () => { assert.equal(together(null), null); assert.equal(together(resp, now + 9 * 864e5), null); assert.equal(togetherLine(null), ''); assert.equal(togetherHtml(null), ''); });
