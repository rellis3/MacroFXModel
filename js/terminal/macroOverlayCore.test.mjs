// node js/terminal/macroOverlayCore.test.mjs: the Chart tab's macro overlays, pure half (publication rules, step alignment with no look-ahead, yield spreads,
// rebasing to 100, correlation of changes, the desk's bias bands, the per-market choice store). Fixture: tests/fixtures/macro_overlay/overlay_inputs.json,
// real data trimmed (drill bundle, COT history, desk history and run index, DE and US yields) captured 2026-11-29.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PUB, availableAt, laterPub, alignStep, alignBars, spreadOf, rebase, dailyFromBars, obsFromBundle, pearson, corrLatest, overlaysFor, compareTargets, biasAvailable,
  pairCcys, spreadLabel, biasBands, bandAt, biasWords, CHOICE_KEY, cleanChoice, loadChoice, saveChoice, sourceLine, corrWords, cotObs, yieldObs, lastDate, DAILY_KEY, MACRO,
} from './macroOverlayCore.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/macro_overlay/overlay_inputs.json'), 'utf8'));
const T = s => Date.parse(s);

// ── publication rules ──
ok(availableAt('2026-11-24', PUB.close) === T('2026-11-24T22:00:00Z'), 'a market close is public at that day\'s close');
ok(availableAt('2026-11-24', PUB.fred) === T('2026-11-25T21:00:00Z'), 'a FRED yield dated Tuesday is shown from Wednesday 21:00 UTC');
ok(availableAt('2026-11-27', PUB.fred) === T('2026-11-30T21:00:00Z'), 'Friday\'s FRED value waits for Monday (weekends are not business days)');
ok(availableAt('2026-11-17', PUB.cot) === T('2026-11-20T21:00:00Z'), 'a COT report as of Tuesday is shown from Friday 21:00 UTC');
ok(Number.isNaN(availableAt('nope')) && Number.isNaN(availableAt(null)), 'a bad date has no publication time');
ok(laterPub('fred', 'nextDay') === 'fred' && laterPub('nextDay', 'nextDay') === 'nextDay' && laterPub('close', 'cot') === 'cot', 'a spread is public once its later leg is');

// ── steps on intraday bars, no look-ahead ──
{
  const obs = [{ date: '2026-11-24', value: 4.61 }, { date: '2026-11-25', value: 4.58 }, { date: 'x', value: 1 }, { date: '2026-11-23', value: null }];
  const hours = []; for (let t = T('2026-11-24T00:00:00Z'); t <= T('2026-11-26T23:00:00Z'); t += 3_600_000) hours.push(t);
  const { values, dates } = alignStep(obs, hours, PUB.fred);
  const at = s => values[hours.indexOf(T(s))];
  ok(at('2026-11-24T23:00:00Z') === null && at('2026-11-25T20:00:00Z') === null, 'Tuesday\'s yield is not on Tuesday\'s bars, nor on Wednesday before 21:00 UTC');
  ok(at('2026-11-25T21:00:00Z') === 4.61 && dates[hours.indexOf(T('2026-11-25T21:00:00Z'))] === '2026-11-24', 'it appears on the 21:00 bar the next day, with its own date for the tooltip');
  ok(at('2026-11-26T20:00:00Z') === 4.61 && at('2026-11-26T21:00:00Z') === 4.58, 'and steps to Wednesday\'s value only when that is published');
  const close = alignStep(obs, hours, PUB.close).values;
  ok(close[hours.indexOf(T('2026-11-24T21:00:00Z'))] === null && close[hours.indexOf(T('2026-11-24T22:00:00Z'))] === 4.61, 'a close-dated value appears from that day\'s close');
  const shuffled = [hours[50], hours[3], hours[30]], s2 = alignStep(obs, shuffled, PUB.fred).values;
  ok(s2[0] === values[50] && s2[1] === values[3] && s2[2] === values[30], 'bar order does not matter');
  ok(alignStep([], hours).values.every(v => v === null) && alignStep(null, []).values.length === 0, 'no data is fine');
  // every value on every bar was public at the bar's open: the rule, checked across the real US 2y fixture
  const us2 = obsFromBundle(FX.drill, 'us2y'), bars = []; for (let t = T('2026-10-01T00:00:00Z'); t < T('2026-11-28T00:00:00Z'); t += 4 * 3_600_000) bars.push(t);
  const a = alignStep(us2, bars, PUB.fred);
  ok(a.dates.every((d, i) => d == null || availableAt(d, PUB.fred) <= bars[i]), 'no bar shows a value before its publication (real US 2y, 4h bars, two months)');
  ok(a.dates.filter(Boolean).length > 300, 'and the steps are filled once published');
}
// another market's bars, same timeframe
{
  const ours = [1000, 2000, 3000, 4000, 9e9], other = [{ timestamp: 1000, close: 5 }, { timestamp: 3000, close: 7 }, { timestamp: 2500, close: null }];
  const al = alignBars(other, ours, 5000);
  ok(al[0] === 5 && al[1] === 5 && al[2] === 7 && al[3] === 7 && al[4] === null, 'same open time, else the last bar before it, carried a limited gap and no further');
}

