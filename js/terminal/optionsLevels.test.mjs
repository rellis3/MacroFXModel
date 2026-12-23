// The Options tab's levels panels (js/terminal/optionsLevels.js), ported from OI Lab v2 card 05s.
//   node --test js/terminal/optionsLevels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { srZonesHtml, rangeOf, readCell, contextLine, ZONES_NOTE } from './optionsLevels.js';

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
  assert.match(contextLine(ITEM, f), /empty sources: profile/);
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
