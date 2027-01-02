// Tests for js/terminal/countryPicture.js. Run: node --test js/terminal/countryPicture.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { standing, buySay, yearSay, countrySay, countryHtml, money, inTime } from './countryPicture.js';
const D = JSON.parse(readFileSync(new URL('../data/countryMoney.json', import.meta.url))), of = id => D.rows.find(r => r.id === id);
test('the words follow the two figures, and near even lets the long record decide', () => {
  assert.equal(standing({ net: { pct: 60 }, cab: { pct: -0.2 } }), 'own'); assert.equal(standing({ net: { pct: -6 }, cab: { pct: -3 } }), 'needs'); assert.equal(standing({ net: { pct: 20 }, cab: { pct: -3 } }), 'mid'); assert.equal(standing({ net: null, cab: null }), 'mid'); assert.equal(standing(of('CH')), 'own'); assert.equal(standing(of('US')), 'needs');
});
test('sums are said the way people say them', () => { assert.equal(money(-23183), '$23 trillion'); assert.equal(money(3269), '$3.3 trillion'); assert.equal(inTime(-75.3), 'about 9 months of everything it produces'); assert.equal(inTime(-3), 'less than a month of everything it produces'); });
test('in and out of shares and bonds', () => {
  const g = { usdBn: 1000 }; assert.equal(buySay({ gdp: g, shares: { usdBn: 50 }, bonds: { usdBn: 20 } }), 'foreigners put $50bn into its shares and $20bn into its bonds'); assert.equal(buySay({ gdp: g, shares: { usdBn: -50 }, bonds: { usdBn: 20 } }), 'foreigners took $50bn out of its shares but put $20bn into its bonds'); assert.equal(buySay({ gdp: g, shares: { usdBn: 1 }, bonds: { usdBn: 1 } }), 'foreigners barely touched its shares or bonds');
  assert.equal(yearSay({ cab: { pct: -3, usdBn: -116 } }), 'spends $116bn more abroad than it earns');
});
test('the picture holds every country once, sized by its money, and never claims a signal', () => {
  const h = countryHtml(D); assert.equal((h.match(/class="ctp-s"/g) ?? []).length, 13); assert.equal((h.match(/class="ctp-r /g) ?? []).length, 13); assert.match(h, /--r:1\.000/); assert.match(countrySay(D.rows), /^The US owes the most/); assert.match(h, /not tested it as a signal/); assert.equal(countryHtml({ rows: [] }), ''); assert.ok(!/—/.test(h));
});
