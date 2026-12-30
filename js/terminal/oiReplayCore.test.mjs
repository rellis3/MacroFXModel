// js/terminal/oiReplayCore.test.mjs: the pure half of the terminal's OI Replay tab.   node --test js/terminal/oiReplayCore.test.mjs
// The day, touch, reaction and ghost rules are ports of oi-replay.html; these tests pin them, and pin that a replay clock never shows anything after itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from './oiReplayCore.js';
import { TOKENS as THEME_TOKENS } from './themes.js';

const pad = n => String(n).padStart(2, '0');
// 15-minute candles for one London day (07:00 -> 07:00), price given by f(i)
function candles(date, f, { from = 7, n = 96 } = {}) {
  const out = [], t0 = Date.parse(`${date}T${pad(from)}:00:00Z`);
  for (let i = 0; i < n; i++) {
    const x = new Date(t0 + i * 900e3), [o, h, l, c] = f(i);
    out.push({ datetime: `${x.toISOString().slice(0, 10)} ${x.toISOString().slice(11, 19)}`, open: o, high: h, low: l, close: c });
  }
  return out;
}
const line = (type, price, extra = {}) => ({ src: 'profile', type, price, strength: 0.8, rank: 1, book: 'd0_1', label: type.toUpperCase(), sig: 0, ...extra });
// a capture at 06:45 UTC on a winter day (London = UTC), spot 100, one-day move 4
const cap = (date, lines, extra = {}) => ({ spot: 100, dayMove: 4, dayMoveSource: 'forecast', savedAtMs: Date.parse(`${date}T06:45:00Z`), lines, flips: { main: { gammaFlip: 99, gexFlip: 101 } }, ...extra });
// price walks 100 -> 104 by bar 16, back to 100 by bar 32, then flat
const walk = i => { const p = i <= 16 ? 100 + i * 0.25 : i <= 32 ? 104 - (i - 16) * 0.25 : 100; return [p, p + 0.1, p - 0.1, p]; };

test('time: a candle belongs to the 07:00 -> 07:00 London day; labels read London time and a blind day shows no date', () => {
  assert.equal(K.sessOf(K.chartT({ datetime: '2026-12-18 06:59:00' })), '2026-12-17');
  assert.equal(K.sessOf(K.chartT({ datetime: '2026-12-18 07:00:00' })), '2026-12-18');
  const t = K.chartT({ datetime: '2026-12-18 14:05:00' });
  assert.equal(K.hhmm(t), '14:05');
  assert.equal(K.timeLabel(t), 'Fri 18 Dec 14:05');
  assert.equal(K.timeLabel(t, true), '14:05');
  assert.equal(K.tickLabel(t, 0), '18 Dec'); assert.equal(K.tickLabel(t, 0, true), '14:05');
  assert.equal(K.dayLabel('2026-12-18'), 'Fri 18 Dec 2026');
  assert.equal(K.wallSec(Date.parse('2026-07-01T06:45:00Z')), Date.parse('2026-07-01T07:45:00Z') / 1000, 'summer: London is UTC+1');
});

test('sessions: Asia is 00:00 to 06:00 London, no bands at the weekend', () => {
  const a = Date.parse('2026-12-18T00:00:00Z') / 1000, bands = K.sessionBands(a, a + 3 * K.DAY);
  const asia = bands.find(b => b.id === 'asia');
  assert.equal(asia.b - asia.a, 6 * 3600);
  assert.deepEqual([...new Set(bands.map(b => new Date(b.a * 1000).getUTCDay()))].sort(), [1, 5], 'Fri and Mon only');
});

