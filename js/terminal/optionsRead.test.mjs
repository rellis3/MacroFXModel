import test from 'node:test';
import assert from 'node:assert/strict';
import { readCards, readHtml, gammaVerdict, TAGS, px } from './optionsRead.js';

/** A stored book in the /api/core/oi shape, near enough for the read. */
const BOOK = {
  spot: 27852.3, expectedMove: { move: 477, pct: 1.71, upper: 28451, lower: 27254, dte: 1 },
  callWall: 28225.4, putWall: 27725.3, gexFlip: 26443.5, maxPain: 26805.3, gex: 4.2e9,
  gamma: { state: 'long', price: 27852.3, switchPrice: 27600, bookDay: '2026-12-19', bookOI: { calls: 220000, puts: 180400, expiries: 12 }, capturedAt: 1797835620000, priceAt: 1797842700000 }, pcRatio: 0.82, atmIV: 0.311, riskReversal: -1.4, termShape: 'backwardation',
  totalCallOI: 120000, totalPutOI: 98000, savedAt: '2026-12-18T21:12:47Z',
};

test('six cards, numbered in order', () => {
  const c = readCards(BOOK, { id: 'NQ' });
  assert.equal(c.length, 6);
  assert.deepEqual(c.map(x => x.n), [1, 2, 3, 4, 5, 6]);
});

test('the walls card never carries a probability and is tagged null', () => {
  const [, walls] = readCards(BOOK, { id: 'NQ' });
  assert.equal(walls.tag, 'null');
  // no percentage that could read as a hit rate: only the signed distances
  assert.match(walls.words, /Put wall \u22120?\.46%|Put wall -0\.46%/);
  assert.doesNotMatch(`${walls.value} ${walls.words}`, /\b(hit|chance|probability|odds)\b/i);
});

test('the gamma card is the one state in positional words; only the S&P quotes the tested range result', () => {
  const nq = readCards(BOOK, { id: 'NQ' })[2];
  assert.equal(nq.value, 'long gamma'); assert.equal(nq.tag, 'underpowered');
  assert.match(nq.words, /gamma flip is at 27600\.0 \(−0\.91%\)/); assert.match(nq.words, /19 Dec settlement/); assert.doesNotMatch(nq.words, /wider/);
  const es = readCards(BOOK, { id: 'SPX500' })[2];
  assert.equal(es.tag, 'validated'); assert.match(es.words, /wider high-to-low range/); assert.match(es.words, /not a direction/);
  const fx = readCards(BOOK, { id: 'EURUSD' })[2];
  assert.equal(fx.tag, 'noeffect'); assert.equal(fx.value, 'long gamma'); assert.match(fx.why, /no effect was found/);
  for (const c of [nq, es, fx]) assert.doesNotMatch(`${c.q} ${c.words} ${c.why}`, /\b(calms?|speeds?|amplif\w*|pin|breakout|fade|follow|revert)\b/i);
  assert.equal(readCards({ ...BOOK, gamma: { state: null, why: 'no price held' } }, { id: 'NQ' })[2].value, null);
});

