// The Options tab's levels panels (js/terminal/optionsLevels.js), ported from OI Lab v2 card 05s.
//   node --test js/terminal/optionsLevels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { srZonesHtml, rangeOf, readCell, contextLine, ZONES_NOTE, missingWords, sigmaWords, oneStrikeBoth } from './optionsLevels.js';

const Z = (tier, lo, hi, dist, families, sources, read = null) => ({ tier, lo, hi, dist, nFamilies: families.length, families, sources, read });
const ITEM = {
  spot: 27852.3, sigma: 310, date: '2026-12-20', digits: 1, basis: 12.5, basisAgeH: 3,
  gamma: { state: 'long', price: 27852.3 }, cot: 'net long', desk: 'flat', gammaPeak: 28125, missing: ['profile'],
  zones: {
    resistance: [
      Z(1, 27900, 27920, 0.22, ['oi', 'gamma'], ['call wall', 'gamma flip']),
      Z(2, 28120, 28130, 0.87, ['oi'], ['max pain'], { call: 'candidate, being tested forward', p: null, grade: 'candidate', why: 'w', state: 'untouched' }),
    ],
    support: [
      Z(1, 27725, 27725, 0.41, ['oi', 'forecast'], ['put wall', 'p50 low'], { call: '50/50', p: 0.5, why: 'no edge in the touch study', state: 'armed' }),
    ],
  },
};

test('resistance above, spot in the middle, support below', () => {
  const h = srZonesHtml(ITEM);
  const iR = h.indexOf('Resistance T2'), iSpot = h.indexOf('ol-spot'), iS = h.indexOf('Support T1');
  assert.ok(iR > 0 && iSpot > iR && iS > iSpot, 'rows are not ordered resistance, spot, support');
  // resistance is drawn furthest-first so the ladder reads downward toward spot
  assert.ok(h.indexOf('Resistance T2') < h.indexOf('Resistance T1'));
});

test('the tier is never described as a strength, and the note travels with the panel', () => {
  const h = srZonesHtml(ITEM);
  assert.ok(h.includes(ZONES_NOTE));
  assert.match(h, /Tier is distance from spot only/);
  assert.match(h, /descriptive/i);
  assert.match(h, /null against placebo levels/);
  const table = h.slice(h.indexOf('<table'), h.indexOf('</table>'));
  assert.doesNotMatch(table, /\b(strong|strength|likely to hold|will hold|buy|sell|entry|stop|target)\b/i);
});

test('the read is 50/50 unless the candidate fires, and the candidate says it is one', () => {
  const plain = readCell({ read: { call: '50/50', p: 0.5, why: 'w', state: 'armed' } });
  assert.match(plain, /50\/50/);
  assert.doesNotMatch(plain, /candidate|hold lean/i);

  const star = readCell({ read: { call: 'candidate, being tested forward', p: null, grade: 'candidate', why: 'w', state: 'untouched' } });
  assert.match(star, /candidate, being tested forward/); assert.doesNotMatch(star, /%|hold lean/i);
  assert.match(star, /ol-cand/);

  assert.match(readCell({}), /–/);
  assert.match(readCell(null), /–/);
});

test('a zone that is a single price is not printed as a range', () => {
  assert.equal(rangeOf({ lo: 27725, hi: 27725 }, 1), '27725.0');
  assert.equal(rangeOf({ lo: 27725, hi: 27740 }, 1), '27725.0–27740.0');
  assert.equal(rangeOf({ lo: 27725, hi: 27725 }, 1, 12.5), '27737.5', 'futures terms add the basis');
  assert.equal(rangeOf(null), '–');
  assert.equal(rangeOf({ lo: NaN, hi: 1 }), '–');
});

test('futures column reads as unavailable when there is no basis', () => {
  const h = srZonesHtml({ ...ITEM, basis: null });
  assert.match(h, /no futures basis/);
  assert.doesNotMatch(h, /NaN|undefined/);
});