test('buildDays: lines count from the capture, a touch is the first bar that trades through, a weekend carries the last capture', () => {
  const vals = [...candles('2026-12-17', walk), ...candles('2026-12-18', walk)];
  const { days, barTimes } = K.buildDays(vals, { '2026-12-17': cap('2026-12-17', [line('call_wall', 102), line('put_wall', 95), line('max_pain', 100.05)]) });
  assert.equal(days.length, 2); assert.equal(barTimes.length, 192);
  const [d, d2] = days;
  assert.equal(K.hhmm(d.act), '07:00', 'the capture landed before 07:00, so the day counts from 07:00');
  assert.equal(d.dm, 4); assert.equal(d.open, 100); assert.ok(Math.abs(d.high - 104.1) < 1e-9);
  const [cw, mp, pw] = [d.lines.find(l => l.type === 'call_wall'), d.lines.find(l => l.type === 'max_pain'), d.lines.find(l => l.type === 'put_wall')];
  assert.equal(K.hhmm(cw.touchT), '09:00', '100 + 8 x 0.25 = 102 at bar 8');
  assert.equal(pw.touchT, null);
  assert.equal(K.hhmm(mp.touchT), '07:00', 'touched on the first bar');
  assert.equal(d2.carried, '2026-12-17', 'no capture on the 18th: the last one within three days is carried');
  assert.equal(d2.act, d2.w0);
});

test('buildDays: a capture that lands after 07:00 starts the lines then, and nothing before it counts as a touch', () => {
  const vals = candles('2026-12-17', walk);
  const late = cap('2026-12-17', [line('call_wall', 102)]); late.savedAtMs = Date.parse('2026-12-17T11:36:00Z');
  const d = K.buildDays(vals, { '2026-12-17': late }).days[0];
  assert.equal(K.hhmm(d.act), '11:36');
  assert.equal(K.hhmm(d.lines[0].touchT), '13:00', 'price crossed 102 on the way up at 09:00 (before the capture) and again on the way down at 13:00');
});

test('reaction: back 0.25 day-move the way price came = reacted, through = not; a bar that does both counts as through', () => {
  const d = K.buildDays(candles('2026-12-17', walk), { '2026-12-17': cap('2026-12-17', [line('call_wall', 102), line('gamma_peak', 103.9)]) }).days[0];
  const cw = d.lines.find(l => l.type === 'call_wall'), gp = d.lines.find(l => l.type === 'gamma_peak');
  assert.deepEqual([cw.react.touched, cw.react.reacted], [true, false], 'came from below, went 1 through before 1 back');
  assert.equal(K.hhmm(cw.react.t), '10:00');
  assert.deepEqual([gp.react.touched, gp.react.reacted], [true, true], 'touched near the top, fell 1 back before 1 through');
  const both = { live: [[0, 10, 10, 10, 10], [1, 10, 11, 9.9, 10.5], [2, 10.5, 13, 9, 11]], dm: 4 };
  assert.equal(K.reaction(both, 10.9).reacted, false);
  assert.equal(K.reaction(both, 50).touched, false);
});

test('the replay clock: nothing after the clock is known (touch, outcome, levels, the day so far)', () => {
  const d = K.buildDays(candles('2026-12-17', walk), { '2026-12-17': cap('2026-12-17', [line('call_wall', 102), line('put_wall', 95)]) }).days[0];
  const cfg = K.loadCfg(null), cw = d.lines.find(l => l.type === 'call_wall');
  const at = h => Date.parse(`2026-12-17T${h}:00Z`) / 1000;
  assert.equal(K.touchedBy(cw, at('08:45')), false); assert.equal(K.touchedBy(cw, at('09:00')), true);
  assert.equal(K.outcomeAt(cw, d, at('08:45')), 'untouched');
  assert.equal(K.outcomeAt(cw, d, at('09:30')), 'touched', 'reached, not settled yet');
  assert.equal(K.outcomeAt(cw, d, at('10:00')), 'through');
  assert.equal(K.outcomeAt(cw, d), 'through');
  assert.deepEqual(K.levelRows(d, cfg, { T: d.act - 60 }), [], 'before the capture there are no levels');
  const early = K.levelRows(d, cfg, { T: at('08:00'), price: 101 });
  assert.deepEqual(early.map(r => [r.type, r.touchT, r.outcome]), [['call_wall', null, 'untouched'], ['put_wall', null, 'untouched']]);
  assert.ok(Math.abs(early[0].away - 0.25) < 1e-9, '(102 - 101) / 4 day-move');
  const s = K.dayAt(d, at('08:00'));
  assert.equal(s.bars.length, 5); assert.equal(s.last, 101); assert.ok(Math.abs(s.high - 101.1) < 1e-9, 'the high so far, not the day\'s 104.1');
  const c2 = { ...cfg, touchOnly: true };
  assert.equal(K.levelRows(d, c2, { T: at('08:00') }).length, 0); assert.equal(K.levelRows(d, c2, { T: at('09:00') }).length, 1);
});

