// node --test js/terminal/movedWhyCore.test.mjs: the "What moved and why" recap on fixed fixtures (session bounds, z ranking, cause matching and timing,
// held-back releases never used, "no matched cause", rates moved too, the desk's view against the move, and the view's HTML).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nyFivePm, sessionBounds, sessionDateAt, pickSession, sessionMove, pathOf, peakWindow, reactionAfter, candidateCauses, rankCauses, universe,
  yieldMoves, ratesLine, deskLine, buildMovedWhy, CB_RX, causeFits, leadCcy, moverLine, UNUSUAL_Z, REACT_MIN_SHARE } from './movedWhyCore.js';
import { shiftDate } from './fxPerfCore.js';
import { movedWhyHtml } from './movedWhyView.js';
import './callOfRecord.js';
import { setLeans } from './leansOff.js'; setLeans(true); /* the leans are off the main pages since 2027-01-01 (leansOff.js); this file checks they still work when switched on, and leansOff.test.mjs checks them off */
const { callOf } = globalThis.callOfRecord;

// weekday series ending on `end`; a deterministic wiggle of +-0.3% a day, then `last` as the final close
function series(end, n, base, { last = null, amp = 0.003 } = {}) {
  const dates = []; let d = end;
  while (dates.length < n) { const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); if (wd !== 0 && wd !== 6) dates.push(d); d = shiftDate(d, { days: 1 }); }
  dates.reverse();
  let p = base;
  return dates.map((date, i) => { p = i === dates.length - 1 && last != null ? last : p * (1 + amp * Math.sin(i * 1.7)); return { date, close: p, high: p, low: p }; });
}
const END = '2026-11-27';   // a Friday
const S = { mode: 'last', ...sessionBounds(END), partial: false, why: 'the last full day' };
const T = iso => Date.parse(iso);

test('session bounds: 17:00 New York to 17:00 New York, dated by the close; DST-safe', () => {
  assert.equal(new Date(nyFivePm('2026-11-27')).toISOString(), '2026-11-27T22:00:00.000Z');   // EST
  assert.equal(new Date(nyFivePm('2026-07-10')).toISOString(), '2026-07-10T21:00:00.000Z');   // EDT
  assert.equal(new Date(S.from).toISOString(), '2026-11-26T22:00:00.000Z');
  assert.equal(sessionDateAt(T('2026-11-27T21:59:00Z')), '2026-11-27');
  assert.equal(sessionDateAt(T('2026-11-27T22:01:00Z')), '2026-11-28');
});

test('pickSession: weekend falls back to Friday; auto waits 4 h into the session; today is partial', () => {
  const sun = pickSession({ now: T('2026-11-29T12:00:00Z'), mode: 'auto', lastDate: '2026-11-27' });
  assert.equal(sun.mode, 'last'); assert.equal(sun.date, '2026-11-27');
  const early = pickSession({ now: T('2026-11-30T00:00:00Z'), mode: 'auto', lastDate: '2026-11-27' });   // Monday session, 1 h old
  assert.equal(early.mode, 'last'); assert.match(early.why, /under 4 h/);
  const lon = pickSession({ now: T('2026-11-30T10:00:00Z'), mode: 'auto', lastDate: '2026-11-27' });
  assert.equal(lon.mode, 'today'); assert.equal(lon.date, '2026-11-30'); assert.equal(lon.partial, true); assert.equal(lon.to, T('2026-11-30T10:00:00Z'));
  assert.equal(pickSession({ now: T('2026-11-30T10:00:00Z'), mode: 'last', lastDate: '2026-11-27' }).date, '2026-11-27');
  assert.equal(pickSession({ now: T('2026-11-29T12:00:00Z'), mode: 'today', lastDate: '2026-11-27' }).mode, 'last');
});

test('sessionMove: % against the previous close, z against the past year of daily moves; too little history gives no z', () => {
  const bars = series(END, 300, 1.10, { last: 1.10 * 0.99 });
  const prev = bars.at(-2).close;
  const mv = sessionMove(bars, S, 'pct');
  assert.ok(mv.ok); assert.ok(Math.abs(mv.move - ((1.089 / prev) - 1) * 100) < 1e-9);
  assert.ok(mv.z < -2, `a 1% drop on a 0.2% day is unusual: ${mv.z}`);
  assert.equal(sessionMove(series(END, 60, 1.1), S, 'pct').z, null);
  const today = { mode: 'today', ...sessionBounds('2026-11-30'), partial: true };
  const t = sessionMove(bars, today, 'pct', { last: 1.0 });
  assert.equal(t.prevDate, END); assert.ok(t.move < -8);
});

