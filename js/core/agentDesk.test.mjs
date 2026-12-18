// js/core/agentDesk.test.mjs — the Agent Desk (js/core/agentDesk.js). Run: node js/core/agentDesk.test.mjs
//
// The guards that matter here:
//   1. A SEAT MAY NOT CITE A STUDY THE EVIDENCE BOOK DOES NOT HOLD. This is the one that keeps the desk honest, so it runs over the real book.
//   2. THE RISK GATE. No validated input firing => no seat is granted 'size', and CHIEF says no trade. One firing => the gate opens, and only
//      for the swing bench: the intraday bench is never granted size, whatever it is reading.
//   3. A MISSING INPUT MAKES ITS SEAT BLIND AND SAYS SO. Nothing is substituted, no stale copy, no average.
//   4. THE LOG IS A LOG: newest first, nothing dated in the future, every line carries the route it came from.
//   5. PURE: same inputs and the same `now` give the same answer.
import assert from 'node:assert/strict';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import * as AD from './agentDesk.js';

const NOW = Date.parse('2026-12-18T07:30:00Z'), TODAY = '2026-12-18';
const ISO = t => new Date(t).toISOString();

// ── fixtures ─────────────────────────────────────────────────────────────────────────────────────────────────────
const input = (o = {}) => ({ key: 'gapShock5', label: '2y yield-gap shock, 5 days', clock: 'daily', evidence: 'V', role: 'direction', z: 1.9, threshold: 1.5, hold: 3,
  side: 'with', firing: true, push: 1, asOf: '2026-12-17', note: null, ...o });
const asset = (o = {}) => ({ asset: 'EURUSD', label: 'EUR/USD', cls: 'FX', call: 'LONG', confidence: 'HIGH', score: 1.1, hold: 3, watchOnly: false,
  why: 'the shock fired', lastDate: '2026-12-17', riskPct: 1, inputs: [input()], lifecycle: null, prevCall: null, ...o });
const swingBook = (data = {}) => ({ ok: true, dataset: 'swing-book', layer: 4, version: 'core-swingbook-4', builtAt: ISO(NOW - 36e5), asOf: ISO(NOW - 72e5),
  stale: false, staleWhy: null, sources: [], notes: [], data: {
    today: TODAY, rules: { riskPct: 1, groupRiskPct: 1, bookRiskPct: 3 }, groups: [{ members: ['EURUSD'], riskPct: 1 }], bookRiskPct: 1,
    ranking: [{ rank: 1, asset: 'EURUSD', label: 'EUR/USD', cls: 'FX', call: 'LONG', confidence: 'HIGH', score: 1.1, hold: 3, why: 'the shock fired', watchOnly: false, riskPct: 1 }],
    assets: { EURUSD: asset() }, counts: { calls: 1, watch: 0, high: 1, medium: 0, low: 0, groups: 1 }, ...data } });
const bookOf = (trades = []) => ({ trades, open: trades.filter(t => t.status === 'open'), stats: { all: { n: trades.length } }, latestReview: null });

const full = (over = {}) => ({
  swingBook: swingBook(), book: bookOf([{ asset: 'EURUSD', call: 'LONG', status: 'open', entryDate: '2026-12-17', entry: 1.051, days: 1, hold: 3, riskPct: 1, thesis: { state: 'intact' } }]),
  marketLive: { ok: true, open: true, at: NOW - 60_000, markets: { EUR_USD: { u: 1.3, pct: 0.42 } }, ccy: [{ ccy: 'USD', z: -0.8 }], tape: { label: 'risk-on', history: [{ at: ISO(NOW - 90e5), label: 'risk-on' }] } },
  volForecast: { ok: true, stale: false, asOf: ISO(NOW - 36e5), data: { sessionDate: TODAY, computedAt: ISO(NOW - 36e5), instruments: { EUR_USD: { key: 'EUR_USD', hl_median: 0.52, hl_75: 0.74, vol_pct: 61, ladder: { event_tag: 'CPI', event_mult: 1.3 } } } } },
  intradayLevels: { ok: true, stale: false, asOf: ISO(NOW - 72e5), data: { instruments: { EUR_USD: { levels: [1, 2, 3] } } } },
  sessionRefs: { ok: true, stale: false, asOf: ISO(NOW - 36e5), data: { instruments: { EUR_USD: {} } } },
  catalysts: { ok: true, stale: false, asOf: ISO(NOW - 36e5), data: { today: TODAY, headline: 'Today: US CPI.', events: [{ window: 'd1', impact: 'high', ccy: 'USD', event: 'CPI', date: TODAY, time: '13:30' }], meetings: [] } },
  evidence: DESK_EVIDENCE, ...over,
});

