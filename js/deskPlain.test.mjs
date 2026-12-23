import test from 'node:test';
import assert from 'node:assert/strict';
import { plainNames, plainField, blocked, fallbackWhy } from './deskPlain.js';

// sentences from the first explain-shape run, 2026-12-23
test('internal names become plain words and source brackets go', () => {
  const s = plainNames("The desk's vol_iv puts it at the 35th percentile with ol_rem 0.1 [levels_structure; vol_iv] and boe/latest at +0.35 (events_news)");
  assert.doesNotMatch(s, /_|\[|\/latest/); assert.match(s, /volatility read/); assert.match(s, /range left below/); assert.match(s, /BoE statement/);
  assert.match(plainNames('HY OAS 357bp (93rd percentile) and VIX/VIX3M 0.855'), /\(93rd percentile\) and VIX\/VIX3M 0.855/, 'real brackets and ratios stay');
  assert.match(plainNames('a close below the down p75 line'), /big-day line/);
});
test("the desk's own side, another side, instructions and stale or disproved claims are blocked", () => {
  for (const [s, why] of [
    ['The desk holds a small LONG because the ruling is risk-on.', 'own side'], ['The desk is FLAT because the leg is mild.', 'own side'],
    ['The index longs are not line-break trades.', 'own side'], ['A clear short side the NEUTRAL read does not take.', 'own side'],
    ['A close below 27180 kills the long.', 'instruction'], ['London session; avoid adding into the print.', 'instruction'], ['The move is used, so stand aside.', 'instruction'],
    ['A Tokyo CPI beat would push JPY to +1 and open the long.', 'instruction'], ['A break of 1.07 opens the short.', 'instruction'], ['That would trigger a fresh long.', 'instruction'], ['Go long above 3650.', 'instruction'],
    ['A weak print would close the short.', 'instruction'], ['A beat lifts CAD to +1.', 'own side'],
    ['Nasdaq is a PIN with max pain 27342.', 'stale or disproved'], ['The chain is 43 days stale.', 'stale or disproved'], ['Negative gamma = wider ranges.', 'stale or disproved'], ['No layer reaches the threshold for a LONG.', 'another side']])
    assert.equal(blocked(s, 'FLAT'), why, s);
});
test('ordinary market sentences pass', () => {
  for (const s of ["The site's SHORT call rests on an untested lean.", 'Speculators are net short the euro by 9.4 percent of open interest.', 'Core PCE prints at 13:30 London; big surprises have widened gold\'s first 30 minutes by about 9 percent.',
    'A close above 1.0679 would show the fall has stopped.', 'Speculators hold shorts in the euro and covered some last week.', 'London opens short of news.', 'The curve is flat and long-dated yields fell to -1.2 percent.', 'The 2-year gap moved 27.6 basis points in the dollar\'s favour over 20 days.', 'Short-dated volatility is low.'])
    assert.equal(blocked(s, 'SHORT'), null, s);
});
test('a field keeps whole sentences up to its limit, and one risk word', () => {
  const t = 'One two three four five. Six seven eight nine ten. Eleven twelve thirteen.';
  assert.equal(plainField(t, { max: 10 }), 'One two three four five. Six seven eight nine ten.');
  assert.equal(plainField('Risk-on wins on low conviction. Core PCE is at 13:30.', { risk: 'neutral' }), 'Core PCE is at 13:30.');
  assert.equal(plainField('Risk-on wins today.', { risk: 'risk-on' }), 'Risk-on wins today.');
  assert.match(fallbackWhy({ call: 'FLAT', why: 'Rates lean one way, the dollar the other' }), /^No side is strong enough to call: Rates lean/);
});