// M15 bars of the session: flat, then a 0.8% drop in the hour from 13:30 UTC, then flat
function m15Drop(prev) {
  const out = [];
  for (let t = S.from; t < S.to; t += 15 * 60_000) {
    const h = (t - T('2026-11-27T13:30:00Z')) / 3600e3;
    const p = h < 0 ? prev : h < 1 ? prev * (1 - 0.008 * ((h * 4 + 1) / 4)) : prev * 0.99;
    out.push({ time: t / 1000, close: p });
  }
  return out;
}

test('peakWindow finds the hour of the drop; reactionAfter measures the 30 min after a time', () => {
  const pts = pathOf(m15Drop(1.1), S, 1.1);
  const pk = peakWindow(pts, -1, 'pct');
  assert.ok(pk.from >= T('2026-11-27T13:15:00Z') && pk.from <= T('2026-11-27T13:45:00Z'), new Date(pk.from).toISOString());
  assert.ok(pk.move < -0.6 && pk.share > 0.6);
  assert.ok(reactionAfter(pts, T('2026-11-27T13:30:00Z'), 'pct') < -0.3);
  assert.equal(reactionAfter(pts, T('2026-11-27T03:00:00Z'), 'pct'), 0);
  assert.equal(peakWindow(pts, 0, 'pct'), null);
});

const ECO = [
  { ms: T('2026-11-27T13:30:00Z'), ccy: 'USD', country: 'USD', event: 'Core CPI m/m', impact: 'high', status: 'released', actual: '0.5%', estimate: '0.3%', surpriseText: '+0.2', surprise: 0.2, z: 1.8, held: false },
  { ms: T('2026-11-27T13:30:00Z'), ccy: 'USD', country: 'USD', event: 'Retail Sales m/m', impact: 'high', status: 'released', actual: '9.9%', estimate: '0.4%', surpriseText: '+9.5', held: true, heldBy: 'reader' },
  { ms: T('2026-11-27T09:00:00Z'), ccy: 'EUR', country: 'EUR', event: 'German Ifo', impact: 'medium', status: 'released', actual: '88.1', estimate: '88.0', surpriseText: '+0.1', z: 0.1, held: false },
  { ms: T('2026-11-27T15:00:00Z'), ccy: 'USD', country: 'USD', event: 'FOMC Member Waller Speaks', impact: 'medium', status: 'past', actual: null, estimate: null, held: false },
  { ms: T('2026-11-27T15:30:00Z'), ccy: 'USD', country: 'USD', event: 'Crude Oil Inventories', impact: 'medium', status: 'released', actual: '-2.1M', estimate: '0.5M', surpriseText: '-2.6M', z: -1.2, held: false },
  { ms: T('2026-11-25T13:30:00Z'), ccy: 'USD', country: 'USD', event: 'GDP q/q', impact: 'high', status: 'released', actual: '3.0%', estimate: '2.0%', z: 2, held: false },   // another day
  { ms: T('2026-11-27T10:00:00Z'), ccy: 'JPY', country: 'JPY', event: 'Tokyo CPI', impact: 'low', status: 'released', actual: '2.0%', estimate: '2.0%', held: false },   // low impact
];
const NEWS = [
  { ms: T('2026-11-27T13:36:00Z'), title: 'Dollar jumps after hot US CPI', source: 'Reuters', read: { tier: 1, impact: { USD: 2 } } },
  { ms: T('2026-11-27T13:36:00Z'), title: 'Dollar jumps after hot US CPI', source: 'Reuters', read: { tier: 1, impact: { USD: 2 } } },   // the same story twice
  { ms: T('2026-11-27T08:00:00Z'), title: 'Stocks drift ahead of data', source: 'Bloomberg', tier: 2 },
  { ms: T('2026-11-27T11:00:00Z'), title: 'Euro steadies near lows', source: 'FXStreet', tier: 3 },   // tier 3: not a cause
  { ms: T('2026-11-27T12:00:00Z'), title: 'Oil slips as OPEC weighs output', source: 'Reuters', tier: 2 },
];
const SPEECH = [{ bank: 'ECB', ccy: 'EUR', speaker: 'Lane', title: 'Monetary policy in a changing world', date: '2026-11-27T00:00:00.000Z', score: -0.4 }];

