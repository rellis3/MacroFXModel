// The summary row per bank on Macro > Rates & central banks (js/terminal/cbSummaryCore.js): re-reads the numbers the folded boards draw, fills nothing in.
//   node --test js/terminal/cbSummary.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { rows, summaryHtml, bpText, pathWord, stanceWord, dayMonth, coreBanksOf } from './cbSummaryCore.js';
import { stanceOf, STANCE_TH } from './cbBoardCore.js';

test('the stance word is the statement board\'s own rule', () => {
  for (const v of [-1, -STANCE_TH, -0.49, 0, 0.3, STANCE_TH, 0.9]) assert.equal(stanceWord(v), stanceOf(v), `score ${v}`);
  assert.equal(stanceWord(null), null);
});

test('priced moves in words: sign, basis points, standard moves; under 10bp over a year is on hold', () => {
  assert.equal(bpText(-48), '−48bp (about 2 cuts)');
  assert.equal(bpText(12), '+12bp');
  assert.equal(bpText(26), '+26bp (about 1 hike)');
  assert.equal(bpText(0), '0bp');
  assert.equal(bpText(null), null);
  assert.equal(pathWord(-9), 'on hold');
  assert.equal(pathWord(-30), 'cuts priced');
  assert.equal(pathWord(40), 'hikes priced');
  assert.equal(pathWord(undefined), null);
  assert.equal(dayMonth('2026-12-10'), '10 Dec');
});

test('rows: one per currency in order; the board, the futures and the policy rate joined; a missing piece stays null', () => {
  const board = { banks: [
    { id: 'fomc', ccy: 'USD', bank: 'Fed', status: 'read', read: { score: 0.6 }, next: { date: '2026-12-10', days: 11 } },
    { id: 'beige', ccy: 'USD', bank: 'Beige Book', status: 'read', read: { score: -0.9 }, next: { date: '2026-12-02', days: 3 } },
    { id: 'boj', ccy: 'JPY', bank: 'BoJ', status: 'no_read', read: { score: 0.8 }, next: { date: '2026-12-18', days: 19 } },
  ] };
  const core = { USD: { m3: { bp: -14, date: '2027-01-27' }, m12: { bp: -52, date: '2027-10-27' }, source: { label: 'ZQ' } }, GBP: { m3: { bp: 3 }, m12: { bp: 5 } } };
  const r = rows({ ccys: ['USD', 'GBP', 'JPY'], policy: c => (c === 'USD' ? { text: '3.50–3.75%', asOf: '2026-10-29' } : null), board, core, bankName: { GBP: 'BoE' } });
  assert.deepEqual(r.map(x => x.ccy), ['USD', 'GBP', 'JPY']);
  assert.equal(r[0].bank, 'Fed', 'the Beige Book tile is never the Fed row');
  assert.equal(r[0].stance, 'HAWKISH'); assert.deepEqual(r[0].next, { date: '2026-12-10', days: 11 });
  assert.equal(r[0].m3, -14); assert.equal(r[0].path, 'cuts priced'); assert.equal(r[0].rate, '3.50–3.75%');
  assert.equal(r[1].bank, 'BoE'); assert.equal(r[1].rate, null); assert.equal(r[1].stance, null); assert.equal(r[1].path, 'on hold');
  assert.equal(r[2].stance, null, 'an older read is not today\'s stance'); assert.equal(r[2].m3, null);
});

test('the card: a row per bank that opens the currency card; nothing at all when no source has a number', () => {
  const r = rows({ ccys: ['USD', 'EUR'], policy: c => (c === 'USD' ? { text: '3.63%', asOf: 'x' } : null), board: null, core: { USD: { m3: { bp: -14 }, m12: { bp: -52 } } } });
  const h = summaryHtml(r, { flag: { USD: 'US' } });
  assert.equal((h.match(/<tr class="click"/g) ?? []).length, 2);
  assert.match(h, /data-ccy="USD"/);
  assert.match(h, /cuts priced · −52bp \(about 2 cuts\)/);
  assert.match(h, /Futures pricing, not a forecast/);
  assert.equal(summaryHtml(rows({ ccys: ['USD'] })), '');
  assert.equal(summaryHtml([]), '');
});