test('shown lines: type, book and strength filters, and a line hidden from the levels panel', () => {
  const cfg = K.loadCfg(null), l = { ...line('call_wall', 102), cp: 102 };
  assert.ok(K.shownLine(l, cfg));
  assert.ok(!K.shownLine({ ...l, strength: 0.25 }, cfg), 'under the minimum strength (0.3)');
  assert.ok(K.shownLine({ ...l, strength: null, src: 'walls' }, { ...cfg, src: { ...cfg.src, walls: true } }), 'the export has no strength and always passes');
  assert.ok(!K.shownLine({ ...l, src: 'book', book: 'd46p' }, cfg), 'the 46+ day book is off by default');
  assert.ok(!K.shownLine(l, cfg, new Set([K.lineKey(l)])));
  assert.ok(!K.shownLine({ ...l, type: 'hvl' }, cfg));
});

test('weight and style: stronger lines are heavier, style says how far out the book is', () => {
  const a = K.lineWeight(1), b = K.lineWeight(0.1), n = K.lineWeight(null);
  assert.ok(a.width > n.width && n.width > b.width && a.alpha > n.alpha && n.alpha > b.alpha);
  assert.ok(a.alpha <= 1 && b.alpha > 0);
  assert.equal(K.dashName({ src: 'profile', book: 'd0_1' }), 'solid'); assert.equal(K.dashName({ src: 'book', book: 'd2_7' }), 'dashed');
  assert.equal(K.dashName({ src: 'book', book: 'd46p' }), 'dotted'); assert.equal(K.dashName({ src: 'walls' }), 'dash-dot');
  assert.equal(K.dashName({ src: 'profile', book: 'd8_45', wholeBook: true }), 'solid');
  for (const tone of K.TONES) assert.ok(tone in THEME_TOKENS, ` is a theme token`);
  for (const [, tone, fam] of Object.values(K.TYPES)) { assert.ok(K.TONES.includes(tone), tone); assert.ok(K.FAMILIES.some(([f]) => f === fam), fam); }
});

test('zones: lines closer than the tolerance merge, a zone never spans too far, order is highest first', () => {
  const ls = [3684.6, 3678.4, 3672.5, 3739.5, 3600].map((cp, i) => ({ cp, type: ['charm_flip', 'put_wall', 'gex_flip', 'zero_gamma', 'max_pain'][i], strength: [0.3, 0.9, 0.5, 0.7, 0.4][i] }));
  const z = K.clusterLines(ls, 7.4);
  assert.deepEqual(z.map(g => g.n), [1, 3, 1]);
  assert.equal(z[1].top.type, 'put_wall', 'the strongest line names the zone'); assert.equal(z[1].strength, 0.9);
  assert.deepEqual([z[1].hi, z[1].lo], [3684.6, 3672.5]);
  assert.equal(K.zoneLabel(z[1]), '3 lines: Charm flip, Put wall, Flip, by expiry'); assert.equal(K.zoneShort(z[1]), '3 lines · Put wall');
  assert.deepEqual(K.clusterLines(ls, 7.4, 7.4).map(g => g.n), [1, 2, 1, 1], 'span capped at the tolerance: the third line is its own');
  assert.equal(K.clusterLines(ls, 0).length, 5, 'tolerance 0 = no merging');
  const chain = [10, 9, 8, 7, 6, 5].map(cp => ({ cp, type: 'call_wall', strength: 0.5 }));
  assert.ok(K.clusterLines(chain, 1).every(g => g.hi - g.lo <= 2.5), 'a chain of near lines is cut, not one band across the chart');
});

