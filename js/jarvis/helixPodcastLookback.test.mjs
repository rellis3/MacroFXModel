// js/jarvis/helixPodcastLookback.test.mjs: the weekly podcast's "Last week we said…" look-back: forward items from the fact pack, every check kind (held / did not hold /
// not yet / could not check), the segment's words, the running record, the prior-episode loader and the upload's published mark. Run: node --test js/jarvis/helixPodcastLookback.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './helixPodcastLookback.js';
import { buildFactPack, templateDialogue, factGate, lint, CHAPTERS, PLAN, parseDialogue } from './helixPodcastCore.js';
import { loadPrior } from './helixPodcast.js';
import { markForwardPublished } from './helixBroadcast.js';
import { SEED_FORWARD } from './helixPodcastSeed.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const { held, missed, notYet, noData } = L.OUTCOME;
const SAT = Date.parse('2026-11-28T16:07:07Z'), SUN = Date.parse('2026-11-29T18:00:00Z'), NEXT_SUN = Date.parse('2026-12-06T18:00:00Z');
const NFP_MS = Date.parse('2026-12-04T13:30:00Z');

// Episode 1's own fact sentences (the template build of 28 Nov, verbatim), with no `data`: the legacy reader
const EP1 = { kind: 'weekly', date: '2026-11-28', builtAt: '2026-11-28T16:07:07.061Z', concept: { pattern: { code: 'W', name: 'Crowded and exposed' } }, facts: [
  { id: 'chain', seg: 'story', say: 'The clearest chain on the desk over the week: the US ten-year yield down 22 basis points, then the US real yield down 15 basis points, then the Nasdaq down 4.3 percent.' },
  { id: 'link', seg: 'story', say: 'That link is broken: the US ten-year yield moved, but the US real yield went the other way from the textbook, so the market is not passing it on the usual way.' },
  { id: 'm12-EUR', seg: 'priced', say: "Over the next twelve months, euro area rate futures price about 52 basis points of hikes from today's policy rate of 2.5 percent." },
  { id: 'path-EUR', seg: 'priced', say: "For the ECB's meeting on Thursday 17 December, futures price about 22 basis points of hiking, and put the chance of a move at roughly 88 percent." },
  { id: 'm12-USD', seg: 'priced', say: "Over the next twelve months, US rate futures price about 70 basis points of hikes from today's policy rate of 3.88 percent." },
  { id: 'fed-window', seg: 'priced', say: "Options on US short-rate futures put about 97 percent on the Fed's rate being higher by Wednesday 16 December, and about 1.4 percent on lower, from a current range of 375 basis points to 400 basis points." },
  { id: 'crowd', seg: 'priced', say: 'In the latest CFTC report, for the week to Tuesday 17 November, speculators are crowded in euro-dollar, positioned for it to go lower; dollar-Swiss franc, positioned for it to go higher. That says who would have to act if they were wrong, not which way price goes.' },
  { id: 'up-0', seg: 'upcoming', asOf: '2026-12-04T13:30:00.000Z', say: 'Friday 4 December at 13:30 London time: US Average Hourly Earnings, forecast 0.3%, last time 0.4%; Average Hourly Earnings (YoY), last time 3.1%; Nonfarm Payrolls, forecast 90K, last time 165K.' },
  { id: 'up-1', seg: 'upcoming', asOf: '2026-12-04T13:30:00.000Z', say: 'Friday 4 December at 13:30 London time: Canadian Employment Change, last time -4.7K; Unemployment Rate, last time 6.7%.' },
  { id: 'concept-pattern', seg: 'concept', say: 'There is a way traders think about this, which the hosts of The Macro Trading Floor call "Crowded and exposed": a shock hurts most where positions are crowded.' },
] };

