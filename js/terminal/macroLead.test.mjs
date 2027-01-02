// js/terminal/macroLead.test.mjs: the first lines of the three Macro sections (site map 2.14 to 2.16, 2026-12-30). node --test js/terminal/macroLead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { printsOf, driftOf, economyLead, economyLeadHtml, creditLead, creditLeadHtml, marketsLead, marketsLeadHtml, sizeRows, sizeTableHtml, handHtml, dm, LABEL } from './macroLeadCore.js';
import { PANELS } from './foldedPanels.js';
import { MACRO_SUBS } from './macroSubtabs.js';
import { foldLines } from './macroFoldLines.js';

const cell = (strength, ms, x = {}) => ({ basis: 'consensus', strength, ms, event: 'CPI y/y', actual: '3.0%', ...x });
const T = Date.parse('2026-12-30T08:00:00Z');
const mb = { ccys: ['USD', 'EUR', 'GBP'], cells: {
  USD: { labour: cell(-1, T - 5 * 864e5), cpi: cell(0, T - 9 * 864e5, { prints: [{ value: 3.7, ms: T }, { value: 3.5, ms: T - 30 * 864e5 }, { value: 3.4, ms: T - 60 * 864e5 }, { value: 3.2, ms: T - 90 * 864e5 }] }), gdp: cell(-1, T - 2 * 864e5, { event: 'Final GDP q/q' }), pmi: cell(1, T - 20 * 864e5), trade: cell(-1, T - 864e5, { stale: true }) },
  EUR: { cpi: cell(1, T - 3 * 864e5), pmi: cell(1, T - 4 * 864e5), retail: cell(1, T - 6 * 864e5), trade: cell(-1, T - 7 * 864e5, { stopped: true }), ppi: { basis: 'prior', strength: -1, ms: T } },
  GBP: { cpi: cell(1, T - 3 * 864e5), pmi: cell(-1, T - 4 * 864e5) } } };

test('printsOf counts only fresh prints that had a forecast, and names the newest', () => {
  const p = printsOf(mb.cells.USD);
  assert.deepEqual([p.n, p.beat, p.miss, p.inline], [4, 1, 2, 1]);      // the stale trade print is not counted
  assert.equal(p.last.event, 'Final GDP q/q'); assert.equal(p.last.verdict, 'weaker than expected');
  const e = printsOf(mb.cells.EUR); assert.deepEqual([e.n, e.beat, e.miss], [3, 3, 0]);   // a stopped feed and a print with no consensus are left out
  assert.deepEqual(printsOf({}).n, 0);
});

test('driftOf compares the newest print with the one three releases back, and says nothing on too few prints', () => {
  const d = driftOf(mb.cells.USD.cpi); assert.equal(d.word, 'rising'); assert.ok(Math.abs(d.d - 0.5) < 1e-9);
  assert.equal(driftOf({ prints: [{ value: 2 }, { value: 2 }] }), null);
  assert.equal(driftOf({ stopped: true, prints: [{ value: 1 }, { value: 1 }, { value: 1 }, { value: 3 }] }), null);
  assert.equal(driftOf({ prints: [{ value: 2.1 }, { value: 2 }, { value: 2 }, { value: 2 }] }).word, 'flat');
});