// 2026-12-29 (C09-154 to C09-158): the archive's labels in the site's words, each with its book
test('siteLabel: a wall, a flip and a max pain each say which expiries they came from', () => {
  const oi = { spot: 100, strongBook: 'd8_45', dayMoveSource: 'forecast', flips: { main: { dte: 28 } } }, L = l => K.siteLabel(l, oi);
  assert.equal(L({ src: 'profile', type: 'call_wall', rank: 1, book: 'd8_45', alsoIn: ['d0_1'], label: 'CALL WALL 1 +0–1d', price: 105 }), 'Call gamma wall 1 · 8–45d +0–1d');
  assert.equal(L({ src: 'book', type: 'gex_flip', book: 'd8_45', label: 'GEX FLIP · 8–45d/46+d', price: 99 }), 'Flip, strike by strike · 8–45d/46+d');
  assert.equal(L({ src: 'profile', type: 'gex_flip', book: 'd8_45', wholeBook: true, label: 'GEX FLIP', price: 99 }), 'Flip, re-priced · main 28d');
  assert.equal(L({ src: 'walls', type: 'call_wall', dte: 28, price: 99 }), 'Call OI below price · main 28d');
  assert.equal(L({ src: 'walls', type: 'max_pain', dte: 0, price: 101 }), 'Max pain · today');
  assert.equal(L({ src: 'profile', type: 'exp_hi', book: 'd8_45', price: 101 }), 'One day up · forecast');
  assert.deepEqual(K.stripDays(['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'], [], K.DEFAULTS).map(d => d.date), ['2026-12-25', '2026-12-28'], 'no weekend in the strip');
});

test('ghosts: the same lines moved by a quarter and a half of a day-move, counted the same way', () => {
  const { days } = K.buildDays(candles('2026-12-17', walk), { '2026-12-17': cap('2026-12-17', [line('call_wall', 102), line('put_wall', 95)]) });
  const g = K.ghostStats(days, K.loadCfg(null));
  assert.deepEqual(g[0], { n: 2, t: 1, r: 0 });
  assert.deepEqual(g[0.25], { n: 2, t: 1, r: 0 }, '103: touched, went through');
  assert.deepEqual(g[0.5], { n: 2, t: 1, r: 1 }, '104: touched at the top, came back');
  assert.equal(g[-0.5].n, 2);
  assert.match(K.ghostRead(g), /Only 1 real touches: too few/);
  assert.match(K.ghostRead({ ...g, 0: { n: 2, t: 0, r: 0 } }), /nothing to compare/);
});

test('regime: which side of the flip price opened on, the neutral band, and off', () => {
  const mk = flip => K.buildDays(candles('2026-12-17', walk), { '2026-12-17': cap('2026-12-17', [], { flips: { main: { gammaFlip: flip, gexFlip: null } } }) }).days;
  let days = mk(97); let agg = K.regimes(days, { on: true, flip: 'gamma', book: 'main', band: 0.25 });
  assert.equal(days[0].reg.label, 'long γ'); assert.equal(agg['long γ'].n, 1); assert.ok(Math.abs(days[0].reg.range - 4.2 / 4) < 1e-9);
  days = mk(103); K.regimes(days, { on: true, flip: 'gamma', book: 'main', band: 0.25 }); assert.equal(days[0].reg.label, 'short γ'); assert.equal(days[0].reg.crossed, true);
  days = mk(100.5); K.regimes(days, { on: true, flip: 'gamma', book: 'day', band: 0.25 }); assert.equal(days[0].reg.label, 'neutral'); assert.match(days[0].reg.note, /main used/);
  K.regimes(days, { on: false }); assert.equal(days[0].reg, null);
});

