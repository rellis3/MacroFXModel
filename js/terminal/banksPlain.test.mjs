import test from 'node:test'; import assert from 'node:assert/strict';
import { bankLine, banksLead, banksHtml } from './banksPlain.js';
const r = o => ({ ccy: 'USD', bank: 'Fed', rate: '4.00–4.25%', next: { date: '2027-01-27', days: 28 }, nextPriced: { date: '2027-01-27', prob: 0.84 }, m12: 54.1, pricedFrom: { asOf: '2026-12-30T17:30:19Z', ageH: 6 }, ...o });
test('one bank in plain words: its rate, the next meeting, the year, and the month\'s change', () => {
  assert.equal(bankLine(r(), -5), 'Its rate is 4.00–4.25%. Markets expect a rise on 27 Jan, and about two rises in all over the next year. Expected rates are a little lower than a month ago.');
  assert.match(bankLine(r({ nextPriced: { date: '2027-02-04', prob: 0.54 } }), -32), /as about a coin toss.*clearly lower/); assert.match(bankLine(r({ nextPriced: { date: '2027-02-04', prob: 0.02 }, m12: 8 }), 1), /no change on 4 Feb, and little change over the next year\. That has barely changed/);
  assert.match(bankLine(r({ nextPriced: { date: '2027-02-09', prob: -0.3 }, m12: -43.9 })), /a cut on 9 Feb is possible but not likely, and about two cuts in all/);
});
test('a bank with no market prices says so, and old figures carry their day', () => {
  assert.equal(bankLine(r({ nextPriced: null, m12: null, pricedFrom: null })), 'Its rate is 4.00–4.25%. No market prices are held for what it does next. It next meets on 27 Jan.');
  assert.match(bankLine(r({ pricedFrom: { asOf: '2026-12-17', ageH: 336 } })), /from the newest full set of figures, 17 Dec/);
});
test('the lead names where rates rise and where they fall; no figure, no card', () => {
  assert.equal(banksLead([r(), r({ ccy: 'GBP' }), r({ ccy: 'AUD', m12: -44 }), r({ ccy: 'NZD', m12: null })]), 'Over the next year markets expect interest rates to rise in the US and the UK, and to fall in Australia.');
  assert.equal(banksHtml([r({ rate: null, next: null, m12: null })]), ''); assert.doesNotMatch(banksHtml([r({ rate: '<img>' })]), /<img>|undefined|NaN/);
});
test('while the prices load the line says so, never that none are held', () => { const t = bankLine(r({ nextPriced: null, m12: null }), -5, true); assert.match(t, /Loading what markets expect/); assert.doesNotMatch(t, /No market prices|a month/); });
