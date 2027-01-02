import test from 'node:test';
import assert from 'node:assert/strict';
import { chgTitle, chgDetail } from './changeWords.js';

test('a lean that appeared is said in words, with its score behind the meaning', () => {
  const x = { kind: 'card', key: 'US2000', change: 'added', dir: -1, title: 'US2000 new short', detail: 'evidence: untested lean · score −0.01 → −0.44' };
  assert.equal(chgTitle(x), "Russell 2000: the desk's own lean now points down");
  assert.equal(chgDetail(x), 'An untested lean, not a signal. Its score was −0.01 and is now −0.44; a lean starts at 0.35.');
});
test('a chain link says which two stopped moving together, with no arrows', () => {
  const x = { kind: 'chain', key: 'copper-aud', change: 'broke', title: 'copper → AUD: holding → broken', detail: 'Copper and the Aussie read the same growth story: Copper +7.1% → AUD/USD -2.6%, textbook said ↑. Copper up, AUD down → dollar or rates overriding the growth signal. Counted over the last 20 trading days, not today. Judged at 31 Dec, 22:08 London; the Chain map has today\'s.' };
  assert.equal(chgTitle(x), 'Copper and AUD stopped moving together the usual way, over 20 trading days');
  assert.match(chgDetail(x), /Copper \+7\.1% but AUD\/USD -2\.6%, when the usual move is up\. Copper up, AUD down: dollar or rates/); assert.doesNotMatch(chgDetail(x), /→|↑/);
  const y = { ...x, change: 'healed', detail: 'Higher real yields hit growth stocks hardest: quiet again (Real yield (10Y TIPS) +2bp → Growth stocks (Nasdaq) +0.2%). Counted over the last 20 trading days, not today.', title: 'real yields → growth stocks: moving as usual again' };
  assert.equal(chgTitle(y), 'Real yields and growth stocks are moving together the usual way again, over 20 trading days'); assert.doesNotMatch(chgDetail(y), /→/);
});
test('dollar funding at a year end carries its caution; other days and other tiles do not', () => {
  const x = { kind: 'stress', title: 'Dollar funding went from stress to ok', detail: '2 funding warnings → plumbing quiet' };
  assert.match(chgDetail(x, { day: '2026-12-31' }), /^Before: 2 funding warnings\. Now: plumbing quiet\. The last days of a quarter/);
  assert.equal(chgDetail(x, { day: '2026-11-12' }), 'Before: 2 funding warnings. Now: plumbing quiet.');
  assert.doesNotMatch(chgDetail({ ...x, title: 'Credit went from ok to watch' }, { day: '2026-12-31' }), /quarter/);
});

test('three leans or more that turned the same way are one line with every score; two stay two', async () => {
  const { mergeLeans } = await import('./changeWords.js'), L = (key, to) => ({ kind: 'card', change: 'added', dir: -1, key, title: key, detail: `score \u22120.01 \u2192 \u2212${to}` }), other = { kind: 'stress', title: 'x', detail: '' };
  const m = mergeLeans([L('NQ', 0.37), other, L('SPX500', 0.39), L('US30', 0.43)]); assert.equal(m.length, 2); assert.match(chgTitle(m[0]), /^The desk's own lean now points down for .+, .+ and /); assert.match(chgDetail(m[0]), /0\.37.*0\.39.*0\.43/);
  assert.equal(mergeLeans([L('NQ', 0.37), L('US30', 0.43)]).length, 2);
});
