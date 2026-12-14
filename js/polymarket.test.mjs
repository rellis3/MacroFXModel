// node js/polymarket.test.mjs
// Tests for js/polymarket.js (pure) and js/polymarketRoutes.js (the fetch half, against a stub).
// The fixtures copy Polymarket's real field shapes, including the ones served as JSON inside a string.
import assert from 'node:assert/strict';
import { TOPICS, LIQUID, STORIES, BEARS, arr, midOf, outcomeOf, normalise, pickEvent, rowWords, boardLine, dailySeries, dailyMoves,
  rungDate, rungLevel, classify, sweep, capStories, movers, biggestMove, unscheduled, scheduled, voteOf } from './polymarket.js';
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

// ── the discovered board ──────────────────────────────────────────────────────────────────────────────────────────────
// Every story must have a hand-written BEARS entry: `classify` drops an unmapped story rather than guessing what it means.
for (const st of STORIES) {
  assert.ok(BEARS[st.key], `${st.key}: a story needs a hand-written BEARS entry`);
  assert.ok(BEARS[st.key].on?.length, `${st.key}: it must name what it bears on`);
  assert.ok(BEARS[st.key].why?.length > 40, `${st.key}: why, in a person's words`);
}

// rungDate: the trap that made every bucket ladder read as a ladder of dates. V8's Date.parse accepts arbitrary strings
// on an implementation-specific path, so "Above 4.5%" came back as a valid 2001 timestamp and "0 (0 bps)" as 2000-01-01.
const NOW = Date.parse('2026-12-14T12:00:00Z');
assert.equal(rungDate('Above 4.5%', NOW), null, 'a bucket is not a date');
assert.equal(rungDate('0 (0 bps)', NOW), null, 'a rate count is not a date');
assert.equal(rungDate('yes', NOW), null);
assert.equal(rungDate('>40-50%', NOW), null);
assert.ok(Number.isFinite(Date.parse('Above 4.5%')), 'the trap is real: bare Date.parse accepts it');
assert.equal(new Date(rungDate('March 20, 2027', NOW)).toISOString().slice(0, 10), '2027-03-20');
assert.equal(new Date(rungDate('2027-04-19', NOW)).toISOString().slice(0, 10), '2027-04-19');
// a year-less label resolves to the year that puts it nearest today, not to 2001
assert.equal(new Date(rungDate('December 31', NOW)).toISOString().slice(0, 10), '2026-12-31');
assert.equal(new Date(rungDate('January 31', NOW)).toISOString().slice(0, 10), '2027-01-31');

const pev = (over = {}) => ({ slug: 'e1', title: 'A thing', volume: '5000000', liquidity: '100000', closed: false,
  tags: [{ label: 'Geopolitics' }], markets: [], ...over });
const pmk = (name, p, vol = 500_000, over = {}) => ({ groupItemTitle: name, closed: false, bestBid: String(p - 0.005), bestAsk: String(p + 0.005),
  volumeNum: String(vol), clobTokenIds: `["tok-${name}"]`, ...over });

// classification: noise out by rule, a mapped story in with what a person said it bears on
assert.equal(classify(pev({ title: 'Pro Football: 2027 Champion', tags: [{ label: 'NFL' }] })), null, 'sport is dropped');
assert.equal(classify(pev({ title: 'What price will Bitcoin hit in 2026?', tags: [{ label: 'Crypto' }] })), null, 'a price milestone is not an event risk');
assert.equal(classify(pev({ title: 'Next Governing Mayor of Berlin?', tags: [{ label: 'Germany' }] })), null, 'a city mayor does not bear on a currency');
assert.equal(classify(pev({ title: 'Who wins Love Island?', tags: [{ label: 'Politics' }] })), null, 'no story matched is dropped, not guessed');
const cf = classify(pev({ title: 'Next French Presidential Election', tags: [{ label: 'France' }] }));
assert.equal(cf.story, 'france');
assert.deepEqual(cf.on, ['EUR']);
// "French" must match: `fran[cç]` alone never does, and that silently dropped the deepest political book on the board
assert.equal(classify(pev({ title: 'Will the French government fall?', tags: [] })).story, 'france');
assert.equal(classify(pev({ title: 'Fed decision in January?', tags: [{ label: 'Fed' }] })).held, 'cb-pricing', 'a story our own futures hold is marked');
assert.equal(classify(pev({ title: 'Will China invade Taiwan?', tags: [] })).held, null);
// the narrower story wins: a shipping lane is a supply question even with Iran in the title
assert.equal(classify(pev({ title: 'Strait of Hormuz traffic returns to normal?', tags: [{ label: 'Iran' }] })).story, 'hormuz');

