// js/terminal/biasRecordView.test.mjs: the bias record lines on the Currencies tab, from a fixed /api/desk-bias-record payload.
//   node --test js/terminal/biasRecordView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ccyLineHtml, totalLineHtml } from './biasRecordView.js';
import { recordWord } from '../biasRecord.js';

const REC = { ok: true, from: '2026-11-03', to: '2026-11-27', days: 21, startNote: '0 days scored from the price at publication, 21 from the next session\'s open',
  byCcy: { USD: { h1: { n: 16, hits: 9, rate: 9 / 16 }, h5: { n: 12, hits: 5, rate: 5 / 12 }, h20: { n: 0, hits: 0, rate: null } } },
  all: { h1: { n: 88, hits: 45, rate: 45 / 88 }, h5: { n: 60, hits: 31, rate: 31 / 60 }, h20: { n: 0, hits: 0, rate: null } } };

test('a currency line: the record at 1 and 5 sessions in recordWord\'s words, muted, never green or red', () => {
  const h = ccyLineHtml(REC, 'USD');
  assert.ok(h.includes(recordWord(REC.byCcy.USD.h1, 1)) && h.includes(recordWord(REC.byCcy.USD.h5, 5)));
  assert.match(h, /right 9 of 16 \(56%\) at 1 session: too few to call/);
  assert.match(h, /class="muted/); assert.doesNotMatch(h, /class="[^"]*\b(up|dn)\b/);
  assert.equal(ccyLineHtml(REC, 'NOK'), '', 'no record for the currency: nothing');
});
test('the total line names the start date and both horizons', () => {
  const t = totalLineHtml(REC);
  assert.match(t, /Desk bias record since 2026-11-03: right 45 of 88 \(51%\) at 1 session: not distinguishable from a coin toss; right 31 of 60 \(52%\) at 5 sessions/);
  assert.doesNotMatch(t, /class="[^"]*\b(up|dn)\b/);
});
test('the total line carries the always-back-the-dollar count beside the desk\'s own, and leaves it out when the record has none', () => {
  const r = { ...REC, all: { h1: { ...REC.all.h1, usd: 50 }, h5: { ...REC.all.h5, usd: 31 } } };
  assert.match(totalLineHtml(r), /Always backing the dollar on the same calls: right 50 of 88 \(57%\) at 1 session, 5 more than the desk; 31 of 60 \(52%\) at 5 sessions, the same as the desk\./);
  assert.doesNotMatch(totalLineHtml(REC), /Always backing/);
});
test('a missing or failed route draws nothing', () => {
  for (const r of [null, undefined, { ok: false, error: 'not found' }, { ok: true }]) { assert.equal(ccyLineHtml(r, 'USD'), ''); assert.equal(totalLineHtml(r), ''); }
});