test('1. Episode 1: forward items from its template sentences (no data on its facts), each kind with the fields the checks need', () => {
  const it = L.forwardItems(EP1), by = k => it.filter(x => x.kind === k);
  assert.deepEqual(by('release_priced').map(x => [x.event, x.forecast, x.country, x.ms]), [['Average Hourly Earnings', '0.3%', 'US', NFP_MS], ['Nonfarm Payrolls', '90K', 'US', NFP_MS]], 'only rows with a forecast; the Canadian rows had none');
  assert.deepEqual(by('cb_meeting').map(x => [x.ccy, x.date, x.pricedBp, x.probMove, x.probHike, x.policy]), [['EUR', '2026-12-17', 22, 0.88, null, 2.5], ['USD', '2026-12-16', null, null, 97, 3.88]]);
  assert.deepEqual(by('chain_watch').map(x => [x.link, x.state, x.window, x.due]), [['us10y-real', 'broken', 5, '2026-12-04']]);
  assert.deepEqual(by('pattern_watch')[0].markets, [{ key: 'EURUSD', crowd: -1 }, { key: 'USDCHF', crowd: 1 }]);
  assert.equal(by('pattern_watch')[0].label, 'untested');
  assert.equal(new Set(it.map(x => x.id)).size, it.length, 'ids are unique');
  // the bundled seed is exactly this reading of the real script.json
  assert.equal(SEED_FORWARD[0].episodeId, '2026-11-28-podcast-weekly'); assert.equal(SEED_FORWARD[0].published, true);
  assert.deepEqual(SEED_FORWARD[0].items.filter(x => x.kind === 'release_priced').map(x => x.event), ['Average Hourly Earnings', 'Nonfarm Payrolls']);
});

// ── a fact pack built the new way: facts carry `data` ──
const isoD = ms => new Date(ms).toISOString().slice(0, 10);
/** Daily bars from `from` for `n` weekdays: open 100, a range of `hl` percent, closing `oc` percent up; `over` replaces weeks by Monday date. */
function bars(from, weeks, { hl = 2, oc = 0.2, over = {} } = {}) {
  const out = []; let t = Date.parse(`${from}T12:00:00Z`);
  for (let w = 0; w < weeks; w++) {
    const mon = isoD(t), o = over[mon] ?? {};
    for (let d = 0; d < 5; d++) { const day = isoD(t + d * 864e5), h = (o.hl ?? hl) / 2, last = d === 4; out.push({ datetime: day, open: '100', high: String(100 + h), low: String(100 - h), close: String(last ? 100 + (o.oc ?? oc) : 100) }); }
    t += 7 * 864e5;
  }
  return out.reverse();       // /api/ohlc is newest first
}
const BARS = bars('2026-06-15', 25);         // Mondays 15 Jun .. 30 Nov: 25 ordinary weeks with a 2 percent range
const RAW = {
  events: [{ country: 'US', event: 'Nonfarm Payrolls', impact: 'High', time: '2026-12-04 13:30:00', ms: NFP_MS, estimate: '90K', prev: '165K' }],
  rr: { ok: true, recent: [1, 2, 3].map(k => ({ family: 'NFP', country: 'US', event: 'Nonfarm Payrolls', ms: NFP_MS - k * 30 * 864e5, markets: [{ label: 'EUR/USD', unit: '%', m30: 0.2 + k * 0.01 }] })) },
  core: { ok: true, asOf: '2026-11-28T06:30:00Z', data: { banks: { EUR: { status: 'priced', policy: 2.5, source: { label: 'ST3', asOf: '2026-11-28T06:30:00Z' }, meetings: [{ date: '2026-12-17', stepBp: 22, cumBp: 22, prob: 0.88 }] } } } },   // /api/core/cb-pricing
  cot: { reportDate: '2026-11-17', instruments: { EURUSD: { crowd: -1 } } },
  'ohlc:gold': { values: bars('2026-06-01', 26, { hl: 4 }) }, 'ohlc:eurusd': { values: BARS },
};
const TR = { win: 1, stories: { byWin: { 5: { steps: [{ key: 'us10y', label: 'US 10Y', text: '-22bp' }, { key: 'real', label: 'US real', text: '-15bp' }], broken: true, weakest: 'broken', q: [], storyId: 'us10y-real' } } }, idea: null };
const NEWPACK = () => {
  const ranges = L.weeklyRanges(RAW, SAT);
  return buildFactPack({ kind: 'weekly', nowMs: SAT, raw: RAW, tr: TR, evidence: DESK_EVIDENCE, weekRanges: ranges });
};