// sweep: the volume floor, and one row per story however many events that story has
const many = [
  pev({ slug: 'ir1', title: 'Will the US invade Iran?', volume: '80000000', markets: [pmk('yes', 0.02)] }),
  pev({ slug: 'ir2', title: 'Iran leader end of 2026?', volume: '40000000', markets: [pmk('Khamenei', 0.7)] }),
  pev({ slug: 'ir3', title: 'Iran regime falls?', volume: '30000000', markets: [pmk('yes', 0.05)] }),
  pev({ slug: 'fr1', title: 'Next French Presidential Election', volume: '20000000', markets: [pmk('Le Pen', 0.42)] }),
  pev({ slug: 'sm1', title: 'Iran nuclear deal?', volume: '1000', markets: [pmk('yes', 0.3)] }),
  pev({ slug: 'sp1', title: 'EPL: 2027 Champion', volume: '90000000', tags: [{ label: 'Soccer' }], markets: [pmk('Arsenal', 0.4)] }),
];
const swept = sweep(many, { cap: 1, now: NOW });
assert.deepEqual(swept.map(r => r.slug), ['ir1', 'fr1'], 'one Iran row at cap 1, the deepest; sport and the $1k event out');
assert.equal(sweep(many, { cap: 2, now: NOW }).filter(r => r.story === 'iran').length, 2, 'cap 2 keeps two');
assert.equal(sweep(many, { cap: 1, floor: 50_000_000, now: NOW }).length, 1, 'the floor cuts the board');
assert.deepEqual(swept[0].on, ['OIL', 'GOLD'], 'the row carries what a person said it bears on');
// capStories is the same rule applied after a page-by-page sweep, so a big board never has to be held whole
assert.deepEqual(capStories(sweep(many, { cap: Infinity, now: NOW }), 1).map(r => r.slug), ['ir1', 'fr1']);

// ── ladders ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// A ladder expires rung by rung, so one live date rung is still a deadline question, not a field of candidates.
const oneRung = normalise(pev({ title: 'NATO x Russia military clash by...?', markets: [pmk('December 31', 0.03, 4_000_000)] }), null, { now: NOW });
assert.equal(oneRung.kind, 'when', 'a lone date rung is still a ladder');
assert.match(rowWords(oneRung), /a 3% chance by December 31/);

// the lead is the DEEPEST rung still in doubt — not the nearest, which on a "continues through" ladder expires at ~100%
const through = normalise(pev({ title: 'Israel x Iran ceasefire continues through...?', markets: [
  pmk('December 15', 0.996, 2_700_000), pmk('December 18', 0.985, 167_000), pmk('December 31', 0.905, 5_300_000)] }), null, { now: NOW });
assert.equal(through.lead.name, 'December 31');
assert.equal(through.kind, 'when');
// and the rungs are shown as a timeline, so they read as a schedule rather than a price ranking
assert.deepEqual(through.outcomes.map(o => o.name), ['December 15', 'December 18', 'December 31']);

// when nothing is in doubt, the deepest rung is still the honest answer (and its move is the news)
const settled = normalise(pev({ title: 'Government shutdown by...?', markets: [
  pmk('December 31', 0.004, 466_000, { oneWeekPriceChange: '-0.246' }), pmk('December 31, 2027', 0.585, 16_000), pmk('March 20, 2027', 0.325, 9_000)] }), null, { now: NOW });
assert.equal(settled.lead.name, 'December 31', 'a $16k rung never leads a ladder over a $466k one');
assert.match(rowWords(settled), /<1% chance by December 31/);