test('the Economy lead: a sentence on all the economies, the tiles, the next release, and the hand-offs', () => {
  const rows = [{ ccy: 'USD', cpi: { v: 3.7 } }, { ccy: 'EUR', cpi: { v: 2.1 } }, { ccy: 'GBP', cpi: { v: 3.0 } }];
  const L = economyLead({ mb, rows, now: T, events: [{ ms: T - 1000, country: 'US', event: 'old', impact: 'High' }, { ms: T + 3600e3, country: 'US', event: 'FOMC Meeting Minutes', impact: 'High' }, { ms: T + 60e3, country: 'EU', event: 'small', impact: 'Low' }] });
  assert.match(L.say.at(-1), /more beats than misses in the euro area; close to even in the other 2\./);
  assert.match(L.say[0], /highest in the United States \(3\.7%\) and lowest in the euro area \(2\.1%\)/);
  // growth leads when the page holds the US estimate and the last official figure
  const g = economyLead({ mb: { cells: { USD: { gdp: { event: 'Final GDP q/q', actual: '4.3%' } } } }, rows: [{ ccy: 'USD', gdp: { v: 1.1 } }, { ccy: 'JPY', gdp: { v: -0.2 } }, { ccy: 'GBP', gdp: { v: 0.6 } }], now: T, nowcast: { gdpnow: { value: 0.8 } } }).say;
  assert.match(g[0], /The US is slowing: growth this quarter is running near 0\.8% a year .* against 4\.3%/); assert.match(g[1], /^Japan shrank in its last published quarter; outside the US, the United Kingdom grew fastest \(0\.6%/);
  assert.equal(L.rows.find(r => r.ccy === 'EUR').word, 'above forecast'); assert.equal(L.rows.find(r => r.ccy === 'USD').word, 'mixed');
  assert.equal(L.due.event, 'FOMC Meeting Minutes');
  const h = economyLeadHtml(L, { flag: {} });
  assert.match(h, /data-mxl-go="ccy:EUR"/); assert.match(h, /data-mxl-go="t:cal"/); assert.match(h, /a description, not a tested signal/);
  assert.match(h, /FOMC Meeting Minutes, 30 Dec: Calendar/);
  assert.equal(economyLeadHtml(economyLead({})), '');
  // no direction for a currency, no trade words
  assert.doesNotMatch(h + L.say.join(' '), /\b(buy|sell|long|short|bullish|bearish|signal:|edge|promising)\b/i);
});

test('the Credit lead reads the headline words and the plumbing table\'s own flags', () => {
  const hw = { credit: { word: 'wide, narrowing', why: 'US high yield pays 352bp over Treasuries (close of 28 Dec): wide (91st percentile), narrowing (−16bp in 20 sessions)' }, liquidity: { word: 'overnight cash: tight', why: 'Overnight borrowing (SOFR) less the rate the Fed pays banks (IORB): +7bp on 28 Dec' } };
  const fr = { ok: true, flags: ['a'], items: [{ id: 'a', label: 'SOFR − IORB' }, { id: 'b', label: 'Reserves' }] };
  const L = creditLead({ hw, fr });
  assert.equal(L.say[0], 'Credit is wide, narrowing: US high yield pays 352bp over Treasuries (close of 28 Dec).');
  assert.match(L.say[1], /^Overnight dollar borrowing is tight \(/);
  assert.equal(L.say[2], '1 of 2 plumbing rows is at a level the table flags as stressed (SOFR − IORB).'); assert.equal(L.stressed, true);
  assert.match(creditLead({ fr: { ok: true, flags: [], items: [{}, {}] } }).say[0], /None of the 2 plumbing rows/);
  assert.match(creditLeadHtml(L), /data-mxl-go="ccyblock:panel\.ccy\.dollar"/);
  assert.equal(creditLeadHtml(creditLead({})), '');
});

test('the Markets lead: alarms, one dated VIX, the headline words by name, and whether a tested condition is on', () => {
  const rb = { risk: { active: 0, available: 5 }, corr: { state: 'NORMAL' }, edges: [{ id: 'forecast-miss-month-end-fx', active: true, grade: 'ROBUST', label: 'x' }, { id: 'nq-down-week', active: true, grade: 'FRAGILE', label: 'y' }, { id: 'vix-inversion', active: false, grade: 'PLAUSIBLE' }] };
  const L = marketsLead({ rb, vb: { gauges: [{ id: 'VIX', last: 15.55, asOf: '2026-12-29' }] }, hw: { growth: { word: 'below trend' }, credit: { word: 'wide, narrowing' } }, range: [{ used: 1.3 }, { used: 0.4 }] });
  assert.match(L.say[0], /No daily stress alarm is on \(0 of 5\); the VIX closed at 15\.6 on 29 Dec; markets are moving together about as much as usual\./);
  assert.match(L.say[1], /US growth below trend, credit wide, narrowing/); assert.doesNotMatch(L.say.join(' '), /Stagflation|tightening/);
  assert.match(L.say[2], /Signs of a bigger day than normal: one tested condition is on: it is one of the last two or first two sessions of a month/); assert.deepEqual(L.on, ['forecast-miss-month-end-fx']);   // a fragile finding is not counted
  assert.match(L.say[3], /1 of 2 markets has already used a full median day/);
  assert.match(marketsLead({ rb: { edges: [{ id: 'a', active: false }] } }).say[0], /none of the tested conditions/);
  assert.match(marketsLeadHtml(L, { linked: 'EURUSD' }), /data-mxl-go="pair:EURUSD"[^>]*>EUR\/USD: Pair/);
  assert.match(marketsLeadHtml(L), /data-mxl-go="g:today"/);
});

test('the size of a day is the QLIKE median, used is the core\'s figure, and a market the lines do not cover is named, not filled', () => {
  const board = { session: '2026-12-30', levels: { EURUSD: { hl_p50: 0.48, hl_p75: 0.63 }, USDJPY: { hl_p50: 0.34, hl_p75: 0.45 }, XAUUSD: { hl_p50: 1.74, hl_p75: 2.3 } } };
  const range = [{ name: 'EURUSD', used: 0.54, basis: 'qlike' }, { name: 'GOLD', used: 0.68, basis: 'qlike' }, { name: 'USDJPY', used: 1.34, basis: 'qlike' }];
  const live = { EURUSD: { open: 1.0628, hi: 1.0633, lo: 1.0606 }, USDJPY: { open: 156, hi: 156.5, lo: 155.8 } };
  const r = sizeRows({ range, board, live, names: ['EURUSD', 'USDJPY', 'XAUUSD', 'SPX500'] });
  assert.equal(r[0].med, 0.48); assert.equal(r[0].used, 0.54); assert.equal(Math.round(r[0].medPips), 51); assert.equal(Math.round(r[0].leftPips), 23);
  assert.equal(r[1].leftPips, 0);                                  // past the median: nothing left, never negative
  assert.equal(r[2].used, 0.68); assert.equal(r[2].leftPips, null); assert.ok(r[2].leftPct > 0);     // gold: no pips, a % of price
  assert.equal(r[3].covered, false);
  const h = sizeTableHtml(r, { session: board.session });
  assert.match(h, /the QLIKE lines for 30 Dec/); assert.match(h, /S&amp;P 500<\/b><\/td><td class="muted" colspan="4">the QLIKE lines do not cover this market today/);
  assert.match(h, /data-mxl-go="pair:EURUSD"/); assert.match(h, /How far, never which way/);
});

test('theme tokens only, plain dates, and one label for every lead', () => {
  const src = fs.readFileSync(new URL('./macroLeadCore.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('./macro-lead.css', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i);
  assert.equal(dm('2026-12-30'), '30 Dec'); assert.equal(dm(Date.parse('2026-01-04T10:00:00Z')), '4 Jan');
  assert.match(LABEL, /Not a tested signal/); assert.equal(handHtml([]), '');
});

test('every Macro fold or move of step 6 is on the Access page list, and the three sections keep every block', () => {
  const macro = PANELS.filter(p => /^Macro/.test(p.tab));
  assert.ok(macro.length >= 12);
  for (const p of macro) { assert.match(p.date, /^(2026-12-3[01]|2027-01-02)$/); assert.ok(p.why.length > 40 && p.asked.length > 10, p.title); assert.match(p.hash, /^#macro\/(economy|credit|markets)/); }
  for (const s of ['panel.insight.economies', 'panel.insight.bis']) assert.equal(PANELS.find(p => p.surface === s)?.state, 'moved');
  const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  for (const sub of MACRO_SUBS.filter(s => ['economy', 'credit', 'markets'].includes(s.id))) for (const b of sub.blocks) assert.ok(page.includes(`'${b}'`) || ['panel.macro.regime', 'panel.macro.creditliq', 'panel.macro.livelayer', 'panel.macro.vol', 'panel.macro.releases'].includes(b), `${b} is still drawn`);
  // the order the map names: range edges, then "Did the range lines hold?", before the live layer
  const m = page.slice(page.indexOf("if (sub === 'markets')"));
  assert.ok(m.indexOf("part: 'edges'") < m.indexOf("fd('rangecoverage'") && m.indexOf("fd('rangecoverage'") < m.indexOf("more('live-layer')"));
  const c = page.slice(page.indexOf("if (sub === 'credit')"), page.indexOf("if (sub === 'markets')"));
  assert.ok(c.indexOf("headlineWordsHtml") < c.indexOf("'panel.macro.creditspreads'") && c.indexOf("'panel.macro.creditspreads'") < c.indexOf("plumbingChainHtml") && c.indexOf("plumbingChainHtml") < c.indexOf("'panel.macro.fci'"));
  const e = page.slice(page.indexOf("if (sub === 'economy')"), page.indexOf("if (sub === 'credit')"));
  assert.ok(e.indexOf('countryTableHtml') < e.indexOf("'panel.macro.engines'") && e.indexOf("'panel.macro.engines'") < e.indexOf("'panel.macro.nowcasts'") || e.indexOf('lead + (globalThis.ccyMacro?.countryTableHtml') > 0);
});

test('the fold bars print the home word first: the credit word and the US growth word, the textbook name as a name', () => {
  const E = { 'regime-board': { asOf: '2026-12-29', quadrant: { name: 'Stagflation', growth: 'down', why: 'growth below trend (GDPNow 0.8%)' }, risk: { active: 0, available: 5 }, corr: { state: 'NORMAL' },
    frames: [{ id: 'quadrant', name: 'Growth × inflation', state: 'Stagflation' }, { id: 'credit', name: 'Credit cycle', state: 'Repair (wide but tightening)' }] } };
  const l = foldLines(E, {});
  assert.match(l.quadrant, /^US growth below trend · the textbook calls this mix Stagflation/);
  assert.match(l.lenses, /Growth × inflation, textbook name: Stagflation/);
  assert.match(l.stressflags, /no alarm on \(0 of 5\) · correlation regime normal · 29 Dec/);
});
