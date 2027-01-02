import test from 'node:test'; import assert from 'node:assert/strict';
import { oddsRows, oddsHtml, askOf, inTen } from './oddsPicture.js';
const now = Date.parse('2027-01-01T10:00:00Z'), t = (slug, story, title, name, p, x = {}) => ({ slug, story, title, endDate: '2027-04-01T00:00:00Z', volume: 5e6, lead: { name, p, d7: 0 }, on: ['OIL', 'GOLD'], why: 'why', ...x });
const d = { board: [t('a', 'hormuz', 'US announces end of Iranian blockade by...?', 'March 31', 0.255), t('b', 'fed', 'Fed Decision in January?', '25 bps increase', 0.905, { on: ['USD'] }), t('c', 'us-politics', 'Nominee 2028', 'X', 0.3), t('d', 'iran', 'Will the U.S. invade Iran before 2027?', 'yes', 0.003), t('e', 'uk', 'UK election called by...?', 'January 2', 0.5), t('f', 'fed2', 'Fed rate cut by...?', 'June 2027 Meeting', 0.215, { lead: { name: 'June 2027 Meeting', p: 0.215, d7: -6 } })], topics: [{ key: 'uk-pm', found: false }] };
test('the question carries its answer, in plain words', () => { assert.equal(askOf(d.board[0]), 'US announces end of Iranian blockade by 31 March'); assert.equal(askOf(d.board[1]), 'Fed Decision in January: a rise of 0.25 points'); assert.equal(askOf(d.board[5]), 'Fed rate cut by the June 2027 meeting'); });
test('settled, nearly certain, past and far-off questions are left out, and the likeliest comes first', () => { assert.deepEqual(oddsRows(d, now).map(r => r.p), [0.905, 0.255, 0.215]); assert.equal(inTen(0.905), 'about 9 in 10'); assert.equal(inTen(0.06), 'about 1 in 15'); });
test('it says prices, not forecasts, and names the week\'s biggest change', () => { const h = oddsHtml(d, now); assert.match(h, /prices, not forecasts/); assert.match(h, /Biggest change this week: Fed rate cut by the June 2027 meeting, down 6 points to 22%/); assert.match(h, /would matter for oil and gold/); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(oddsHtml({ board: [] }, now), ''); });

test('the Fed question carries the futures\u2019 figure for the same meeting, and only for that one', async () => {
  const { noteOf } = await import('./oddsPicture.js'), fed = { prob: 0.88, date: '2027-01-27' };
  assert.match(noteOf({ q: 'Fed Decision in January: a rise of 0.25 points' }, fed), /rate futures say 88%/); assert.equal(noteOf({ q: 'Fed Decision in March: a rise of 0.25 points' }, fed), ''); assert.equal(noteOf({ q: 'UK election called by 30 June 2027' }, fed), '');
  assert.match(noteOf({ q: 'Fed rate cut by the June 2027 meeting' }, fed), /turning round/);
});
test('a jump in a day leads, a question with no week of prices says so, and a thin one is warned about (1 Jan 2027)', () => {
  const x = { board: [{ ...t('ir', 'iran', 'Iran leadership change by...?', 'January 31', 0.39), lead: { name: 'January 31', p: 0.39, d1: 30.5, d7: 0, volume: 460000 } }, t('bl', 'hormuz', 'US announces end of Iranian blockade by...?', 'March 31', 0.255, { lead: { name: 'March 31', p: 0.255, d1: 0.5, d7: 4 } })] }, h = oddsHtml(x, now);
  assert.match(h, /Biggest change in a day: Iran leadership change by 31 January[^,]*, up 3[01] points to 39%\. It matters for oil and gold\. Little has been bet on it \(\$460k\)/); assert.match(h, /up 3[01] in a day, no week of prices yet/); assert.match(h, /up 4 in a week/);
});