test('the next-meeting cell carries the chance priced at that meeting (js/terminal/cbPricingCore.js nextPriced), naming the date when it is another meeting', () => {
  const board = { banks: [{ id: 'fomc', ccy: 'USD', bank: 'Fed', status: 'read', read: { score: 0 }, next: { date: '2026-12-09', days: 10 } }, { id: 'ecb', ccy: 'EUR', bank: 'ECB', status: 'read', read: { score: 0 }, next: { date: '2026-12-10', days: 11 } }] };
  const priced = { USD: { date: '2026-12-09', text: '72% chance of a 25bp hike' }, EUR: { date: '2026-12-17', text: 'no move priced' } };
  const r = rows({ ccys: ['USD', 'EUR', 'NZD'], board, priced });
  assert.deepEqual(r[0].nextPriced, { date: '2026-12-09', text: '72% chance of a 25bp hike' });
  assert.equal(r[2].nextPriced, null, 'no pricing source: nothing is filled in');
  const h = summaryHtml(r);
  assert.match(h, /9 Dec · in 10 days<br><span[^>]*>72% chance of a 25bp hike<\/span>/);
  assert.match(h, />17 Dec: no move priced</);
});

test('core brain (2026-12-03): the ~3m and ~12m columns read the core store, never the /api/cb-expectations rung', () => {
  const cbx = { CAD: { m3: { bp: 36 }, m12: { bp: 89 } } };   // the rung nearest 3 months: one contract month (production, 2026-12-02)
  const core = { CAD: { m3: { bp: 57.3, date: '2027-03-03' }, m12: { bp: 95.5, date: '2027-10-27' }, source: { label: '3M CORRA (CRA, CDE)' } } };
  const [r] = rows({ ccys: ['CAD'], cbx, core });
  assert.equal(r.m3, 57.3); assert.equal(r.m12, 95.5);
  assert.equal(r.m12Source, 'meeting by meeting, by the 2027-10-27 meeting (3M CORRA (CRA, CDE))');
  const [old] = rows({ ccys: ['CAD'], cbx });
  assert.equal(old.m3, null, 'no core: a dash, not the old rung'); assert.equal(old.m12, null);
  assert.equal(rows({ ccys: ['CAD'], priced12: { CAD: { bp: 95.5, date: '2027-10-27' } } })[0].m12, 95.5, 'no core: the meeting-by-meeting board\'s own 12-month figure');
});

test('coreBanksOf: the page\'s /api/cb-pricing body through the core store (the same answer as /api/core/cb-pricing)', () => {
  const now = Date.parse('2026-12-02T12:00:00Z');
  const body = { ok: true, banks: [{ ccy: 'CAD', bank: 'BoC', status: 'priced', policy: 2.5, source: { label: 'CRA', asOf: '2026-12-02T07:30:05Z', ageH: 4.5, laptop: true },   // before now (a later stamp is withheld as future-dated)
    meetings: [{ date: '2026-12-09', stepBp: 19.7, cumBp: 19.7, prob: 0.79 }, { date: '2027-01-28', stepBp: 20, cumBp: 39.7 }, { date: '2027-03-03', stepBp: 17.6, cumBp: 57.3 }, { date: '2027-10-27', stepBp: 38.2, cumBp: 95.5 }] }] };   // the path adds up (js/core/cbPricing.js QUALITY 'path')
  const b = coreBanksOf(body, now);
  assert.equal(b.CAD.m3.bp, 57.3); assert.equal(b.CAD.m12.bp, 95.5);
  assert.equal(coreBanksOf({ ok: false }), null); assert.equal(coreBanksOf(null), null);
});
