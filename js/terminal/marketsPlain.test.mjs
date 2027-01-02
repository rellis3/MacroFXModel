// node --test js/terminal/marketsPlain.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { worldSay, assetsSay, worldHtml, assetsHtml } from './marketsPlain.js';
const r = (id, d1, o = {}) => ({ id, ok: true, stale: false, asOf: '2026-12-30', d1, level: 5.06, ...o });
const mon = rows => ({ ok: true, sections: [{ rows }] });
const get = (x, k) => x.rows.find(y => y.k === k)?.text;
test('30 December: shares split, the dollar up and gold down, yields still', () => {
  const x = worldSay(mon([r('SPX500', -0.89), r('EU50', -0.1), r('UK100', -0.35), r('JP225', 0.07), r('HK33', 0.65), r('AU200', -0.8), r('DXY', 0.17), r('GOLD', -0.46), r('BRENT', -1.71), r('USD10y', -1)]));
  assert.equal(x.day, 'Wednesday');
  assert.equal(get(x, 'Shares'), 'Shares fell in the US (\u22120.9%), Australia (\u22120.8%) and the UK (\u22120.3%); they rose in Hong Kong (+0.7%). Little changed in the euro zone and Japan.'.replace('\u22120.3%', `\u2212${(0.35).toFixed(1)}%`).replace('+0.7%', `+${(0.65).toFixed(1)}%`));
  assert.equal(get(x, 'Money'), 'The dollar rose 0.2%, gold fell 0.5% and Brent oil fell 1.7%. The US 10-year yield was little changed at 5.06%.');
  assert.match(get(x, 'How it fits'), /interest rates do not explain the fall\. The dollar rose and gold fell, as they usually do/);
});
test('a late row or one from another day is left out, and is never set beside the others', () => {
  const x = worldSay(mon([r('SPX500', -1.2), r('GOLD', 2, { stale: true }), r('DXY', 0.5, { asOf: '2026-12-29' }), r('USD10y', 6)]));
  assert.doesNotMatch(JSON.stringify(x.rows), /gold|dollar/i); assert.match(get(x, 'How it fits'), /fell while yields rose/);
  assert.equal(worldSay(null), null); assert.equal(worldSay(mon([])), null); assert.equal(worldHtml(null), '');
});
test('every sign of shares against yields has its own words, and gold with the dollar is called unusual', () => {
  const f = (s, y) => get(worldSay(mon([r('SPX500', s), r('USD10y', y)])), 'How it fits');
  assert.equal(new Set([f(1, 5), f(1, -5), f(1, 0), f(-1, 5), f(-1, -5), f(-1, 0)]).size, 6); assert.equal(f(0.1, 9), undefined);
  assert.match(get(worldSay(mon([r('SPX500', 0), r('DXY', 0.5), r('GOLD', 1)])), 'How it fits'), /both rose.*something else/);
});
test('assets: the movers, how quiet the rest are, and who has had a full range', () => {
  const m = (nowU, chgPct, rangeUsed = 0.4) => ({ nowU, chgPct, rangeUsed }), L = { WTI: m(1.58, 1.93), GOLD: m(0.6, 0.5), EURUSD: m(-0.2, -0.04), GBPUSD: m(-0.3, -0.1), USDJPY: m(0.1, 0.02), NQ: m(0.06, 0.04, 1.1) };
  const x = assetsSay(L); assert.equal(get(x, 'Moving most'), "WTI crude (+1.9%) has moved further from today's open than on a normal day, most unusual for that market first.");
  assert.match(get(x, 'The rest'), /^Most markets are quiet: 4 of 6/); assert.equal(get(x, 'Range'), "Nasdaq 100 has already covered a normal day's range. That counts the whole swing from low to high, not just where price is now.");
  assert.match(get(assetsSay({ ...L, WTI: m(0.7, 0.9) }), 'Moving most'), /^Nothing has moved further/); assert.equal(assetsSay({}), null); assert.equal(assetsHtml(null), '');
});
test('no trade words, and both slots are on the page', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./marketsPlain.js', import.meta.url), 'utf8').replace(/\/\/.*/g, ''), /\b(buy|sell|go long|go short|signal)\b/i);
  assert.match(fs.readFileSync(new URL('./worldBoards.js', import.meta.url), 'utf8'), /data-lnk="world"/); assert.match(fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'), /data-lnk="assets"/);
});
test('World says what has happened since the close it describes', async () => {
  const { sinceClose } = await import('./marketsPlain.js');
  assert.equal(sinceClose({ SPX500: { chgPct: -0.4 }, GOLD: { chgPct: 1.1 }, BRENT: { chgPct: 0.2 }, COPPER: { chgPct: 11.29 } }).text, 'US shares are down 0.4%, gold is up 1.1% and copper is up 11.3%.'); assert.equal(sinceClose(null), null);
});
test('on the evening of the day itself World tells the day once; the next day keeps both', () => {
  const m = mon([r('SPX500', -1.1), r('UK100', 0.2), r('JP225', -0.8), r('GOLD', 1.5), r('USD10y', 15)]), L = { SPX500: { chgPct: -1.07 }, UK100: { chgPct: 0.46 }, GOLD: { chgPct: 1.6 } }, day = worldSay(m).asOf;
  const one = worldHtml(m, L, { date: day }), two = worldHtml(m, L, { date: '2027-01-04' }); assert.match(one, /in short: today</); assert.match(one, /Japan fell 0\.8%/); assert.doesNotMatch(one, /Little changed|: shares</i); assert.match(two, /day: shares/);
});
test('31 December: Tokyo was shut, Frankfurt last closed the day before, China has its own line, and the yields are one story', () => {
  const d = { asOf: '2026-12-31' }, x = worldSay(mon([r('SPX500', -1.07, d), r('DE30', 0.12), r('EU50', -0.1), r('JP225', -0.75, d), r('HK33', 0.61, d), r('USD10y', 15, { ...d, level: 5.21, z: 3.2 }), r('CAD10y', 11, { ...d, level: 3.83 })]), { em: { pairs: { USDCNH: { ok: true, chg1d: 0.11, date: '2026-12-31' } } }, story: [{ k: 'The Fed', short: 'The Fed headlines point to more rate rises, which usually lifts the dollar.' }] });
  assert.equal(x.asia, 'The offshore Nikkei price (Tokyo was shut) fell 0.8%.'); assert.equal(x.europe, 'Frankfurt was shut: the DAX last rose 0.1% and the Euro Stoxx 50 last fell 0.1% on Wednesday.');
  assert.equal(x.china, 'The yuan hardly moved against the dollar (down 0.1%). Hong Kong shares rose 0.6%.'); assert.equal(worldSay(mon([r('SPX500', -1.07, d), r('HK33', 0.61, d), r('CSI300', 0.89, d)])).china, 'Mainland Chinese shares rose 0.9%; Hong Kong\u2019s rose 0.6%.'); assert.match(x.ylds, /^US and Canadian yields jumped together, one story: the US 10-year to 5\.21% \(\+0\.15\), Canada\u2019s to 3\.83% \(\+0\.11\)\. The headlines point to more Fed rate rises\./);
});