test('candidate causes: held-back releases are never causes and are counted; other days and low impact are dropped', () => {
  const { causes, held } = candidateCauses({ eco: ECO, news: NEWS, speeches: SPEECH }, S);
  assert.equal(held, 1);
  assert.ok(!causes.some(c => /Retail Sales/.test(c.text)), 'the held-back Retail Sales row must never be a cause');
  assert.ok(!causes.some(c => /GDP|Tokyo CPI|Euro steadies/.test(c.text)));
  const cpi = causes.find(c => /Core CPI/.test(c.text));
  assert.equal(cpi.kind, 'release'); assert.match(cpi.text, /0\.5% vs 0\.3% expected \(surprise \+0\.2, z \+1\.8\)/);
  assert.equal(causes.find(c => /Waller/.test(c.text)).kind, 'cb');
  const sp = causes.find(c => /Lane/.test(c.text)); assert.equal(sp.kind, 'cb'); assert.equal(sp.timed, false); assert.match(sp.text, /dovish/);
  assert.ok(CB_RX.test('BoE Gov Bailey Speaks') && CB_RX.test('Fed Interest Rate Decision') && !CB_RX.test('Core CPI m/m'));
});

test('rankCauses: the release at the move ranks first, news is matched by title, and the timing words are honest', () => {
  const U = Object.fromEntries(universe().map(m => [m.id, m]));
  const { causes } = candidateCauses({ eco: ECO, news: NEWS, speeches: SPEECH }, S);
  const pts = pathOf(m15Drop(1.1), S, 1.1), pk = peakWindow(pts, -1, 'pct');
  const r = rankCauses(causes, U.EURUSD, { pts, peak: pk, dir: -1, dayMove: -1 });
  assert.match(r[0].text, /Core CPI/); assert.equal(r[0].timing, 'at the move'); assert.equal(r[0].time, '13:30');
  const dollar = r.filter(c => /Dollar jumps/.test(c.text)); assert.equal(dollar.length, 1, 'the same headline twice is one cause');
  assert.equal(dollar[0].timing, 'at the move'); assert.equal(dollar[0].readWith, true, 'USD up = EUR/USD down: the read pointed the move\'s way');
  assert.equal(r.find(c => /Ifo/.test(c.text)).timing, 'earlier in the session');
  assert.ok(!r.some(c => /Crude|Oil slips/.test(c.text)), 'an oil inventory row is not a EUR/USD cause');
  // day level: no bars, every cause is "same day"
  assert.ok(rankCauses(causes, U.EURUSD, {}).every(c => c.timing === 'same day'));
  // oil: only the oil row and the oil headline, never the Fed speaker
  const oil = rankCauses(causes, U.WTI, {});
  assert.deepEqual(oil.map(c => c.kind).sort(), ['news', 'release']);
  // an index: the equity headline names it
  assert.ok(rankCauses(causes, U.SPX500, {}).some(c => /Stocks drift/.test(c.text)) === false, '"Stocks" alone does not name the S&P');
});

test('pickSession: on Christmas Day the last traded session is shown, never an empty "today"', () => {
  for (const mode of ['auto', 'today']) { const s = pickSession({ now: T('2026-12-25T08:10:00Z'), mode, lastDate: '2026-12-24' }); assert.equal(s.mode, 'last'); assert.equal(s.date, '2026-12-24'); assert.equal(s.partial, false); }
  assert.equal(pickSession({ now: T('2027-01-01T10:00:00Z'), mode: 'auto', lastDate: null }).date, '2026-12-31');
  assert.equal(pickSession({ now: T('2026-12-24T12:00:00Z'), mode: 'auto', lastDate: '2026-12-23' }).mode, 'today');
});

test('yield moves and the rates line: spread for a pair, "the same way" when rates back the move', () => {
  const y = { USD: { y2: series(END, 300, 4.0, { last: null, amp: 0.002 }), y10: [] }, EUR: { y2: series(END, 300, 2.0, { amp: 0.002 }), y10: [] } };
  y.USD.y2[y.USD.y2.length - 1] = { ...y.USD.y2.at(-1), close: y.USD.y2.at(-2).close + 0.10 };
  y.EUR.y2[y.EUR.y2.length - 1] = { ...y.EUR.y2.at(-1), close: y.EUR.y2.at(-2).close + 0.01 };
  const ym = yieldMoves(y, END);
  assert.equal(ym.USD2y.bp, 10); assert.equal(ym.EUR2y.bp, 1);
  const U = Object.fromEntries(universe().map(m => [m.id, m]));
  const line = ratesLine(U.EURUSD, ym, -1, S);
  assert.equal(line.with, true); assert.match(line.text, /Euro area AAA 2y \+1\.0 bp.*, US 2y \+10\.0 bp/); assert.match(line.text, /2y spread moved −9\.0 bp for EUR: rates moved the same way/);
  assert.equal(ratesLine(U.WTI, ym, -1, S), null);
  assert.match(ratesLine(U.USDJPY, {}, 1, S).text, /no US 2y \/ Japan 2y print dated 2026-11-27/);
});