// ── 1. the roster, and the citation guard against the real book ─────────────────────────────────────────────────
assert.equal(AD.SEATS.length, 10, 'ten seats, like the advert — each with a job this desk can actually do');
assert.equal(new Set(AD.SEAT_IDS).size, 10, 'seat ids are unique');
for (const s of AD.SEATS) {
  assert.ok(['swing', 'intraday', 'head'].includes(s.bench), `${s.id}: unknown bench ${s.bench}`);
  assert.ok(s.authority in AD.AUTHORITY, `${s.id}: unknown authority ${s.authority}`);
  assert.ok(s.job && s.note && s.reads.length, `${s.id}: a seat says what it does, what it reads and what its limit is`);
  assert.ok(s.cites.length, `${s.id}: every seat stands on something banked`);
}
const haveIds = new Set(DESK_EVIDENCE.map(e => e.id));
const unbanked = AD.SEATS.flatMap(s => s.cites.filter(id => !haveIds.has(id)).map(id => `${s.id} -> ${id}`));
assert.deepEqual(unbanked, [], `A seat cites a study js/deskEvidence.js does not hold: ${unbanked.join(', ')}.\n` +
  'Fix: cite an id the Evidence Book holds, or bank the study first (research-protocol). A seat may not stand on a study that was never banked.');
// the verdict is read from the book, never written into the seat
// A SEAT STANDING ON A REOPENED STUDY SAYS SO ON ITS OWN CARD. The code audit (js/evidenceAudit.js) turns a banked word into UNCONFIRMED, and a seat
// whose note still reads like the original verdict is exactly the overclaim this desk exists to catch. Caught three of these on 2026-12-18.
const seatCites = Object.fromEntries(AD.SEATS.map(s => [s.id, AD.citations(s.cites, DESK_EVIDENCE)]));
const silentOnAudit = AD.SEATS.filter(s => seatCites[s.id].some(c => c.verdict === 'UNCONFIRMED') && !/unconfirmed|reopen|unverified/i.test(s.note)).map(s => s.id);
assert.deepEqual(silentOnAudit, [], `These seats stand on a study the audit reopened or could not verify, and their note does not say so: ${silentOnAudit.join(', ')}.\n` +
  'Fix: say it in the seat\'s note, or cite a settled entry. Neither the banked word nor its opposite may be quoted for an UNCONFIRMED entry.');

const cited = AD.citations(['macro-input-horizon-map-confirm-F5-h3', 'level-touch', 'not-a-real-study'], DESK_EVIDENCE);
assert.equal(cited[0].verdict, 'VALIDATED');
assert.equal(cited[1].verdict, 'NULL', 'level-touch is banked null — the LEVELS seat must show that, not hide it');
assert.equal(cited[2].found, false, 'an id the book does not hold comes back missing, not invented');

// ── 2. the risk gate ─────────────────────────────────────────────────────────────────────────────────────────────
const open = AD.desk(full(), { now: NOW, today: TODAY });
assert.equal(open.gate.granted, true, 'a validated input firing past its tested threshold opens the gate');
assert.equal(open.seats.find(s => s.id === 'signal').granted, 'size');
assert.equal(open.seats.find(s => s.id === 'chief').granted, 'size');
assert.match(open.seats.find(s => s.id === 'chief').headline, /EUR\/USD LONG/);

const quiet = AD.desk(full({ swingBook: swingBook({ assets: { EURUSD: asset({ call: 'FLAT', confidence: null, inputs: [input({ firing: false, z: 0.4 })] }) },
  ranking: [], counts: { calls: 0, watch: 0, high: 0, medium: 0, low: 0, groups: 0 }, groups: [], bookRiskPct: 0 }) }), { now: NOW, today: TODAY });
