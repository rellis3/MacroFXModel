// node js/core/ratesRead.test.mjs
import assert from 'node:assert/strict';
import { coreStore, legSeries, gapSeries, gapOf, changeStats, snapRow, mergeSnaps, pricingMove, snapChanges, rankMoves, sentenceOf, usCurveOf, pricedBefore, QUALITY, CCYS, PAIRS, Z_MIN_N, UNUSUAL_Z, SNAP_KV } from './ratesRead.js';
import { checkEnvelope, DATASETS } from './registry.js';

// weekdays ending on `end`, oldest first
const days = (end, n) => { const out = []; for (let t = Date.parse(`${end}T00:00:00Z`); out.length < n; t -= 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); } return out; };
const now = Date.parse('2026-12-22T22:30:00Z'), today = '2026-12-22';
const D = days('2026-12-22', 60);
// a deterministic wobble so the changes have a spread
const wob = (i, k) => Math.sin(i * 1.7 + k) * 0.02 + Math.cos(i * 0.6 + k) * 0.015;
const mk = (base, k, dates = D) => dates.map((d, i) => ({ date: d, value: +(base + wob(i, k)).toFixed(4) }));

// ── legSeries: official beats an estimate on its date; nothing after today; estimates flagged ──
{
  const s = legSeries([{ date: '2026-12-18', value: 3 }, { date: '2026-12-23', value: 9 }], [{ date: '2026-12-18', value: 3.5 }, { date: '2026-12-21', value: 3.02 }], today);
  assert.deepEqual(s, [{ date: '2026-12-18', value: 3, estimated: false }, { date: '2026-12-21', value: 3.02, estimated: true }]);
}

// ── THE COMMON-DATE RULE: the gap sits only on dates both legs hold; a leg's newer print is never paired with the other's older one ──
{
  const usd = mk(4.8, 1, D.slice(0, -1)), gbp = mk(4.5, 2, D.slice(0, -3));          // USD to 12-21, GBP to 12-17
  const g = gapOf(legSeries(gbp, null, today), legSeries(usd, null, today), today, ['GBP', 'USD']);
  assert.equal(g.date, '2026-12-17', 'the newest date BOTH hold');
  assert.equal(g.legs.a.date, g.legs.b.date);
  const u17 = usd.find(p => p.date === '2026-12-17').value, g17 = gbp.at(-1).value;
  assert.equal(g.bp, Math.round((g17 - u17) * 1000) / 10, 'USD is read on 12-17, not on its newer 12-21');
  assert.equal(g.stale, true); assert.match(g.staleWhy, /2026-12-17, 3 business days old \(limit 2\)/);
  assert.equal(g.chg.d1.fromDate, '2026-12-16'); assert.equal(g.chg.d1.toDate, '2026-12-17');
  // no shared date at all: nothing invented
  const none = gapOf(legSeries([{ date: '2026-12-01', value: 1 }], null, today), legSeries([{ date: '2026-12-02', value: 2 }], null, today), today, ['AUD', 'USD']);
  assert.equal(none.ok, false); assert.equal(none.bp, null); assert.match(none.staleWhy, /share no date/);
  assert.match(gapOf([], legSeries(usd, null, today), today, ['NZD', 'USD']).staleWhy, /no 2y series held for NZD/);
  // a date missing from one leg is skipped, not filled
  assert.deepEqual(gapSeries([{ date: 'a', value: 1 }, { date: 'b', value: 2 }, { date: 'c', value: 3 }], [{ date: 'a', value: 0 }, { date: 'c', value: 1 }]).map(p => p.date), ['a', 'c']);
}

