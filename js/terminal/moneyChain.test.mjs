import test from 'node:test'; import assert from 'node:assert/strict';
import { chainOf, chainSay, chainHtml } from './moneyChain.js';
const N = 400, dates = Array.from({ length: N }, (_, n) => new Date(Date.parse('2025-11-27T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)), ramp = (a, b) => dates.map((_, n) => a + (b - a) * n / (N - 1)), px = (a, b) => ({ c: ramp(a, b) });
const d = { dates, line: { us_ff: ramp(3.6, 4.2), us_2y: ramp(3.5, 4.9), us_10y: ramp(4.1, 5.1), baa10y: ramp(1.7, 1.6) }, ohlc: { eurusd: px(1.17, 1.05), gbpusd: px(1.34, 1.26), usdjpy: px(158, 163), xauusd: px(4600, 3500), spx500: px(6900, 7300) } };
test('a year of rises: what was passed on as usual and what was not, from the figures held', () => {
  const x = chainOf(d, 'y1'), st = Object.fromEntries(x.links.map(l => [l.b, l.st])); assert.deepEqual(st, { y2: 'usual', y10: 'usual', firms: 'usual', dollar: 'usual', gold: 'usual', shares: 'other' }); assert.ok(x.nodes.dollar.c > 4);
  const s = chainSay(x); assert.match(s, /^Over the past year the Fed’s rate is up 0\.5\d points and US two-year yields are up 1\.\d\d points\. Yields went further than the Fed did/); assert.match(s, /Passed on as usual: firms pay more to borrow, the dollar is up and gold is down\./); assert.match(s, /Not as usual: US shares are up\. Shares can rise with yields when profits are growing\./); assert.doesNotMatch(s, /will |buy|sell/);
});
test('a series that stopped, or does not reach back, is left out, never stretched', () => {
  const x = chainOf({ ...d, line: { ...d.line, baa10y: d.line.baa10y.map((v, n) => (n > 370 ? null : v)) }, ohlc: { ...d.ohlc, xauusd: { c: d.ohlc.xauusd.c.map((v, n) => (n < 300 ? null : v)) } } }, 'y1'); assert.equal(x.nodes.firms, null); assert.equal(x.nodes.gold, null); assert.ok(chainOf({ ...d, line: { ...d.line, us_2y: null } }, 'y1') === null); assert.doesNotMatch(chainHtml(x), /undefined|NaN|null/);
});
test('a quiet month is called little changed, not a break', () => { const x = chainOf({ ...d, line: { ...d.line, us_2y: ramp(4.8, 4.8) } }, 'm1'); assert.equal(x.nodes.y2.s, 0); assert.ok(x.links.filter(l => l.a === 'y2' || l.b === 'y2').every(l => l.st === 'still')); });
