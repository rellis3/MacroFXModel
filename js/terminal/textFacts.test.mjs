import test from 'node:test';
import assert from 'node:assert/strict';
import { factCheck, aboveBelowFault, largestLayerFault, legsFault, removedNote, optionQuotes, optionQuoteNow, optionQuoteHtml, setOptionBook } from './textFacts.js';

test('an option price in the desk text is read whole, and the site\'s level now is said beside it (2026-12-29)', () => {
  assert.deepEqual(optionQuotes('A close above the options level near 3637, about 0.6% higher, would break it.').map(q => [q.word, q.raw]), [['options level', '3637']]);
  assert.deepEqual(optionQuotes('A close below the dealer point near 27,585.5, about 1.5% lower.').map(q => q.quoted), [27585.5]);
  assert.deepEqual(optionQuotes('Max pain 2.3% away; the options level is untested.'), []);
  assert.equal(optionQuoteNow({ word: 'x', quoted: 3637, raw: '3637' }, null), null, 'no book: nothing is claimed');
  setOptionBook(null); assert.match(optionQuoteHtml('A close above the options level near 3637.', 'GOLD'), /data-opt-quote="GOLD"/); assert.equal(optionQuoteHtml('A close above 3637.', 'GOLD'), '');
});

test('the three faults found on 28 Dec are each caught, and true sentences are left alone', () => {
  assert.match(aboveBelowFault('Price at 1.06974 just above the 1.06983 open.'), /below/);
  assert.equal(aboveBelowFault('Price at 1.06990 just above the 1.06983 open.'), null);
  assert.equal(aboveBelowFault('Core inflation 2.9 above 2.5 target, and the index is 3% above 200.'), null, 'true, and a percentage beside a level is not judged');
  const layers = [{ name: 'Rates and policy', contribution: -0.189 }, { name: 'Risk and credit', contribution: 0.105 }];
  assert.match(largestLayerFault('Risk and credit at +0.105 is the largest layer and still too small to lean on.', layers), /Rates and policy/);
  assert.equal(largestLayerFault('Rates and policy at -0.189 is the largest layer.', layers), null);
  assert.match(legsFault('The legs align for a long: USD strengthen and EUR weaken.', 'EURUSD'), /short, not a long/);
  assert.equal(legsFault('The legs align for a short: USD to strengthen and EUR to weaken.', 'EURUSD'), null);
  assert.equal(legsFault('The legs align for a long: USD strengthen.', 'GOLD'), null, 'only currency pairs are judged');
});
test('factCheck removes only the failing sentence and says so', () => {
  const r = factCheck('The pair opened quietly. Price at 1.06974 just above the 1.06983 open. The Fed minutes are due on 30 December.', { inst: 'EURUSD' });
  assert.equal(r.text, 'The pair opened quietly. The Fed minutes are due on 30 December.'); assert.equal(r.removed.length, 1);
  assert.match(removedNote(r.removed), /One sentence was left out/); assert.equal(removedNote([]), '');
  const ok = factCheck('Gold fell 0.9% to 3,585.2. It sits below the 3,661.5 flip.'); assert.equal(ok.removed.length, 0); assert.match(ok.text, /3,585\.2\. It sits/);
});
