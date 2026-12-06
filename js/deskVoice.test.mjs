import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorToFactors, anchorToPillars, pillarComposites, namesPillarOverruled, factorComposites, namesFactorOverruled, derivePairCards, g10Legs, ratingFromDiff } from './deskVoice.js';

test('factor anchor: against a clear composite with no factor named -> 0; agreeing, within +-0.5, at 0, or naming the factor -> left alone', () => {
  const book = { currencies: {
    GBP: { bias: 1, why: 'BoE hiked on 8-1.' },                                             // composite -0.9: against, nothing named -> 0
    CHF: { bias: -1, why: 'SNB intervention risk; positioning overruled: specs already short.' }, // against, names positioning overruled -> kept
    JPY: { bias: 2, why: 'haven bid' },                                                     // composite +0.7: agrees -> kept
    CAD: { bias: -1, why: 'oil soft' },                                                     // composite +0.4: within the band -> kept
    AUD: { bias: 0, why: 'balanced' },                                                      // 0 is not against anything
    NZD: { bias: 1, why: 'carry is high' },                                                 // names a factor but not as overruled -> 0
    EUR: { bias: 1, why: 'w' },                                                             // no composite -> kept
  } };
  const out = anchorToFactors(book, { GBP: -0.9, CHF: 0.8, JPY: 0.7, CAD: 0.4, AUD: -1.2, NZD: -0.5 });
  assert.deepEqual(out.map(a => a.ccy), ['GBP', 'NZD']);
  assert.equal(book.currencies.GBP.bias, 0);
  assert.deepEqual(book.currencies.GBP.anchored, { wanted: 1, composite: -0.9, why: 'against the factor composite without naming the factor overruled' });
  assert.match(book.currencies.GBP.why, /^BoE hiked on 8-1\. \(Set to 0 by code: \+1 went against the factor composite -0\.9/);
  assert.equal(book.currencies.NZD.bias, 0, '|z| = 0.5 counts as clear');
  for (const c of ['CHF', 'JPY', 'CAD', 'AUD', 'EUR']) assert.equal(book.currencies[c].anchored, undefined, c);
  assert.equal(book.currencies.CHF.bias, -1); assert.equal(book.currencies.CAD.bias, -1);
  assert.deepEqual(anchorToFactors(book, null), []);
});

test('factor anchor: which whys name a factor overruled', () => {
  assert.ok(namesFactorOverruled('Rates momentum overruled: the BoC pivot is priced.'));
  assert.ok(namesFactorOverruled('Despite negative carry, the haven bid wins.'));
  assert.ok(namesFactorOverruled('Terms of trade outweighed by the China slowdown.'));
  assert.ok(namesFactorOverruled('We override the 2y spread read: the curve is pricing cuts.'));
  assert.ok(!namesFactorOverruled('The ruling now states the case is stronger.'));
  assert.ok(!namesFactorOverruled('Overruled the bias engine.'), 'an overrule of something that is not a factor');
  assert.ok(!namesFactorOverruled(undefined));
});

test('factor composites from /api/fx-factors rows', () => {
  assert.deepEqual(factorComposites({ rows: [{ ccy: 'USD', composite: { z: 0.61, n: 6, of: 6 } }, { ccy: 'EUR', composite: { z: null } }] }), { USD: 0.61 });
  assert.equal(factorComposites({ rows: [] }), null);
  assert.equal(factorComposites(null), null);
});

test('G10 legs: majors and crosses of the eight; NOK/SEK pairs and non-FX are not derived', () => {
  assert.deepEqual(g10Legs('EURUSD'), ['EUR', 'USD']);
  assert.deepEqual(g10Legs('CHFJPY'), ['CHF', 'JPY']);
  for (const n of ['EURNOK', 'EURSEK', 'USDNOK', 'USDSEK', 'GOLD', 'NQ', 'BTCUSD', 'WTI']) assert.equal(g10Legs(n), null, n);
  assert.equal(ratingFromDiff(3), 'STRONG_LONG'); assert.equal(ratingFromDiff(-4), 'STRONG_SHORT');
  assert.equal(ratingFromDiff(2), 'LONG'); assert.equal(ratingFromDiff(-1), 'SHORT'); assert.equal(ratingFromDiff(0), 'FLAT');
});

test('derived pair cards: direction from the legs, STRONG at 3, FLAT at 0, size kept only when the Head agreed', () => {
  const book = {
    currencies: { EUR: { bias: 2 }, GBP: { bias: -1 }, USD: { bias: 1 }, JPY: { bias: 1 }, AUD: { bias: 0 }, NZD: { bias: 0 }, CAD: { bias: 0 }, CHF: { bias: 0 } },
    instruments: {
      EURGBP: { rating: 'LONG', size: 0.8, conviction: 'medium', why: 'ECB vs BoE.' },                 // +3 -> STRONG_LONG, same side: size kept
      EURUSD: { rating: 'LONG', size: 0.6, why: 'w' },                                                 // +1 -> LONG: unchanged
      GBPUSD: { rating: 'LONG', size: 0.5, why: 'Sterling bid.', plan: { timing: 'London' }, invalidation: 'x' }, // -2 -> SHORT: size 0, plan aside
      USDJPY: { rating: 'SHORT', size: 0.4, why: 'w' },                                                // 0 -> FLAT: size 0
      AUDNZD: { rating: 'SHORT', size: 0, why: 'w' },                                                  // 0 -> FLAT, was unsized
      GBPJPY: { rating: 'STRONG_SHORT', size: 1, why: 'w' },                                           // -2 -> SHORT: same side, size kept
      EURNOK: { rating: 'SHORT', size: 0.5, why: 'w' },                                                // NOK: untouched
      USDSEK: { rating: 'LONG', size: 0.5, why: 'w' },                                                 // SEK: untouched
      GOLD: { rating: 'LONG', size: 1, why: 'w' },                                                     // untouched
    } };
  const r = derivePairCards(book);
  const I = book.instruments;
  assert.equal(I.EURGBP.rating, 'STRONG_LONG'); assert.equal(I.EURGBP.modelRating, 'LONG'); assert.equal(I.EURGBP.size, 0.8);
  assert.equal(I.EURGBP.conviction, 'medium'); assert.equal(I.EURGBP.why, 'ECB vs BoE.', 'same direction: the why is kept as written');
  assert.equal(I.EURUSD.rating, 'LONG'); assert.equal(I.EURUSD.modelRating, undefined); assert.equal(I.EURUSD.size, 0.6);
  assert.equal(I.GBPUSD.rating, 'SHORT'); assert.equal(I.GBPUSD.modelRating, 'LONG'); assert.equal(I.GBPUSD.size, 0);
  assert.equal(I.GBPUSD.plan, null); assert.deepEqual(I.GBPUSD.modelPlan, { plan: { timing: 'London' }, invalidation: 'x' });
  assert.match(I.GBPUSD.why, /^Sterling bid\. \(Direction from the currency legs \(GBP -1 - USD \+1 = -2\): SHORT; the Head sized the other side/);
  assert.equal(I.USDJPY.rating, 'FLAT'); assert.equal(I.USDJPY.size, 0); assert.match(I.USDJPY.why, /legs net to 0/);
  assert.equal(I.AUDNZD.rating, 'FLAT'); assert.equal(I.AUDNZD.size, 0);
  assert.equal(I.GBPJPY.rating, 'SHORT'); assert.equal(I.GBPJPY.size, 1);
  assert.deepEqual([I.EURNOK.rating, I.USDSEK.rating, I.GOLD.rating], ['SHORT', 'LONG', 'LONG']);
  for (const n of ['EURNOK', 'USDSEK', 'GOLD']) { assert.equal(I[n].derived, undefined); assert.equal(I[n].modelRating, undefined); }
  assert.equal(r.derived, 6);
  assert.deepEqual(r.derivedChanged.map(d => [d.name, d.from, d.to, d.size]), [
    ['EURGBP', 'LONG', 'STRONG_LONG', 0.8], ['GBPUSD', 'LONG', 'SHORT', 0], ['USDJPY', 'SHORT', 'FLAT', 0], ['AUDNZD', 'SHORT', 'FLAT', 0], ['GBPJPY', 'STRONG_SHORT', 'SHORT', 1]]);
});

test('derived pair cards: a pair with a leg missing its bias keeps the Head rating', () => {
  const book = { currencies: { EUR: { bias: 1 } }, instruments: { EURUSD: { rating: 'SHORT', size: 0.5 } } };
  assert.equal(derivePairCards(book).derived, 0);
  assert.equal(book.instruments.EURUSD.rating, 'SHORT');
});

test('pillar anchor (A25): against clear pillars with no pillar named -> 0; factor veto, agreeing, inside 0.15, at 0, naming a pillar -> left alone', () => {
  const book = { currencies: {
    USD: { bias: -1, why: 'Fed cuts priced.' },                                   // pillars +0.4, factors +0.2: against, nothing named -> 0
    EUR: { bias: 1, why: 'ECB on hold' },                                         // pillars -0.3 but factors +0.6: the factor veto -> kept
    GBP: { bias: 1, why: 'sticky services' },                                     // pillars +0.2: agrees -> kept
    JPY: { bias: -1, why: 'w' },                                                  // pillars +0.1: inside the band -> kept
    AUD: { bias: 0, why: 'balanced' },                                            // 0 -> kept
    CAD: { bias: 1, why: 'Growth overruled: oil carries it.' },                   // pillars -0.5, names a pillar overruled -> kept
    CHF: { bias: 1, why: 'haven' },                                               // pillars -0.15 (band edge counts), factors -0.6 agree with pillars -> 0
    NZD: { bias: 1, why: 'w' },                                                   // no pillar composite -> kept
  } };
  const out = anchorToPillars(book, { USD: 0.4, EUR: -0.3, GBP: 0.2, JPY: 0.1, AUD: -0.9, CAD: -0.5, CHF: -0.15 }, { USD: 0.2, EUR: 0.6, CHF: -0.6 });
  assert.deepEqual(out.map(a => a.ccy), ['USD', 'CHF']);
  assert.equal(book.currencies.USD.bias, 0);
  assert.deepEqual(book.currencies.USD.anchoredPillars, { wanted: -1, pillars: 0.4, factors: 0.2, why: 'against the fundamental pillars without naming the pillar overruled' });
  assert.match(book.currencies.USD.why, /^Fed cuts priced\. \(Set to 0 by code: -1 went against the fundamental pillars \+0\.4/);
  for (const c of ['EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'NZD']) assert.equal(book.currencies[c].anchoredPillars, undefined, c);
  assert.equal(book.currencies.EUR.bias, 1); assert.equal(book.currencies.CAD.bias, 1);
  assert.deepEqual(anchorToPillars(book, null), []);
  assert.deepEqual(anchorToPillars({ currencies: { USD: { bias: -1, why: 'x' } } }, { USD: 0.4 }).map(a => a.ccy), ['USD'], 'no factors: no veto');
});

test('pillar anchor (A25): pillar overrule wording and the composites from /api/core/fundamental-core', () => {
  assert.ok(namesPillarOverruled('Despite strong inflation, the BoE is done.'));
  assert.ok(namesPillarOverruled('Fundamentals outweighed by positioning.'));
  assert.ok(!namesPillarOverruled('Overruled the bias engine.'));
  assert.ok(!namesPillarOverruled('Growth is strong.'));
  assert.deepEqual(pillarComposites({ ok: true, data: { currencies: { USD: { composite: 0.16 }, EUR: { composite: null } } } }), { USD: 0.16 });
  assert.deepEqual(pillarComposites({ currencies: { GBP: { composite: -0.2 } } }), { GBP: -0.2 });
  assert.equal(pillarComposites(null), null);
});
