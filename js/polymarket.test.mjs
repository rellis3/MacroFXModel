// node js/polymarket.test.mjs
// Tests for js/polymarket.js (pure) and js/polymarketRoutes.js (the fetch half, against a stub).
// The fixtures copy Polymarket's real field shapes, including the ones served as JSON inside a string.
import assert from 'node:assert/strict';
import { TOPICS, LIQUID, arr, midOf, outcomeOf, normalise, pickEvent, rowWords, boardLine, dailySeries, dailyMoves } from './polymarket.js';
import { mountPolymarket } from './polymarketRoutes.js';

// ── the watch list ────────────────────────────────────────────────────────────────────────────────────────────────────
assert.equal(new Set(TOPICS.map(t => t.key)).size, TOPICS.length, 'one row per topic key');
for (const t of TOPICS) {
  assert.ok(t.query && t.ccy && t.say, `${t.key}: a topic needs a query, a currency and a name`);
  assert.ok(t.why && t.why.length > 40, `${t.key}: why this matters is written by hand, not guessed`);
}
assert.ok(TOPICS.some(t => t.key === 'france-president' && t.ccy === 'EUR'), 'the owner\'s own question is on the list');

// ── the string-encoded arrays Polymarket serves ───────────────────────────────────────────────────────────────────────
assert.deepEqual(arr('["Yes", "No"]'), ['Yes', 'No']);
assert.deepEqual(arr(['a']), ['a']);
assert.deepEqual(arr('not json'), []);
assert.deepEqual(arr(null), []);
assert.deepEqual(arr('{"a":1}'), [], 'an object is not an array');

// ── mids ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
assert.equal(midOf('0.424', '0.425'), 0.4245);
assert.equal(midOf('0', '1'), 0.5, 'an empty book still has a mid; the spread gate is what marks it thin');
assert.equal(midOf(null, '0.3'), null);
assert.equal(midOf('0.6', '0.5'), null, 'crossed book: no mid');

// ── one market -> one row ─────────────────────────────────────────────────────────────────────────────────────────────
const lePen = {
  question: 'Will Marine Le Pen win the 2027 French presidential election?', slug: 'will-marine-le-pen-win',
  groupItemTitle: 'Marine Le Pen', outcomes: '["Yes", "No"]', outcomePrices: '["0.4245", "0.5755"]',
  clobTokenIds: '["55764212211467781322980371912612507865974994976253196346176314491480419639168", "5649717"]',
  bestBid: '0.424', bestAsk: '0.425', lastTradePrice: '0.424', spread: '0.001',
  volumeNum: '7912326.37', liquidityNum: '608350.81', closed: 'False',
  oneDayPriceChange: '-0.007', oneWeekPriceChange: '0.047', oneMonthPriceChange: '-0.049',
};
const o = outcomeOf(lePen);
assert.equal(o.name, 'Marine Le Pen', 'the candidate name, not the question');
assert.equal(o.p, 0.4245, 'the price is the mid of the book');
assert.equal(o.fromBook, true);
assert.equal(o.tokenId, '55764212211467781322980371912612507865974994976253196346176314491480419639168');
assert.equal(o.volume, 7912326);
assert.equal(o.d1, -0.7); assert.equal(o.d7, 4.7); assert.equal(o.d30, -4.9);
assert.equal(o.thin, false, 'a $7.9m market with a 0.1-point spread is not thin');

// no book: fall back to the last trade, and say the price did not come from a book
const noBook = outcomeOf({ ...lePen, bestBid: null, bestAsk: null, spread: '0.4' });
assert.equal(noBook.p, 0.424);
assert.equal(noBook.fromBook, false);
assert.equal(noBook.thin, true, 'a 40-point spread is an artefact, not an opinion');

// a thin market by volume alone
assert.equal(outcomeOf({ ...lePen, volumeNum: '120' }).thin, true);
assert.equal(outcomeOf({}), null, 'no price, no row');
assert.equal(outcomeOf(null), null);

// a plain two-way question with no candidate grouping reads its Yes price
const yn = outcomeOf({ question: 'Will the US government shut down?', outcomes: '["Yes","No"]', outcomePrices: '["0.18","0.82"]',
  volumeNum: '900000', spread: '0.01', clobTokenIds: '["t1","t2"]' });
assert.equal(yn.p, 0.18); assert.equal(yn.name, 'yes');

