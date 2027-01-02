// node --test js/terminal/commodityCard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { copperSplit } from '../globalBoards.js';
import { commodityRows, copperSay, commodityCardHtml } from './commodityCard.js';
const day = i => new Date(Date.parse('2026-01-01') + i * 864e5).toISOString().slice(0, 10), N = 200, copper = Array.from({ length: N }, (_, i) => ({ date: day(i), value: 100 * (1 + 0.004 * Math.sin(i * 1.7)) })); copper[N - 1].value = 109;
const aud = copper.map((p, i) => ({ date: p.date, value: 0.65 * (1 + 0.003 * Math.sin(i * 1.7)) })), shock = { market: 'COPPER', date: day(N - 1), move: 9, z: 5.4, unit: 'pct', cause: { short: 'a US import tax on copper' } };
const split = copperSplit({ copper, ratio: copper, AUD: aud }, [shock]);
test('copper and its links are worked out with and without the shock day', () => {
  assert.ok(split.ratio.d20.rests); assert.ok(split.links.AUD.without > split.links.AUD.all); assert.equal(copperSplit({ copper }, []), null); assert.equal(copperSplit({}, [shock]), null);
});
const cg = { ok: true, copperGold: { ok: true, chg20: 9.1, date: day(N - 1) }, split }, cf = { rows: [{ ccy: 'AUD', ok: true, commodity12m: 5.11, ccy12m: -3.04, asOf: '2026-12' }] }, cp = [{ ccy: 'AUD', ok: true, comLabel: 'copper', corr: 0.45, median: 0.56, asOf: day(N - 1) }, { ccy: 'CAD', ok: true, comLabel: 'oil', corr: 0.16, median: 0.22 }];
test('the tariff day is named and the rise is not read as growth', () => {
  assert.match(copperSay(cg), /5 usual days at once: a US import tax on copper\. Against gold, copper is .* without .* not a sign of stronger growth/); assert.match(copperSay({ copperGold: { ok: true, chg20: 2, date: '2026-12-30' } }), /usually rises when people expect growth/);
});
test('one row a currency: one export figure, and the link without the shock leads', () => {
  const r = commodityRows({ cf, cp, cg }); assert.deepEqual(r.map(x => x.ccy), ['AUD', 'CAD']); assert.equal(r[0].goods, 5.11); assert.ok(r[0].without > 0.45); assert.equal(r[1].without, null, 'an oil link has no copper shock');
  const h = commodityCardHtml({ cf, cp, cg }); assert.match(h, /with the tariff day/); assert.match(h, /exports <b>\+5\.1%<\/b>, currency <b>−3\.0%<\/b>, to Dec 2026/); assert.equal(commodityCardHtml({}), ''); assert.doesNotMatch(h, /\b(go long|go short|buy the|sell the|bullish|bearish)\b/i);
});