test('context line keeps only what is present', () => {
  const f = v => String(v);
  assert.match(contextLine(ITEM, f), /dealers estimated long gamma at 27852\.3/); assert.doesNotMatch(contextLine(ITEM, f), /PIN|BREAKOUT/);
  // 2026-12-28: the route's own source names are put into words ("empty sources: iv, desk" reached the page)
  assert.match(contextLine(ITEM, f), /not in today's ladder: the volume profile/);
  assert.deepEqual(missingWords(['iv', 'desk (no plan levels)']), ['the implied-vol lines', 'desk plan levels (today\'s card has none)']);
  const bare = contextLine({ basis: null }, f);
  assert.equal(bare, 'no futures basis');
  assert.doesNotMatch(contextLine({}, f), /undefined|null/);
});

test('empty and broken inputs degrade to a sentence', () => {
  for (const bad of [null, undefined, {}, { zones: {} }, { zones: { support: [], resistance: [] } }]) {
    const h = srZonesHtml(bad);
    assert.equal(typeof h, 'string');
    assert.doesNotMatch(h, /NaN|undefined|\[object/);
  }
  assert.match(srZonesHtml({ zones: { support: [], resistance: [] } }), /No zone within range/);
});

test('one side missing still draws the other', () => {
  const h = srZonesHtml({ ...ITEM, zones: { resistance: [], support: ITEM.zones.support } });
  assert.match(h, /no resistance zone in range/);
  assert.match(h, /Support T1/);
});

test('html is escaped', () => {
  const h = srZonesHtml({ ...ITEM, regime: '<script>x</script>', zones: { resistance: [], support: [Z(1, 1, 2, 0.1, ['<b>'], ['<i>'])] } });
  assert.doesNotMatch(h, /<script>|<b>|<i>/);
});

// site review 2026-12-28: gold showed three one-day sizes (vol clock 1.26%, this ladder 42.4, OI Replay 48.67) with nothing to tell them apart
test('the ladder says which one-day size it measures in', () => {
  const f = v => (+v).toFixed(1);
  const w = sigmaWords({ spot: 3600, sigma: 42.48, sigmaOf: { source: 'forecast', pct: 1.18, dailyPct: 1.26, eventMult: 0.934, session: '2026-12-29' } }, f);
  assert.match(w, /one day's size 42\.5 \(1\.18% of the price: the vol forecast's one-day σ for the 2026-12-29 session, after its event adjustment; 1\.26% before its event adjustment ×0\.93\)/);
  assert.match(sigmaWords({ spot: 3600, sigma: 37.2, sigmaOf: { source: 'implied', pct: 1.03 } }, f), /implied daily move, as there is no forecast/);
  assert.match(sigmaWords({ spot: 3600, sigma: 36 }, f), /1\.00% of the price: the vol forecast's one-day σ, after its event adjustment/, 'an older reply still names the kind');
  assert.equal(sigmaWords({ spot: 1 }, f), '');
  assert.match(srZonesHtml({ ...ITEM, sigmaOf: { source: 'forecast', pct: 1.11 } }), /one day&#39;s size 310\.0 \(1\.11% of the price/);
});

test('two wall names at one price are said to be one strike', () => {
  const both = { members: [{ type: 'put_wall', price: 3586.625 }, { type: 'call_wall', price: 3586.625 }] };
  assert.equal(oneStrikeBoth(both), true); assert.equal(oneStrikeBoth({ members: [{ type: 'put_wall', price: 3586.6 }, { type: 'call_wall', price: 3611.6 }] }), false); assert.equal(oneStrikeBoth(null), false);
  const it = { ...ITEM, zones: { resistance: [], support: [{ tier: 1, lo: 27700, hi: 27700, dist: 0.5, families: ['oi'], sources: ['put wall 29d', 'call OI below price 29d'], members: [{ type: 'put_wall', price: 27700 }, { type: 'call_wall', price: 27700 }] }] } };
  assert.match(srZonesHtml(it), /put wall, (main|nearest) expiry 29d \+ call OI below price, (main|nearest) expiry 29d.*one strike, calls and puts both large there/);
});

test('one name per source, the family count and the positioning facts read once (2026-12-29)', async () => {
  const { sourceWords, familyWords, contextParts } = await import('./optionsLevels.js');
  const it = { mainExpiry: { code: 'OGG7', dte: 28 }, cot: '0th pct crowded short', stretch: { text: 'day +0.10σ from open · COT oversold (specs crowded short), 0th pct 3y' } };
  assert.equal(sourceWords('put wall 28d', it), 'put wall, main expiry 28d'); assert.equal(sourceWords('gamma flip 0d', it), "gamma flip, simple count, today's expiry"); assert.equal(sourceWords('forecast median low', it), 'forecast median low');
  assert.equal(familyWords({ families: ['forecast', 'iv'], nFamilies: 1 }), '2 · forecast, iv (1 separate: iv is the forecast scaled)'); assert.equal(familyWords({ families: ['oi'], nFamilies: 1 }), '1 · oi');
  assert.equal(rangeOf({ lo: 7376.7252, hi: 7376.7375 }, 1), '7376.7'); const c = contextParts(it, String).join('|'); assert.match(c, /COT 0th pct crowded short/); assert.doesNotMatch(c, /oversold/);
});