test('deskLine: the call of record against the move, evidence wording', () => {
  const mover = { label: 'EUR/USD', move: -1 };
  // the call of record is the kept bias system's (owner 2026-12-22): cards carry `call`; a desk card of the old shape is not a call
  assert.equal(deskLine(callOf('EURUSD', { rating: 'SHORT', call: 'SHORT', label: 'SHORT' }), mover).text, 'the call is short EUR/USD: the move went its way');
  assert.equal(deskLine(callOf('EURUSD', { rating: 'LONG', call: 'LONG' }), mover).rel, 'against');
  assert.match(deskLine(callOf('EURUSD', { rating: 'LONG', call: 'LONG', label: 'LEAN BULLISH', grade: 'untested lean' }), mover).text, /\(lean bullish, untested lean\): the move went against it/);
  assert.equal(deskLine(callOf('EURUSD', { rating: 'FLAT', call: 'FLAT' }), mover).rel, 'flat');
  assert.equal(deskLine(callOf('EURUSD', { rating: 'SHORT', size: 0.5 }), mover), null, 'a desk-run card of the old shape gives no line');
  assert.equal(deskLine(callOf('EURUSD', null), mover), null);
});

test('buildMovedWhy: ranks by |z|, attaches causes, says "no matched cause" honestly, and lists what it skipped', () => {
  const bars = {
    EURUSD: series(END, 300, 1.10, { last: 1.10 * 0.99 }),
    USDJPY: series(END, 300, 150, { last: 150 * 1.004 }),
    NZDCHF: series(END, 300, 0.50, { last: 0.50 * 1.012 }),   // a big move with nothing printed for NZD or CHF
    GOLD: series(END, 60, 2000),                              // too short for a z
  };
  bars.EURUSD = bars.EURUSD.map((b, i, a) => (i === a.length - 1 ? b : { ...b, close: b.close }));
  const prevE = bars.EURUSD.at(-2).close;
  const out = buildMovedWhy({ bars, m15: { EURUSD: m15Drop(prevE) }, eco: ECO, news: NEWS, speeches: SPEECH, session: S, now: T('2026-11-29T12:00:00Z'), top: 10 });
  assert.ok(out.ok); assert.equal(out.session.date, END); assert.equal(out.heldBack, 1);
  const ids = out.movers.map(m => m.id);
  assert.ok(ids.indexOf('NZDCHF') < ids.indexOf('USDJPY') && ids.indexOf('EURUSD') < ids.indexOf('USDJPY'), ids.join(','));
  const e = out.movers.find(m => m.id === 'EURUSD');
  assert.equal(e.intraday, true); assert.match(e.causes[0].text, /Core CPI/); assert.match(e.line, /^EUR\/USD −1\.\d\d% \(z −\d/); assert.match(e.line, /at 13:30, at the move$/);
  assert.ok(e.causes.length <= 4);
  const nz = out.movers.find(m => m.id === 'NZDCHF');
  assert.equal(nz.noCause, true); assert.match(nz.line, /no matched cause$/); assert.equal(nz.intraday, false);
  assert.ok(out.skipped.some(s => s.id === 'GOLD' && /no z/.test(s.why)));
  assert.ok(!JSON.stringify(out.movers).includes('Retail Sales'));
});

test('movedWhyHtml: top 5 with "show all", the desk line, escapes text, and an honest empty state', () => {
  const movers = Array.from({ length: 8 }, (_, i) => ({ id: i ? `X${i}` : 'EURUSD', label: i ? `X${i}` : 'EUR/USD', group: 'fx', unit: 'pct', move: -1 + i * 0.1, z: -3 + i * 0.2, intraday: false, causes: i ? [] : [{ kind: 'release', time: '13:30', timing: 'at the move', text: 'USD Core CPI <b>0.5%</b>' }], noCause: !!i, rates: i ? null : { text: 'rates moved too: US 2y +10.0 bp', with: true } }));
  const p = { ok: true, session: { mode: 'last', date: END, why: 'the last full day' }, movers, ranked: 40, heldBack: 1, skipped: [] };
  const html = movedWhyHtml(p, { max: 5, callOf: m => (m === 'EURUSD' ? callOf(m, { rating: 'SHORT', call: 'SHORT' }) : null) });
  const visible = html.split('<div class="mw-more" hidden>')[0];
  assert.equal((visible.match(/class="mw-row"/g) ?? []).length, 5);
  assert.equal((html.match(/class="mw-row"/g) ?? []).length, 8, 'the rest are in the folded block');
  assert.match(html, /data-mw-all/); assert.match(html, /Show all 8/);
  assert.match(html, /the call is short EUR\/USD: the move went its way/);
  assert.match(html, /&lt;b&gt;0\.5%&lt;\/b&gt;/); assert.ok(!html.includes('<b>0.5%</b>'));
  assert.match(html, /no matched cause/);
  assert.match(html, /1 held-back release not used/);
  assert.equal((movedWhyHtml(p, { max: 0 }).match(/class="mw-row"/g) ?? []).length, 8);
  const two = { ...p, movers: [{ ...movers[0], causes: [1, 2, 3].map(i => ({ kind: 'news', time: '1' + i + ':00', timing: 'same day', text: `story ${i}` })) }] };
  assert.match(movedWhyHtml(two, { maxCauses: 2 }), /\+1 more matched/); assert.ok(!movedWhyHtml(two, { maxCauses: 2 }).includes('story 3'));
  assert.match(movedWhyHtml({ ok: false, error: 'boom' }), /boom/);
  assert.match(movedWhyHtml({ ok: true, movers: [], session: { date: END } }), /No market moved/);
});

test('a headline led by another currency is not a cause for gold or a dollar pair (live 27 Nov: an AUD story naming the Fed was gold\'s cause)', () => {
  const t = 'Australian Dollar edges higher to near 0.6650 amid upside CPI surprise, hawkish Fed backdrop';
  assert.equal(leadCcy(t), 'AUD');
  const gold = { id: 'GOLD', group: 'metal', ccys: ['USD'], news: [/\b(gold|XAU|bullion|precious)\b/i, /\bFed\b/i] };
  const eurusd = { id: 'EURUSD', group: 'fx', ccys: ['EUR', 'USD'], news: [/\beuro\b/i, /\bFed\b/i] };
  const audusd = { id: 'AUDUSD', group: 'fx', ccys: ['AUD', 'USD'], news: [/\bAustralian?\b/i, /\bFed\b/i] };
  assert.equal(causeFits({ kind: 'news', title: t }, gold), false);
  assert.equal(causeFits({ kind: 'news', title: t }, eurusd), false);
  assert.equal(causeFits({ kind: 'news', title: t }, audusd), true);
  assert.equal(causeFits({ kind: 'news', title: 'Gold jumps as the Fed signals a pause' }, gold), true);
});

test('a release the market did not move on is "no reaction": it ranks last and is never the cause in the summary (owner 2026-12-21)', () => {
  const U = Object.fromEntries(universe().map(m => [m.id, m]));
  const { causes } = candidateCauses({ eco: ECO, news: NEWS, speeches: SPEECH }, S);
  const pts = pathOf(m15Drop(1.1), S, 1.1), pk = peakWindow(pts, -1, 'pct');
  const r = rankCauses(causes, U.EURUSD, { pts, peak: pk, dir: -1, dayMove: -1 });
  const ifo = r.find(c => /Ifo/.test(c.text));
  assert.equal(ifo.noReact, true, 'Ifo printed hours before the drop and the pair did not move on it');
  assert.equal(r.find(c => /Core CPI/.test(c.text)).noReact, false, 'a cause at the move is never marked no reaction');
  const firstFlat = r.findIndex(c => c.noReact);
  assert.ok(r.slice(firstFlat).every(c => c.noReact), 'everything after the first no-reaction cause is one too: they rank last');
  assert.ok(rankCauses(causes, U.EURUSD, {}).every(c => c.noReact === false), 'with no intraday bars nothing is measured, so nothing is marked');
  assert.equal(moverLine({ label: 'EUR/USD', move: -1, unit: 'pct', z: -3, causes: [ifo] }), 'EUR/USD −1.00% (z −3.0): nothing matched that it reacted to');
  assert.match(moverLine({ label: 'EUR/USD', move: -1, unit: 'pct', z: -3, causes: [ifo, r[0]].reverse() }), /Core CPI/);
  assert.match(moverLine({ label: 'EUR/USD', move: -1, unit: 'pct', z: -3, causes: [ifo, r[0]] }), /Core CPI/, 'the summary skips a no-reaction item even when it is listed first');
  assert.ok(UNUSUAL_Z === 1 && REACT_MIN_SHARE === 0.1);
});

test('a quiet day says so: movers under z 1 are not ranked as news, pending yields are not repeated on every row', () => {
  const mk = (id, z, extra = {}) => ({ id, label: id, group: 'fx', unit: 'pct', move: z * 0.3, z, intraday: true, causes: [], noCause: true, rates: null, ...extra });
  const flat = { kind: 'release', time: '00:30', timing: 'earlier in the session', text: 'AUD Housing Credit 0.6%', react: 0.002, noReact: true };
  const real = { kind: 'release', time: '13:30', timing: 'at the move', text: 'USD Core CPI 0.5%', react: -0.4, noReact: false };
  const pend = { text: 'rates: no UK 2y print dated 2026-12-21 yet (the issuers publish a day late)', with: null, legs: [], pending: true };
  const quiet = { ok: true, ranked: 49, unusual: 0, session: { mode: 'today', date: '2026-12-21', partial: true, why: 'today so far' }, movers: [mk('GBPAUD', -0.9, { causes: [flat], rates: pend }), mk('AUDNZD', 0.9, { causes: [flat] }), mk('X3', 0.4)] };
  const q = movedWhyHtml(quiet, { max: 5, maxCauses: 2 });
  assert.match(q, /<b>Nothing unusual so far\.<\/b> No market has moved more than one ordinary day's move; the largest is GBPAUD −0\.27% \(0\.9 times a usual day\)/);
  assert.match(q, /nothing unusual<\/span>/); assert.match(q, /A part day is measured against full days/);
  const open = q.slice(0, q.indexOf('class="mw-more"'));
  assert.ok(!/class="mw-row/.test(open), 'no mover is listed up front on a quiet day');
  assert.match(q, /Show all 3/); assert.equal((q.match(/class="mw-row mw-ord"/g) ?? []).length, 3, 'they are all still there behind "show all"');
  assert.ok(!/no UK 2y print/.test(q), 'the pending-yields line is not printed on the row');
  assert.match(q, /some countries have not published their official yield for that day yet/);
  assert.match(q, /no cause it reacted to: 1 item printed that session and the market did not move on it/);
  assert.ok(!/AUD Housing Credit/.test(q), 'the short form does not list what drew no reaction');
  // a day with real movers: they lead, the ordinary ones wait behind "show all", and the long form keeps everything under a divider
  const busy = { ...quiet, unusual: 2, movers: [mk('EURUSD', -2.4, { causes: [real, flat] }), mk('GOLD', 1.3), ...quiet.movers] };
  const b = movedWhyHtml(busy, { max: 5, maxCauses: 2 }), bOpen = b.slice(0, b.indexOf('class="mw-more"'));
  assert.ok(!/Nothing unusual/.test(b)); assert.match(b, /2 moved more than a usual day<\/span>/);
  assert.equal((bOpen.match(/class="mw-row"/g) ?? []).length, 2); assert.ok(!/mw-ord/.test(bOpen));
  assert.match(bOpen, /USD Core CPI/); assert.match(bOpen, /1 other item printed that session with no reaction/);
  const w = movedWhyHtml(busy, { max: 0 });
  assert.equal((w.match(/class="mw-row/g) ?? []).length, 5); assert.match(w, /Inside an ordinary day's move/);
  assert.match(w, /AUD Housing Credit 0\.6% <span class="mw-nr"[^>]*>· no reaction \(\+0\.00% in 30 min\)/, 'the long form lists it, marked');
  assert.ok(w.indexOf('GOLD') < w.indexOf('Inside an ordinary') && w.indexOf('Inside an ordinary') < w.indexOf('GBPAUD'));
  // a payload from before this change (no flags) still draws: unusual is read from z
  assert.equal((movedWhyHtml({ ok: true, session: {}, movers: [{ id: 'A', label: 'A', unit: 'pct', move: 1, z: 2.2, causes: [] }] }, { max: 5 }).match(/class="mw-row"/g) ?? []).length, 1);
});

test('buildMovedWhy marks each mover unusual or not and counts them', () => {
  const END2 = END, bars = { EURUSD: series(END2, 300, 1.1, { last: 1.1 * 0.98 }), GBPUSD: series(END2, 300, 1.3) };
  const out = buildMovedWhy({ bars, session: S, now: T('2026-11-28T09:00:00Z') });
  const eur = out.movers.find(m => m.id === 'EURUSD'), gbp = out.movers.find(m => m.id === 'GBPUSD');
  assert.equal(eur.unusual, true); assert.equal(gbp.unusual, Math.abs(gbp.z) >= 1);
  assert.equal(out.unusual, out.movers.filter(m => m.unusual).length);
  assert.equal(eur.noReaction, false); assert.match(out.note, /no reaction/);
});

test('an index is not given a currency-led or other-asset headline as its cause, and a cause never comes after the move', async () => {
  const { causeFits, rankCauses } = await import('./movedWhyCore.js');
  const nq = { group: 'index', ccys: ['USD'], news: [/nasdaq|tech stocks/i, /\bUS\b|Fed|inflation/i], unit: '%' };
  assert.equal(causeFits({ kind: 'news', title: 'Euro remains subdued as traders await US inflation data' }, nq), false);
  assert.equal(causeFits({ kind: 'news', title: 'Gold remains under pressure as US yields rise' }, nq), false);
  assert.equal(causeFits({ kind: 'news', title: 'Nasdaq slides as chip stocks sell off' }, nq), true);
  assert.equal(causeFits({ kind: 'news', title: 'Fed officials signal another hike' }, nq), true);
  const peak = { from: 1_000_000, to: 1_000_000 + 3600_000 }, pts = [[peak.from, 100], [peak.to, 99], [peak.to + 3600_000, 99]];
  const late = { kind: 'cb', ccy: 'USD', ms: peak.to + 20 * 60_000, timed: true, text: 'late print', weight: 0.5 };
  const [r] = rankCauses([late], { ...nq, news: [] }, { pts, peak, dir: -1, dayMove: -1 });
  assert.notEqual(r.timing, 'at the move');
});

// 2026-12-29: the recap said "nothing unusual" on a morning platinum and palladium were up over 4%: its universe had 46 markets and none of the live
// layer's other commodities or bitcoin. Every market /api/market-live reads is in the recap's universe, and a market that cannot be ranked is named.
test('the recap ranks every market the live layer shows, says which it could not rank, and a cause after the move is not its cause', () => {
  const live = 'EURUSD GBPUSD USDJPY AUDUSD NZDUSD USDCAD USDCHF GBPJPY EURGBP EURJPY EURCHF GBPCHF AUDJPY CADJPY EURAUD EURCAD EURNZD GBPAUD GBPCAD AUDCAD NZDCAD NZDJPY GBPNZD AUDNZD AUDCHF NZDCHF CADCHF CHFJPY EURNOK EURSEK USDNOK USDSEK NQ SPX500 US30 US2000 DE30 UK100 GOLD SILVER COPPER PLATINUM PALLADIUM WTI BRENT NATGAS SOYBEAN WHEAT CORN SUGAR BTCUSD'.split(' ');
  const U = new Map(universe().map(m => [m.id, m]));
  assert.deepEqual(live.filter(id => !U.has(id)), []);
  // a US payrolls print is not a platinum cause; a platinum headline is
  const plat = U.get('PLATINUM');
  const [c] = rankCauses([{ kind: 'release', ccy: 'USD', event: 'Non-Farm Payrolls', ms: 1, timed: true, text: 'USD NFP', weight: 1 }, { kind: 'news', ms: 2, timed: true, title: 'Platinum jumps 4% on supply fears', text: 'Platinum jumps 4% on supply fears', weight: 1 }], plat, {});
  assert.equal(c.kind, 'news');
  const html = movedWhyHtml({ ok: true, ranked: 55, rankedPrices: 50, priceUniverse: 51, unusual: 0, session: { mode: 'today', date: '2026-12-29', partial: true, why: 'today so far' }, session0: { fromHm: '22:00', fromDay: 'Mon' },
    skipped: [{ id: 'BTCUSD', label: 'Bitcoin', group: 'crypto', why: 'no daily bars' }, { id: 'USD2y', why: 'no print dated 2026-12-29' }],
    movers: [{ id: 'EURAUD', label: 'EUR/AUD', group: 'fx', unit: 'pct', move: -0.18, z: -0.5, unusual: false, peak: { fromHm: '06:30', toHm: '07:15', move: -0.21, share: 1.18 },
      causes: [{ kind: 'news', time: '08:48', timing: 'later in the session', after: true, text: 'Euro revisits low', react: -0.02, noReact: false }] }] }, { maxCauses: 2 });
  assert.match(html, /None of the 55 markets ranked here has moved/);
  assert.match(html, /not ranked: Bitcoin \(no daily bars\)/);
  assert.match(html, /since the New York close \(22:00 London Mon\)/);
  assert.match(html, /more than the net move: part was given back after/);
  assert.doesNotMatch(html, /118% of the move/);
  assert.match(html, /came after its biggest part/);
});

// 2026-12-29: platinum rose 4.9% and came back to +1.2% and the panel, which ranks the net move only, said nothing.
test('a round trip is a second fact beside the ranking, and a late headline is never what moved it', async () => {
  const { daySwings, withLiveDay, rankCauses, moverLine } = await import('./movedWhyCore.js');
  const markets = { PLATINUM: { open: 100, hi: 104.9, lo: 99.8, highU: 4.2, lowU: -0.2, chgPct: 1.2, nowU: 1.0 }, EURUSD: { open: 1, hi: 1.001, lo: 0.9995, highU: 0.5, lowU: -0.2, chgPct: 0.1, nowU: 0.5 },
    WHEAT: { open: 100, hi: 100.1, lo: 98, highU: 0.1, lowU: -2.1, chgPct: -1.9, nowU: -2 } };
  const sw = daySwings(markets);
  assert.deepEqual(sw.rows.map(r => r.id), ['PLATINUM', 'WHEAT'], 'a market inside its usual move is not a swing');
  assert.equal(sw.rows[0].pct, 4.9); assert.equal(sw.rows[0].roundTrip, true); assert.equal(sw.rows[1].roundTrip, false); assert.equal(sw.rows[1].dir, -1);
  const data = { ok: true, session: { mode: 'today', date: '2026-12-29' }, movers: [{ id: 'EURUSD', label: 'EUR/USD', group: 'fx', unit: 'pct', move: 0.3, z: 0.6, causes: [] }] };
  const out = withLiveDay(data, { date: '2026-12-29', markets });
  assert.equal(out.movers[0].sinceMidnight, 0.1); assert.equal(out.movers[0].move, 0.3, 'the ranking and its figure are untouched');
  assert.equal(withLiveDay(data, { date: '2026-12-28', markets }).swings, undefined, 'never two different days on one panel');
  const h = movedWhyHtml(out, { max: 0 });
  assert.match(h, /Platinum<\/b> rose as much as <span class="mono">4\.90%/); assert.match(h, /76% given back/); assert.match(h, /since 00:00 London\)/);
  // GBP/CAD: the biggest part was 07:15 to 08:15; the market moved again after an 11:26 headline
  const T = h2 => Date.UTC(2026, 11, 29, 0) + h2 * 3600e3, pts = [[7.25, 100], [8.25, 100.3], [11.25, 100.3], [11.75, 100.42], [12, 100.42]].map(([t, p]) => ({ t: T(t), p }));
  const m = { group: 'fx', ccys: ['GBP', 'CAD'], news: [/Britain/], unit: 'pct' }, peak = { from: T(7.25), to: T(8.25) };
  const [c] = rankCauses([{ kind: 'news', ms: T(11.43), timed: true, title: 'Britain says', text: 'Britain says', weight: 0.5 }], m, { pts, peak, dir: 1, dayMove: 0.4 });
  assert.equal(c.after, true); assert.equal(c.laterPush, true); assert.equal(c.timing, 'later in the session');
  assert.match(moverLine({ label: 'GBP/CAD', move: 0.4, unit: 'pct', z: 1.1, causes: [c], peak: { fromHm: '07:15', toHm: '08:15' } }), /came after the biggest part of the move \(07:15 to 08:15\)/);
});
test('a related yield that did not move is said so, with the same issuer\'s 10-year when that one did (2026-12-30)', () => {
  const s = { date: '2026-12-29' }, m = { group: 'fx', ccys: ['EUR', 'USD'], rates: [['USD', 'y2', -1]] };
  const t = ratesLine(m, { USD2y: { bp: 0, z: 0 }, USD10y: { bp: 3, z: 0.5 } }, -1, s).text;
  assert.match(t, /^the related yields did not move: US 2y 0\.0 bp; US 10y \+3\.0 bp$/); assert.doesNotMatch(t, /moved too/);
});
test('US and Canadian yields that moved together take one row on World, and every other row stays (2 Jan 2027)', async () => {
  const { yieldStory, movedWhyHtml } = await import('./movedWhyView.js'), y = (id, label, move, z) => ({ id, label, group: 'yield', unit: 'bp', move, z, unusual: true, causes: [] }), cu = { id: 'COPPER', label: 'Copper', group: 'commodity', unit: 'pct', move: 9.5, z: 5.4, unusual: true, causes: [] };
  const M = [cu, y('USD10y', 'US 10y', 15, 3.2), y('USD2y', 'US 2y', 15, 2.9), y('CAD10y', 'Canada 10y', 11, 2.4)], h = movedWhyHtml({ ok: true, session: { mode: 'last', date: '2026-12-31' }, movers: M }, { max: 4, groupYields: true });
  assert.equal((h.match(/class="mw-row/g) ?? []).length, 2); assert.match(h, /US and Canadian yields/); assert.match(h, /US 10-year \+0\.15, US 2-year \+0\.15, Canada 10-year \+0\.11/); assert.equal((movedWhyHtml({ ok: true, session: {}, movers: M }, { max: 4 }).match(/class="mw-row/g) ?? []).length, 4); assert.equal(yieldStory([M[1]]), null);
});