test('2. a new pack: forward items read from fact data only, the usual weekly range in the pack (point-in-time), the pattern labelled untested', () => {
  const ranges = L.weeklyRanges(RAW, SAT);
  assert.deepEqual(ranges.map(x => [x.key, x.typicalRangePct, x.from, x.to]), [['gold', 4, '2026-11-30', '2026-12-04'], ['eurusd', 2, '2026-11-30', '2026-12-04']]);
  assert.ok(ranges.every(x => x.weeks >= 12));
  const p = NEWPACK(), it = L.forwardItems(p);
  assert.match(p.facts.find(f => f.id === 'week-ranges').say, /about 4 percent for gold, and 2 percent for euro-dollar\. That is a description of past weeks, a base rate, not a prediction\.$/);
  const kinds = new Set(it.map(x => x.kind));
  for (const k of ['release_priced', 'release_reaction_base', 'cb_meeting', 'weekly_range', 'chain_watch', 'pattern_watch']) assert.ok(kinds.has(k), k);
  assert.deepEqual(it.find(x => x.kind === 'release_reaction_base'), { id: `rr:NFP|eurusd|${NFP_MS}`, kind: 'release_reaction_base', family: 'NFP', country: 'US', ms: NFP_MS, market: 'EUR/USD', unit: '%', usualMovePct: 0.22, n: 3 });
  assert.equal(it.find(x => x.kind === 'pattern_watch').label, 'untested');
  // the model's prose is never read: changing a fact's sentence leaves the items alone
  const p2 = { ...p, facts: p.facts.map(f => ({ ...f, say: 'Something else entirely.' })) };
  assert.deepEqual(L.forwardItems(p2), it);
});

const CTX = (nowMs, extra = {}) => ({ nowMs, reactions: [], events: [], printed: [], bars: {}, links: {}, history: {}, cb: null, fed: null, ...extra });
const NFP = { id: 'rp:US|nfp', kind: 'release_priced', event: 'Nonfarm Payrolls', country: 'US', ccy: 'USD', ms: NFP_MS, forecast: '90K' };

test('3. release_priced: in line held, a beat did not hold, before the print not yet, no actual could not check', () => {
  assert.equal(L.checkItems([NFP], CTX(SUN))[0].outcome, notYet);
  const ev = a => CTX(NEXT_SUN, { events: [{ country: 'US', event: 'Nonfarm Payrolls', ms: NFP_MS, actual: a }] });
  const h = L.checkItems([NFP], ev('90K'))[0], m = L.checkItems([NFP], ev('150K'))[0];
  assert.equal(h.outcome, held); assert.match(h.say, /came in at 90 thousand, in line: the consensus held/);
  assert.equal(m.outcome, missed); assert.match(m.say, /came in at 150 thousand, above the consensus: the consensus did not hold/);
  assert.equal(L.checkItems([NFP], CTX(NEXT_SUN))[0].outcome, noData);
  // the surprise store is read when the calendar has moved on
  const hist = L.checkItems([NFP], CTX(NEXT_SUN, { history: { 'US|Nonfarm Payrolls': [{ ms: NFP_MS, actual: 60 }] } }))[0];
  assert.equal(hist.outcome, missed); assert.match(hist.say, /below the consensus/);
  assert.deepEqual(L.historyWanted([NFP], NEXT_SUN), [{ country: 'US', event: 'Nonfarm Payrolls' }]); assert.deepEqual(L.historyWanted([NFP], SUN), []);
});

test('4. release_reaction_base: the half hour against the usual move (half to double is "about usual")', () => {
  const it = { id: 'rr:x', kind: 'release_reaction_base', family: 'NFP', ms: NFP_MS, market: 'EUR/USD', unit: '%', usualMovePct: 0.2 };
  const rx = m30 => CTX(NEXT_SUN, { reactions: [{ family: 'NFP', ms: NFP_MS, markets: [{ label: 'EUR/USD', m30, m240: -0.4 }] }] });
  assert.equal(L.checkItems([it], CTX(SUN))[0].outcome, notYet);
  const h = L.checkItems([it], rx(-0.25))[0]; assert.equal(h.outcome, held); assert.match(h.say, /moved 0\.25 percent, about the usual size: the base rate held\. Four hours after, it was down 0\.4 percent/);
  const m = L.checkItems([it], rx(0.6))[0]; assert.equal(m.outcome, missed); assert.match(m.say, /well over the usual: the base rate did not hold/);
  assert.equal(L.checkItems([it], rx(0.05))[0].outcome, missed);
  assert.equal(L.checkItems([it], CTX(NEXT_SUN))[0].outcome, noData);
});