// ── spreads ──
{
  const de2 = yieldObs(FX.yields, 'EUR', '2y'), us2 = yieldObs(FX.yields, 'USD', '2y'), sp = spreadOf(de2, us2);
  ok(sp.length > 40 && sp.every(o => Number.isFinite(o.value)), 'DE 2y − US 2y from the real legs');
  const d = sp.at(-1).date, want = Math.round((de2.find(o => o.date === d).value - us2.find(o => o.date === d).value) * 10000) / 100;
  ok(sp.at(-1).value === want && want < 0, `in basis points, DE below US (${want} bp on ${d})`);
  const usDates = new Set(us2.map(o => o.date));
  ok(sp.every(o => usDates.has(o.date)), 'only dates both legs printed (a US holiday is not a spread)');
  ok(spreadOf([{ date: '2026-01-02', value: 3 }], [{ date: '2026-01-02', value: 4.25 }])[0].value === -125, '3.00% − 4.25% = −125 bp');
  ok(spreadLabel('EUR', 'USD', '2y') === 'DE 2y − US 2y' && spreadLabel('GBP', 'USD', '2y') === 'UK 2y − US 2y' && spreadLabel('USD', 'JPY', '10y') === 'US 10y − JP 10y', 'labels name the countries and the UK\'s 2y short leg (core 2y store since 2026-12-03)');
}

// ── rebasing ──
{
  const r = rebase([null, 50, 0, 200, 100], 1);
  ok(r[1] === 100 && r[3] === 400 && r[4] === 200 && r[0] === null, 'first finite value at or after the left edge is 100');
  ok(rebase([1, 2, 4], 2)[0] === 25 && rebase([1, 2, 4], 0)[2] === 400, 'values left of the edge rebase the same way');
  ok(rebase([null, null], 0).every(v => v === null) && rebase(null).length === 0, 'nothing to rebase is nulls');
}