assert.equal(quiet.gate.granted, false, 'nothing firing: the gate stays shut');
assert.equal(quiet.seats.filter(s => s.granted === 'size').length, 0, 'with the gate shut, NO seat may size — not even CHIEF');
assert.match(quiet.seats.find(s => s.id === 'chief').headline, /No trade/);
assert.match(quiet.seats.find(s => s.id === 'signal').headline, /may not size/);

// A HALF-BUILT BOOK DOES NOT OPEN THE GATE. 2026-12-18, found on the first live call: with no price feed the swing book answers ok: false, which makes
// SCOUT, SIGNAL and RISK blind — and the gate opened anyway off the payload those blind seats could not read. A blind seat unlocks nothing.
const halfBuilt = AD.desk(full({ swingBook: { ...swingBook(), ok: false, staleWhy: 'not held: Daily bars (OANDA D1)' } }), { now: NOW, today: TODAY });
assert.equal(halfBuilt.seats.find(s => s.id === 'signal').held, false, 'ok: false makes the seat blind');
assert.equal(halfBuilt.gate.granted, false, 'a book that is not held cannot open the gate, whatever its half-built payload shows');
assert.match(halfBuilt.gate.why, /not held/);
assert.match(halfBuilt.gate.why, /not enough to open the gate/, 'the gate says plainly that it saw a firing input and refused it');
assert.equal(halfBuilt.seats.filter(s => s.granted === 'size').length, 0);

// the intraday bench can never size, whatever the gate says
for (const d of [open, quiet]) for (const s of d.seats.filter(x => x.bench === 'intraday')) {
  assert.equal(s.granted, 'watch', `${s.id}: the intraday bench has no forward record here, so it is watch-only`);
}

// a validated input that has not reached its threshold is a candidate, never a trade
const near = AD.nearMisses(swingBook({ assets: { EURUSD: asset({ inputs: [input({ firing: false, z: 1.35 })] }) } }).data);
assert.equal(near.length, 1);
assert.equal(near[0].short, 0.15);
assert.equal(AD.firingV(swingBook({ assets: { EURUSD: asset({ inputs: [input({ firing: false, z: 1.35 })] }) } }).data).length, 0);
// graded S or I is shown and never votes
assert.equal(AD.shadowV(swingBook({ assets: { XAUUSD: asset({ asset: 'XAUUSD', inputs: [input({ key: 'dxy20', evidence: 'S', firing: false, shadowFiring: true })] }) } }).data).length, 1);

// ── 3. a missing input makes its seat blind, and nothing is substituted ─────────────────────────────────────────
const dark = AD.desk(full({ volForecast: null, catalysts: { ok: false, error: 'the forecaster has not run' } }), { now: NOW, today: TODAY });
const volSeat = dark.seats.find(s => s.id === 'vol'), catSeat = dark.seats.find(s => s.id === 'catalyst');
assert.equal(volSeat.held, false); assert.equal(volSeat.status, 'blind'); assert.deepEqual(volSeat.lines, []);
assert.equal(catSeat.held, false); assert.match(catSeat.why, /has not run/);
assert.ok(dark.warnings.some(w => w.startsWith('VOL is blind')), 'a blind seat is a desk warning, not a silent gap');
// A SHUT FX WEEK IS QUIET, NOT BLIND. 2026-12-18, found on production on a Friday evening: market-live answers ok:false all weekend because its tick
// stops at Friday 20:00 UTC, and TAPE was reporting itself blind and raising a desk warning every weekend beside warnings that mean a broken feed.
const weekend = AD.desk(full({ marketLive: { ok: false, open: false, at: null, markets: {}, error: 'the live layer has not run yet (the FX week is shut, or no desk book)' } }), { now: NOW, today: TODAY });
const tapeShut = weekend.seats.find(s => s.id === 'tape');
assert.equal(tapeShut.held, true, 'a shut market is an ordinary state, not a missing input');
assert.equal(tapeShut.status, 'quiet');
assert.match(tapeShut.headline, /FX week is shut/);
assert.deepEqual(weekend.warnings.filter(w => w.startsWith('TAPE')), [], 'a shut week raises no warning');
// but a live layer that fails WHILE the week is open is still blind
const brokenTape = AD.desk(full({ marketLive: { ok: false, open: true, at: null, error: 'no desk book' } }), { now: NOW, today: TODAY });
assert.equal(brokenTape.seats.find(s => s.id === 'tape').held, false, 'ok:false with the week open is a real fault');
assert.ok(brokenTape.warnings.some(w => w.startsWith('TAPE is blind')));