// A BUCKET LADDER IS ITS OWN SHAPE: not a date ladder, and not a field of candidates either. Read as a field it is ranked
// by price, and on 2026-12-14 that put "Above 10%" (the dearest of five rungs the year had already killed, at 1.4%) at the
// head of the inflation row, which reads as the crowd's expectation and is its exact opposite.
const buckets = normalise(pev({ title: 'How high will inflation get in 2026?', markets: [
  pmk('Above 4.5%', 0.01, 381_000), pmk('Above 5%', 0.005, 412_000), pmk('Above 10%', 0.014, 61_000)] }), null, { now: NOW });
assert.equal(buckets.kind, 'level', 'buckets are neither dates nor candidates');
assert.deepEqual(buckets.outcomes.map(o => o.name), ['Above 4.5%', 'Above 5%', 'Above 10%'], 'shown on their own scale, not by price');
assert.equal(buckets.spent, true, 'no rung left in doubt: the calendar has answered it');
assert.equal(rungLevel('Above 4.5%'), 4.5);
assert.equal(rungLevel('\u2191$5,000'), 5000);
assert.equal(rungLevel('\u2193 $3,000'), 3000);
assert.equal(rungLevel('2 (50 bps)'), 2);
assert.equal(rungLevel('December 31'), null, 'a date stays with the date ladder');
assert.equal(rungLevel('Marine Le Pen'), null);
assert.equal(rungLevel('yes'), null);

// SETTLED: the answer is known and the market is waiting out the clock. Three of the 31 live rows were in this state.
const done = normalise(pev({ title: 'How many Fed rate cuts in 2026?', markets: [
  pmk('0 (0 bps)', 0.995, 10_267_000), pmk('1 (25 bps)', 0.001, 4_351_000)] }), null, { now: NOW });
assert.equal(done.settled, true);
// but SETTLED is read off the rung that LEADS, not the dearest outcome: a date ladder always carries near rungs at ~100%
// while the rung the row is about sits in doubt, so the other reading retires every live ladder on the board
assert.equal(through.lead.p, 0.905);
assert.equal(through.settled, false, 'a ladder is not settled because its expiring near rung is at 99.6%');
// and the discovered board drops both states, so a slot is never spent saying nothing
const gated = sweep([
  pev({ slug: 'cuts', title: 'How many Fed rate cuts in 2026?', volume: '57600000', tags: [{ label: 'Fed Rates' }],
    markets: [pmk('0 (0 bps)', 0.995, 10_267_000), pmk('1 (25 bps)', 0.001, 4_351_000)] }),
  pev({ slug: 'gold', title: 'What will Gold (GC) hit by end of December?', volume: '3600000', tags: [{ label: 'Gold' }],
    markets: [pmk('\u2193 $3,000', 0.01, 230_000), pmk('\u2191 $5,000', 0.007, 582_000)] }),
], { now: NOW });
assert.deepEqual(gated.map(r => r.key), [], 'a settled row and a spent level ladder both come off the board');
// a near-zero DATE rung is not spent: that a tail is cheap, and moved, is the news
assert.equal(settled.spent, undefined === settled.spent ? settled.spent : false);
assert.ok(!settled.spent, 'a date ladder with a cheap tail stays: the move is the information');

// ELECTIONS: the dated half. Our own calendar has no French vote in twenty years, so the board supplies the date.
const frEl = normalise(pev({ title: 'Next French Presidential Election', endDate: '2027-04-19T03:59:00Z', markets: [
  pmk('Marine Le Pen', 0.424, 7_912_000, { oneWeekPriceChange: '0.051' }), pmk('David Lisnard', 0.357, 12_124_000),
  pmk('Jean-Luc M\u00e9lenchon', 0.105, 5_491_000)] }), null, { now: NOW });
assert.equal(frEl.kind, 'who', 'a field of candidates is still a field');
const vo = voteOf(frEl, NOW);
assert.equal(vo.by, '2027-04-19');
assert.ok(vo.days > 100 && vo.days < 200, `days to resolution: ${vo.days}`);   // 2026-12-14 -> 2027-04-19 is 126 days, about 88 sessions: four times the catalysts window
assert.match(vo.note, /not the date of the vote/, 'the resolution date is never called the vote date');
assert.equal(voteOf({ title: 'Will the U.S. invade Iran before 2027?', endDate: '2027-01-01T00:00:00Z' }, NOW), null,
  'a standing risk is not a vote, however dated');
