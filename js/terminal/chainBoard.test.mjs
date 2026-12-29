// js/terminal/chainBoard.test.mjs: the Chain tab's pure pieces changed in the 2026-11-27 consistency review. node --test js/terminal/chainBoard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chainVals, timelineRates, chainSvg, chainLinks, usualBreaks, summariseChain, chipDir, CHIP_INVERTED, weekAheadRows, winWord, overWord, VWORD } from './chainBoard.js';

const wk = (n, end = '2026-11-26') => { const out = []; for (let t = Date.parse(end); out.length < n; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) out.unshift(d.toISOString().slice(0, 10)); } return out; };

test('the timeline measures between the dates it prints: the 15-17 Dec jump is not counted again in "17 to 24 Dec"', () => {
  const y = [['2026-12-15', 4.67], ['2026-12-16', 4.71], ['2026-12-17', 4.81], ['2026-12-18', 4.81], ['2026-12-21', 4.86], ['2026-12-22', 4.85]].map(([date, value]) => ({ date, value }));
  const v = chainVals({ fred: { us2y: y, us10y: y } }, { from: '2026-12-17', to: '2026-12-24' });
  assert.ok(Math.abs(v.us2y.delta - 4) < 1e-9); assert.equal(v.us2y.refDate, '2026-12-17');
  // 2026-12-29: "barely moved" for a 6bp week read oddly beside a chain whose daily noise line is under 2bp; the sentence now states its own rule
  assert.equal(timelineRates(v, '2026-12-24'), 'Rates moved less than 8bp (2Y +4bp to 2026-12-22, 10Y +4bp to 2026-12-22)');
  const n = (a, b) => ({ us2y: { delta: a }, us10y: { delta: b } });
  assert.match(timelineRates(n(9, -20)), /opposite ways/); assert.match(timelineRates(n(2, -20)), /^Rates fell .*long end leading/); assert.match(timelineRates(n(30, 12)), /^Rates rose hard .*front end leading/);
});

test('windows are named in sessions, and the live real-yield verdict has a word', () => {
  assert.equal(winWord(20), '20-session'); assert.equal(overWord(5), 'over 5 sessions'); assert.equal(overWord(1), 'over 1 day');
  assert.match(VWORD.assumed, /assumed/);
});

test('the EM-currency chip is coloured by what it means: the index up is EM currencies down', () => {
  assert.equal(chipDir('emdollar', 'up'), 'down'); assert.equal(chipDir('dxy', 'up'), 'up'); assert.ok(CHIP_INVERTED.emdollar);
  const d = wk(30), em = d.map((date, i) => ({ date, value: 100 + (i >= 29 ? 3 : 0) })), dx = d.map((date, i) => ({ date, value: 120 + (i >= 29 ? 2 : 0) }));
  const links = chainLinks({ fred: { dxy: dx }, extra: { emdollar: em } }, 1);
  const svg = chainSvg(links, { win: 1 });
  const chip = svg.match(/<g class="cg-n ([a-z ]+)"[^>]*data-node="emdollar"[\s\S]*?<\/g><text class="cg-nl"[^>]*>[^<]*<\/text><text class="cg-nv ([a-z]*)"[^>]*>([^<]*)</);
  assert.ok(chip, 'the EM chip is drawn');
  assert.match(chip[1], /\bdn\b/, 'ring red: EM currencies fell');
  assert.equal(chip[2], 'dn');
  assert.match(chip[3], /EM FX ↓/);
});

test('a chip shows its own last move while the link is judged on a common end date', () => {
  const d = wk(30), hy = d.slice(0, 28).map((date, i) => ({ date, value: 3 + (i === 27 ? 0.3 : 0) })), nqDates = d;
  const ohlcNq = nqDates.map((date, i) => ({ date, value: i === 27 ? 99 : i >= 28 ? 104 + i : 100 }));
  const links = chainLinks({ fred: { hy }, ohlc: { nq: ohlcNq } }, 1);
  const l = links.find(x => x.id === 'hy-nq');
  assert.equal(l.alignedTo, d[27]); assert.equal(l.verdict, 'holding');
  const svg = chainSvg(links, { win: 1 });
  assert.match(svg, /data-node="nq"[\s\S]*?\+0\.\d%/, 'the Nasdaq chip shows its own latest session, not the aligned one');
});