// ── correlation ──
{
  ok(Math.abs(pearson([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-12 && Math.abs(pearson([1, 2, 3, 4], [4, 3, 2, 1]) + 1) < 1e-12 && pearson([1, 1, 1], [1, 2, 3]) === null, 'pearson');
  const px = obsFromBundle(FX.drill, 'audusd'), cu = obsFromBundle(FX.drill, 'copper');
  const c20 = corrLatest(px, cu, 20, { priceMode: 'log', overlayMode: 'log' }), c60 = corrLatest(px, cu, 60, { priceMode: 'log', overlayMode: 'log' });
  ok(c20 && c60 && c20.n === 20 && c60.n === 60 && c20.to === lastDate(cu), 'AUD/USD vs copper, 20 and 60 days of daily changes ending on the latest date');
  ok(c20.r >= -1 && c20.r <= 1 && c60.r > 0, `AUD/USD and copper move together on daily changes (60d r = ${c60?.r})`);
  ok(corrLatest(px.slice(-10), cu, 20) === null, 'too few days: no number');
  // the correlation is of changes, not levels: two trends with independent wiggles
  const days = Array.from({ length: 80 }, (_, i) => new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10));
  const a = days.map((date, i) => ({ date, value: 100 + i + (i % 2 ? 0.5 : -0.5) })), b = days.map((date, i) => ({ date, value: 10 + i * 0.1 + (i % 3 === 0 ? 0.3 : 0) }));
  ok(Math.abs(corrLatest(a, b, 60, { priceMode: 'diff' }).r) < 0.5, 'two trends do not correlate just because both rise');
  // weekly COT: each report is paired with that Tuesday's close
  const cot = cotObs(FX.cot.AUD), cw = corrLatest(px, cot, 8, { overlayMode: 'diff' });
  ok(cot.length === 40 && cot.every(o => Number.isFinite(o.value)), 'COT history into observations');
  ok(cw && cw.n === 8 && cw.to === lastDate(cot), 'COT correlation over the last 8 weekly changes');
  ok(/corr 60 days [+−]\d\.\d\d \(daily changes to 2026-/.test(corrWords(c60, 60)) && /8 weeks .*weekly/.test(corrWords(cw, 8, true)) && /not enough history/.test(corrWords(null, 20)) && /^corr 8w [+−]\d\.\d\d$/.test(corrWords(cw, 8, true, true)) && corrWords(null, 20, false, true) === 'corr 20d n/a', 'corner words, and the short form for a phone');
}

// ── what is on offer ──
{
  const ids = inst => overlaysFor(inst).map(o => o.id);
  ok(ids('EURUSD').join() === 'none,sp2,sp10,us2y,us10y,tips,cot,cmp', 'EUR/USD: spreads, US rates, COT, compare');
  ok(overlaysFor('EURUSD')[1].label.startsWith('DE 2y − US 2y') && overlaysFor('USDJPY')[1].label.startsWith('US 2y − JP 2y'), 'spread is base country minus quote country');
  ok(!ids('NZDUSD').includes('sp2') && ids('NZDUSD').includes('cot'), 'no NZ yields on the board: no spread offered, COT still is');
  ok(ids('GOLD').join() === 'none,us2y,us10y,tips,cot,cmp' && ids('GBPJPY').includes('sp2') && !ids('GBPJPY').includes('cot'), 'gold: US rates and COT; GBP/JPY: a spread, no COT row');
  ok(pairCcys('EURUSD').join() === 'EUR,USD' && pairCcys('NQ') === null && pairCcys('BTCUSD') === null, 'pairs');
  ok(biasAvailable('EURUSD') && biasAvailable('AUDNZD') && !biasAvailable('GOLD') && !biasAvailable('EURNOK'), 'the desk band only where the book has both currencies');
  const ct = compareTargets('AUDUSD', ['AUDUSD', 'COPPER', 'GOLD']);
  ok(ct.some(o => o.id === 'i:COPPER') && ct.some(o => o.id === 'm:us10y') && !ct.some(o => o.id === 'i:AUDUSD'), 'compare: macro series and other markets, never itself');
  ok(Object.values(MACRO).every(m => m.src && PUB[m.pub]) && DAILY_KEY.AUDUSD === 'audusd', 'every macro series names its source and publication rule');
  ok(/as of 2026-11-25/.test(sourceLine({ label: 'US 2y', src: 'FRED DGS2', asOf: '2026-11-25', pub: 'fred' })) && /next business day/.test(sourceLine({ label: 'x', src: 'y', pub: 'fred' })) && /that day's close/.test(sourceLine({ label: 'x', src: 'y', pub: 'close' })) && /^x: y\. Weekly values .*Friday/.test(sourceLine({ label: 'x', src: 'y', pub: 'cot' })), 'the source line names source, as-of and the rule');
}

// ── the desk's bias bands ──
{
  const b = biasBands(FX.deskHistory.rows, FX.deskRuns.days, 'EURUSD');
  ok(b.length === FX.deskHistory.rows.length, 'a band per saved morning book');
  ok(b[0].from === T('2026-11-03T21:42:59.369Z') && b[0].to === b[1].from && b.at(-1).to === null, 'a band starts when that run finished and runs to the next');
  ok(b[0].value === b[0].base - b[0].quote && b[0].base === -1 && b[0].quote === 1, 'value = base bias minus quote bias (3 Nov: EUR −1, USD +1)');
  ok(b.every((x, i) => i === 0 || x.from > b[i - 1].from), 'in time order');
  ok(bandAt(b, T('2026-11-03T20:00:00Z')) === null && bandAt(b, T('2026-11-03T22:00:00Z'))?.date === '2026-11-03', 'no band before the first book existed');
  ok(/Desk's view 2026-11-03: EUR −1, USD \+1 \(prefers USD\)\. The desk's view, not a signal\./.test(biasWords(b[0], 'EURUSD')), 'words say it is the desk\'s view, not a signal');
  ok(biasBands(FX.deskHistory.rows, [], 'EURUSD')[0].from === T('2026-11-03T23:59:24Z'), 'no run time known: from the end of its date');
  ok(biasBands(FX.deskHistory.rows, FX.deskRuns.days, 'GOLD').length === 0, 'no band for a market the book does not cover');
}

// ── choice store ──
{
  const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, m }; };
  const s = mem(), known = ['EURUSD', 'AUDUSD', 'COPPER', 'USDJPY'];
  ok(loadChoice(s, 'EURUSD', known).ov === 'none' && loadChoice(s, 'EURUSD', known).win === 60, 'nothing stored: no overlay, 60 days');
  ok(saveChoice(s, 'EURUSD', { ov: 'sp2', bias: true, win: 20 }, known) && saveChoice(s, 'AUDUSD', { ov: 'cmp', cmp: 'i:COPPER' }, known), 'saved');
  const e = loadChoice(s, 'EURUSD', known), a = loadChoice(s, 'AUDUSD', known);
  ok(e.ov === 'sp2' && e.bias === true && e.win === 20 && a.ov === 'cmp' && a.cmp === 'i:COPPER' && a.bias === false, 'remembered per market');
  ok(JSON.parse(s.m.get(CHOICE_KEY)).EURUSD.ov === 'sp2', 'one key, a map by market');
  s.m.set(CHOICE_KEY, JSON.stringify({ GOLD: { ov: 'sp2', bias: true, win: 7, cmp: 'i:NOPE' } }));
  const g = loadChoice(s, 'GOLD', known);
  ok(g.ov === 'none' && g.bias === false && g.win === 60 && g.cmp === 'i:COPPER', 'what a market does not offer is dropped on read');
  s.m.set(CHOICE_KEY, '{not json'); ok(loadChoice(s, 'EURUSD', known).ov === 'none', 'a broken store cannot break the chart');
  const thrower = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  ok(loadChoice(thrower, 'EURUSD', known).ov === 'none' && saveChoice(thrower, 'EURUSD', { ov: 'sp2' }, known) === false && loadChoice(null, 'EURUSD').ov === 'none', 'blocked storage: defaults, no throw');
  ok(cleanChoice({ ov: 'cot' }, 'GBPJPY', known).ov === 'none', 'COT is not offered on GBP/JPY');
}

// ── daily closes from bars (fallback) ──
{
  const bars = [{ timestamp: T('2026-11-24T08:00:00Z'), close: 1 }, { timestamp: T('2026-11-24T20:00:00Z'), close: 2 }, { timestamp: T('2026-11-25T01:00:00Z'), close: 3 }];
  const d = dailyFromBars(bars);
  ok(d.length === 2 && d[0].date === '2026-11-24' && d[0].value === 2 && d[1].value === 3, 'last close per London date');
}
console.log(`macroOverlayCore: ${n} checks OK`);