// the whole swing book missing: the gate shuts and says why
const noBook = AD.desk(full({ swingBook: null }), { now: NOW, today: TODAY });
assert.equal(noBook.gate.granted, false);
assert.match(noBook.gate.why, /not held/);

// ── 4. the log ───────────────────────────────────────────────────────────────────────────────────────────────────
const log = open.log;
assert.ok(log.length > 0);
for (const l of log) {
  assert.ok(Date.parse(l.at) <= NOW + 60_000, `a log line is dated in the future: ${l.at} ${l.text}`);
  assert.ok(l.source, `a log line with no route it came from: ${l.text}`);
  assert.ok(AD.SEAT_IDS.includes(l.seat), `a log line attributed to no seat: ${l.seat}`);
}
for (let i = 1; i < log.length; i++) assert.ok(Date.parse(log[i - 1].at) >= Date.parse(log[i].at), 'the log is newest first');
assert.ok(log.some(l => l.seat === 'signal' && /fired/.test(l.text)), 'the firing input appears in the log');
assert.ok(log.some(l => l.seat === 'tape'), 'the risk tape history appears in the log');
// a fact dated in the future is dropped rather than shown
assert.equal(AD.buildLog({ book: bookOf([{ asset: 'X', status: 'open', entryDate: ISO(NOW + 864e5) }]) }, { now: NOW }).length, 0);

// ── 5. pure ──────────────────────────────────────────────────────────────────────────────────────────────────────
assert.deepEqual(AD.desk(full(), { now: NOW, today: TODAY }), AD.desk(full(), { now: NOW, today: TODAY }), 'same inputs, same now, same answer');

// ── 6. the forecaster's 'none' is not an event ───────────────────────────────────────────────────────────────────
// 2026-12-18, found on the first live call: the ladder carries event_tag 'none' on an ordinary session, and the card read all 51 instruments as
// "carrying an event multiplier". A tag is only an event when it names one.
assert.equal(AD.eventTag({ ladder: { event_tag: 'none' } }), null);
assert.equal(AD.eventTag({ ladder: { event_tag: 'CPI' } }), 'CPI');
assert.equal(AD.eventTag({}), null);
const plain = AD.desk(full({ volForecast: { ok: true, stale: false, asOf: ISO(NOW), data: { sessionDate: TODAY, instruments: { A: { key: 'A', hl_median: 0.4, ladder: { event_tag: 'none' } } } } } }), { now: NOW, today: TODAY });
assert.equal(plain.seats.find(s => s.id === 'vol').figures.evented, 0, "'none' is an ordinary session, not an event");
assert.doesNotMatch(plain.seats.find(s => s.id === 'vol').headline, /event multiplier/);

// ── 7. the desk-wide evidence tally is read, not asserted ───────────────────────────────────────────────────────
const tally = open.evidence;
assert.ok(tally.total >= 20, 'the ten seats stand on the whole cited set');
// KEEPER is built before CHIEF, so its own count has to be settled over the full roster or the seat and the desk quote two different numbers
assert.deepEqual(open.seats.find(s => s.id === 'keeper').figures, tally, 'KEEPER and the desk quote the same tally');
assert.ok(open.seats.find(s => s.id === 'keeper').headline.includes(`of ${tally.total} studies`));
assert.ok(tally.validated < tally.total, 'most of what this desk has tested did not come back a yes, and the desk says so');
assert.equal(tally.validated + Object.entries(tally.counts).filter(([k]) => k !== 'VALIDATED').reduce((s, [, n]) => s + n, 0), tally.total);

console.log(`agent desk: ok (${AD.SEATS.length} seats, ${tally.total} cited studies, ${tally.validated} validated (${tally.share}%), ${log.length} log lines)`);