// ── changeStats: the change, its dates, and a z only with enough history ──
{
  const s = [0, 1, 3, 2, 5].map((v, i) => ({ date: D[i], v }));
  const few = changeStats(s, 1);
  assert.equal(few.bp, 3); assert.equal(few.z, null); assert.equal(few.n, 3); assert.match(few.zWhy, /only 3 past 1-observation changes held, 20 needed/);
  const z3 = changeStats(s, 1, { minN: 3 });                       // past changes 1, 2, -1: mean 0.667, sd 1.528
  assert.equal(z3.n, 3); assert.equal(z3.z, 1.53);
  assert.match(changeStats(s.slice(0, 1), 1).why, /only 1 dated points held, 2 needed/);
  const gappy = [{ date: '2026-11-02', v: 1 }, { date: '2026-12-01', v: 2 }];
  assert.equal(changeStats(gappy, 1).bp, null); assert.match(changeStats(gappy, 1).why, /gap in the series/);
  assert.equal(changeStats([1, 1, 1, 1, 1, 2].map((v, i) => ({ date: D[i], v })), 1, { minN: 3 }).z, null, 'no spread: no z');
  // the window caps the history
  const long = Array.from({ length: 300 }, (_, i) => ({ date: `d${i}`, v: Math.sin(i) }));
  assert.equal(changeStats(long.map((p, i) => ({ date: days('2026-12-22', 300)[i], v: p.v })), 1).n, 250);
}

// ── snapshots: one row a day, the day's last reading stands; the comparison ──
const cbOf = (over = {}) => ({ ok: true, asOf: '2026-12-22T06:30:00Z', data: { banks: {
  USD: { ccy: 'USD', bank: 'Fed', policy: 4.125, status: 'priced', source: { label: 'ZQ', asOf: '2026-12-22T06:30:00Z' }, next: { date: '2027-01-27', stepBp: 22 }, m12: { bp: 57.1, date: '2027-11-17', w1Bp: 16.6 }, notes: [] },
  JPY: { ccy: 'JPY', bank: 'BoJ', policy: 1.5, status: 'priced', source: { label: 'TONA', asOf: '2026-12-22T06:30:00Z' }, next: { date: '2027-01-22', stepBp: 15.2 }, m12: { bp: 43.9, date: '2027-12-17' }, notes: [] },
  GBP: { ccy: 'GBP', bank: 'BoE', policy: 4, status: 'priced', source: { label: 'OIS', asOf: '2026-12-17' }, next: { date: '2027-02-04', stepBp: 13.5 }, m12: { bp: 61.7, date: '2027-12-16' }, notes: [] },
  EUR: { ccy: 'EUR', bank: 'ECB', policy: 2.75, status: 'withheld', withheld: 'path does not add up', next: null, m12: null, meetings: [], notes: [] },
  NZD: { ccy: 'NZD', bank: 'RBNZ', policy: 3, status: 'calendar-only', next: { date: '2027-02-10', stepBp: null }, notes: ['no market pricing source'] },
  ...over } } });
{
  const row = snapRow(cbOf(), today, now);
  assert.deepEqual(Object.keys(row.banks).sort(), ['GBP', 'JPY', 'USD'], 'only priced banks');
  assert.deepEqual(row.banks.USD, { policy: 4.125, nextDate: '2027-01-27', nextBp: 22, m12Bp: 57.1, m12Date: '2027-11-17', asOf: '2026-12-22T06:30:00Z', src: 'ZQ' });
  let m = mergeSnaps([], row); assert.equal(m.changed, true); assert.equal(m.list.length, 1);
  assert.equal(mergeSnaps(m.list, snapRow(cbOf(), today, now + 60_000)).changed, false, 'same content: no write');
  const later = snapRow(cbOf({ USD: { ...cbOf().data.banks.USD, next: { date: '2027-01-27', stepBp: 23 } } }), today, now);
  m = mergeSnaps(m.list, later); assert.equal(m.changed, true); assert.equal(m.list.length, 1, 'the day keeps one row'); assert.equal(m.list[0].banks.USD.nextBp, 23);
  assert.equal(mergeSnaps(m.list, { date: 'x', banks: {} }).changed, false);
  assert.equal(mergeSnaps(Array.from({ length: 5 }, (_, i) => ({ date: D[i], banks: { USD: {} } })), { date: D[9], banks: { USD: { nextBp: 1 } } }, 3).list.length, 3, 'capped');

  const cur = row.banks;
  // no earlier day stored: null with the reason
  const first = pricingMove([row], 'USD', cur.USD, today);
  assert.equal(first.next.chgBp, null); assert.match(first.why, /starts from the first stored day/);
  // a previous day: the change, no z until 20 stored daily changes
  const prev = { date: '2026-12-21', savedAt: 'x', banks: { USD: { ...cur.USD, nextBp: 20.5, m12Bp: 61.1, asOf: '2026-12-21T06:30:00Z' }, JPY: { ...cur.JPY, nextDate: '2026-12-18', nextBp: 3, asOf: '2026-12-21T06:30:00Z' }, GBP: { ...cur.GBP } } };
  const mv = pricingMove([prev, row], 'USD', cur.USD, today);
  assert.equal(mv.since, '2026-12-21'); assert.equal(mv.next.chgBp, 1.5); assert.equal(mv.next.was, 20.5); assert.equal(mv.m12.chgBp, -4);
  assert.equal(mv.next.z, null); assert.match(mv.next.why, /no z yet: 0 stored daily changes, 20 needed/);
  // the meeting rolled: not the same quantity
  const jp = pricingMove([prev], 'JPY', cur.JPY, today);
  assert.equal(jp.next.chgBp, null); assert.match(jp.next.why, /rolled from 2026-12-18 to 2027-01-22/); assert.equal(jp.m12.chgBp, 0);
  // the source has not updated since: no "move"
  assert.match(pricingMove([prev], 'GBP', cur.GBP, today).why, /has not updated since the 2026-12-21 snapshot/);
  // a decision between the two: the base moved
  const pol = pricingMove([{ ...prev, banks: { USD: { ...prev.banks.USD, policy: 3.875 } } }], 'USD', cur.USD, today);
  assert.equal(pol.next.chgBp, null); assert.match(pol.next.why, /policy rate changed between the two snapshots \(3.875 to 4.125\)/);
  // too old a snapshot
  assert.match(pricingMove([{ ...prev, date: '2026-12-10' }], 'USD', cur.USD, today).why, /is 12 days old, limit 5/);
  // with 25 stored days the change gets a z against the stored daily changes (today's own left out)
  const hist = days('2026-12-21', 26).map((d, i) => ({ date: d, banks: { USD: { ...cur.USD, nextBp: 20 + (i % 2 ? 0.5 : -0.5), m12Bp: 50 + i, asOf: `${d}T06:30:00Z` } } }));
  assert.equal(snapChanges(hist, 'USD', 'nextBp', today).length, 25);
  const zed = pricingMove(hist, 'USD', cur.USD, today);
  assert.equal(zed.next.n, 25); assert.ok(Number.isFinite(zed.next.z)); assert.equal(zed.next.why, null);
  assert.equal(zed.next.chgBp, 1.5); assert.ok(zed.next.z > 1.2 && zed.next.z < 1.7, `1.5bp against +-1bp days (${zed.next.z})`);
}

