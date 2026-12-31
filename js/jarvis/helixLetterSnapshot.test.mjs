// One price snapshot per edition (owner 2026-12-28). node --test js/jarvis/helixLetterSnapshot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { oneSnapshot, alignSentence, aliasesOf } from './helixLetterSnapshot.js';

const M = [{ key: 'SOYBEAN', name: 'Soybeans', oc: -1.29, x: -1.82 }, { key: 'USDJPY', name: 'Dollar / Yen', oc: 0.42, x: 1.75 }, { key: 'CADJPY', name: 'Can dollar / Yen', oc: 0.43, x: 1.54 }, { key: 'EURJPY', name: 'Euro / Yen', oc: 0.37, x: 1.37 }];
const al = M.map(m => ({ ...m, _al: aliasesOf(m) })), fix = s => alignSentence(s, al).text;

test('the same move read a few minutes apart is brought to the board: the percent and the multiple, in the decimals written', () => {
  assert.equal(fix('The biggest move so far is in Soybeans, which fell 1.34%, about 1.9 times its usual day.'), 'The biggest move so far is in Soybeans, which fell 1.29%, about 1.8 times its usual day.');
  assert.equal(fix('Soybeans fell 1.34 percent, the biggest move for its size'), 'Soybeans fell 1.29 percent, the biggest move for its size');
  assert.equal(fix('On the session USD/JPY is up 0.37%.'), 'On the session USD/JPY is up 0.42%.');
  assert.equal(fix('Soybeans has dropped 1.3%, 1.8 times its usual size.'), 'Soybeans has dropped 1.3%, 1.8 times its usual size.', 'already the board at the decimals written');
});

test('the longer name wins: the Canadian dollar against the yen is not read as dollar-yen', () => {
  assert.equal(fix('And third, can dollar / Yen rose 0.37%.'), 'And third, can dollar / Yen rose 0.43%.');
  assert.equal(fix('The Canadian dollar against the yen has climbed 0.4%, while the euro against the yen has gained 0.31%.'), 'The Canadian dollar against the yen has climbed 0.4%, while the euro against the yen has gained 0.37%.');
  assert.equal(fix('Dollar-yen rose 0.36%, about 1.5 times its usual day.'), 'Dollar-yen rose 0.42%, about 1.8 times its usual day.');
});

test('another window, another quantity or a real disagreement is left exactly as written', () => {
  for (const s of ['In the 30 minutes after, USD/JPY moved up 0.36%.', 'Soybeans fell 1.34% last week.', 'Dollar-yen rose 0.36% over the past five sessions.', 'Soybeans fell 2.9%, about 4.1 times its usual day.',
    'JPY Industrial Production 0.2% vs 1.3% expected.', 'Option expiries: 349 million dollars at 163.00 in dollar yen, 43 pips above the price.', 'Gold has already used 90% of its usual range.'])
    assert.equal(fix(s), s, s);
  assert.deepEqual(alignSentence('', al), { text: '', changes: [] });
});

test('the size of a usual day is not a move: a forecast range near the day\'s move is left as written (31 Dec 2026)', () => {
  const g = [{ key: 'GOLD', name: 'Gold', oc: 1.4, x: 1.01 }].map(m => ({ ...m, _al: aliasesOf(m) })), f = s => alignSentence(s, g).text;
  for (const s of ['The forecast median day range, from the vol forecast for 31 December, high to low: Nasdaq about 1.6%, the S&P about 0.96%, gold about 1.6% and the euro against the dollar about 0.48%.',
    'A normal day for gold is about 1.6 percent.', 'Gold usually covers 1.6 percent from high to low.']) assert.equal(f(s), s, s);
  assert.equal(f('Gold is up 1.6%, about 1.2 times its usual day.'), 'Gold is up 1.4%, about 1.0 times its usual day.', 'a move is still brought to the board');
});

test('a whole edition: every written part agrees with its own board afterwards, and the changes are listed; no board, no change', () => {
  const e = { markets: M, standfirst: ['Morning.', 'The biggest move so far is in Soybeans, which fell 1.34%, about 1.9 times its usual day. 4 of the 49 markets have moved more than a usual day.'],
    lead: ['First, soybeans fell 1.34%.', 'Second, dollar / Yen rose 0.36%.'], sections: [{ name: 'Market Tone', items: [{ text: 'On the session USD/JPY is up 0.37%. In the 30 minutes after, USD/JPY moved down 0.08%.' }] }],
    story: { headline: 'Soybeans fell 1.34 percent, the biggest move for its size', say: 'x', stories: [{ title: 'Soybeans fell 1.34 percent', text: 'Soybeans fell 1.34 percent since midnight London, about 1.9 times its usual day.' }] } };
  const r = oneSnapshot(e);
  assert.equal(r.changed, 9);
  const all = JSON.stringify([e.standfirst, e.lead, e.sections, e.story]);
  assert.doesNotMatch(all, /1\.34|0\.36|0\.37|1\.9 times/); assert.match(all, /moved down 0\.08%/); assert.match(all, /4 of the 49 markets/);
  assert.deepEqual(r.changes[0], { where: 'standfirst 2', market: 'Soybeans', what: 'percent', from: '1.34', to: '1.29' });
  assert.deepEqual(oneSnapshot({ standfirst: ['Soybeans fell 1.34%.'] }), { changed: 0, changes: [] });
});