// ── a whole event ─────────────────────────────────────────────────────────────────────────────────────────────────────
const mk = (name, p, vol = 1e6) => ({ groupItemTitle: name, outcomes: '["Yes","No"]', outcomePrices: `["${p}","${1 - p}"]`,
  bestBid: String(p - 0.002), bestAsk: String(p + 0.002), volumeNum: String(vol), liquidityNum: '400000', spread: '0.004',
  clobTokenIds: `["tok-${name}"]`, oneWeekPriceChange: '0.03', closed: 'False' });
const ev = { title: 'Next French Presidential Election', slug: 'next-french-presidential-election', endDate: '2027-04-19T03:59:00Z',
  volume: '204454671.24', liquidity: '34684497.87', closed: 'False',
  markets: [mk('Marine Le Pen', 0.42), mk('Edouard Philippe', 0.0185), mk('Jordan Bardella', 0.0145), mk('David Lisnard', 0.36),
    mk('A', 0.02), mk('B', 0.02), mk('C', 0.015), mk('D', 0.01), { ...mk('Gone', 0.9), closed: 'True' }] };
const row = normalise(ev, TOPICS[0]);
assert.equal(row.key, 'france-president');
assert.equal(row.ccy, 'EUR');
assert.equal(row.nOutcomes, 8, 'a closed market is not an outcome');
assert.equal(row.nLive, 8, 'every fixture market has a real book');
assert.equal(row.outcomes.length, 6, 'the leaders are kept');
assert.equal(row.outcomes[0].name, 'Marine Le Pen', 'biggest first');
assert.ok(row.outcomes[0].p > row.outcomes[1].p);
assert.equal(row.othersP, 0.0245, 'the tail is summed, not dropped');
const whole = [0.42, 0.36, 0.0185, 0.0145, 0.02, 0.02, 0.015, 0.01].reduce((t, x) => t + x, 0);
assert.ok(Math.abs(row.outcomes.reduce((t, x) => t + x.p, 0) + row.othersP - whole) < 1e-9, 'kept plus tail is every live outcome');
assert.equal(row.lead.name, 'Marine Le Pen');
assert.equal(row.thin, false);
assert.equal(row.kind, 'who');
assert.equal(row.why, TOPICS[0].why, 'the hand-written reason travels with the row');

// THE GATE COMES FIRST. A real event carries dozens of markets nobody has traded, quoting 0.50 with a one-dollar spread.
// Ranked by price those artefacts sit above the real favourite (this is what the live French event did on 2026-12-14).
const placeholder = n => ({ groupItemTitle: n, outcomes: '["Yes","No"]', outcomePrices: '["0.5","0.5"]', bestBid: '0', bestAsk: '1',
  volumeNum: '0', spread: '1', clobTokenIds: `["tok-${n}"]`, closed: 'False' });
const noisy = normalise({ ...ev, markets: [placeholder('Other'), placeholder('Person W'), ...ev.markets] }, TOPICS[0]);
assert.equal(noisy.lead.name, 'Marine Le Pen', 'an untraded 50% placeholder never outranks a traded favourite');
assert.ok(!noisy.outcomes.some(o => o.name === 'Other'), 'placeholders are counted, not listed');
assert.equal(noisy.nOutcomes, 10);
assert.equal(noisy.nLive, 8, 'the two with no book are counted as not live');

// an event nobody trades is thin however tight its quotes look
assert.equal(normalise({ ...ev, volume: '1200' }, TOPICS[0]).thin, true);
// an event where nothing has a book has no lead at all, and is thin whatever its headline volume says
const dead = normalise({ ...ev, markets: [placeholder('A'), placeholder('B')] }, TOPICS[0]);
assert.equal(dead.lead, null);
assert.equal(dead.thin, true);
assert.equal(dead.nLive, 0);
assert.equal(normalise(null), null);

// A LADDER OF DEADLINES: the headline is the nearest rung STILL IN DOUBT, not the nearest (about to expire) one
const rung = (date, p) => ({ groupItemTitle: date, outcomes: '["Yes","No"]', outcomePrices: `["${p}","${1 - p}"]`,
  bestBid: String(p - 0.005), bestAsk: String(p + 0.005), volumeNum: '500000', spread: '0.01', clobTokenIds: `["t-${date}"]`, closed: 'False' });
const shut = normalise({ title: 'Government shutdown by...?', slug: 's', volume: '1600000',
  markets: [rung('December 31, 2026', 0.004), rung('March 20, 2027', 0.325), rung('December 31, 2027', 0.585)] },
  TOPICS.find(t => t.key === 'us-shutdown'));