test('5. cb_meeting: before the meeting the pricing then and now; after it the decision against what was priced; a stale feed is not scored', () => {
  const it = { id: 'cb:EUR|2026-12-17', kind: 'cb_meeting', ccy: 'EUR', date: '2026-12-17', pricedBp: 22, probMove: 0.88, policy: 2.5 };
  const before = L.checkItems([it], CTX(SUN, { cb: { banks: { EUR: { path: { meetings: [{ date: '2026-12-17', stepBp: 22, direction: 'hike' }] } } } } }))[0];
  assert.equal(before.outcome, notYet); assert.match(before.say, /has not happened yet; futures still price about 22 basis points of hiking/);
  const moved = L.checkItems([it], CTX(SUN, { cb: { banks: { EUR: { path: { meetings: [{ date: '2026-12-17', stepBp: 12, direction: 'hike' }] } } } } }))[0];
  assert.match(moved.say, /futures now price about 12 basis points/);
  const after = Date.parse('2026-12-20T18:00:00Z');
  const hike = L.checkItems([it], CTX(after, { cb: { asOf: '2026-12-19T06:00:00Z', banks: { EUR: { policy: 2.75 } } } }))[0];
  assert.equal(hike.outcome, held); assert.match(hike.say, /the ECB raised by 25 basis points, to 2\.75 percent: the pricing held/);
  const hold = L.checkItems([it], CTX(after, { cb: { asOf: '2026-12-19T06:00:00Z', banks: { EUR: { policy: 2.5 } } } }))[0];
  assert.equal(hold.outcome, missed); assert.match(hold.say, /left its rate at 2\.5 percent: the pricing did not hold/);
  assert.equal(L.checkItems([it], CTX(after, { cb: { asOf: '2026-12-16T06:00:00Z', banks: { EUR: { policy: 2.5 } } } }))[0].outcome, noData, 'a feed from before the meeting is not the decision');
  // the calendar's own decision row wins when it has one
  const cal = L.checkItems([it], CTX(after, { events: [{ country: 'EU', event: 'Main Refinancing Rate', ms: Date.parse('2026-12-17T13:15:00Z'), actual: '2.75%', prev: '2.50%' }] }))[0];
  assert.equal(cal.outcome, held);
  // the Fed from the options window
  const fed = { id: 'cb:USD|2026-12-16', kind: 'cb_meeting', ccy: 'USD', date: '2026-12-16', probHike: 97, probCut: 1.4, policy: 3.88 };
  assert.match(L.checkItems([fed], CTX(SUN, { fed: { windows: [{ ref: '2026-12-16', hike: 97 }] } }))[0].say, /options still put about 97 percent on a higher rate/);
  assert.equal(L.checkItems([fed], CTX(after, { cb: { asOf: '2026-12-18T00:00:00Z', banks: { USD: { policy: 3.88 } } } }))[0].outcome, missed);
});

test('6. weekly_range: the realised Mon-Fri range against the usual one, only once the week has closed', () => {
  const it = { id: 'wr:eurusd|2026-11-30', kind: 'weekly_range', market: 'eurusd', say: 'euro-dollar', from: '2026-11-30', to: '2026-12-04', typicalRangePct: 2 };
  const wide = bars('2026-06-15', 25, { over: { '2026-11-30': { hl: 5 } } });
  assert.equal(L.checkItems([it], CTX(Date.parse('2026-12-04T20:00:00Z'), { bars: { eurusd: wide } }))[0].outcome, notYet, 'Friday before the 22:00 close');
  const h = L.checkItems([it], CTX(NEXT_SUN, { bars: { eurusd: BARS } }))[0]; assert.equal(h.outcome, held); assert.match(h.say, /This week it was 2 percent, about the usual size: that held/);
  const m = L.checkItems([it], CTX(NEXT_SUN, { bars: { eurusd: wide } }))[0]; assert.equal(m.outcome, missed); assert.match(m.say, /5 percent, much wider than usual: that did not hold/);
  assert.equal(L.checkItems([it], CTX(NEXT_SUN))[0].outcome, noData);
});

