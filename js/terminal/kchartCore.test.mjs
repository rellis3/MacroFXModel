// node js/terminal/kchartCore.test.mjs: the Chart tab's pure half (bar mapping, theme options, London time, the QLIKE lines and the switch).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toLwc, lwcOptions, londonTime, londonTick, chartLines, precisionFor, levelsFromDay, mergeNearLines, fmtLevel, TOKENS, cleanSymbol, NEAR, loadLinesOn, saveLinesOn, LINES_KEY } from './kchartCore.js';
import { INSTRUMENTS } from '../replayCore.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// bars
const bars = [{ time: 200, open: 1, high: 2, low: 0.5, close: 1.5 }, { time: 100, open: 1, high: 2, low: 0.5, close: 1.2 }, { time: 300, open: 'x', high: 2, low: 0.5, close: 1 }, { time: 200, open: 9, high: 9, low: 9, close: 9 }];
const k = toLwc(bars);
ok(k.length === 2 && k[0].time === 100 && k[1].time === 200 && k[1].close === 1.5, 'bars: seconds kept, sorted, bad rows and repeated times dropped');
ok(toLwc(null).length === 0 && toLwc([]).length === 0, 'no bars is fine');
ok(precisionFor('NQ', 27000) === INSTRUMENTS.NQ.dp && precisionFor('ZZZ', 1.12) === 5 && precisionFor('ZZZ', 150) === 3 && precisionFor('ZZZ', 4000) === 2, 'price decimals');

// London time (16 Jul 2026 13:05 UTC is 14:05 in London; 16 Dec 13:05 UTC is 13:05)
const jul = Date.parse('2026-07-16T13:05:00Z') / 1000, dec = Date.parse('2026-12-16T13:05:00Z') / 1000;
ok(/14:05/.test(londonTime(jul)) && /13:05/.test(londonTime(dec)) && /Thu/.test(londonTime(jul)), 'crosshair label in London time, summer and winter');
ok(londonTick(jul, 3) === '14:05' && londonTick(jul, 2) === '16 Jul' && londonTick(null, 3) === '', 'axis: hours within a day, the date at a new day');

// theme
const o = lwcOptions({ up: '#0a0', dn: '#a00', tx2: '#888', tx3: '#666', line: '#222', bg1: '#000' });
ok(o.candles.upColor === '#0a0' && o.candles.wickDownColor === '#a00' && o.grid.horzLines.color === '#222' && o.layout.background.color === '#000' && o.layout.textColor === '#666', 'a token map becomes the library options');
ok(lwcOptions({}).candles.upColor === 'gray' && lwcOptions(null).grid.vertLines.color === 'gray', 'missing tokens paint grey, never undefined');
ok(o.localization.timeFormatter === londonTime && o.timeScale.tickMarkFormatter === londonTick, 'the chart is drawn in London time');

// levels from a Replay day payload
const HOUR = 3600e3, start = Date.parse('2026-11-16T00:00:00Z'), end = start + 24 * HOUR, now = start + 6 * HOUR;
const m1 = []; for (let i = 0; i < 360; i++) { const t = start + i * 60e3, p = 100 + Math.sin(i / 30) * 2; m1.push([t, p, p + 0.2, p - 0.2, p + 0.05]); }
const day = { ok: true, bars: m1, win: { date: '2026-11-16', start, end }, forecast: { hl_median: 2, hl_75: 3, oc_median: 1, oc_75: 1.5, knownFrom: start }, dawn: { tone: 'bullish', rating: 'medium', finishedMs: start + 7 * HOUR },
  oi: { entries: [{ savedAtMs: start - HOUR, spot: 100, callWalls: [{ strike: 101, oi: 50 }, { strike: 140, oi: 90 }], putWalls: [{ strike: 99, oi: 40 }], maxPain: 100.5 }] } };