// ── the store ──
const series = { USD: mk(4.8, 1, D.slice(0, -1)), EUR: mk(2.97, 2, D.slice(0, -2)), GBP: mk(4.48, 3, D.slice(0, -4)), JPY: mk(1.87, 4, D.slice(0, -1)), CAD: mk(3.29, 5, D.slice(0, -1)),
  AUD: mk(4.46, 6, D.slice(0, -5)), CHF: mk(0.4, 7, D.slice(0, -16)), NZD: [] };
// EUR: the official print stops at 12-18; the yield-2y core carries the estimated 12-21
const y2Env = { ok: true, asOf: '2026-12-21T00:00:00.000Z', data: { ccys: Object.fromEntries(CCYS.map(c => [c, { ccy: c, source: { label: `${c} issuer`, error: c === 'NZD' ? 'no source' : null },
  estimate: c === 'EUR' ? { estimated: true, source: 'Bundesbank 2y Bund', points: [{ date: '2026-12-21', value: 2.99, estimated: true }] } : null }])) } };
const policyRates = { ok: true, fetchedAt: '2026-12-22T21:00:00Z', rates: { USD: { rate: 4.125, asOf: '2026-12-22', source: 'Fed range' }, EUR: { rate: 2.75, asOf: '2026-12-17', source: 'ECB deposit rate · decision print 2026-12-17', fromDecision: '2026-12-17T13:15:00.000Z' },
  GBP: { rate: 4, asOf: '2026-12-21', source: 'Bank Rate' }, JPY: { rate: 1.5, asOf: '2026-12-18', source: 'decision print 2026-12-18' }, NZD: { rate: 3, asOf: '2026-12-09', source: 'RBNZ' } },
  warnings: [{ ccy: 'GBP', why: 'the decision print (x) and the publisher series (y) disagree by 25 bp; the publisher value is kept' }] };