test('7. chain_watch and pattern_watch: the link at the week end; the pattern as one anecdote', () => {
  const it = { id: 'cw', kind: 'chain_watch', link: 'us10y-real', from: 'us10y', to: 'real', state: 'broken', window: 5, due: '2026-12-04' };
  const at = v => CTX(NEXT_SUN, { links: { 5: [{ id: 'us10y-real', verdict: v }] } });
  assert.equal(L.checkItems([it], CTX(SUN))[0].outcome, notYet);
  assert.equal(L.checkItems([it], at('broken'))[0].outcome, held);
  const rep = L.checkItems([it], at('holding'))[0]; assert.equal(rep.outcome, missed); assert.match(rep.say, /By the week's end it had repaired, the two moving the textbook way again: that picture did not hold\./);
  assert.match(L.checkItems([it], at('quiet'))[0].say, /gone quiet/);
  assert.equal(L.checkItems([it], CTX(NEXT_SUN, { links: { 5: [] } }))[0].outcome, noData);
  const pw = { id: 'pw', kind: 'pattern_watch', patternId: 'W', name: 'Crowded and exposed', label: 'untested', due: '2026-12-04', markets: [{ key: 'EURUSD', crowd: -1 }] };
  const up = bars('2026-06-15', 25, { over: { '2026-11-30': { oc: 1.5, hl: 3 } } });
  const shown = L.checkItems([pw], CTX(NEXT_SUN, { bars: { eurusd: up } }))[0];
  assert.equal(shown.outcome, held); assert.match(shown.say, /^One anecdote, not a test: .*untested on this desk\. euro-dollar, crowded for it to go lower, moved up 1\.5 percent on the week\. .*showed up this once\. One week proves nothing either way\.$/);
  assert.equal(L.checkItems([pw], CTX(NEXT_SUN, { bars: { eurusd: BARS } }))[0].outcome, missed, 'an ordinary week: the picture did not show up');
  assert.equal(L.checkItems([pw], CTX(SUN))[0].outcome, notYet);
  assert.equal(L.checkItems([{ ...pw, patternId: 'M', markets: [] }], CTX(NEXT_SUN))[0].outcome, noData, 'no mechanical check for other patterns');
  assert.equal(L.checkItems([pw], CTX(NEXT_SUN))[0].outcome, noData);
});

const RESULTS = [
  { id: 'pw', kind: 'pattern_watch', outcome: held, say: 'One anecdote, not a test: the pattern showed up this once. One week proves nothing either way.' },
  { id: 'cb:EUR', kind: 'cb_meeting', outcome: notYet, say: 'We said futures priced about 22 basis points of hiking for the ECB. The meeting has not happened yet.' },
  { id: 'cb:GBP', kind: 'cb_meeting', outcome: notYet, say: 'We said futures priced about 24 basis points of hiking for the Bank of England. The meeting has not happened yet.' },
  { id: 'cb:JPY', kind: 'cb_meeting', outcome: notYet, say: 'We said futures priced about 17 basis points of hiking for the Bank of Japan. The meeting has not happened yet.' },
  { id: 'rp:nfp', kind: 'release_priced', outcome: missed, say: 'We said US Nonfarm Payrolls had a consensus of 90 thousand. It came in at 150 thousand, above the consensus: the consensus did not hold.' },
  { id: 'wr:gold', kind: 'weekly_range', outcome: held, say: 'We said gold has been about 4 percent. This week it was 4.2 percent, about the usual size: that held.' },
  { id: 'cw', kind: 'chain_watch', outcome: noData, say: 'We said the link was broken. The desk could not judge that link at the week end, so it is not scored.' },
];

test('8. the segment: scored items in full (misses beside hits), pending ones in ONE sentence naming at most two; the intro counts honestly', () => {
  const items = [{ id: 'rp:nfp', kind: 'release_priced', event: 'Nonfarm Payrolls', ms: NFP_MS }, { id: 'cb:EUR', kind: 'cb_meeting', ccy: 'EUR', date: '2026-12-17' },
    { id: 'cb:GBP', kind: 'cb_meeting', ccy: 'GBP', date: '2026-12-17' }, { id: 'cb:JPY', kind: 'cb_meeting', ccy: 'JPY', date: '2026-12-18' }];
  const prior = { episodeId: '2026-11-29-podcast-weekly', builtAt: '2026-11-29T18:00:00Z', items };
  const lb = L.lookbackFacts({ prior, results: RESULTS });
  assert.deepEqual(lb.picks, ['rp:nfp', 'wr:gold', 'pw', 'cw'], 'scored first, then could-not-check; no pending item gets a line of its own');
  assert.match(lb.facts[0].say, /on Sunday 29 November, said about the week ahead, and say plainly whether it held, misses included\. Of the 7 things it flagged, 3 can be scored now: 2 held and 1 did not\.$/);
  const still = lb.facts.filter(f => f.id === 'lb-still');
  assert.equal(still.length, 1);
  assert.equal(still[0].say, 'Still to come, and scored on Sunday 20 December: the ECB and Bank of England meetings on Thursday 17 December, and the Bank of Japan meeting on Friday 18 December.', 'meetings two weeks out are not "next week" (6 Dec 2026)');
  const near = L.lookbackFacts({ prior, results: RESULTS, nowMs: Date.parse('2026-12-13T18:50:00Z') }).facts.find(f => f.id === 'lb-still');
  assert.match(near.say, /^Still to come, and scored next week: /, 'a week before them, they are next week');
  assert.equal(L.scoredWhen(Date.parse('2026-12-11T13:30:00Z'), Date.parse('2026-12-06T18:50:00Z')), 'scored next week');
  assert.equal(L.scoredWhen(Date.parse('2027-01-22T03:00:00Z'), Date.parse('2026-12-20T18:50:00Z'), Date.parse('2026-12-21T13:30:00Z')), 'scored as each one happens', 'items on different Sundays get no single date');
  assert.equal(L.scoredWhen(Date.parse('2026-12-13T09:00:00Z'), Date.parse('2026-12-06T18:50:00Z')), 'scored next week', 'a Sunday-morning item is in the next Sunday evening episode');
  assert.ok(!lb.facts.some(f => /has not happened yet/.test(f.say)), 'no line per pending item');
  for (const f of lb.facts) assert.deepEqual(lint(f.say), [], f.say);
  assert.equal(L.lookbackFacts({ prior: null, results: RESULTS }), null);
});

test('8b. nothing scorable yet (Episode 1, out a day earlier): one short exchange, no item read out, at most two pending items named', () => {
  const ep1 = { ...SEED_FORWARD[0] }, sun = Date.parse('2026-11-29T18:00:00Z');
  const results = L.checkItems(ep1.items, { nowMs: sun });
  assert.ok(results.every(x => x.outcome === notYet));
  const lb = L.lookbackFacts({ prior: ep1, results, nowMs: sun });
  assert.equal(lb.short, true); assert.deepEqual(lb.picks, []);
  assert.deepEqual(lb.facts.map(f => [f.speaker, f.say]), [
    ['HOST', "Normally we start by checking last week's episode against what happened."],
    ['ANALYST', 'Episode one came out only yesterday, so its week has not happened yet: Nonfarm Payrolls on Friday 4 December, and the ECB and Bank of England meetings on Thursday 17 December. We will score them as they happen, starting next Sunday, misses included.'],
  ]);
  // spoken: exactly those two lines in the chapter, no question first and no closing line
  const p = buildFactPack({ kind: 'weekly', nowMs: sun, raw: RAW, tr: TR, evidence: DESK_EVIDENCE, lookback: lb });
  const segs = templateDialogue(p), lines = segs.filter(s => s.chapter === CHAPTERS.lookback);
  assert.deepEqual(lines.map(s => s.speaker), ['HOST', 'ANALYST']);
  assert.deepEqual(factGate(segs, p).violations, []);
  // only unchecked items: said once, no guessing
  const nd = L.lookbackFacts({ prior: ep1, results: results.map(x => ({ ...x, outcome: noData })) });
  assert.equal(nd.facts.length, 2); assert.match(nd.facts[1].say, /no data to check, so none of them is scored: no guessing\.$/);
});

test('9. the weekly script: "Last week we said…" is the chapter after Welcome, in the template and the gate, and a model reply naming it with three dots still lands in it', () => {
  assert.deepEqual(PLAN.weekly.slice(0, 4), ['intro', 'lookback', 'argument', 'story'], 'then the argument over the week (7 Dec 2026), then the story');
  const prior = { episodeId: '2026-11-28-podcast-weekly', builtAt: '2026-11-28T16:07:07Z', items: [] };
  const p = buildFactPack({ kind: 'weekly', nowMs: SUN, raw: RAW, tr: TR, evidence: DESK_EVIDENCE, lookback: L.lookbackFacts({ prior, results: RESULTS }) });
  const segs = templateDialogue(p), chapters = [...new Set(segs.map(s => s.chapter))];
  assert.deepEqual(chapters.slice(0, 2), ['Welcome', CHAPTERS.lookback]);
  const lbLines = segs.filter(s => s.chapter === CHAPTERS.lookback).map(s => s.text);
  assert.ok(lbLines.some(t => /did not hold/.test(t)) && lbLines.some(t => /One anecdote, not a test/.test(t)));
  assert.match(segs[1].text, /what we said last week and whether it held, then/);
  assert.deepEqual(factGate(segs, p), { ok: true, violations: [] });
  // a model line with a number the look-back never said fails the gate
  assert.equal(factGate([...segs.slice(0, 4), { speaker: 'ANALYST', chapter: CHAPTERS.lookback, text: 'It came in at 175 thousand.' }], p).ok, false);
  const parsed = parseDialogue(JSON.stringify({ segments: [{ chapter: 'Last week we said...', speaker: 'HOST', text: 'Did it hold?' }] }));
  assert.equal(parsed[0].chapter, CHAPTERS.lookback);
  // a daily never has the chapter, even when handed facts
  const d = buildFactPack({ kind: 'daily', nowMs: SUN, raw: RAW, tr: TR, evidence: DESK_EVIDENCE, lookback: L.lookbackFacts({ prior, results: RESULTS }) });
  assert.ok(!d.facts.some(f => f.seg === 'lookback'));
});

test('10. the running record: settled items counted once ever, a Wilson interval, said only once a kind has 8', () => {
  assert.deepEqual(L.wilson(0, 0), null);
  const w = L.wilson(9, 12); assert.ok(Math.abs(w.lo - 0.4677) < 1e-3 && Math.abs(w.hi - 0.9111) < 1e-3, JSON.stringify(w));
  let rec = L.tallyRecord(null, RESULTS, 'ep2', '2026-12-06T18:00:00Z');
  assert.deepEqual([rec.kinds.release_priced.n, rec.kinds.release_priced.held, rec.kinds.weekly_range.held, rec.kinds.cb_meeting.n, rec.kinds.chain_watch.n], [1, 0, 1, 0, 0], 'not yet and could not check are never counted');
  rec = L.tallyRecord(rec, RESULTS, 'ep2');
  assert.equal(rec.kinds.release_priced.n, 1, 'the same item twice counts once'); assert.deepEqual(rec.episodes, ['ep2']);
  for (let k = 0; k < 11; k++) rec = L.tallyRecord(rec, [{ id: `cb:${k}`, kind: 'cb_meeting', outcome: k < 8 ? held : missed }]);
  assert.deepEqual([rec.kinds.cb_meeting.n, rec.kinds.cb_meeting.held, rec.kinds.cb_meeting.rate], [11, 8, 0.727]);
  const prior = { episodeId: 'e', builtAt: '2026-12-06T18:00:00Z', items: [] };
  const lb = L.lookbackFacts({ prior, results: RESULTS, record: rec });
  const recLine = lb.facts.filter(f => /^lb-record-/.test(f.id));
  assert.equal(recLine.length, 1, 'only the kind with 8 or more');
  assert.match(recLine[0].say, /^Across the episodes so far, on the central-bank pricing we read out, framing like this has held 8 times in 11, a plausible range of 43 to 90 percent\. That is calibration of descriptions, not a trading record\.$/);
});

test('11. the prior episode: the newest PUBLISHED forward file 1-14 days back, else the bundled seed; a test build is never "last week"', async () => {
  const store = { 'helix/podcast/forward/2026-11-28-podcast-weekly.json': { episodeId: '2026-11-28-podcast-weekly', builtAt: 'x', items: [{ id: 'a', kind: 'cb_meeting' }], published: false } };
  const get = async k => store[k] ?? null;
  const p1 = await loadPrior('2026-11-29', get);
  assert.equal(p1.source, 'seed'); assert.equal(p1.episodeId, '2026-11-28-podcast-weekly'); assert.ok(p1.items.length >= 6);
  store['helix/podcast/forward/2026-11-28-podcast-weekly.json'].published = true;
  const p2 = await loadPrior('2026-11-29', get); assert.equal(p2.source, 'r2'); assert.equal(p2.items.length, 1);
  assert.equal(await loadPrior('2026-12-20', async () => null), null, 'the seed is too old after 14 days');
  assert.equal(await loadPrior('2026-11-28', async () => null), null, 'never the same day');
  // the upload marks the script route's copy published, or stores the upload's own items
  const r2 = { m: {}, getJSON: async k => r2.m[k] ?? null, putJSON: async (k, v) => { r2.m[k] = v; } };
  assert.equal(await markForwardPublished(r2, '2026-11-29-podcast-weekly'), false);
  r2.m['helix/podcast/forward/2026-11-29-podcast-weekly.json'] = { episodeId: '2026-11-29-podcast-weekly', items: [{ id: 'a', kind: 'cb_meeting' }], published: false };
  assert.equal(await markForwardPublished(r2, '2026-11-29-podcast-weekly'), true);
  assert.equal(r2.m['helix/podcast/forward/2026-11-29-podcast-weekly.json'].published, true);
  await markForwardPublished(r2, '2026-11-29-podcast-weekly', JSON.stringify({ builtAt: 'b', items: [{ id: 'z', kind: 'weekly_range' }, { id: 'bad', kind: 'nope' }] }));
  assert.deepEqual(r2.m['helix/podcast/forward/2026-11-29-podcast-weekly.json'].items.map(x => x.id), ['z'], 'unknown kinds are dropped');
  assert.equal(L.cleanForward({ episodeId: '../../etc', items: [] }), null);
});

test('13. 6 Dec 2026 weekly faults: text actuals are scored, the family copy of a print is not read twice, a speech is not the decision', () => {
  const NOW = Date.parse('2026-12-06T18:50:00Z'), MS = Date.parse('2026-12-04T13:30:00Z');
  const rx = [
    { ms: MS, country: 'US', ccy: 'USD', event: 'Non-Farm Employment Change', family: 'NFP', surprise: { actual: '-6K', estimate: '92K', direction: 'below' }, markets: [] },
    { ms: MS, country: 'CA', ccy: 'CAD', event: 'Unemployment Rate', surprise: { actual: '6.4%', estimate: '6.7%', direction: 'below' }, markets: [] },
    { ms: MS, country: 'US', event: 'Non-farm payrolls', family: 'NFP', surprise: { actual: -6000, estimate: 92000, direction: 'below' }, markets: [] },
    { ms: MS, country: 'CA', event: 'Canada jobs report', family: 'CAJOBS', surprise: { actual: 0.44, estimate: 0, direction: 'above' }, markets: [] },
  ];
  // the look-back reads "-6K" and "6.4%" as numbers in the release's own unit (they were "no actual" before)
  const items = [{ id: 'rp:nfp', kind: 'release_priced', country: 'US', ccy: 'USD', event: 'Non-Farm Employment Change', ms: MS, forecast: '92K' },
    { id: 'rp:caur', kind: 'release_priced', country: 'CA', ccy: 'CAD', event: 'Unemployment Rate', ms: MS, forecast: '6.7%' },
    { id: 'rp:hist', kind: 'release_priced', country: 'US', ccy: 'USD', event: 'Average Hourly Earnings m/m', ms: MS, forecast: '0.3%' }];
  const ctx = L.checkContext({ rr: { ok: true, recent: rx } }, null, NOW, { 'US|Average Hourly Earnings m/m': [{ ms: MS, actual: '0.2%' }] });
  const out = Object.fromEntries(L.checkItems(items, ctx).map(x => [x.id, x]));
  assert.equal(out['rp:nfp'].outcome, L.OUTCOME.missed); assert.equal(out['rp:nfp'].actual, -6); assert.match(out['rp:nfp'].say, /came in at minus 6 thousand, below the consensus/);
  assert.equal(out['rp:caur'].actual, 6.4); assert.match(out['rp:caur'].say, /came in at 6\.4 percent/);
  assert.equal(out['rp:hist'].actual, 0.2, 'the release-history store is read the same way');
  assert.equal(L.historyWanted(Array.from({ length: 10 }, (_, i) => ({ kind: 'release_priced', ms: MS, country: 'US', event: `e${i}` })), NOW).length, 10, 'a busy jobs Friday is not cut off at six');
  // the pack reads each print once, in its own units; the composite is not read as a release
  const pack = buildFactPack({ kind: 'weekly', nowMs: NOW, raw: { rr: { ok: true, recent: rx } }, tr: null, evidence: [] });
  const said = pack.facts.filter(f => /^rx-\d+$/.test(f.id)).map(f => f.say).join(' | ');
  assert.equal((said.match(/payrolls|Non-Farm/gi) ?? []).length, 1, said);
  assert.doesNotMatch(said, /Canada jobs report|-6000|0\.44/, said);
  const rx2 = [{ ms: MS, country: 'CA', ccy: 'CAD', event: 'Employment Change', surprise: { actual: '23.9K', estimate: '19.2K', direction: 'above', size: 'in line' }, markets: [] }];
  const s2 = buildFactPack({ kind: 'weekly', nowMs: NOW, raw: { rr: { ok: true, recent: rx2 } }, tr: null, evidence: [] }).facts.find(f => f.id === 'rx-0').say;
  assert.match(s2, /slightly above forecasts\.$/); assert.doesNotMatch(s2, /a in line surprise/);
  // a speech on the calendar gets no rate-decision note
  const ev = (event, at) => ({ country: 'EU', event, impact: 'High', time: at, ms: Date.parse(at.replace(' ', 'T') + 'Z'), estimate: '', prev: '' });
  const p2 = buildFactPack({ kind: 'weekly', nowMs: NOW, raw: { events: [ev('ECB President-Designate Hernandez de Cos Speaks', '2026-12-07 13:30:00'), ev('Main Refinancing Rate', '2026-12-10 13:15:00')] }, tr: null, evidence: [] });
  const why = p2.facts.filter(f => /^why-/.test(f.id)).map(f => f.say);
  assert.ok(!why.some(s => /Speaks/.test(s)), why.join(' | '));
});