assert.equal(voteOf({ title: 'Next French Presidential Election', endDate: null }, NOW), null, 'no sourced date, no claim');
// and a date ladder on the RISK of an election is not an election: read as a vote its field came out as "December 31, 2026 4%"
assert.equal(voteOf({ title: 'UK election called by...?', endDate: '2027-07-01T00:00:00Z', kind: 'when' }, NOW), null,
  'a snap-election risk is undated risk, not a dated vote');
const sch = scheduled([{ ...frEl, key: 'fr', story: 'france', storySay: 'France', on: ['EUR'], why: 'w',
  vote: vo, thin: false }], { now: NOW });
assert.equal(sch.nVotes, 1);
assert.match(sch.line, /Dated political risk, beyond the release window/);
assert.match(sch.line, /Le Pen 42%/);
assert.match(sch.line, /bears on EUR/);
assert.match(sch.line, /nothing here says what a given winner would do/, 'the field is never turned into a market view');
// and a vote past the horizon is not carried
assert.equal(scheduled([{ ...frEl, key: 'fr', vote: { by: '2031-01-01', days: 1480 }, thin: false, on: [] }], { now: NOW }).nVotes, 0);

// ── movers: the change, not the level ─────────────────────────────────────────────────────────────────────────────────
assert.deepEqual(biggestMove({ d1: 4, d7: 27 }), { v: 27, over: 'week' }, 'a week counts at half weight');
assert.deepEqual(biggestMove({ d1: 5, d7: -1 }), { v: 5, over: 'day' });
assert.deepEqual(biggestMove({ d1: null, d7: null }), { v: 0, over: null });
// a row never claims a week's re-pricing while quoting a day's number
const mvRows = sweep([
  pev({ slug: 'fed', title: 'Fed decision in January?', volume: '16000000', tags: [{ label: 'Fed' }],
    markets: [pmk('25 bps increase', 0.805, 4_200_000, { oneDayPriceChange: '0.04', oneWeekPriceChange: '0.27' })] }),
  pev({ slug: 'alu', title: 'Canadian aluminum duty rate?', volume: '565000', tags: [{ label: 'Tariffs' }],
    markets: [pmk('>40-50%', 0.56, 20_000, { oneDayPriceChange: '0.04' })] }),
  pev({ slug: 'irn', title: 'Iran ceasefire continues through...?', volume: '69000000',
    markets: [pmk('December 31', 0.905, 5_300_000, { oneWeekPriceChange: '0.08' })] }),
], { cap: 2, now: NOW });
const moved = movers(mvRows);
assert.deepEqual(moved.map(r => r.key), ['fed', 'irn'], 'a 4-point day on a $20k rung is two traders, not the crowd');
assert.deepEqual(moved[0].move, { v: 27, over: 'week' });

// ── the unscheduled block the core reads ──────────────────────────────────────────────────────────────────────────────
const un = unscheduled(mvRows);
assert.ok(un.line.includes('Iran'), 'the headline is risk we have no other feed for');
assert.ok(!un.line.includes('The Fed'), 'the Fed is held better by our own futures strip, so it is not news here');
assert.match(un.crossCheck, /cb-pricing/, 'it is said separately, as a cross-check');
assert.match(un.line, /untested as a predictor/, 'the claim is never upgraded');
assert.ok(un.byMarket.OIL.moved.length >= 1, 'grouped by what each story bears on');
assert.ok(un.byMarket.USD.moved.some(x => x.held === 'cb-pricing'), 'a held row is still carried and still grouped, and still marked as held');
assert.equal(unscheduled([]).line, '');
assert.match(unscheduled([{ lead: { p: 0.4, d1: 0, d7: 0, volume: 9e6 }, on: ['EUR'], storySay: 'France', key: 'f' }]).line,
  /has moved more than 5 points this week/, 'a quiet board says so rather than reaching for a mover');

