import test from 'node:test'; import assert from 'node:assert/strict';
import { CHAIN_LINKS, CHAIN_NODES } from '../macroChain.js';
import { PLAIN, HOW, linkSay, chainStory, storyHtml, apartSay, shockNote } from './chainPlain.js';
const l = (id, a, da, b, db, verdict) => ({ id, a: { key: a, dir: da }, b: { key: b, dir: db }, verdict });
test('every market and every judged link on the chain has plain words', () => {
  for (const k of Object.keys(CHAIN_NODES)) assert.ok(PLAIN[k], k); for (const x of CHAIN_LINKS) if (!x.background) assert.ok(HOW[x.id], x.id);
});
test('a link is said as it moved, and a pair quoted the other way round names the currency, not the pair', () => {
  assert.equal(linkSay(l('oil-usdcad', 'oil', 'up', 'usdcad', 'down', 'holding')).text, 'Oil has risen and the Canadian dollar has risen against the US dollar.');
  assert.equal(linkSay(l('us2y-dxy', 'us2y', 'up', 'dxy', 'down', 'broken')).text, 'US two-year yields have risen yet the dollar has fallen.');
  assert.equal(linkSay(l('dxy-gold', 'dxy', 'up', 'gold', 'down', 'holding')).text, 'The dollar has risen while gold has fallen.'); assert.equal(linkSay(l('oil-bei', 'oil', 'up', 'bei', null, 'quiet')), null);
  // judged to an earlier common day: said, because the diagram's chips show each market's own latest move
  assert.equal(linkSay({ ...l('us2y-dxy', 'us2y', 'up', 'dxy', 'up', 'holding'), alignedTo: '2026-12-24' }).text, 'US two-year yields have risen and the dollar has risen (to 24 Dec).');
});
test('the lead counts what the diagram counts, and says when a number of breaks is normal', () => {
  const xs = [l('dxy-gold', 'dxy', 'up', 'gold', 'down', 'holding'), l('oil-bei', 'oil', 'down', 'bei', 'down', 'holding'), l('us2y-dxy', 'us2y', 'up', 'dxy', 'down', 'broken'), { ...l('vix-usdjpy', 'vix', 'up', 'usdjpy', 'up', 'quiet'), background: true }];
  const s = chainStory(xs, 20, { lo: 0, hi: 5 }); assert.equal(s.lead, 'Mixed over the past month: 2 of the 3 links that can be judged are working the usual way and 1 is not. That many not working is normal.');
  assert.match(storyHtml(s), /Working together.*Against each other/s); assert.match(chainStory([], 5).lead, /^Quiet/); assert.match(chainStory(xs.slice(0, 2), 1).lead, /all 2 links/);
});

test('prices that have not come in are said as that, never as a quiet market (1 Jan 2027: "Quiet" stood above copper at +9.5%)', () => {
  const l = verdict => ({ id: 'x', verdict, a: { key: 'oil' }, b: { key: 'bei' } });
  assert.match(chainStory([l('notlive'), l('unmeasured')], 'live').lead, /have not come in yet/);
  assert.match(chainStory([l('quiet'), l('notlive')], 'live').lead, /^Quiet/);
});
test('the widest gap is lifted out with its event, and a month made by one day says so', () => {
  const stats = { divergences: [{ id: 'copper-audusd', z: -3.72, win: 1, line: 'Copper up 9.5% in 1 day (30 Dec → 31 Dec), but AUD/USD barely moved (0.0%) where the usual link implies +1.4%: 3.7σ away from the usual link.', toDate: '2026-12-31' }] };
  const drv = { ok: true, data: { shocks: { COPPER: [{ date: '2026-12-31', cause: { short: 'a US import tax on copper' } }] }, moves: { COPPER: { d20: { all: 7.1, without: -2.2, hit: ['2026-12-31'], rests: true } } } } };
  assert.match(apartSay(stats, drv), /^Furthest apart: copper up 9\.5% on 31 Dec, but AUD\/USD barely moved .* 3\.7 times the usual one\. The move was a US import tax/); assert.doesNotMatch(apartSay(stats, null), /tax/); assert.equal(apartSay({ divergences: [] }), '');
  assert.match(shockNote(drv, 20), /\+7\.1% with 31 Dec, −2\.2% without it \(a US import tax on copper\)/); assert.equal(shockNote(drv, 5), null); assert.equal(shockNote(null, 20), null);
});