test('the risk reversal card refuses a direction read', () => {
  const rr = readCards(BOOK, { id: 'NQ' })[5];
  assert.equal(rr.tag, 'underpowered');
  assert.match(rr.words, /Calls are the dearer side/);   // the stored figure is put vol minus call vol (js/ivMetrics.js): the fixture's -1.4 means calls are dearer
  assert.equal(rr.value, '+1.40', 'one sign on the site: call vol minus put vol');
  const withSkew = readCards(BOOK, { id: 'NQ', skew: { pairRr: -2.95, tenor: '1w' } })[5]; assert.equal(withSkew.value, '-2.95'); assert.match(withSkew.words, /protect against a fall\. Call price less put price, in vol points, 1-week/); assert.match(withSkew.words, /\+1\.40/);
  assert.match(rr.words, /gave no useful guide to the next day's direction when we tested it/);
  assert.doesNotMatch(rr.words, /\b(buy|sell|long|short) /i);
});

test('the vol card reads the shape words the store writes, and opens a panel that exists for the market', () => {
  // 2026-12-30: days are counted from now, so the clock is the book's own
  const c = s => readCards({ ...BOOK, termShape: s, dte: 7 }, { id: 'EURUSD', now: Date.parse(BOOK.savedAt ?? '') || Date.now() })[3];
  assert.match(c('inverted').words, /Near dates cost more than later ones/); assert.match(c('upward').words, /Later dates cost more than near ones/); assert.match(c('flat').words, /cost about the same/); assert.match(c('flat').words, /7 days out/);
  assert.equal(c('flat').goto, 'panel.opt.terrain'); assert.equal(readCards(BOOK, { id: 'NQ' })[3].goto, 'panel.opt.smile');
});

test('a missing field gives "no read", never a made-up number', () => {
  const c = readCards({ spot: 100 }, { id: 'NQ' });
  for (const x of c) assert.ok(x.value == null || x.value === '\u2013', `card ${x.n} invented ${x.value}`);
  const html = readHtml(c);
  assert.match(html, /no read/);
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
});

test('an empty book does not throw', () => {
  assert.doesNotThrow(() => readCards(null, { id: 'NQ' }));
  assert.doesNotThrow(() => readCards(undefined, {}));
});

test('gammaVerdict follows the one evidence list', () => {
  assert.equal(gammaVerdict('SPX500').tag, 'validated');
  assert.equal(gammaVerdict('NQ').tag, 'underpowered');
  assert.equal(gammaVerdict('US30').tag, 'na');
  assert.equal(gammaVerdict('GOLD').tag, 'underpowered'); assert.equal(gammaVerdict('EURUSD').tag, 'noeffect');
  assert.equal(gammaVerdict(null).tag, 'na');
});

test('every tag used by a card exists in TAGS', () => {
  for (const id of ['NQ', 'SPX500', 'EURUSD', 'GOLD', 'US30']) {
    for (const c of readCards(BOOK, { id })) assert.ok(TAGS[c.tag], `${id} card ${c.n}: unknown tag ${c.tag}`);
  }
});

test('html escapes and carries a goto for every card', () => {
  const html = readHtml(readCards(BOOK, { id: 'NQ' }), { asOf: '<b>21:12</b>' });
  assert.match(html, /&lt;b&gt;21:12&lt;\/b&gt;/);
  assert.equal((html.match(/data-goto="panel\.opt\./g) ?? []).length, 6);
});

test('px keeps FX precision and index precision apart', () => {
  assert.equal(px(1.06123), '1.0612');
  assert.equal(px(27852.3), '27852.3');
  assert.equal(px(null), '\u2013');
});

// site review 2026-12-28: the S&P put wall, 13% away, sat under a heading that called the levels "in reach"
test('a wall outside the implied move is called out of reach in the tile\'s own words', () => {
  const spx = { spot: 7431.1, expiry: 'EWZ6', dte: 3, callWall: 7446.3, putWall: 6446.3, expectedMove: { move: 81.8, pct: 1.1, upper: 7496.5, lower: 7333, dte: 3.6 } };
  const [far, walls] = readCards(spx, { id: 'SPX500' });
  assert.equal(walls.q, 'Are the walls in reach');
  assert.equal(walls.words, 'Put wall -13.25%, further than the move options price; call wall +0.20%, inside the move options price. From the main expiry, 3 days away. Measured from the price when the book was read this morning; the words at the top use the price now.');
  assert.match(readCards({ ...spx, putWall: 7400 }, { id: 'SPX500' })[1].words, /^Put wall -0\.42%, call wall \+0\.20%: both inside the ±1\.10% move options price\./);
  assert.match(readCards({ ...spx, callWall: 8000 }, { id: 'SPX500' })[1].words, /both further than the ±1\.10% move options price\./);
  // one day count on the tab: the implied move is to the main expiry, whose days are the core's (it read "over 3.6d" beside "3d")
  assert.match(far.words, /1\.10% by the main expiry, 3 days away\. That is the move options are charging for, not one day's move\.$/); assert.doesNotMatch(far.words, /3\.6d/);
});

test('no gamma read says why and for which book; one expiry is singular; no internal page name in the footer', () => {
  const dow = { spot: 50541.9, oiAsOf: '2026-12-24', savedAt: '2026-12-28T06:45:52.000Z', basisAt: Date.UTC(2026, 11, 28, 23, 23), gamma: { state: null, why: 'only 40 contracts are open across every listed expiry: too few for a reading', bookOI: { calls: 40, puts: 0, expiries: 1 } } };
  const c = readCards(dow, { id: 'US30' });
  assert.match(c[2].words, /^No gamma read: only 40 contracts are open.*too few for a reading\. CME book: 24 Dec settlement, captured 28 Dec 06:45; price read 28 Dec 23:23 London\.$/);
  assert.match(c[4].words, /40 calls over 1 expiry\./);
  assert.doesNotMatch(readHtml(c), /OI Lab/);
});

test('each card opens on its answer in words; the figures are one press below', () => {
  const c = readCards(BOOK, { id: 'NQ' }), html = readHtml(c);
  assert.equal(c[0].answer, 'About 1.7% either way'); assert.match(c[2].plain, /would turn short below 27600\.0/); assert.equal(c[4].answer, 'More calls than puts'); assert.match(c[4].plain, /^1\.2 calls for every put\./);
  assert.equal(c[1].answer, 'Both are in reach'); assert.equal(c[5].answer, 'Protection against a rise');
  assert.ok(html.indexOf('The figures behind the six answers') > html.indexOf('Protection against a rise')); assert.match(html, /\+1\.40/);
  for (const x of c) assert.doesNotMatch(`${x.answer} ${x.plain}`, /undefined|NaN|\bbuy\b|\bsell\b/);
});