const prevSnap = { date: '2026-12-21', savedAt: '2026-12-21T22:00:00Z', banks: { USD: { policy: 4.125, nextDate: '2027-01-27', nextBp: 20.5, m12Bp: 61.1, asOf: '2026-12-21T06:30:00Z' }, JPY: { policy: 1.5, nextDate: '2027-01-22', nextBp: 12.8, m12Bp: 38.7, asOf: '2026-12-21T06:30:00Z' } } };
const env = coreStore({ yield2y: y2Env, series, cbPricing: cbOf(), policyRates, snaps: [prevSnap] }, now, today);
assert.deepEqual(checkEnvelope(env), []);
assert.equal(env.layer, 3); assert.equal(DATASETS['rates-read'].module, 'js/core/ratesRead.js');
assert.deepEqual(Object.keys(env.data.ccys), CCYS, 'all eight currencies, none dropped');
const C = env.data.ccys;
// USD: a level, no gap
assert.equal(C.USD.gap, null); assert.equal(C.USD.y2.date, '2026-12-21'); assert.equal(C.USD.stale, false);
// EUR: the official print keeps its date; the newest point is the estimate and says so; the gap on 12-21 is flagged estimated
assert.equal(C.EUR.y2.date, '2026-12-18'); assert.equal(C.EUR.y2.official, true);
assert.deepEqual(C.EUR.y2.newest, { level: 2.99, date: '2026-12-21', estimated: true, source: 'Bundesbank 2y Bund' });
assert.equal(C.EUR.gap.date, '2026-12-21'); assert.equal(C.EUR.gap.estimated, true); assert.equal(C.EUR.stale, false);
assert.equal(C.EUR.gap.bp, Math.round((2.99 - series.USD.at(-1).value) * 1000) / 10);
assert.ok(C.EUR.gap.chg.d1.n >= Z_MIN_N && Number.isFinite(C.EUR.gap.chg.d1.z)); assert.ok(Number.isFinite(C.EUR.gap.chg.d5.bp) && Number.isFinite(C.EUR.gap.chg.d20.bp));
// THE STALE LEG: shown with its date, flagged, never presented as current, never dropped
assert.equal(C.CHF.stale, true); assert.equal(C.CHF.y2.level, series.CHF.at(-1).value); assert.equal(C.CHF.y2.date, series.CHF.at(-1).date);
assert.match(C.CHF.staleWhy, /CHF 2y: the newest official print is dated \d{4}-\d\d-\d\d, 16 business days old \(limit 2\): CHF issuer has published nothing newer/);
assert.equal(C.CHF.gap.date, C.CHF.y2.date, 'the gap is on the stale leg\'s own date'); assert.equal(C.CHF.gap.stale, true);
assert.equal(C.GBP.stale, true); assert.equal(C.GBP.gap.stale, true);
// NZD: no series: a row all the same, with the reason
assert.equal(C.NZD.y2.level, null); assert.equal(C.NZD.stale, true); assert.match(C.NZD.staleWhy, /no 2y series held for NZD \(no source\)/); assert.equal(C.NZD.gap.ok, false);
assert.equal(C.NZD.policy.rate, 3); assert.equal(C.NZD.pricing.nextMeeting, '2027-02-10'); assert.equal(C.NZD.pricing.nextBp, null); assert.match(C.NZD.pricing.why, /no market pricing source/);
// policy and pricing
assert.deepEqual([C.EUR.policy.rate, C.EUR.policy.asOf], [2.75, '2026-12-17']); assert.match(C.EUR.policy.source, /decision print 2026-12-17/);
assert.match(C.EUR.pricing.why, /withheld by the cb-pricing check: path does not add up/); assert.equal(C.EUR.pricing.nextBp, null);
assert.equal(C.USD.pricing.nextBp, 22); assert.equal(C.USD.pricing.m12Bp, 57.1); assert.equal(C.USD.pricing.moved.since, '2026-12-21'); assert.equal(C.USD.pricing.moved.next.chgBp, 1.5);
assert.equal(C.JPY.pricing.moved.next.chgBp, 2.4); assert.equal(C.JPY.pricing.moved.m12.chgBp, 5.2);
assert.match(C.GBP.policy.warning, /disagree by 25 bp/);
// stale envelope, quality block by the conventions
assert.equal(env.stale, true); assert.match(env.staleWhy, /NZD: .*\| CHF: /);
assert.equal(env.quality.status, 'warn'); assert.equal(env.quality.byKey.USD, 'pass'); assert.equal(env.quality.byKey.CHF, 'warn');
assert.ok(env.quality.issues.some(i => i.key === 'GBP' && i.id === 'policy' && /disagree/.test(i.why)));
assert.ok(env.quality.issues.some(i => i.key === 'CHF' && i.id === 'fresh-2y'));
for (const q of QUALITY) assert.ok(q.id && q.what && (q.warn || q.fail));
// pairs: base minus quote on a date both hold
assert.deepEqual(Object.keys(env.data.pairs), PAIRS);
assert.equal(env.data.pairs.USDJPY.bp, Math.round((series.USD.at(-1).value - series.JPY.at(-1).value) * 1000) / 10); assert.equal(env.data.pairs.USDJPY.date, '2026-12-21');
assert.equal(env.data.pairs.EURUSD.bp, C.EUR.gap.bp);
assert.equal(env.data.pairs.GBPCHF.date, series.CHF.at(-1).date); assert.equal(env.data.pairs.GBPCHF.stale, true);
assert.equal(env.data.pairs.NZDUSD.ok, false);