const L = levelsFromDay(day, now);
ok(L.ok && L.price > 0, 'lines read');
ok(L.lines.some(l => l.id === 'open') && L.lines.some(l => l.id === 'sess:hi') && L.lines.some(l => l.id === 'sess:lo'), 'open and the session range so far');
ok(L.lines.filter(l => l.kind === 'oi').every(l => Math.abs(l.price / L.price - 1) <= NEAR), 'option walls only within 3% of price (the 140 wall is not drawn)');
ok(L.lines.some(l => l.kind === 'oi' && l.price === 101) && L.lines.some(l => l.kind === 'fc'), 'a near wall and the forecast lines are drawn');
ok(L.lines.filter(l => l.kind === 'fc').every(l => l.tone === 'gold') && L.lines.filter(l => l.kind === 'oi').every(l => l.tone === 'pur2') && L.lines.every(l => TOKENS.includes(l.tone)), 'colour says what a line is, from the token set');
ok(/Morning read: bullish, medium, written 0\d:\d\d London/.test(L.dawn) && /not a tested signal/.test(L.dawn), 'the dawn read is a chip, worded as a description');
ok(!/buy|sell|will rise|will fall/i.test(JSON.stringify(L)), 'no direction or trade wording in the lines');
const early = levelsFromDay(day, start - HOUR);
ok(early.ok && !early.lines.some(l => l.kind === 'fc'), 'before the session open there is no forecast line (nothing known yet)');
ok(levelsFromDay({ ok: false }, now).ok === false && levelsFromDay(null, now).lines.length === 0 && levelsFromDay({ ok: true, bars: [], win: {} }, now).ok === false, 'no data: an honest empty answer');
ok(levelsFromDay({ ...day, dawn: null }, now).dawn === null, 'no dawn read, no chip');

// the QLIKE per-line board replaces the plain forecast (owner 26 Nov 2026: the strongest levels)
const qb = { session: '2026-11-16', levels: { NQ: { oh_p50: 0.5, oh_p75: 0.8, oh_p90: 1.2, ol_p50: 0.6, ol_p75: 0.9, ol_p90: 1.3, cup_p50: 0.3, cup_p75: 0.6, cdn_p50: 0.35, cdn_p75: 0.7, hl_p50: 6 } } };
const Q = levelsFromDay({ ...day, inst: 'NQ' }, now, qb), o0 = m1[0][1];
ok(Q.calc === 'qlike' && !Q.lines.some(l => l.kind === 'fc') && Q.lines.filter(l => l.kind === 'ql').length === 12, 'QLIKE lines replace the plain forecast: 10 rungs and the projected high and low');
ok(Math.abs(Q.lines.find(l => l.id === 'ql:oh_p90').price - o0 * 1.012) < 1e-9 && Math.abs(Q.lines.find(l => l.id === 'ql:cdn_p75').price - o0 * 0.993) < 1e-9, 'rungs hang off the 00:00 London open, as the v3 chart');
const hiQ = Q.lines.find(l => l.id === 'sess:hi').price, loQ = Q.lines.find(l => l.id === 'sess:lo').price;
ok(Math.abs(Q.lines.find(l => l.id === 'ql:projH').price - (loQ + o0 * 0.06)) < 1e-9 && Math.abs(Q.lines.find(l => l.id === 'ql:projL').price - (hiQ - o0 * 0.06)) < 1e-9, 'projected high = low so far + HL p50, low = high so far - HL p50');
ok(/scored best for that line/.test(Q.note) && !/QLIKE|CFD|v3/.test(Q.note) && Q.lines.every(l => TOKENS.includes(l.tone)), 'the note says which calc drew the lines');
const spent = levelsFromDay({ ...day, inst: 'NQ' }, now, { ...qb, levels: { NQ: { ...qb.levels.NQ, hl_p50: 1.1 } } });
ok(!spent.lines.some(l => /proj/.test(l.id)) && spent.rangeUsed && /already covered its usual range/.test(spent.note), 'once the day has covered its usual range the projected lines go, and the note says so');
const stale = levelsFromDay({ ...day, inst: 'NQ' }, now, { ...qb, session: '2026-11-17' });
ok(stale.calc === 'forecast' && stale.lines.some(l => l.kind === 'fc') && /not ready/.test(stale.note), 'a board for another session (after 22:00 it is tomorrow\'s) falls back to the plain forecast, and says so');
ok(levelsFromDay({ ...day, inst: 'GOLD' }, now, qb).calc === 'forecast', 'a market missing from the board keeps the plain forecast');
ok(levelsFromDay({ ...day, inst: 'NQ' }, start - HOUR, qb).lines.every(l => l.kind !== 'ql'), 'no QLIKE line before the session open');