// ── two speeds: discovery pages the board once a day, the refresh re-prices only the watch list ────────────────────────
// A 100-event page of the real board is about 8.6 MB, so this split is the difference between a few hundred KB every half
// hour and tens of megabytes. The test holds the shape of that split, not just the output.
{
  const page = (n, vol) => Array.from({ length: n }, (_, i) => pev({ slug: `d${vol}-${i}`, title: `Iran question ${vol}-${i}`,
    volume: String(vol), markets: [pmk('yes', 0.2, 600_000)] }));
  const urls = [], store = new Map();
  const fetchImpl = async url => {
    urls.push(url);
    const body = (() => {
      const off = Number(/offset=(\d+)/.exec(url)?.[1] ?? -1);
      if (off === 0) return page(100, 9_000_000);
      if (off === 100) return page(100, 3_000_000);
      if (off === 200) return page(100, 10_000);                 // this page ends under the floor: paging must stop here
      if (off > 200) throw new Error('paged past the floor');
      if (/slug=/.test(url)) return [...new URLSearchParams(url.split('?')[1]).getAll('slug')]
        .map(sl => pev({ slug: sl, title: 'Iran question', volume: '9000000', markets: [pmk('yes', 0.2, 600_000)] }));
      return [];
    })();
    return { ok: true, status: 200, json: async () => body };
  };
  const app = fakeApp();
  const api = mountPolymarket(app, { fetchImpl, gapMs: 0, topics: [], cap: 2, floor: 250_000,
    r2Get: async k => store.get(k) ?? null, r2Put: async (k, v) => { store.set(k, v); } });
  const v = await api.build();
  assert.equal(v.discovery.pages, 3, 'paging stops at the page that ends below the floor');
  assert.equal(v.discovery.scanned, 300);
  assert.equal(v.board.length, 2, 'cap 2 per story, from 300 events of one story');
  assert.ok(store.has('political-odds/_watchlist.json'), 'the watch list is persisted so a deploy does not re-sweep');
  // the refresh asks for the kept slugs by name, never the board again
  const sweepCalls = urls.filter(u => /offset=/.test(u)).length;
  assert.equal(sweepCalls, 3);
  assert.ok(urls.some(u => /\/events\?slug=/.test(u)), 'the refresh is by slug');

  // a restart inside the day reads the stored list instead of paging the board again
  const app2 = fakeApp(); const urls2 = [];
  const api2 = mountPolymarket(app2, { fetchImpl: async u => { urls2.push(u); return fetchImpl(u); }, gapMs: 0, topics: [], floor: 250_000,
    r2Get: async k => store.get(k) ?? null, r2Put: async () => {} });
  const v2 = await api2.build();
  assert.equal(urls2.filter(u => /offset=/.test(u)).length, 0, 'no re-sweep after a restart');
  assert.equal(v2.board.length, 2, 'and the board is still priced');
}

// the history archive asks for the LEAD first: a ladder's `outcomes` are date-ordered, and the near rungs expire at ~100%
{
  const store = new Map(), asked = [];
  const body = [pev({ slug: 'cf', title: 'Israel x Iran ceasefire continues through...?', volume: '69000000', markets: [
    pmk('December 15', 0.996, 2_700_000), pmk('December 31', 0.905, 5_300_000)] })];
  const api = mountPolymarket(fakeApp(), { gapMs: 0, topics: [], floor: 1000,
    r2Get: async k => store.get(k) ?? null, r2Put: async (k, v) => { store.set(k, v); },
    fetchImpl: async url => {
      if (/prices-history/.test(url)) { asked.push(decodeURIComponent(/tokenId=([^&]+)/.exec(url)[1])); return { ok: true, status: 200, json: async () => ({ data: [{ timestamp: 1764547200, price: 0.9 }] }) }; }
      return { ok: true, status: 200, json: async () => (/offset=/.test(url) ? body : /slug=/.test(url) ? body : []) };
    } });
  const v = await api.build();
  assert.equal(v.board[0].lead.name, 'December 31');
  await api.historyFor(v.board[0], { max: 1 });
  assert.deepEqual(asked, ['tok-December 31'], 'the rung the row is about is the series a study gets');
  assert.ok(store.has('political-odds/cf.json'), 'and it is snapshotted for research');
}

console.log('polymarket: ok');
