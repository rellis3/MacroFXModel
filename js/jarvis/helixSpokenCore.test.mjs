import test from 'node:test'; import assert from 'node:assert/strict';
import { spokenPack, spokenProblem, applySpoken, useSpoken, speechStats } from './helixSpokenCore.js';
const items = () => [
  { kind: 'open', text: 'Good morning. This is Helix.' }, { kind: 'bumper', title: 'Rates' },
  { kind: 'scene', title: 'Rate paths', text: 'Rates. The most easing is priced for the Reserve Bank of Australia, about 60 basis points of cuts, and the most tightening for the Bank of Japan, about 65 basis points of hikes. High-yield spreads sit at 385 basis points and Nasdaq spot is 25,993 before the data at 13:30.' },
  { kind: 'close', text: 'To watch today: US retail sales at 13:30 London time. That is the briefing. Description, not advice. Until tomorrow.' }];
test('the greeting and the silent bumpers are left out; ids are places in the plan', () => assert.deepEqual(spokenPack(items()).map(x => x.id), [2, 3]));
test('rounding as people say it passes; a new figure, a changed time, a figure in words or a forecast does not', () => {
  const it = items()[2], ok = s => spokenProblem(s, it);
  assert.equal(ok('Markets see Japan raising rates by about 65 basis points. Australia goes the other way.'), null);
  assert.equal(ok('Riskier companies pay about 3.9 percent more to borrow. The Nasdaq is near 26,000.'), null);
  assert.match(ok('Japan is priced for 75 basis points.'), /figure not in the line/);
  assert.match(ok('The data comes at 14:30.'), /time not in the line/);
  assert.match(ok('Japan is priced for half a point.'), /figure in words/);
  assert.match(ok('You should buy the yen.'), /predicts or advises/);
  assert.equal(ok('Credit and shares are moving the same way.'), null);
  assert.match(ok('Dealers are modelled to hold the price in place.'), /gamma effect/);
  assert.match(ok('Japan sent yields higher.'), /untested cause/);
  assert.match(ok('One two three four five six seven eight nine ten eleven twelve a b c d e f g h i j k l m n o p q.'), /sentence of/);
});
test('a refused or missing line keeps its original words; the sign-off must stay', () => {
  const p = items(), r = applySpoken({ lines: [{ id: 2, say: 'Japan is priced for hikes. Australia for cuts.' }, { id: 3, say: 'Retail sales come at 13:30. Bye.' }] }, p);
  assert.equal(r.lines.length, 1); assert.match(r.refused[0].why, /sign-off/);
  const before = p[3].text; assert.equal(useSpoken(p, r.lines), 1); assert.match(p[2].full, /Reserve Bank/); assert.equal(p[3].text, before);
  assert.ok(r.stats.after.words < r.stats.before.words);
});
test('speechStats counts what the ear has to carry', () => assert.deepEqual(speechStats(['One two three. Four 5 six.']), { words: 6, sentences: 2, avg: 3, longest: 3, over20: 0, figures: 1 }));
test('a rounded ten and a bond maturity are not new figures', () => {
  const it = { kind: 'scene', text: 'The dollar holds a 162 basis point edge. The two-to-ten year spread is 14 basis points.' };
  assert.equal(spokenProblem('The dollar holds an edge of about 160 basis points.', it), null);
  assert.equal(spokenProblem('The gap between 2-year and 10-year yields is 14 basis points.', it), null);
  assert.match(spokenProblem('The dollar holds an edge of about 170 basis points.', it), /figure not in the line/);
});