test('week ahead: one copy per release and time, and an unrated forward row is left out', () => {
  const now = Date.parse('2026-11-28T00:00:00Z'), t = Date.parse('2026-11-30T13:30:00Z');
  const ev = [{ country: 'US', event: 'Chicago PMI', impact: 'High', ms: t + 3600e3 }];
  const ahead = [
    { country: 'CA', event: 'GDP', impact: 'High', ms: t, source: 'nasdaq' }, { country: 'CA', event: 'GDP', impact: 'High', ms: t, source: 'nasdaq' },
    { country: 'EU', event: 'German CPI', impact: 'high', ms: t, ratedAs: 'German Prelim CPI m/m', estimate: '0.3%' },
    { country: 'EU', event: 'German CPI', impact: 'high', ms: t, ratedAs: 'German Prelim CPI m/m' },
    { country: 'EU', event: 'Bavaria CPI', impact: 'low', ms: t, ratedAs: 'x' },
  ];
  const r = weekAheadRows(ev, ahead, { now, days: 7 });
  assert.equal(r.dropped, 2, 'the two unrated Canadian GDP rows');
  assert.deepEqual(r.rows.map(x => x.event), ['German CPI', 'Chicago PMI']);
  assert.equal(r.rows[0].estimate, '0.3%', 'the copy with a consensus is kept');
});

test('a count of broken links is read against the same board on its own past sessions', () => {
  const day = i => new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10), wave = (base, amp, ph) => Array.from({ length: 120 }, (_, i) => ({ date: day(i), value: base + amp * Math.sin(i / 9 + ph) }));
  const inputs = { fred: { us10y: wave(4, 0.5, 0), tips: wave(2, 0.4, 0.2), bei: wave(2, 0.3, 2), us2y: wave(4, 0.5, 1) }, ohlc: { nq: wave(20000, 2500, 0), spx: wave(6000, 600, 1), gold: wave(4000, 500, 2), oil: wave(70, 15, 3) }, intl: {}, extra: {}, crack: [] };
  const u = usualBreaks(inputs, 20);
  assert.ok(u && u.n >= 20 && u.lo <= u.mid && u.mid <= u.hi);
  assert.match(u.text(u.mid), /Breaks are ordinary: over the last \d+ sessions there were .* is a usual count\./);
  assert.match(u.text(u.hi + 3), /more than usual/);
  assert.equal(usualBreaks(inputs, 'live'), null); assert.equal(usualBreaks({}, 20), null);
  const s = summariseChain(chainLinks(inputs, 20), 20); assert.doesNotMatch(s.headline, /where the story is|textbook is working/);
});

// 2026-12-29: in Christmas week five sessions back from Mon 28 Dec is Fri 18 Dec, ten calendar days, and the window was refused as a data hole: 22 of the
// Chain's 32 markets read "no data" on 5D. A day the whole board is shut is not a missing print; a real hole is still refused.
test('a 5-session window across 25 December is measured, a real hole in the series is still refused', async () => {
  const { seriesDeltas } = await import('../macroChange.js');
  const days = []; for (let t = Date.parse('2026-11-02T00:00:00Z'); t <= Date.parse('2026-12-28T00:00:00Z'); t += 864e5) { const d = new Date(t), iso = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 && iso !== '2026-12-25') days.push(iso); }
  const pts = days.map((date, i) => ({ date, value: 100 + i }));
  const s = seriesDeltas(pts, [5]);
  assert.equal(s.refDate[5], '2026-12-18'); assert.equal(s.d[5], 5); assert.equal(s.refGapDays[5], 10);
  const holed = pts.filter(p => p.date < '2026-12-10' || p.date > '2026-12-23');   // two weeks missing: the 5th print back is 7 Dec
  assert.equal(seriesDeltas(holed, [5]).d[5], null);
});