test('book by strike: bars as a share of the biggest, in chart terms; change mode marks a fall', () => {
  const oi = cap('2026-12-17', [], { strikes: [{ price: 102, callOI: 400, putOI: 100, netGex: 50 }, { price: 98, callOI: 50, putOI: 200, netGex: -100 }, { price: 90, callOI: 0, putOI: 0, netGex: 0 }],
    positioning: [{ price: 102, callChg: 80, putChg: -40 }] });
  const d = K.buildDays(candles('2026-12-17', walk), { '2026-12-17': oi }).days[0];
  const o = K.profileRows(d, 'oi');
  assert.deepEqual(o.map(r => [r.cp, r.a, r.b]), [[102, 1, 0.25], [98, 0.125, 0.5]], 'the empty strike is dropped');
  const g = K.profileRows(d, 'gex'); assert.deepEqual(g.map(r => [r.a, r.b]), [[0.5, 0], [0, 1]]);
  const c = K.profileRows(d, 'chg'); assert.deepEqual([c[0].a, c[0].b, c[0].aFell, c[0].bFell], [1, 0.5, false, true]);
  assert.deepEqual(K.profileRows(d, 'off'), []);
  assert.deepEqual(K.profileRows({ oi: null }, 'oi'), []);
});

test('day strip and drift: archive days join the loaded ones; a level that moved gets a step', () => {
  const vals = [...candles('2026-12-16', walk), ...candles('2026-12-17', walk)];
  const { days } = K.buildDays(vals, { '2026-12-16': cap('2026-12-16', [line('call_wall', 102)]), '2026-12-17': cap('2026-12-17', [line('call_wall', 103), line('put_wall', 95)]) });
  const cfg = K.loadCfg(null); K.regimes(days, cfg.regime);
  const s = K.stripDays(['2026-12-10', '2026-12-16', '2026-12-17'], days, cfg);
  assert.deepEqual(s.map(x => x.loaded), [false, true, true]);
  assert.equal(s[1].lines, 1); assert.equal(s[1].touched, 1); assert.equal(s[1].regime, 'neutral', 'opened 1 from the flip, inside the 0.25 x 4 band'); assert.ok(s[1].h > 0 && s[1].h <= 1);
  assert.equal(K.stripDays(['2026-12-16', '2026-12-17'], days, cfg, { T: days[1].tStart + 3600 })[1].future, true, 'a day the clock has not finished shows nothing');
  assert.deepEqual(K.windowAround(['a', 'b', 'c', 'd', 'e'], 'c', 1, 1), { from: 'b', to: 'd' });
  assert.deepEqual(K.windowAround(['a', 'b'], 'zz', 7, 2), { from: 'a', to: 'b' });
  const steps = K.driftSteps(days, cfg);
  assert.deepEqual(steps.map(x => [x.type, x.from.cp, x.to.cp]), [['call_wall', 102, 103]]);
  assert.equal(K.barIndexAt([10, 20, 30], 25), 1); assert.equal(K.barIndexAt([10, 20, 30], 5), -1); assert.equal(K.barIndexAt([10, 20, 30], 30), 2);
});

test('futures candles: lines sit at their CME price, and the calendar spread is added when the bars are on another contract', () => {
  const vals = candles('2026-12-17', walk).map(c => ({ ...c, code: 'GCG7' }));
  const oi = cap('2026-12-17', [{ ...line('call_wall', 102), fut: 104 }], { futures: { spotFut: 102, slope: 1, bookUnderlying: 'GCZ6', settles: { GCZ6: 200, GCG7: 203 } } });
  const d = K.buildDays(vals, { '2026-12-17': oi }, { futures: true }).days[0];
  assert.equal(d.lines[0].cp, 107, 'raw strike 104 + 3 spread'); assert.match(d.spreadNote, /\+3\.0000 calendar spread/); assert.equal(d.P(100), 105);
  assert.equal(K.buildDays(vals, { '2026-12-17': oi }).days[0].lines[0].cp, 102, 'spot candles: spot terms');
});