// labels: the market's precision, near lines share one label (review 2026-11-27: "Close+ p75 1.1010995440687975", labels printed over each other)
ok(fmtLevel(1.1010995440687975) === '1.10110' && fmtLevel(3613.2) === '3613.2' && fmtLevel(159.6213) === '159.62', 'prices at the market\'s precision');
const mg = mergeNearLines([{ id: 'a', label: 'high p50', price: 1.10110 }, { id: 'b', label: 'close up p75', price: 1.10112 }, { id: 'c', label: 'low p50', price: 1.0950 }], 0.0002);
ok(mg.length === 2 && mg[0].text === 'close up p75 1.10112 · high p50 1.10110' && mg[1].text === 'low p50 1.09500', 'near lines share one label, each with its price');
ok(Q.lines.every(l => !/O-H|O-L|Close[+-]|Proj [HL]|\(Lo\+HL\)/.test(l.label)), 'line names are plain words');

// the chart's lines: QLIKE only, off the 00:00 London open of the 5-minute bars
{
  const s0 = Date.parse('2026-11-16T00:00:00Z'), b5 = []; for (let i = 0; i < 72; i++) { const p = 100 + i * 0.01; b5.push({ time: s0 / 1000 + i * 300, open: p, high: p + 0.05, low: p - 0.05, close: p + 0.01 }); }
  const board = { ok: true, session: '2026-11-16', levels: { NQ: { oh_p50: 0.5, oh_p75: 0.8, oh_p90: 1.2, ol_p50: 0.6, ol_p75: 0.9, ol_p90: 1.3, cup_p50: 0.3, cup_p75: 0.6, cdn_p50: 0.35, cdn_p75: 0.7, hl_p50: 1.1 } } };
  const t = s0 + 6 * 3600e3, r = chartLines('NQ', b5, board, t, { gold: 'G', tx2: 'T' });
  ok(r.lines.length >= 6 && r.lines.every(l => Number.isFinite(l.price) && l.title && ['G', 'T'].includes(l.color)), 'QLIKE lines drawn with theme colours');
  ok(r.lines.some(l => Math.abs(l.price - 100 * 1.012) < 1e-9), 'a rung hangs off the 00:00 open (high p90 = open x 1.012)');
  ok(!r.lines.some(l => /Session|wall|open/i.test(l.title)) && /not which way/i.test(r.note), 'only the forecast lines, no walls or session range; the note says size, not direction');
  ok(/no forecast lines for this market/.test(chartLines('WHEAT', b5, board, t).note) && chartLines('WHEAT', b5, board, t).lines.length === 0, 'a market not on the board says so');
  ok(/not ready/.test(chartLines('NQ', b5, { ...board, session: '2026-11-17' }, t).note), 'a board for another session: not ready');
  ok(/not ready/.test(chartLines('NQ', null, null, t).note), 'nothing loaded: not ready, no throw');
}

// the switch
{
  const m = new Map(), st = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  ok(loadLinesOn(st) === true && loadLinesOn(null) === true, 'on by default');
  saveLinesOn(st, false); ok(m.get(LINES_KEY) === '0' && loadLinesOn(st) === false, 'switched off is remembered');
  saveLinesOn(st, true); ok(loadLinesOn(st) === true, 'and back on');
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  ok(loadLinesOn(bad) === true && saveLinesOn(bad, false) === false, 'a blocked store never throws');
}
ok(cleanSymbol('eur/usd', w => w === 'EURUSD') === 'EURUSD' && cleanSymbol('zzz', () => false) === null, 'symbols');
console.log(`kchartCore: ${n} checks OK`);
{ // shut: the last session's own lines, and the day in one line (2 Jan 2027: "the forecast lines are not ready" over a finished Thursday)
  const { shutCard, dayLineText } = await import('./kchartCore.js'), A = (await import('node:assert/strict')).default, q = { oh_p50: 0.2, oh_p75: 0.4, oh_p90: 0.5, ol_p50: 0.2, ol_p75: 0.4, ol_p90: 0.5, hl_p50: 0.48 }, ans = { ok: true, days: { '2026-12-31': q } };
  const c = shutCard(ans, 'EURUSD', '2026-12-31', 1.05972); A.equal(c.levels.date, '2026-12-31'); A.ok(Math.abs(c.levels.down.p90 - 1.05972 * 0.995) < 1e-9); A.equal(shutCard(ans, 'EURUSD', '2026-12-30', 1.06), null); A.equal(shutCard(null, 'EURUSD', '2026-12-31', 1), null);
  A.equal(dayLineText('EUR/USD', { chgPct: -0.538, nowU: -2.58, hi: 1.061, lo: 1.05366 }, { day: 'Thursday', card: c }), 'Thursday: EUR/USD fell 0.54%, 2.6 times its usual move. It went further down than on nine days in ten.'); A.equal(dayLineText('X', {}), '');
}