assert.equal(shut.kind, 'when');
assert.equal(shut.lead.name, 'March 20, 2027', 'the 0.4% rung expiring in days is not the news');
assert.match(rowWords(shut), /a 33% chance by March 20, 2027 on "Government shutdown by\.\.\.\?"/);
// the shape is read off the data too, so a ladder served under a 'who' topic still reads as a ladder
const asWho = normalise({ title: 'X by...?', slug: 'x', volume: '1600000', markets: [rung('March 20, 2027', 0.3), rung('December 31, 2027', 0.6)] }, TOPICS[0]);
assert.equal(asWho.kind, 'when', 'every live rung labelled with a date is a ladder, whatever the topic said');
// and a near-certain rung is never printed as a certainty
assert.match(rowWords(normalise({ title: 'Y', slug: 'y', volume: '1600000', markets: [rung('March 1, 2027', 0.998), rung('June 1, 2027', 0.999)] }, TOPICS[0])), /&gt;99%|>99%/);
assert.match(rowWords(normalise({ title: 'Z', slug: 'z', volume: '1600000', markets: [rung('March 1, 2027', 0.004), rung('June 1, 2027', 0.003)] }, TOPICS[0])), /<1%/);

// ── picking an event ──────────────────────────────────────────────────────────────────────────────────────────────────
const a = { slug: 'a', volume: '100', closed: 'False', markets: [mk('x', 0.5)] };
const b = { slug: 'b', volume: '9000000', closed: 'False', markets: [mk('y', 0.5)] };
const c = { slug: 'c', volume: '99000000', closed: 'True', markets: [mk('z', 0.5)] };
assert.equal(pickEvent([a, b, c]).slug, 'b', 'the busiest OPEN event with markets');
assert.equal(pickEvent([a, b], { minVolume: 50_000 }).slug, 'b');
assert.equal(pickEvent([a], { minVolume: 50_000 }).slug, 'a', 'below the floor it still returns something, marked thin downstream');
assert.equal(pickEvent([c]), null, 'a closed event is never picked');
assert.equal(pickEvent([]), null);
assert.equal(pickEvent(null), null);

// ── the words ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const w = rowWords(row);
assert.match(w, /Polymarket prices Marine Le Pen at 42% on "Next French Presidential Election"\./,
  'the question named is Polymarket\'s own title, never our label: only the market can say what its price is on');
assert.match(w, /\+3\.0 points in a week/);
assert.match(w, /\$204\.5m traded/);
assert.ok(!/euro|EUR will|expect/i.test(w), 'the words never turn a crowd price into a currency call');
assert.match(rowWords({ ...row, thin: true }), /not to be read as a market view/);
assert.match(rowWords({ ...row, lead: { ...row.lead, d1: 0, d7: 0, d30: 0 } }), /Barely moved in a month/);
assert.equal(rowWords(null), '');
assert.equal(rowWords({ lead: null }), '');
assert.equal(rowWords({ lead: null, say: 'the next German chancellor' }), 'Nothing is trading on the next German chancellor right now.',
  'an empty row says so plainly instead of showing a made-up price');

const line = boardLine([row, { ...row, key: 'x', say: 'the next UK general election', kind: 'who', lead: { ...row.lead, name: 'Reform', d7: -8.2 } }]);
assert.match(line, /Reform/, 'the biggest weekly mover leads');
assert.ok(line.indexOf('Reform') < line.indexOf('Marine Le Pen'), 'sorted by how much moved, not by size');
assert.match(line, /Prices, not forecasts\./);
assert.match(boardLine([{ ...row, lead: { ...row.lead, d7: 0.2 } }]), /has moved more than 2 points/, 'a quiet week says so');
assert.equal(boardLine([]), '');
assert.equal(boardLine([{ ...row, thin: true }]), '', 'thin rows are never spoken');

// ── the daily series ──────────────────────────────────────────────────────────────────────────────────────────────────
const D = (d, h, p) => ({ timestamp: Math.floor(Date.parse(`${d}T${h}:00:00Z`) / 1000), price: p });
const ser = dailySeries([D('2026-12-01', '00', 0.3), D('2026-12-01', '18', 0.34), D('2026-12-02', '12', 0.31), D('2026-11-30', '09', 0.28)]);
assert.deepEqual(ser, [{ date: '2026-11-30', p: 0.28 }, { date: '2026-12-01', p: 0.34 }, { date: '2026-12-02', p: 0.31 }],
  'one point per UTC day, the last of the day, ascending');