test('settings: defaults load, saved values merge, a bad saved value falls back', () => {
  const store = { v: JSON.stringify({ tf: 'X', zones: 9, pair: 'NAS100_USD', regime: { band: 0.5 }, types: { hvl: true } }), getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  const c = K.loadCfg(store);
  assert.equal(c.tf, 'M15'); assert.equal(c.zones, 0.1); assert.equal(c.pair, 'NAS100_USD'); assert.equal(c.regime.band, 0.5); assert.equal(c.regime.flip, 'gamma'); assert.equal(c.types.hvl, true); assert.equal(c.types.call_wall, true);
  assert.ok(K.saveCfg(store, c)); assert.equal(K.loadCfg(store).pair, 'NAS100_USD');
  assert.equal(K.priceDp('XAU/USD'), 2); assert.equal(K.priceDp('XAU/USD', { futures: true }), 1); assert.equal(K.priceDp('USD/JPY'), 3); assert.equal(K.priceDp('EUR/USD'), 5);
});

test('history: the span is the latest N capture days, 0 is every day, and a stored span that is not offered falls back', () => {
  const dates = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  assert.equal(K.spanFrom(dates, 8), '2026-11-23'); assert.equal(K.spanFrom(dates, 66), '2026-11-01'); assert.equal(K.spanFrom(dates, 0), '2026-11-01'); assert.equal(K.spanFrom([], 8), null);
  assert.equal(K.DEFAULTS.span, 8); assert.ok(K.SPANS.some(([n]) => n === 0));
  assert.equal(K.loadCfg({ getItem: () => JSON.stringify({ span: 22 }) }).span, 22); assert.equal(K.loadCfg({ getItem: () => JSON.stringify({ span: 5 }) }).span, 8);
});

test('history: two picked dates become a range inside the archive', () => {
  const dates = ['2026-08-20', '2026-09-01', '2026-12-21'];
  assert.deepEqual(K.dateRange(dates, '2026-09-10', '2026-09-01'), { from: '2026-09-01', to: '2026-09-10' });
  assert.deepEqual(K.dateRange(dates, '2026-01-01', '2027-01-01'), { from: '2026-08-20', to: '2026-12-21' });
  assert.equal(K.dateRange(dates, '2026-01-01', '2026-02-01'), null); assert.equal(K.dateRange(dates, '', '2026-09-01'), null);
});

// 2026-12-30: a merged band printed the middle of its lines (gold "Put wall 3,591.53", where the wall is 3,589.96)
test('a merged band is priced at the wall it is named after, with the ends of the band beside it', () => {
  const z = K.clusterLines([{ type: 'put_wall', cp: 3589.96, strength: 0.9 }, { type: 'max_pain', cp: 3593.1, strength: 0.2 }], 5)[0], f = v => v.toFixed(2);
  assert.deepEqual(K.zonePrices(z, f), ['3589.96 (3589.96 to 3593.10)', '3589.96']); assert.deepEqual(K.zonePrices({ ...z, n: 1 }, f), ['3589.96']);
});
test('a blind day names no date and no contract month', () => {
  assert.match(K.dayMoveWords({ dayMove: 1, dayMoveSource: 'forecast', spot: 100 }, null), /for that day/);
  assert.equal(K.noCodes('bars on GCG7, book on 6EH7: 12.8 calendar spread'), 'bars on one contract, book on one contract: 12.8 calendar spread');
});
test('a core wall a few hundredths from its own printed gap still matches, and the line lands exactly on it (the S&P, 30 Dec 2026)', () => {
  const oi = { savedAtMs: 1, spot: 7430.95, dayMove: 60, futures: { basis: 53.846739, spotFut: 7484.8, slope: 1 }, lines: [{ src: 'walls', type: 'call_wall', price: 7446.1533 }] };
  const m = K.onLiveBasis(oi, { basis: 52.905358, capturedAt: 1, anchors: [7447.116262] }); assert.ok(Math.abs(m.lines[0].price - 7447.116262) < 1e-6);
});

// site review 2026-12-28: gold's call wall printed 3,612.63 here and 3,612.4 on the Options tab on the same day: the capture's futures-to-spot gap against the live one
test('the live day is put on the gap the Options tab uses; a past day and an unproven match stay as captured', () => {
  const oi = { savedAtMs: 1000, spot: 3605.3, dayMove: 48.67, dayMoveSource: 'forecast', futures: { basis: 12.37, spotFut: 3617.67, slope: 1 }, flips: { main: { gammaFlip: 3608.03, gexFlip: 3647.8, dte: 29 }, day: null, range: null },
    strikes: [{ price: 3587.63, callOI: 1, putOI: 2 }], positioning: [{ price: 3587.63, callChg: 1, putChg: 0 }],
    lines: [{ src: 'profile', type: 'call_wall', price: 3612.63, fut: 3625, sig: 0.15, rank: 1 }, { src: 'walls', type: 'put_wall', price: 3587.63, fut: 3600, dte: 29 }] };
  const live = { basis: 13.37, capturedAt: 1000, at: Date.UTC(2026, 11, 28, 23, 23), anchors: [3786.63, 3586.63, 3826.63] };
  const m = K.onLiveBasis(oi, live);
  assert.equal(m.lines[0].price, 3611.63); assert.equal(m.lines[0].fut, 3625, 'the strike is not moved'); assert.equal(m.lines[1].price, 3586.63);
  assert.equal(m.strikes[0].price, 3586.63); assert.equal(m.positioning[0].price, 3586.63); assert.equal(m.flips.main.gammaFlip, 3607.03); assert.equal(m.flips.main.dte, 29);
  assert.ok(Math.abs(m.liveBasis.shift + 1) < 1e-9); assert.equal(m.spot, oi.spot, 'the capture price is a fact of the capture');
  const P = (o, p) => o.futures.spotFut + o.futures.slope * (p - o.spot); assert.ok(Math.abs(P(m, m.strikes[0].price) - P(oi, oi.strikes[0].price)) < 1e-9, 'futures terms come out the same');
  assert.equal(oi.lines[0].price, 3612.63, 'the input is not changed'); assert.equal(K.onLiveBasis(m, live), m, 'never moved twice');
  assert.equal(K.onLiveBasis(oi, { ...live, capturedAt: 999 }), oi, 'another capture: a past day keeps its own gap');
  assert.equal(K.onLiveBasis(oi, { ...live, anchors: [3700, 3500, 3800] }), oi, 'no main-expiry line lands on the core price: not moved');
  assert.equal(K.onLiveBasis(oi, { ...live, basis: null }), oi); assert.equal(K.onLiveBasis(null, live), null); assert.equal(K.onLiveBasis(oi, null), oi);
  const f = v => (+v).toFixed(2);
  assert.match(K.basisWords(m, f), /Today's lines are on the futures-to-spot gap as last read at 23:23 London \(13\.37\), the same one the Options tab uses.*taken at 12\.37/);
  assert.match(K.basisWords(oi, f), /this capture's own futures-to-spot gap \(12\.37\)/); assert.equal(K.basisWords({ futures: {} }, f), '');
  assert.equal(K.dayMoveWords(oi, '2026-12-28'), "the vol forecast's one-day σ for Mon 28 Dec, 1.35% of the capture price, before its event adjustment");
  assert.match(K.dayMoveWords({ ...oi, dayMoveSource: 'options implied (no forecast that day)' }), /^options implied \(no forecast that day\), 1\.35% of the capture price$/);
});

test('the bot trades start switched off; an older saved "on" was the old default, so it counts only after the button is pressed (owner 2026-12-30)', () => {
  const st = v => ({ getItem: () => JSON.stringify(v) });
  assert.equal(K.loadCfg(st({})).bot, false);
  assert.equal(K.loadCfg(st({ bot: true })).bot, false);
  assert.equal(K.loadCfg(st({ bot: true, botPick: true })).bot, true);
});