// ── THE RANKED SENTENCES: top three by |z|, stale rows out, numbers and dates in the text, no direction words ──
{
  const m = env.data.moves;
  assert.ok(m.length >= 1 && m.length <= 3);
  for (let i = 1; i < m.length; i++) assert.ok(Math.abs(m[i - 1].z) >= Math.abs(m[i].z), 'ranked by |z|');
  assert.ok(!m.some(x => ['GBP', 'AUD', 'CHF', 'NZD'].includes(x.ccy) && x.kind === 'gap'), 'a stale gap is never ranked');
  for (const x of m) { assert.match(x.text, /\d{4}-\d\d-\d\d/); assert.match(x.text, /z [+-]\d/); assert.doesNotMatch(x.text, /bullish|bearish|should|supports|buy|sell|stronger|weaker|favou?rs/i); assert.equal(x.unusual, Math.abs(x.z) >= UNUSUAL_Z); }
  assert.match(env.data.movesNote, /3 stale 2y rows left out/);
  // priced moves with no z yet are listed apart, largest first, saying why
  assert.equal(env.data.unranked[0].ccy, 'JPY'); assert.match(env.data.unranked[0].text, /BoJ: the change priced for 12 months ahead \(to 2027-12-17\) moved \+5\.2 bp to \+43\.9 bp between the 2026-12-21 and 2026-12-22 snapshots; no z yet \(0 stored daily changes, 20 needed\)\./);
  assert.equal(sentenceOf({ kind: 'gap', ccy: 'CAD', chgBp: 4, bp: -156, fromDate: '2026-12-17', toDate: '2026-12-18', z: 1.02, n: 78 }), 'CAD 2-year gap to USD moved +4.0 bp to -156.0 bp between 2026-12-17 and 2026-12-18; z +1.02 against its own last 78 1-day changes.');
  assert.equal(sentenceOf({ kind: 'yield', ccy: 'USD', chgBp: 0, level: 4.81, fromDate: 'a', toDate: 'b', z: -0.1, n: 79 }), 'USD 2-year yield was unchanged at 4.81% between a and b; z -0.10 against its own last 79 1-day changes.');
  assert.match(sentenceOf({ kind: 'priced-next', ccy: 'EUR', chgBp: -3.1, bp: 30.8, date: '2027-02-04', fromDate: 'a', toDate: 'b', z: -1.7, n: 24 }), /^ECB: the change priced for the 2027-02-04 meeting moved -3\.1 bp to \+30\.8 bp between the a and b snapshots; z -1\.70 against its own last 24 stored daily changes\.$/);
  // a priced move WITH a z competes with the gaps
  const r = rankMoves({ USD: { y2: { stale: false, chg: { d1: { bp: 1, z: 0.2, n: 50, fromDate: 'a', toDate: 'b' } }, newest: { level: 4.8 } }, pricing: { moved: { since: 'a', next: { chgBp: 6, bp: 28, z: 2.4, n: 30, date: 'm' }, m12: { chgBp: 0.2, bp: 50, z: null, n: 3, date: 'n' } } } } }, 'b');
  assert.deepEqual(r.moves.map(x => x.kind), ['priced-next', 'yield']); assert.equal(r.moves[0].unusual, true); assert.equal(r.unranked.length, 0, 'under half a basis point is not listed');
}