assert.deepEqual(dailySeries([{ timestamp: 'x', price: 1 }, { timestamp: 1, price: null }, null]), [], 'rubbish in, nothing out');
assert.deepEqual(dailySeries(null), []);
const mv = dailyMoves(ser);
assert.deepEqual(mv.map(x => x.date), ['2026-12-01', '2026-12-02'], 'the first day has no change to report');
assert.equal(mv[0].dp, 6, 'a move is in percentage points of probability');
assert.equal(mv[1].dp, -3);
assert.deepEqual(dailyMoves([]), []);
assert.deepEqual(dailyMoves(null), []);

// ── the route ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function fakeApp() {
  const routes = new Map();
  return { get: (p, h) => routes.set(p, h), call: async (p, query = {}) => {
    let body = null, code = 200;
    const res = { json: v => { body = v; }, status: s => { code = s; return res; } };
    await routes.get(p)({ query }, res);
    return { code, body };
  } };
}
const J = v => ({ ok: true, status: 200, json: async () => v });
let calls = [];
const fetchStub = async url => {
  calls.push(String(url));
  const u = String(url);
  if (u.includes('/events?slug=next-french-presidential-election')) return J([ev]);
  if (u.includes('/public-search')) {
    const q = decodeURIComponent(u.split('q=')[1].split('&')[0]);
    if (q.includes('french prime minister')) return J({ events: [{ ...ev, slug: 'french-pm', title: 'Next French PM', volume: '900000' }] });
    return J({ events: [] });                                  // every other topic: nothing listed
  }
  if (u.includes('/v2/prices-history')) return J({ data: [D('2026-12-01', '10', 0.4), D('2026-12-02', '10', 0.43)] });
  throw new Error(`unexpected fetch ${u}`);
};
const app = fakeApp(), puts = new Map();
const api = mountPolymarket(app, { fetchImpl: fetchStub, gapMs: 0, r2Get: async () => null, r2Put: async (k, v) => { puts.set(k, v); } });

const all = await app.call('/api/political-odds');
assert.equal(all.code, 200);
assert.equal(all.body.ok, true);
assert.equal(all.body.topics.length, TOPICS.length, 'every topic reports, found or not');
const fr = all.body.topics.find(t => t.key === 'france-president');
assert.equal(fr.found, true);
assert.equal(fr.lead.name, 'Marine Le Pen');
assert.match(fr.words, /Polymarket prices/);
assert.ok(calls.some(u => u.includes('/events?slug=next-french-presidential-election')), 'a pinned slug is tried first');
const pm = all.body.topics.find(t => t.key === 'france-pm');
assert.equal(pm.found, true, 'a topic with no slug is found by search');
assert.equal(pm.slug, 'french-pm');
const missing = all.body.topics.find(t => t.key === 'fed-chair');
assert.equal(missing.found, false, 'nothing listed is reported as not found, never invented');
assert.equal(missing.say, TOPICS.find(t => t.key === 'fed-chair').say);
assert.match(all.body.note, /CONTEXT/);
assert.match(all.body.note, /no study has been pre-registered or run/);

// the cache: a second call inside the TTL does not re-fetch
const before = calls.length;
await app.call('/api/political-odds');
assert.equal(calls.length, before, 'the board is cached');

// one topic, with history, and the R2 snapshot it writes
const one = await app.call('/api/political-odds', { topic: 'france-president', history: '1' });
assert.equal(one.body.topic.key, 'france-president');
assert.ok(one.body.history.length >= 1, 'the leaders carry a daily series');
assert.deepEqual(one.body.history[0].series, [{ date: '2026-12-01', p: 0.4 }, { date: '2026-12-02', p: 0.43 }]);
assert.equal(one.body.history[0].n, 2);
assert.ok(puts.has('political-odds/france-president.json'), 'the daily series is snapshotted for research');
assert.match(puts.get('political-odds/france-president.json').note, /CONTEXT/);

// an unknown topic is null, not an error
assert.equal((await app.call('/api/political-odds', { topic: 'nope' })).body.topic, null);

// a dead API answers 502 rather than pretending
const bad = fakeApp();
mountPolymarket(bad, { fetchImpl: async () => { throw new Error('down'); }, gapMs: 0 });
const r = await bad.call('/api/political-odds');
assert.equal(r.body.ok, true, 'one dead topic is a row with found:false, not a dead board');
assert.ok(r.body.topics.every(t => t.found === false));

console.log('polymarket: ok');