// ── nothing held: an envelope all the same, every row with its reason ──
{
  const e = coreStore({}, now, today);
  assert.deepEqual(checkEnvelope(e), []); assert.equal(e.ok, false); assert.equal(e.stale, true); assert.deepEqual(e.data.moves, []);
  assert.equal(e.data.ccys.USD.y2.level, null); assert.equal(e.data.snapshots.stored, 0);
}
// ── the US 10-year and the 2s10s slope, on one date, with the window its rank is measured in ──
{
  const days = Array.from({ length: 40 }, (_, i) => new Date(Date.parse('2026-11-10T00:00:00Z') + i * 864e5)).filter(d => ![0, 6].includes(d.getUTCDay())).map(d => d.toISOString().slice(0, 10)).filter(d => d <= today);
  const us2y = days.map((date, i) => ({ date, value: 4.5 + i * 0.01 })), us10y = days.slice(0, -1).map((date, i) => ({ date, value: 4.8 + i * 0.005 }));
  const u = usCurveOf({ us2y, us10y }, today), d = days.at(-2), k = days.length - 2;
  assert.equal(u.y10.date, d); assert.equal(u.s2s10.date, d, 'the slope sits on the newest date BOTH yields hold');
  assert.ok(Math.abs(u.s2s10.bp - (30 - k * 0.5)) < 0.11); assert.equal(u.s2s10.pct, 0, 'the flattest of the window'); assert.equal(u.s2s10.n, k); assert.equal(u.s2s10.from, days[0]); assert.equal(u.s2s10.inverted, false);
  assert.ok(Math.abs(u.s2s10.chg.d5.bp + 2.5) < 0.11);
  assert.deepEqual(usCurveOf({}, today), { y10: null, s2s10: null }); assert.deepEqual(coreStore({}, now, today).data.us, { y10: null, s2s10: null });
}
// ── what was priced for one meeting before it was decided (the Helix release special) ──
{
  const row = (date, nextDate, nextBp) => ({ date, banks: { USD: { policy: 4.125, nextDate, nextBp, asOf: `${date}T06:30:00Z` } } });
  const s = [row('2027-01-25', '2027-01-27', 20), row('2027-01-26', '2027-01-27', 22), row('2027-01-27', '2027-03-17', 9)];
  assert.deepEqual(pricedBefore(s, 'USD', '2027-01-27'), { stepBp: 22, probMove: 0.88, policy: 4.125, date: '2027-01-26', asOf: '2027-01-26T06:30:00Z' }, 'the row written after the decision has rolled on and is not used');
  assert.equal(pricedBefore(s, 'USD', '2027-01-28'), null); assert.equal(pricedBefore(s, 'EUR', '2027-01-27'), null); assert.equal(pricedBefore([row('2027-01-26', '2027-01-27', -40)], 'USD', '2027-01-27').probMove, 1);
}
assert.equal(SNAP_KV, 'core_rates_read_snaps_v1');
console.log('ratesRead: ok');
