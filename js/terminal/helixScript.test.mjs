// js/terminal/helixScript.test.mjs: the Helix broadcast SCRIPT, read as words (the evening briefing of Fri 27 Nov 2026, a US half day, had "2.4 percent, the gold", "Gold edges
// higher 2.4%" under a "QUIET DAY" kicker on a 2x day, "A quiet start" at night, "no of one the called way", "The bigger picture: 4, the of 38 central banks...", "the last hour"
// on a thin Friday night). Each fix has its case here, and a SCRIPT LINT runs the planner over fixture days and fails on the phrases that should never be spoken.
// Run: node --test js/terminal/helixScript.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { planBroadcast, openerLine, heroFig, dateWords, BUILTIN, SEGMENTS, GUIDE_TEXT, countWord } from './broadcastCore.js';
import { tuneHeadline, sizeVerb } from './broadcastHeadline.js';
import { biasDayText, curveText, closeAge } from './broadcastPanels.js';
import { lanesFromCore, ratePathsScript, saneRungs, SANE_BP } from './ratePathsCore.js';
import { holoModel, fxgridScript, scriptWindow } from './fxHoloCore.js';
import { boardSummary, topMovers } from './jarvisCandles.js';
import { pillarScript } from './gammaHoloCore.js';

// ── a board like 27 Nov: gold about twice its usual move, silver and copper bigger, about two in five markets past their typical range ──
const row = (key, oc, ratio, hl = null, range = null) => ({ key, oc, ratio, noise: Math.abs(oc / ratio) || 1, tone: Math.abs(ratio) < 0.5 ? 'quiet' : ratio > 0 ? 'up' : 'dn', hl, range });
const BUSY = [row('SILVER', 5.2, 2.3, 6, 3), row('COPPER', 3.1, 1.9, 4, 2.2), row('GOLD', 2.4, 2.0, 2.9, 1.6), row('NQ', 0.2, 0.2, 0.5, 1.2), row('SPX500', 0.1, 0.15, 0.4, 0.9),
  row('EURUSD', -0.05, -0.1, 0.3, 0.55), row('USDJPY', 0.1, 0.2, 0.4, 0.6), row('GBPUSD', 0.15, 0.3, 0.5, 0.6), row('BRENT', 0.4, 0.3, 1.0, 1.9), row('WTI', 0.5, 0.35, 1.1, 2.0),
  row('BTCUSD', 1.1, 0.4, 2.2, 3.5), row('DE30', 0.3, 0.4, 0.6, 1.0), row('AUDUSD', 0.3, 0.6, 0.7, 0.6), row('NZDUSD', 0.4, 0.8, 0.8, 0.6), row('USDCAD', -0.1, -0.3, 0.3, 0.4),
  row('USDCHF', -0.2, -0.4, 0.5, 0.5), row('PLATINUM', 2.0, 1.1, 2.8, 2.3), row('UK100', 0.1, 0.2, 0.3, 0.8)];
const QUIET = BUSY.map(r => row(r.key, r.oc / 8, r.ratio / 8, r.range * 0.4, r.range));
const NOW = { friEve: new Date('2026-11-27T21:10:00Z'), tueEve: new Date('2026-11-24T21:00:00Z'), tueAm: new Date('2026-11-24T07:30:00Z'), thuAm: new Date('2026-11-26T07:30:00Z'), friAm: new Date('2026-11-27T07:05:00Z') };
const HEAD = { kicker: 'QUIET DAY · FRIDAY 27 NOVEMBER', headline: 'Gold edges higher 2.4%', figure: { value: '2.4%', label: 'Gold' }, tone: 'up', key: 'GOLD', keys: ['GOLD'], means: '', say: 'The headline: Gold edges higher 2.4%.' };
const inpOf = (rows, now, extra = {}) => ({ now, rows, movers: topMovers(rows, 6), board: boardSummary(rows), chain: null, events: [], extra: {}, headline: HEAD, ...extra });

// ── stand-in scenes with the SHAPES the real ones gave on 27 Nov (their figures are what leaked into the segues) ──
const rb = { tenors: [{ k: '2y', level: 3.52, chg5d: -3 }], slopes: [{ k: '2s10s', bp: 24, asOf: '2026-11-25', ageDays: 2, chg5d: -5, pct1y: 1 }] };
const FX = { ok: true, asOf: '2026-11-27T21:00:00Z', closed: false, horizons: Object.fromEntries(['1H', '4H', '1D', '1W'].map((k, i) => [k, { available: true, flat: false, from: '', to: '', unitPct: 0.03 * (i + 1),
  scores: ['NZD', 'GBP', 'AUD', 'CHF', 'EUR', 'JPY', 'CAD', 'USD'].map((c, j, a) => ({ ccy: k === '1D' ? a[(j + 3) % 8] : c, score: +(0.8 - j * 0.22).toFixed(2), rank: j + 1 })) }])) };
// the real pillar line (27 Nov said "spot is 26,721, 0.4 percent below": two numbers side by side)
const gpillarLine = pillarScript({ spot: 26721, flip: 26830, longAt: () => false, walls: [], callWall: null, putWall: null }, 'NQ');
const HOOKS = [
  { id: 'daymove', build: () => ({ title: 'Move of the day', view: 'session', text: 'The move of the day: gold. It opened at 4100, traded between 4090 and 4205, and stands at 4198 this evening. That is up 2.4 percent on the day, about 2 times its usual move.', figure: { value: '2.0×', label: 'Gold vs usual' } }) },
  { id: 'biasday', build: () => ({ title: 'The bias against the day', view: 'globe', text: biasDayText([{ key: 'GOLD', dir: 'up', bars: [], open: 1, last: 2, movePct: 1, moveU: 2, verdict: 'with', changes: [], desk: { dir: 'up', verdict: 'with' }, v1: { dir: 'dn', verdict: 'against' } }]), figure: { value: '1 / 1', label: 'went the called way' } }) },
  { id: 'moneyglobe', build: () => ({ title: 'The money globe', view: 'globe', text: 'Policy rates from the BIS, as of 24 November: over three months 4 of 38 central banks have cut and 20 have hiked.', figure: { value: '4', label: 'of 38 central banks cut over 3 months' } }) },
  { id: 'cbpaths', build: () => ({ title: 'Rate paths', view: 'cbpaths', text: 'Rate paths: what futures and swaps price for each central bank over the next year. The most easing is priced for the Reserve Bank of Australia, about 45 basis points of cuts.', figure: { value: '45 bp', label: '' } }) },
  { id: 'curve', build: (inp) => { const text = curveText(rb, +inp.now); return text ? { title: 'The Treasury curve', view: 'globe', text, figure: { value: '24 bp', label: '2s10s' } } : null; } },
  { id: 'fxgrid', build: (inp) => ({ title: 'Who has out-run whom', view: 'fxgrid', text: fxgridScript(holoModel(FX), { evening: dateWords(inp.now).hour >= 18 }) }) },
  { id: 'gpillar', build: () => ({ title: 'The gamma pillar', view: 'gpillar', text: gpillarLine, figure: { value: '0.4%', label: '' } }) },
];
const HAVE = new Set(HOOKS.map(h => h.id === 'daymove' ? 'session' : h.id === 'cbpaths' ? 'cbpaths' : h.id).concat(['session', 'fxgrid', 'gpillar', 'cbpaths']));
const plan = (inp, mode = 'full') => planBroadcast(inp, { hooks: HOOKS, have: HAVE, mode });
const spoken = P => P.items.map(x => x.text).filter(Boolean).join(' ');

test('1. the opener says the market and the move, never "<number>, the <label>"', () => {
  const d = dateWords(NOW.friEve);
  assert.equal(heroFig(HEAD), 'gold, up 2.4 percent');
  const o = openerLine({ date: d, part: 'evening', head: tuneHeadline(HEAD, { rows: BUSY }), when: 'tonight' });
  assert.ok(o.startsWith('Gold, up 2.4 percent: the number that leads tonight. Good evening.'), o);
  assert.doesNotMatch(o, /percent, the gold/);
  assert.equal(heroFig({ figure: { value: '13 bp', label: '' } }), '13 basis points', 'no market named: the number alone');
  assert.equal(heroFig({ ...HEAD, tone: 'dn', figure: { value: '−1.2%', label: 'Gold' } }), 'gold, down 1.2 percent');
});

test('2. the headline verb follows the move against its usual move; a big day is never kicked as a quiet one', () => {
  assert.deepEqual([0.5, 1.0, 2.0, 3.0].map(sizeVerb), ['edges higher', 'rises', 'jumps', 'surges']);
  assert.deepEqual([-0.5, -1.0, -2.0, -3.0].map(sizeVerb), ['drifts lower', 'falls', 'drops', 'slumps']);
  const h = tuneHeadline(HEAD, { rows: BUSY });
  assert.equal(h.headline, 'Gold jumps 2.4%'); assert.equal(h.say, 'The headline: Gold jumps 2.4%.');
  assert.equal(h.kicker, 'BIG MOVES · FRIDAY 27 NOVEMBER');
  const q = tuneHeadline({ ...HEAD, headline: 'Gold edges higher 0.3%', say: 'The headline: Gold edges higher 0.3%.' }, { rows: QUIET });
  assert.equal(q.kicker, 'QUIET DAY · FRIDAY 27 NOVEMBER', 'a quiet day keeps its kicker'); assert.equal(q.headline, 'Gold edges higher 0.3%');
  const wide = tuneHeadline(HEAD, { rows: QUIET.map(r => ({ ...r, hl: r.range * 1.2 })) });
  assert.equal(wide.kicker, 'WIDE RANGES · FRIDAY 27 NOVEMBER', 'two in five markets past their range');
  assert.equal(tuneHeadline({ ...HEAD, headline: 'EUR/USD slips 0.6% and Gold edges higher 2.4%', keys: ['EURUSD', 'GOLD'], say: 'The headline: the euro against the dollar slips 0.6% and Gold edges higher 2.4%.' }, { rows: [row('EURUSD', -0.6, -1.2), row('GOLD', 2.4, 2.0)] }).say,
    'The headline: the euro against the dollar falls 0.6% and Gold jumps 2.4%.');
  assert.equal(tuneHeadline(null), null);
});

test('3. the evening lead describes the day, never "a quiet start", and its counts do not fight each other', () => {
  const P = plan(inpOf(BUSY, NOW.friEve), 'quick'), lead = P.items.filter(x => x.kind === 'lead').map(x => x.text).join(' ');
  assert.doesNotMatch(lead, /quiet start/i); assert.doesNotMatch(lead, /barely moving/i);
  assert.match(lead, /A busy day beyond the headline\. Three of the 18 markets moved at least one and a half times their usual size, and six of 18 travelled further than their typical range\./);
  assert.match(lead, /Today was the day after Thanksgiving, a US half day, and the board still moved\./);
  const Q = plan(inpOf(QUIET, NOW.tueEve, { headline: null }), 'quick'), ql = Q.items.filter(x => x.kind === 'lead').map(x => x.text).join(' ');
  assert.match(ql, /A quiet day\. 18 of the 18 markets finished little changed against their usual size\./); assert.doesNotMatch(ql, /start/);
  assert.match(Q.items.find(x => x.seg?.id === 'markets' && x.kind === 'scene')?.text ?? '', /little changed\./, 'the evening Markets segue: little changed, not barely moving');
  const M = plan(inpOf(QUIET, NOW.tueAm, { headline: null }), 'quick');
  assert.match(M.items.find(x => x.kind === 'lead').text, /A quiet start\./, 'the morning keeps its quiet start');
});

test('4. zero as a count is "zero of" / "none", and the scored-calls scene is out of every broadcast and the guide', () => {
  const t = biasDayText([{ key: 'GOLD', dir: 'up', bars: [], open: 1, last: 0.5, movePct: -1, moveU: -2, verdict: 'against', changes: [], desk: { dir: 'dn', verdict: 'with' }, v1: { dir: 'up', verdict: 'against' } },
    { key: 'NQ', dir: 'up', bars: [], open: 1, last: 1.5, movePct: 1, moveU: 1, verdict: 'with', changes: [], desk: { dir: 'up', verdict: 'with' }, v1: null }]);
  assert.match(t, /The desk run: one of two went the called way, one against\./); assert.doesNotMatch(t, /Bias Engine V1/, 'one voice: the engine is never scored as a call');
  assert.doesNotMatch(t, /\bno (of|against)\b/);
  assert.equal(countWord(0), 'none'); assert.equal(countWord(3), 'three');
  assert.ok(!SEGMENTS.some(s => s.tiers.flat().includes('biasday'))); assert.ok(!('biasday' in GUIDE_TEXT)); assert.doesNotMatch(GUIDE_TEXT.biasboard, /\bcalls?\b|long or short/); assert.doesNotMatch(Object.values(GUIDE_TEXT).join(' '), /scores every|called way/);
  for (const now of [NOW.friEve, NOW.tueEve]) for (const mode of ['quick', 'full']) assert.ok(!plan(inpOf(BUSY, now), mode).items.some(x => x.scene?.id === 'biasday'), `${mode} ${now.toISOString()}`);
  assert.ok(!planBroadcast(inpOf(BUSY, NOW.friEve), { hooks: HOOKS, have: HAVE, mode: 'guide' }).items.some(x => x.scene?.id === 'biasday'));
});

test('5. a figure stays on screen: the segue never speaks it as a bare number (the morning lens carries the macro and positioning, 28 Nov 2026)', () => {
  const s = spoken(plan(inpOf(BUSY, NOW.friAm)));
  for (const bad of [/the of 38/, /The bigger picture: 4/, /where the options sit: 0\.4 percent/, /The headline number:/]) assert.doesNotMatch(s, bad);
  assert.match(s, /The bigger picture\. Policy rates from the BIS/); assert.match(s, /Positioning, and where the options sit\. In Nasdaq options/);
  assert.match(s, /modelled short gamma\.(?: Calls glow[^.]*\.)? In our tests on equity indices, short-gamma days have moved about as much as usual, not more/, 'the gamma wording the Evidence Book supports (validation 2026-12-12; gex-range: short gamma is ordinary movement)'); assert.doesNotMatch(s, /amplified/);
  assert.match(gpillarLine, /^In Nasdaq options, spot is 26,721, which is 0\.4 percent below the gamma flip at 26,830/);
  const it = plan(inpOf(BUSY, NOW.friAm)).items.find(x => x.scene?.id === 'moneyglobe'); assert.equal(it.figure.value, '4', 'the figure is still on the card');
});

test('6. rate paths: the Fed\'s 75bp of hikes is the strip itself; the sanity guard drops expired and implausible rungs and says which', () => {
  // /api/fed-path zq.meetings and /api/cb-expectations USD rungs as served on 28 Nov 2026 (policy midpoint 3.875, ZQX6 3.877 = the November average)
  const meetings = [['2026-12-09', 3.88, 4.1266, 24.66], ['2027-01-27', 4.1266, 4.308, 18.14], ['2027-03-17', 4.29, 4.4671, 17.71], ['2027-04-28', 4.4671, 4.21, -25.71], ['2027-06-09', 4.515, 4.6007, 8.57],
    ['2027-07-28', 4.6007, 4.5417, -5.9], ['2027-09-15', 4.605, 4.605, 0], ['2027-10-27', 4.605, 4.605, 0]].map(([meeting, rBefore, rAfter, moveBp]) => ({ meeting, rBefore, rAfter, moveBp, probPct: moveBp * 4 }));
  const now = Date.parse('2026-11-27T21:00:00Z');
  // the core store's Fed meetings (cumBp from the 3.875 policy rate), as Jarvis draws them (lanesFromCore; the old ZQ builder was removed 2026-12-06)
  const core = { USD: { status: 'priced', policy: 3.875, source: { label: '30-day fed funds (ZQ, CBOT)' },
    meetings: meetings.map(r => ({ date: r.meeting, stepBp: r.moveBp, cumBp: Math.round((r.rAfter - 3.875) * 1000) / 10, prob: Math.min(1, Math.abs(r.moveBp) / 25), w1Bp: 0 })) } };
  const m = lanesFromCore(core, { now });
  const fed = m.lanes.find(l => l.ccy === 'USD');
  assert.equal(fed.totalBp, 73, 'ZQV7 4.605 against the 3.875 policy rate: hikes priced, no sign flip');
  assert.match(ratePathsScript(m), /the most tightening for the Fed, about 75 basis points of hikes/);
  assert.deepEqual(m.dropped, []);
  // a strip: an expired monthly rung (two months back), a three-month contract past its period, a price read as a rate
  const s1 = saneRungs({ kind: '1m', rungs: [{ month: '202609', local: 'ZQU6', rate: 5.9 }, { month: '202610', local: 'ZQV6', rate: 3.9 }, { month: '202611', local: 'ZQX6', rate: 3.877 }, { month: '202612', local: 'ZQZ6', rate: 95.9 }] }, 3.875, now);
  assert.deepEqual(s1.bank.rungs.map(r => r.local), ['ZQV6', 'ZQX6'], 'last month stays: it anchors the next meeting');
  assert.deepEqual(s1.dropped.map(d => `${d.local} ${d.why.split(',')[0]}`), ['ZQU6 expired', 'ZQZ6 implies 9203bp']);
  const s3 = saneRungs({ kind: '3m', rungs: [{ month: '202609', local: 'SO3M6', rate: 3.9 }, { month: '202612', local: 'SO3U6', rate: 3.86 }, { month: '202703', expiry: '20270317', local: 'SO3Z6', rate: 4.3 }] }, 4, now);
  assert.deepEqual(s3.bank.rungs.map(r => r.local), ['SO3U6', 'SO3Z6']); assert.equal(s3.dropped[0].why, 'expired');
  const same = { kind: '3m', rungs: [{ month: '202612', rate: 2.4 }] }; assert.equal(saneRungs(same, 2.5, now).bank, same, 'nothing dropped: the bank object is untouched');
  assert.equal(SANE_BP, 150);
});

test('7. the curve says why the close is old', () => {
  assert.match(curveText(rb, +NOW.friEve), /^The Treasury curve at the latest published close, Wednesday's, since Thursday was Thanksgiving, a US holiday: the two-to-ten year spread is 24 basis points/);
  assert.equal(closeAge('2026-11-26', 1, Date.parse('2026-11-27T07:00:00Z')), '', 'yesterday\'s close is the latest due');
  assert.equal(closeAge('2026-11-20', 3, Date.parse('2026-11-23T07:00:00Z')), " as of Friday's close", 'a weekend is not a gap');
  assert.equal(closeAge('2026-11-18', 3, Date.parse('2026-11-21T07:00:00Z')), " at the latest published close, Wednesday's", 'an unexplained gap says only that it is the latest');
});

test('8. range used carries its base rate', () => {
  const t = BUILTIN.rangeused({ rows: BUSY }).text;
  assert.match(t, /\w+ of 18 markets (?:went further than their typical range|stretched beyond their normal range|covered more ground than a typical day)\. The forecast figure is the median day, so on an ordinary day about half of them would[.;]/);
  assert.match(BUILTIN.rangeused({ rows: QUIET }).text, /None of the 18 markets went past its typical range\. The forecast figure is the median day, so on an ordinary day about half of them would; today was a narrow one\./);
});

test('9. the currency matrix reads the day at night, not a thin last hour', () => {
  const mo = holoModel(FX);
  assert.equal(scriptWindow(mo), '1H'); assert.equal(scriptWindow(mo, { evening: true }), '1D'); assert.equal(scriptWindow({ ...mo, windows: [...mo.windows, { key: 'TODAY', available: true }] }, { evening: true }), 'TODAY', 'the evening reads the core\'s today when it is there');
  assert.match(fxgridScript(mo, { evening: true }), /^Over the day, /); assert.match(fxgridScript(mo), /^Over the last hour, /);
  assert.match(fxgridScript(holoModel({ ...FX, closed: true })), /^Over the day, into the close, /);
});

// ── 10. THE SCRIPT LINT: every fixture day, every cut ──
const LINT = [[/\bthe of\b/i, '"the of"'], [/\bno of\b/i, '"no of"'], [/\bno against\b/i, '"no against"'], [/\bShort:/, '"Short:"'], [/\bLong:/, '"Long:"'], [/called way/i, '"called way"'], [/\b(?:the|morning's|desk's|engine's|of \w+) calls\b|\bcalls against\b/i, 'bias "calls"'],
  [/:\s+(?:minus\s+)?\d[\d.,]*(?:\s+(?:percent|basis points|times usual))?(?:,\s+the\s+[^.:]{0,60})?\.(?=\s|$)/, '": <bare number>."'], [/\b1 times\b/, '"1 times"'], [/1\.0×|\b1\.0 times\b/, '"1.0 times"'],
  [/\d\s+\d|\d,\s+\d/, 'two numbers side by side'], [/(?:percent|basis points|times usual), the [a-z ]+:/i, 'a figure label glued to a number'], [/quiet start\b[^.]*\btonight|tonight\b[^.]*quiet start/i, 'a quiet start at night']];
const DAYS = [['Fri 27 Nov evening, US half day, busy', BUSY, NOW.friEve], ['Tue evening, quiet', QUIET, NOW.tueEve], ['Tue evening, busy', BUSY, NOW.tueEve], ['Tue morning, busy', BUSY, NOW.tueAm],
  ['Thanksgiving morning, quiet', QUIET, NOW.thuAm], ['Fri morning, busy', BUSY, NOW.friAm]];
test('10. script lint: no fixture day, in any cut, says what the 27 Nov evening said', () => {
  for (const [name, rows, now] of DAYS) for (const head of [HEAD, null]) for (const mode of ['quick', 'full', 'short']) {
    const P = plan(inpOf(rows, now, { headline: head }), mode);
    for (const x of P.items) for (const [re, what] of LINT.filter(l => l[1] !== '"1 times"')) assert.doesNotMatch(x.text ?? '', re, `${name} ${mode}${head ? '' : ' (no headline)'}: ${what} in [${x.kind}${x.scene ? `:${x.scene.id}` : ''}] ${x.text}`);
    if (now.getUTCHours() >= 18) assert.ok(!P.items.some(x => x.kind === 'lead' && /quiet start/i.test(x.text)), name);
  }
});

// ───────── THE WEEK PROGRAMMES and WEEKEND MODE (owner, 28 Nov 2026: the Saturday "weekly recap" was a daily snapshot: "Gold up 2.4% so far today", "This morning's typical ranges",
// an empty currency-strength panel, "AS OF 27 NOV · STALE"). Fixtures: the blocks the server built from the live routes that day (helixWeek.fixtures.mjs). ─────────
import { WEEK, WEEKAHEAD, WEEK_FILM } from './helixWeek.fixtures.mjs';
import { WEEK_PLAN, weekendWords, marketsClosed, lastPricedLabel, chainFilm, chainStopText, cotLine, pricedSay, planWeek } from './weekProgrammeCore.js';
import { readSeconds } from './showCore.js';
import { SPECIAL_SEGMENTS, wantedSceneIds } from './broadcastCore.js';
import { asOfLabel } from './helixAsOf.js';
import { plainMarket } from './jarvisNames.js';

const SAT = new Date('2026-11-28T09:00:00Z'), SUN = new Date('2026-11-29T18:00:00Z');
const NEVER_ON_A_WEEKEND = [/so far today/i, /this morning/i, /\btoday's\b/i, /\btoday\b/i, /STALE/, /\bthe last hour\b(?! of)/i, /\bundefined\b/, /\bNaN\b/, /\bnull\b/];
const EMPTY_PANEL = [/<h3>[^<]*<\/h3><\/section>/, /<div class="bp-box"><\/div>/, /<tbody><\/tbody>/, /class="wk-candles"><\/div>/];
const lintWeekend = (P, label) => {
  const all = P.items.map(x => [x.text, x.title, x.lead?.headline, x.lead?.sub, x.lead?.figLabel, x.scene?.panel?.kicker, x.scene?.panel?.title].filter(Boolean).join(' · ')).join('\n');
  for (const re of NEVER_ON_A_WEEKEND) assert.doesNotMatch(all, re, `${label}: ${re}`);
  for (const x of P.items) if (x.scene?.panel) for (const re of EMPTY_PANEL) assert.doesNotMatch(x.scene.panel.html, re, `${label} ${x.scene.id}: an empty panel`);
  return all;
};

test('WEEK IN REVIEW (Saturday): every figure for the week to Friday, its own scenes, no live-session words, no empty panel', () => {
  const P = planBroadcast({ now: SAT, week: WEEK }, { hooks: [], programme: 'weekly', mode: 'full' });
  const all = lintWeekend(P, 'weekly');
  assert.equal(P.weekLabel, 'WEEK TO FRI 27 NOV');
  assert.equal(P.items[0].text, 'Good morning. This is Helix, with the week in review: the week to Friday the twenty-seventh of November.');
  assert.deepEqual(P.segments.map(s => s.id), ['wkchain', 'wkcandles', 'wkheat', 'wkreleases', 'wkcb', 'wkrates', 'wkcot', 'wkscore', 'wknext']);
  assert.match(all, /over the week/i); assert.match(all, /its usual weekly move/); assert.match(all, /Day by day\. Monday belonged to /); assert.match(all, /In the half hour after/);
  assert.match(all, /The VIX went from [\d.]+ to [\d.]+/); assert.match(all, /CFTC/); assert.match(all, /9 of 12 checked descriptions held/);
  for (const x of P.items.filter(y => y.scene?.panel)) assert.equal(x.scene.panel.kicker, 'WEEK TO FRI 27 NOV', 'every panel is labelled with the week');
  assert.equal(P.items.at(-1).text, 'That is the week in review. Description, not advice. The week ahead follows on Sunday evening.');
  assert.equal(P.accent, 'var(--gold)'); assert.ok(P.ticker.length > 10 && P.ticker.every(t => /×$/.test(t.x)));
  const fly = planBroadcast({ now: SAT, week: WEEK }, { hooks: [], have: new Set(['chainfly']), programme: 'weekly', mode: 'full' });
  assert.equal(fly.items.find(x => x.kind === 'scene').view, 'chainfly', 'it opens on a fly-through of the macro chain across the week');
});

test('WEEK AHEAD (Sunday): the calendar ranked by impact, meetings with what is priced, the vol regime, validated base rates; no direction', () => {
  const P = planBroadcast({ now: SUN, weekAhead: WEEKAHEAD }, { hooks: [], programme: 'weekahead', mode: 'full' });
  const all = lintWeekend(P, 'weekahead');
  assert.equal(P.weekLabel, 'WEEK AHEAD · 30 NOV–4 DEC');
  assert.equal(P.items[0].text, 'Good evening. This is Helix, with the week ahead: Monday the thirtieth of November to Friday the fourth of December.');
  assert.deepEqual(P.segments.map(s => s.id), ['walast', 'wacal', 'waday', 'wawhy', 'wasurp', 'wacb', 'wacot', 'wavol', 'warange', 'waevid']);
  assert.match(all, /Nonfarm Payrolls/); assert.match(all, /the RBA/); assert.match(all, /futures price (\d+ basis points|no change)/); assert.match(all, /The vol regime going in: the VIX/);
  assert.match(all, /What the desk's tests say/); assert.doesNotMatch(all, /\b(buy|sell|bullish|bearish|will rise|will fall)\b/i, 'description and base rates only');
  const last = P.items.find(x => x.scene?.id === 'walast'); assert.ok(last.text.split(/(?<=\.)\s+/).length <= 3, 'last week in at most two sentences (plus the hand-off)');
  assert.equal(P.items.at(-1).text, 'That is the week ahead. Description, not advice. The morning briefing returns on Monday.');
});

test("CHRISTMAS DAY and New Year's Day on a weekday: the last session's own day, never the holiday itself", async () => {
  const { lastSessionIso, closedDay } = await import('./weekProgrammeCore.js'), XMAS = new Date('2026-12-25T07:00:00Z'), at = s => lastSessionIso(Date.parse(s));
  assert.equal(at('2026-12-25T07:00:00Z'), '2026-12-24'); assert.equal(at('2026-12-26T09:00:00Z'), '2026-12-24'); assert.equal(at('2027-01-01T21:00:00Z'), '2026-12-31');
  assert.equal(at('2026-11-27T22:30:00Z'), '2026-11-27'); assert.equal(at('2026-11-29T12:00:00Z'), '2026-11-27'); assert.equal(at('2030-12-25T07:00:00Z'), '2030-12-24');
  assert.deepEqual(closedDay(+XMAS), { day: 'Thursday', holiday: 'Christmas Day' }); assert.deepEqual(closedDay(+SAT), { day: 'Friday', holiday: null });
  const P = planBroadcast(inpOf(BUSY, XMAS), { hooks: HOOKS, have: HAVE, mode: 'full' });
  assert.equal(P.weekLabel, 'WEEK TO THU 24 DEC · LAST PRICED'); assert.match(P.items[0].text, /It is Christmas Day and the markets are closed, so every figure is last priced, at Thursday's close\./);
  const E = planBroadcast(inpOf(BUSY, new Date('2026-12-25T21:00:00Z')), { hooks: HOOKS, have: HAVE, mode: 'full', pod: 'evening' });
  for (const x of [...P.items.slice(1), ...E.items.slice(1)]) assert.doesNotMatch(x.text ?? '', /\bFriday's close\b|\bso far today\b|Thursday was Christmas Day/, x.text);
  assert.equal(weekendWords('Today is Christmas Day, a US holiday. Gold is up 1 percent today.', 'Thursday'), 'Today is Christmas Day, a US holiday. Gold closed up 1 percent on Thursday.');
});

test("WEEKEND MODE for the daily briefing: last priced at Friday's close, never today, never STALE", () => {
  assert.equal(marketsClosed(+SAT), true); assert.equal(marketsClosed(+new Date('2026-11-27T21:30:00Z')), false); assert.equal(marketsClosed(+new Date('2026-11-29T22:15:00Z')), false);
  const P = planBroadcast(inpOf(BUSY, SAT), { hooks: HOOKS, have: HAVE, mode: 'full' });
  lintWeekend(P, 'saturday briefing');
  assert.equal(P.weekLabel, 'WEEK TO FRI 27 NOV · LAST PRICED'); assert.equal(lastPricedLabel(+SUN), 'WEEK TO FRI 27 NOV · LAST PRICED');
  assert.match(P.items[0].text, /every figure is last priced, at Friday's close\./);
  assert.equal(weekendWords("Gold is up 2.4 percent so far today. This morning's typical ranges, against the day."), "Gold closed up 2.4 percent at Friday's close. Friday's typical ranges, against the day.");
  globalThis.__helixAsOfOverride = P.weekLabel; try { assert.equal(asOfLabel({ asOf: Date.parse('2026-11-27T00:00:00Z'), stale: true }), 'WEEK TO FRI 27 NOV · LAST PRICED'); } finally { globalThis.__helixAsOfOverride = null; }
  assert.equal(asOfLabel({ asOf: Date.parse('2026-11-27T00:00:00Z'), stale: true }), 'AS OF 27 NOV · STALE', 'outside a weekend programme the label is unchanged');
});

test("FIVE PROGRAMMES, FIVE LENSES: no programme reuses more than a third of another's scenes", () => {
  // every scene the planner may ask for exists and has its view: a programme's scene list is what plays when every picture is available
  const ids = wantedSceneIds(), every = ids.map(id => ({ id, build: () => ({ title: id, view: id, text: `The ${id} picture shows 3 of 9 things.` }) }));
  const list = (now, programme = 'briefing') => [...new Set(planBroadcast({ ...inpOf(BUSY, now), events: [{ time: '13:30', ccy: 'USD', event: 'CPI m/m' }] }, { hooks: every, have: null, mode: 'full', programme }).segments.flatMap(s => s.scenes))];
  const L = { morning: list(NOW.tueAm), evening: list(NOW.tueEve), special: list(NOW.tueEve, 'special'), weekly: WEEK_PLAN.weekly.map(x => x[0]), weekahead: WEEK_PLAN.weekahead.map(x => x[0]) };
  assert.deepEqual(L.special, SPECIAL_SEGMENTS.flatMap(s => s.tiers[0]));   // b864f352 (2026-12-04): The Reaction opens on three fresh snapshots (relsnap1-3), all first tier
  const names = Object.keys(L);
  for (const a of names) for (const b of names) {
    if (a === b) continue; const shared = L[a].filter(x => L[b].includes(x));
    assert.ok(shared.length <= L[b].length / 3 + 1e-9, `${a} reuses ${shared.length} of ${b}'s ${L[b].length} scenes: ${shared.join(', ')}`);
  }
  assert.ok(L.morning.includes('dayahead') && L.morning.includes('ranges') && L.morning.includes('cbpaths'), 'morning: what is set up for the day');
  assert.ok(L.evening.includes('daymove') && L.evening.includes('dayreview') && L.evening.includes('rangeused'), 'evening: what happened and why');
  assert.ok(L.special.includes('relsnap1') && L.special.includes('shockrel') && L.special.includes('shockfan'), 'special: the release itself (the fresh snapshot since b864f352; shocktoday is its fallback tier), then against history and who moved first (2026-12-10; shockwave is the fallback tier)');
});

// ───────── THE WEEK IN REVIEW, the owner's fixes of 28 Nov 2026 (https://youtu.be/WwYbnlHISlw): a 13 s chain fly-by that said "on Friday, 13 links held ...; by Friday, 13 held ...",
// "five high-impact prints" with two described and each "came out, with 0.4 percent expected" and no actual, an empty DECISIONS box, a COT line that named no publication date,
// and "The week ahead follows on Sunday evening" twice. Fixtures: the week's blocks rebuilt from the live routes (helixWeek.fixtures.mjs), and the chain film from the live chain routes. ─────────
const weekly = (week, have = new Set(['chainfly', 'reactor'])) => planBroadcast({ now: SAT, week }, { hooks: [], have, programme: 'weekly', mode: 'full' });
const RECORDS_ONLY = { ...WEEK, chain: { days: [{ date: '2026-11-27', holding: 13, broken: 4 }], broke: [], healed: [], stillBroken: [] } };      // what R2 held on 28 Nov: Friday's record only
const segSec = (P, id) => P.items.filter(x => x.seg?.id === id && x.kind === 'scene').reduce((a, x) => a + readSeconds(x.text) + (x.hold ?? 0), 0);
// THE WEEKLY SCRIPT LINT: each rule is a sentence that must never be spoken again
const WEEK_LINT = [
  [all => /\bon (\w+day)\b[^.]*;\s*by \1\b/i.test(all), 'a start and end on the same day ("on Friday ...; by Friday")'],
  [all => /came out, with .{0,40}? expected\.(?! .{0,80}?(?:isn't|aren't|is not|are not) in our feed)/i.test(all), '"came out, with X expected." with no actual and no no-actual phrase'],
  [all => /\bwith [\d.]+ percent expected\.\s/.test(all) && !/in our feed/.test(all), 'an expected figure left as if it were the result'],
  [all => (all.match(/week ahead follows on Sunday evening/g) ?? []).length !== 1, 'the sign-off line once, and only once'],
  [all => /Positioning from the CFTC/.test(all) && !/positions as of (Monday|Tuesday|Wednesday|Thursday|Friday) \d+ \w+/.test(all), 'the COT line names the Tuesday the positions are as of'],
  [all => /changes on the week, as speculators/.test(all), 'the COT change called "on the week" (it is the change from the report before)'],
];
const weekLint = (P, label) => { const all = P.items.map(x => x.text).filter(Boolean).join(' '); for (const [bad, what] of WEEK_LINT) assert.ok(!bad(all), `${label}: ${what}\n${all}`); return all; };

test('WEEK 1-2. the chain fly-by: one stop per session Monday to Friday, then the week, about a minute; never "on Friday ...; by Friday"', () => {
  const P = weekly({ ...WEEK, film: WEEK_FILM }), all = weekLint(P, 'weekly with the film');
  const stops = P.items.filter(x => x.seg?.id === 'wkchain' && x.kind === 'scene');
  assert.deepEqual(stops.map(x => x.scene.chainDate), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', 'week5'], 'one stop per session, then the wide shot');
  assert.deepEqual(stops.map(x => x.text.match(/^(?:The week, looking back\. The chain[^.]*\. )?(\w+day)/)?.[1] ?? 'wide'), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'wide']);
  assert.ok(stops.slice(0, 5).every(x => x.view === 'chainfly'), 'the stops fly the chain'); assert.equal(stops[5].view, 'reactor', 'the closing wide shot');
  const sec = segSec(P, 'wkchain'); assert.ok(sec >= 45 && sec <= 80, `wkchain about a minute, was ${sec.toFixed(1)} s`);
  assert.match(stops[1].text, /^Tuesday: the bund gap to euro link broke; 7 held, 1 broken\. The day's big mover was chip stocks, down 7\.3 percent: 6\.5 times its noise floor\.$/, 'each stop its own shape');
  assert.match(stops[5].text, /^The week as a whole, Monday to Friday: oil to inflation pricing and oil to energy stocks broke; real yields to gold and real yields to broad stocks held again\. Over the five sessions as one window, 13 links held and 6 were broken\.$/);
  assert.doesNotMatch(all, /→/, 'arrows are said as "to"');
  // the records-only week (Friday's record alone): says "over the week" with what there is, never a wrong start day
  const R = weekly(RECORDS_ONLY); weekLint(R, 'weekly, records only');
  const c = R.items.find(x => x.seg?.id === 'wkchain' && x.kind === 'scene').text;
  assert.match(c, /The macro chain over the week: by Friday, 13 links held and 4 were broken\. That is the only reading on record for the week/); assert.doesNotMatch(c, /on Friday/);
  // a stop that a stale series would have led (FRED's real yield on Thanksgiving and the Friday after) names that day's own biggest move
  assert.doesNotMatch(stops[3].text + stops[4].text, /real yield/);
});

test('WEEK 1. chainFilm: breaks and heals against the session before, the counts, the biggest move against its noise; nothing from a stale print', () => {
  const L = (id, verdict, a = {}) => ({ id, short: id.replace('-', ' → '), verdict, a: { key: 'gold', label: 'Gold', unit: 'pct', delta: 0, floor: 1, moved: false, asOf: null, ...a }, b: null });
  const f = chainFilm([
    { date: '2026-11-20', links: [L('dxy-gold', 'holding'), L('oil-bei', 'broken')] },
    { date: '2026-11-23', links: [L('dxy-gold', 'broken', { delta: 2.4, moved: true, asOf: '2026-11-23' }), L('oil-bei', 'holding')] },
    { date: '2026-11-24', links: [L('dxy-gold', 'broken', { key: 'real', unit: 'bp', delta: -11, floor: 2, moved: true, asOf: '2026-11-23' }), L('oil-bei', 'holding')] },
  ], { from: '2026-11-23' });
  assert.equal(f.base.date, '2026-11-20'); assert.deepEqual(f.days.map(d => [d.date, d.holding, d.broken]), [['2026-11-23', 1, 1], ['2026-11-24', 1, 1]]);
  assert.deepEqual([f.days[0].broke, f.days[0].healed], [['dxy → gold'], ['oil → bei']]);
  assert.equal(chainStopText(f.days[0]), 'Monday: the dxy to gold link broke and the oil to bei link held again; 1 held, 1 broken. Biggest move: gold, up 2.4 percent, 2.4 times its noise.');
  assert.equal(f.days[1].top, null, 'a print from the day before is not the day\'s move'); assert.equal(chainStopText(f.days[1]), 'Tuesday: no link broke or held again; 1 held, 1 broken.');
  assert.equal(chainFilm([{ date: '2026-11-27', links: [L('a-b', 'holding')] }], { from: '2026-11-23' }), null, 'one session is not a film');
});

test('WEEK 5. releases: every print said, each with its actual or one explicit "not in our feed"; never the expected as the result', () => {
  const P = weekly({ ...WEEK, film: WEEK_FILM }), t = P.items.find(x => x.scene?.id === 'wkreleases').text;
  assert.match(t, /^(?:Along the timeline[^.]*\. )?The week's releases: five high-impact prints, in two releases\./);
  for (const n of ['CPI month on month', 'CPI year on year', 'Trimmed Mean CPI', 'Core PCE Price Index', 'Prelim GDP']) assert.match(t, new RegExp(n), n);
  assert.match(t, /Australia CPI month on month \(0\.4 percent expected\), CPI year on year \(4\.7 percent expected\) and Trimmed Mean CPI month on month \(0\.3 percent expected\) were released; the actuals aren't in our feed\./);
  assert.match(t, /US Core PCE Price Index month on month printed 0\.3 percent, in line with the forecast; and Prelim GDP quarter on quarter printed 4\.3 percent against 3\.5 percent expected, a 5\.4 standard deviation surprise\./);
  assert.equal((t.match(/in our feed/g) ?? []).length, 1, 'the no-actual phrase once per release, not per print');
  // more than four releases: the four biggest told in full, the others named
  const many = Array.from({ length: 6 }, (_, i) => ({ ...WEEK.releases[3], ms: WEEK.releases[3].ms + i * 3600e3, time: `1${i}:30`, event: `Thing ${i} m/m`, actual: '0.1%', react: [] }));
  const M = weekly({ ...WEEK, releases: many }).items.find(x => x.scene?.id === 'wkreleases').text;
  assert.equal((M.match(/printed/g) ?? []).length, 4); assert.match(M, /Also out: US Thing 4 month on month on Wednesday and US Thing 5 month on month on Wednesday\.$/);
});

test('WEEK 3. central banks: no decision shows the week\'s CB events and the next decisions with what is priced; a decision week shows the decisions', () => {
  const P = weekly({ ...WEEK, film: WEEK_FILM }), sc = P.items.find(x => x.scene?.id === 'wkcb'), t = sc.text, html = sc.scene.panel.html;
  assert.match(t, /^(?:On the board[^.]*\. )?No G10 central bank decided this week\. On the calendar instead: the Bank of England's Monetary Policy Report hearings on Wednesday, the Bank of England's Financial Stability Report on Thursday, the ECB's meeting accounts on Thursday and six central-bank speakers\./);
  assert.match(t, /The next decision: the RBA on Tuesday the eighth of December; the January contract sits at the policy rate\. Then the Fed, the Bank of Canada and the RBNZ on Wednesday\./);
  assert.match(html, /NO G10 DECISION · CB EVENTS THIS WEEK/); assert.match(html, /Monetary Policy Report Hearings/); assert.match(html, /ECB Monetary Policy Meeting Accounts/); assert.match(html, /FPC Statement/);
  assert.match(html, /NEXT DECISIONS · WHAT THE FUTURES PRICE/); assert.match(html, /Tue 8 Dec AUD/); assert.match(html, /\+27 bp by JAN/); assert.match(html, /at the meeting/);
  assert.doesNotMatch(html, /None in the G10/); assert.doesNotMatch(html, /<h3>[^<]*<\/h3><\/section>/, 'no empty box');
  assert.equal(pricedSay({ priced: { kind: 'meeting', bp: 22, prob: 0.88, dir: 'hike' } }), 'futures price about 22 basis points of hikes at that meeting');
  // a decision week (the RBA on Tuesday 1 Dec, fixture): the decision is said with its actual and shown in the left box
  const dec = { ...WEEK, cb: { ...WEEK.cb, decisions: [{ date: '2026-11-24', time: '03:30', ccy: 'AUD', bank: 'the RBA', event: 'Cash Rate', actual: '4.85%', forecast: '4.85%', previous: '4.85%' }] } };
  const D2 = weekly(dec).items.find(x => x.scene?.id === 'wkcb');
  assert.match(D2.text, /^(?:On the board[^.]*\. )?Central banks this week: the RBA set 4\.85 percent\./); assert.match(D2.scene.panel.html, /DECISIONS THIS WEEK/); assert.match(D2.scene.panel.html, /Tue 24 Nov AUD<\/span><b class="bp-tx">4\.85% \(exp 4\.85%\)/);
});

test('WEEK 4. positioning: positions as of the Tuesday, published the Friday, the Thanksgiving delay, the change from the report before; the same in the week ahead', () => {
  const P = weekly({ ...WEEK, film: WEEK_FILM }), c = P.items.find(x => x.scene?.id === 'wkcot');
  assert.match(c.text, /^(?:Each bar[^.]*\. )?Positioning from the CFTC: the latest report gives positions as of Tuesday 17 November, published Friday 20 November\. The next report, positions on Tuesday 24 November, is delayed by Thanksgiving to Monday 30 November\. The largest changes from the report before, 10 to 17 November,/);
  assert.match(c.scene.panel.html, /CHANGE 10 NOV → 17 NOV, POINTS/); assert.match(c.scene.panel.html, /POSITIONS AS OF TUESDAY 17 NOVEMBER · PUBLISHED FRIDAY 20 NOVEMBER · NEXT \(24 NOV\) DUE MONDAY 30 NOVEMBER/);
  assert.doesNotMatch(c.scene.panel.html, /ON THE WEEK/);
  const A = planBroadcast({ now: SUN, weekAhead: WEEKAHEAD }, { hooks: [], programme: 'weekahead', mode: 'full' }), a = A.items.find(x => x.scene?.id === 'wacot');
  assert.match(a.text, /^(?:Each bar[^.]*\. )?Positioning from the CFTC: the latest report gives positions as of Tuesday 17 November, published Friday 20 November, so by this Sunday it is twelve days old\. The next report, for positions on Tuesday 24 November, would normally have come out on Friday 27 November; Thanksgiving delayed it to Monday 30 November, the first day of this week\./);
  assert.equal(cotLine({ reportDate: '2026-11-17', published: '2026-11-20', next: { dataDate: '2026-11-24', release: '2026-11-30', delayed: true, holiday: null, out: true }, late: true }),
    'Positioning from the CFTC: the latest report gives positions as of Tuesday 17 November, published Friday 20 November. The report for positions on Tuesday 24 November should be out by now and is not on file yet.');
  assert.match(cotLine({ reportDate: '2026-11-10', published: '2026-11-13', next: { dataDate: '2026-11-17', release: '2026-11-20', delayed: false, out: false } }), /The next report, positions on Tuesday 17 November, is due Friday 20 November\.$/);
});

test('WEEK 6-7. the weekly script lint over every variant: one sign-off, no same-day start and end, no hanging expected, the COT Tuesday named', () => {
  for (const [label, w, have] of [['film', { ...WEEK, film: WEEK_FILM }, undefined], ['records only', RECORDS_ONLY, undefined], ['the fixture chain', WEEK, undefined], ['no chainfly view', { ...WEEK, film: WEEK_FILM }, new Set()]]) {
    const P = weekly(w, have), all = weekLint(P, label);
    assert.equal(P.items.at(-1).text, 'That is the week in review. Description, not advice. The week ahead follows on Sunday evening.', label);
    assert.doesNotMatch(P.items.find(x => x.scene?.id === 'wknext')?.text ?? '', /Sunday evening/, `${label}: the next-week scene leaves the hand-off to the sign-off`);
    for (const x of P.items) for (const [re, what] of LINT.filter(l => l[1] !== '"1 times"')) assert.doesNotMatch(x.text ?? '', re, `${label}: ${what} in [${x.kind}${x.scene ? `:${x.scene.id}` : ''}] ${x.text}`);
  }
  // the lint catches the 28 Nov script itself
  const old = 'The macro chain across the week: on Friday, 13 links held and 4 were broken; by Friday, 13 held and 4 were broken. On Wednesday, Australia CPI month on month came out, with 0.4 percent expected. Positioning from the CFTC: the latest report on file is for Tuesday the seventeenth of November. The largest changes on the week, as speculators\' net share. The full week ahead follows on Sunday evening. That is the week in review. Description, not advice. The week ahead follows on Sunday evening.';
  const caught = WEEK_LINT.filter(([bad]) => bad(old)).map(x => x[1]);
  assert.equal(caught.length, WEEK_LINT.length, `every rule fires on the 28 Nov script: ${caught.join(' | ')}`);
});

// ───────── THE VOICE LINT (owner, 28 Nov 2026: "You use the same words all the time: x ran, y ran, z ran. Can we not use other terms of English, like talking human to human, not machine
// to machine?"). The five programme fixtures (helixVoice.fixtures.mjs: morning, evening, special, week in review, week ahead, over the real view scripts) are read as words. ─────────
import { programmes, linesOf } from './helixVoice.fixtures.mjs';
import { BEFORE } from './helixVoice.before.mjs';
import { VERB_WORDS } from './speech/phrasing.js';
const sentencesOf = t => String(t).trim().split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
/** Phrases a programme may say often: names, the structure of a list of prints, the sign-off. */
const TRIGRAM_OK = [/^(the s and|s and p)$/, /(^| )against( |$)/,   // plain spoken market names ("the euro against the dollar", owner yes 2026-12-12) are names, not a verbal habit
  /^(description not advice|that is the)$/, /^(percent expected and|a net long|net long of|to a net)$/];
/** The rules, over a programme's lines ([{ kind, scene, text }]): the failures as strings. */
export function voiceLint(lines) {
  const bad = [], by = new Map();
  for (const x of lines) { const g = x.kind === 'lead' ? 'lead' : x.scene; by.set(g, `${by.get(g) ?? ''} ${x.text}`); }
  for (const [g, t] of by) {
    for (const w of VERB_WORDS) { const n = (t.match(new RegExp(`\\b${w}\\b`, 'gi')) ?? []).length; if (n > 2) bad.push(`${g}: the verb "${w}" ${n} times`); }
    const ti = (t.match(/times its usual/gi) ?? []).length; if (ti > 1) bad.push(`${g}: "times its usual" ${ti} times`);
    // an opener is the first two words, or a label word ending in a colon; a weekday read as one word ("Monday: the ...", "Tuesday: the ..." is one shape said three times)
    const ops = sentencesOf(t).map(s => s.toLowerCase().replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/g, 'day').split(/\s+/)).map(w => (/:$/.test(w[0]) ? w[0] : w.slice(0, 2).join(' ').replace(/[,:;]+$/, '')));      // a label ("Monday:") is the opener itself
    for (let i = 2; i < ops.length; i++) if (ops[i] === ops[i - 1] && ops[i] === ops[i - 2]) bad.push(`${g}: three sentences in a row open "${ops[i]}"`);
  }
  const words = lines.map(x => x.text).join(' ').toLowerCase().replace(/[^a-z0-9.' -]/g, ' ').replace(/\.(?!\d)/g, ' ').split(/\s+/).filter(Boolean), c = new Map();
  for (let i = 0; i + 2 < words.length; i++) { const k = words.slice(i, i + 3).join(' '); c.set(k, (c.get(k) ?? 0) + 1); }
  for (const [k, n] of c) if (n > 4 && !TRIGRAM_OK.some(re => re.test(k))) bad.push(`programme: "${k}" ${n} times`);
  return bad;
}
const PROGS = programmes();

test('VOICE 1. the lint: no scene repeats a move verb, a "times its usual" or an opener; no programme leans on one three-word phrase', () => {
  assert.deepEqual(Object.keys(PROGS), ['morning', 'evening', 'special', 'weekly', 'weekahead']);
  for (const [k, P] of Object.entries(PROGS)) { const L = linesOf(P); assert.ok(L.length >= 4, k); assert.deepEqual(voiceLint(L), [], `${k}:\n${L.map(x => x.text).join('\n')}`); }
  // the lint catches the scripts the owner heard (Week in Review and the evening, 28 and 27 Nov 2026)
  const old = [{ kind: 'scene', scene: 'wkcandles', text: 'The biggest movers against their own usual week: the Dow up 4.6 percent, 5.5 times its usual weekly move, the Russell up 5.1 percent, 4.2 times its usual weekly move and the S and P up 4.1 percent, 3.9 times its usual weekly move.' },
    { kind: 'scene', scene: 'wkheat', text: 'Day by day. Monday: the S and P up 2.5 percent, 4.7 times its usual day. Tuesday: copper down 3.6 percent, 4.1 times its usual day. Wednesday: Brent up 2.3 percent, 2.8 times its usual day.' },
    { kind: 'scene', scene: 'rangeused', text: '21 of 51 markets ran past their typical range. Gold ran a wider range. Silver ran past it. Copper ran past it too.' }];
  const caught = voiceLint(old).join(' | ');
  for (const want of ['wkcandles: "times its usual"', 'wkheat: "times its usual"', 'rangeused: the verb "ran"', 'wkheat: three sentences in a row open']) assert.ok(caught.includes(want), `${want} in ${caught}`);
});

test('VOICE 2. the words changed, the numbers did not: every number said now was said before, and the only ones dropped are repeated multiples', () => {
  // each number with the word after it ("4.6 percent", "5.5 times"); before = the five scripts as the old templates said them (helixVoice.before.mjs)
  const tagged = t => [...String(t).matchAll(/(\d[\d,]*(?:\.\d+)?)(?:\s+(percent|times|basis|points|links|of|held|broken|sigma))?/g)].map(m => `${m[1]}${m[2] === 'times' ? '×' : ''}`);
  for (const [k, P] of Object.entries(PROGS)) {
    if (k === 'weekahead') continue;      // rewritten with new content on 29 Nov 2026 (weekahead-v2): its numbers are checked against the block itself in WEEK AHEAD 2
    // the special has no morning lead since b864f352 (owner, 4 Dec 2026: 'no morning headline or lead'), so the old lead's numbers are not owed
    const was = k === 'special' ? BEFORE[k].filter(l => !/^(Here is what matters|And second,)/.test(l)) : BEFORE[k];
    const before = tagged(was.join(' ')), now = tagged(linesOf(P).map(x => String(x.text ?? '').replace(/To watch today:.*?(?=That is the)/, '')).join(' ')), left = [...before];      // the morning's watch line repeats the day's clock times (owner 2026-12-12)
    const added = now.filter(x => { const i = left.indexOf(x) >= 0 ? left.indexOf(x) : left.indexOf(`${x}×`) >= 0 ? left.indexOf(`${x}×`) : left.indexOf(x.replace(/×$/, '')); if (i < 0) return true; left.splice(i, 1); return false; });
    assert.deepEqual(added, [], `${k}: numbers said now that were never said`);
    assert.deepEqual(left.filter(x => !x.endsWith('×')), [], `${k}: only a multiple ("N times") may be said once instead of repeatedly`);
    for (const x of PROGS[k].items) assert.doesNotMatch(x.text ?? '', /\bundefined\b|\bNaN\b|\bnull\b/, `${k}: ${x.text}`);
  }
  // description only, the gamma wording kept
  const all = Object.values(PROGS).flatMap(P => linesOf(P).map(x => x.text)).join(' ');
  assert.match(all, /short-gamma days have moved about as much as usual/); assert.doesNotMatch(all, /tended to be amplified/); assert.doesNotMatch(all, /\b(buy|sell|bullish|bearish|will rise|will fall)\b/i);
});

// ───────── THE PODCAST'S LOOK-BACK ("Last week we said…", js/jarvis/helixPodcastLookback.js, 28 Nov 2026): every kind and every outcome, spoken by the weekly template, through
// the same lints as the broadcast scripts (plus the podcast's own banned words). Misses are said as plainly as hits; a pattern is one anecdote. ─────────
import { checkItems, lookbackFacts, OUTCOME } from '../jarvis/helixPodcastLookback.js';
import { buildFactPack, templateDialogue, factGate, lint as podLint, CHAPTERS as POD_CHAPTERS } from '../jarvis/helixPodcastCore.js';

test('LOOK-BACK. the podcast look-back exchange passes every script lint, in every outcome', () => {
  const nfp = Date.parse('2026-12-04T13:30:00Z'), now = Date.parse('2026-12-20T18:00:00Z');
  const day = (mon, n, hl = 2, oc = 0.2) => Array.from({ length: n * 7 }, (_, i) => new Date(Date.parse(`${mon}T12:00:00Z`) + i * 864e5).toISOString().slice(0, 10)).filter(d => ![0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay()))
    .map((d, i, a) => { const wide = d >= '2026-11-30' && d <= '2026-12-04'; const h = (wide ? hl * 2.5 : hl) / 2; return { datetime: d, open: '100', high: String(100 + h), low: String(100 - h), close: String(new Date(`${d}T12:00:00Z`).getUTCDay() === 5 ? 100 + (wide ? 1.5 : oc) : 100) }; });
  const bars = day('2026-06-15', 26);
  const items = [
    { id: 'rp1', kind: 'release_priced', event: 'Nonfarm Payrolls', country: 'US', ccy: 'USD', ms: nfp, forecast: '90K' },
    { id: 'rp2', kind: 'release_priced', event: 'Average Hourly Earnings', country: 'US', ccy: 'USD', ms: nfp, forecast: '0.3%' },
    { id: 'rp3', kind: 'release_priced', event: 'CPI m/m', country: 'US', ccy: 'USD', ms: now + 864e5, forecast: '0.2%' },
    { id: 'rr1', kind: 'release_reaction_base', family: 'NFP', ms: nfp, market: 'EUR/USD', unit: '%', usualMovePct: 0.2 },
    { id: 'cb1', kind: 'cb_meeting', ccy: 'EUR', date: '2026-12-17', pricedBp: 22, probMove: 0.88, policy: 2.5 },
    { id: 'cb2', kind: 'cb_meeting', ccy: 'GBP', date: '2026-12-17', pricedBp: 24, probMove: 0.95, policy: 4 },
    { id: 'cb3', kind: 'cb_meeting', ccy: 'JPY', date: '2027-01-22', pricedBp: 17, probMove: 0.66, policy: 1.23 },
    { id: 'wr1', kind: 'weekly_range', market: 'eurusd', say: 'euro-dollar', from: '2026-11-30', to: '2026-12-04', typicalRangePct: 2 },
    { id: 'cw1', kind: 'chain_watch', link: 'us10y-real', from: 'us10y', to: 'real', state: 'broken', window: 5, due: '2026-12-04' },
    { id: 'pw1', kind: 'pattern_watch', patternId: 'W', name: 'Crowded and exposed', label: 'untested', due: '2026-12-04', markets: [{ key: 'EURUSD', crowd: -1 }] },
  ];
  const ctx = { nowMs: now, events: [{ country: 'US', event: 'Nonfarm Payrolls', ms: nfp, actual: '150K' }, { country: 'US', event: 'Average Hourly Earnings', ms: nfp, actual: '0.3%' }],
    reactions: [{ family: 'NFP', ms: nfp, markets: [{ label: 'EUR/USD', m30: 0.61, m240: -0.2 }] }], printed: [], history: {}, fed: null,
    cb: { asOf: '2026-12-19T06:00:00Z', banks: { EUR: { policy: 2.75 }, GBP: { policy: 4 }, JPY: { path: { meetings: [{ date: '2027-01-22', stepBp: 19, direction: 'hike' }] } } } },
    bars: { eurusd: bars }, links: { 5: [{ id: 'us10y-real', verdict: 'holding' }] } };
  const results = checkItems(items, ctx);
  assert.deepEqual(new Set(results.map(x => x.outcome)), new Set([OUTCOME.held, OUTCOME.missed, OUTCOME.notYet]));
  // nothing scorable yet: the one short exchange passes the same lints
  { const early = checkItems(items, { ...ctx, nowMs: Date.parse('2026-11-29T18:00:00Z') }), lb = lookbackFacts({ prior: { episodeId: '2026-11-28-podcast-weekly', builtAt: '2026-11-28T16:00:00Z', items }, results: early, nowMs: Date.parse('2026-11-29T18:00:00Z') });
    const pack = buildFactPack({ kind: 'weekly', nowMs: Date.parse('2026-11-29T18:00:00Z'), raw: {}, tr: null, evidence: [], lookback: lb }), segs = templateDialogue(pack), lines = segs.filter(s => s.chapter === POD_CHAPTERS.lookback).map(s => s.text);
    assert.equal(lines.length, 2); assert.deepEqual(factGate(segs, pack).violations, []);
    for (const t of lines) { for (const [re, what] of LINT.filter(l => l[1] !== '"1 times"')) assert.doesNotMatch(t, re, `short: ${what} in ${t}`); for (const re of NEVER_ON_A_WEEKEND) assert.doesNotMatch(t, re, t); assert.deepEqual(podLint(t), [], t); } }
  for (const pick of [6, 10]) {
    const lb = lookbackFacts({ prior: { episodeId: '2026-12-13-podcast-weekly', builtAt: '2026-12-13T18:00:00Z', items }, results, max: pick });
    const pack = buildFactPack({ kind: 'weekly', nowMs: now, raw: {}, tr: null, evidence: [], lookback: lb });
    const segs = templateDialogue(pack), lines = segs.filter(s => s.chapter === POD_CHAPTERS.lookback).map(s => s.text), all = lines.join(' ');
    assert.ok(lines.length >= 4, `${pick}: the exchange is spoken`);
    assert.deepEqual(factGate(segs, pack).violations, [], `${pick}: the gate passes`);
    for (const t of lines) {
      for (const [re, what] of LINT.filter(l => l[1] !== '"1 times"')) assert.doesNotMatch(t, re, `${pick}: ${what} in ${t}`);
      for (const re of NEVER_ON_A_WEEKEND) assert.doesNotMatch(t, re, `${pick}: ${re} in ${t}`);
      assert.deepEqual(podLint(t), [], t);
    }
    for (const [bad, what] of WEEK_LINT.slice(0, 3)) assert.ok(!bad(all), `${pick}: ${what}\n${all}`);
    assert.match(all, /did not hold/, 'a miss is said'); assert.match(all, /: the consensus held|the pricing held/, 'a hit is said');
    if (pick === 10) { assert.match(all, /One anecdote, not a test/); assert.match(all, /Still to come, and scored (next week|on Sunday \d+ \w+|as each one happens): /); assert.doesNotMatch(all, /has not printed yet|has not happened yet/, 'pending items share one sentence'); }
  }
});

// ───────── THE WEEK AHEAD, EXPLAINED (owner, 29 Nov 2026: the first Sunday run came out at 2 min 50 s with ten lines; it listed the week and explained nothing). Five to seven minutes for a
// lay listener: each big release explained with its consensus and the desk's own history after it, the week day by day, central banks deeper, the delayed COT report said plainly, the usual
// week, and the base rates with their Evidence Book grades. Description only. ─────────
import { RELEASE_EXPLAIN, explainSay, figSay } from './weekProgrammeCore.js';
import { WEEK_EVIDENCE } from '../jarvis/helixWeekCore.js';
const ahead = (blk = WEEKAHEAD) => planBroadcast({ now: SUN, weekAhead: blk }, { hooks: [], programme: 'weekahead', mode: 'full' });
const NEVER_SAID_AHEAD = [/\b(buy|buying|sell|selling|should|recommend\w*|bullish|bearish)\b/i, /\bwe expect\b/i, /\bwill (rise|fall|go|move|climb|drop)\b/i, /\btarget\b(?<!inflation target)/i];
test('WEEK AHEAD 2. five to seven minutes, every number from the block or a stated base rate, never a call', () => {
  const P = ahead(), all = lintWeekend(P, 'weekahead'), spoken = P.items.map(x => x.text).filter(Boolean).join(' ');
  const sec = spoken.split(/\s+/).length / 2.6; assert.ok(sec >= 300 && sec <= 430, `spoken length ${sec.toFixed(0)} s`);
  for (const re of NEVER_SAID_AHEAD) assert.doesNotMatch(spoken.replace(/inflation near their target/g, ''), re, String(re));
  // every number said is in the block (to the precision said) or in the fixed text the scenes use (explainers, base-rate lines, the surprise result, 26 weeks)
  const src = JSON.stringify(WEEKAHEAD) + RELEASE_EXPLAIN.map(([, t]) => (typeof t === 'function' ? t('USD') : t)).join(' ') + Object.values(WEEK_EVIDENCE).map(x => x.line).join(' ') + ' 10 percent wider 26 weeks';
  const nums = t => [...String(t).matchAll(/\d+(?:\.\d+)?/g)].map(m => m[0]), have = nums(src).map(Number);
  const bad = nums(spoken).filter(x => { const v = +x, d = (x.split('.')[1] ?? '').length, tol = 0.5 * 10 ** -d + 1e-9; return !have.some(h => Math.abs(h - v) <= tol); });
  assert.deepEqual(bad, [], 'numbers said that are not in the block');
  assert.ok(P.items.filter(x => x.kind === 'scene').length >= 14, 'one line per day, per release, per topic');
});
test('WEEK AHEAD 3. day by day: one stop per day with anything on it, the timeline lit on that day, quiet days said once', () => {
  const st = ahead().items.filter(x => x.scene?.id === 'waday');
  assert.deepEqual(st.map(x => x.scene.dayFocus), ['2026-11-30', '2026-12-01', '2026-12-04']);
  assert.match(st[0].text, /^Now the week day by day, in UK time\. Wednesday and Thursday have nothing high-impact scheduled\. Monday, the thirtieth\. In the evening, UK time, the CFTC publishes its delayed positioning report\. It is also the last trading day of November: a month end\.$/);
  assert.match(st[1].text, /The RBA's rate decision is due at 03:30 UK time, in the Asian session\. At 15:00, US ISM Manufacturing PMI\. It is the first trading day of December\./);
  assert.match(st[2].text, /^And finally Friday\. 13:30 brings the US jobs report, headed by nonfarm payrolls\. At the same minute, the Canada jobs report, headed by employment change\.$/);
  for (const x of st) { assert.match(x.scene.panel.html, new RegExp(`wk-day on" style="left:\\d+%">${shortDayUp(x.scene.dayFocus)}`)); assert.match(x.scene.panel.html, /wk-pin py[^"]* off/, 'the other days dimmed'); }
});
const shortDayUp = iso => { const d = new Date(`${iso}T12:00:00Z`); return `${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getUTCDay()]} ${d.getUTCDate()} ${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getUTCMonth()]}`; };
test('WEEK AHEAD 4. why it matters: what each big release measures, the consensus and the previous print, the desk history after it as size only; surprises as validated, no direction', () => {
  const P = ahead(), why = P.items.filter(x => x.scene?.id === 'wawhy');
  assert.deepEqual(why.map(x => x.scene.title), ['Why it matters · ISM Manufacturing PMI', 'Why it matters · Nonfarm Payrolls', 'Why it matters · Employment Change']);
  const nfp = why[1].text;
  assert.match(nfp, /Nonfarm payrolls is the monthly count of jobs American employers added/); assert.match(nfp, /The consensus is 90 thousand; the previous reading was 165 thousand\./);
  assert.match(nfp, /Alongside it: the unemployment rate, forecast at 4\.1 percent and the average hourly earnings, forecast at 0\.3 percent\./);
  assert.match(nfp, /Across the 28 payrolls releases the desk has recorded since May 2024, the typical half hour afterwards took the pound against the dollar about 0\.23 percent, about 4\.6 times an ordinary half hour\. Size only; it says nothing about which way\.$/);
  assert.match(why[0].text, /A reading above 50 means activity is growing; below 50, shrinking\..*Economists expect 49\.0, after 48\.7 last time\./);
  assert.match(why[2].text, /There is no published consensus in our calendar; last time it came in at minus 4\.7 thousand\./, 'no consensus: said, never guessed');
  assert.doesNotMatch(why[0].text, /half hour after/, 'no history for a family the release study does not hold: none said');
  const s = P.items.find(x => x.scene?.id === 'wasurp').text;
  assert.match(s, /about 10 percent wider than a small one, and by the London close the difference has gone\./); assert.match(s, /not which way/); assert.match(s, /Evidence Book grade: validated\.$/);
  assert.doesNotMatch(s, /\b(lift|lifts|lifted|stronger|weaker|higher|lower)\b/, 'size, never a direction');
  assert.equal(figSay('90K'), '90 thousand'); assert.equal(figSay('-4.7K'), 'minus 4.7 thousand'); assert.equal(figSay('4.85%'), '4.85 percent'); assert.equal(explainSay('Some Index', 'USD'), '');
  assert.match(explainSay('CPI y/y', 'GBP'), /in the UK\./);
  // no explain rows (an older block): the scenes drop out, the base rates still play, and the surprise line moves back into them
  const old = ahead({ ...WEEKAHEAD, explain: undefined, cbEvents: undefined, ranges: undefined });
  assert.ok(!old.items.some(x => ['wawhy', 'wasurp', 'warange'].includes(x.scene?.id))); assert.match(old.items.find(x => x.scene?.id === 'waevid').text, /Graded validated\./);
});
test('WEEK AHEAD 5. central banks: consensus, the price three and twelve months out and its change on the week, speakers with times, then the next decisions; a week with no meeting says so', () => {
  const c = ahead().items.find(x => x.scene?.id === 'wacb').text;
  assert.match(c, /^(?:On screen[^.]*\. )?Central banks meeting this week: the RBA on Tuesday\. For the RBA, economists expect no change, with the rate held at 4\.85 percent\. Three months out, futures price no change from the policy rate; a week ago that price was 2 basis points lower\. A year out, the strip sits 46 basis points below the policy rate, 10 basis points lower than a week ago\./);
  assert.match(c, /After this week, the next decisions: the RBA on Tuesday the eighth, the Fed on Wednesday the ninth, the Bank of Canada on Wednesday the ninth and the RBNZ on Wednesday the ninth of December\. For the RBA, the January contract sits at the policy rate and for the Fed, the January contract sits 27 basis points above the policy rate\. That is what is priced, not a forecast\.$/);
  const spk = { events: [{ date: '2026-12-02', time: '15:00', ms: 1, ccy: 'GBP', event: 'MPC Member Mann Speaks', speech: true }], speakers: [{ date: '2026-12-01', time: '10:00', ms: Date.parse('2026-12-01T10:00:00Z'), ccy: 'EUR', event: 'ECB President Lagarde Speaks', speech: true }], speakerCount: 1 };
  const N = ahead({ ...WEEKAHEAD, meetings: [], cbEvents: { ...spk, events: [] } }), n = N.items.find(x => x.scene?.id === 'wacb');
  assert.match(n.text, /^(?:On screen[^.]*\. )?No G10 central bank meets to set rates this week\. Speakers on the calendar: ECB President Lagarde on Tuesday at 10:00\. The next decisions: the RBA on Tuesday the eighth/);
  assert.match(n.scene.panel.html, /NO G10 RATE DECISION THIS WEEK/); assert.match(n.scene.panel.html, /SPEAKERS AND EVENTS · UK TIME/);
  const d = N.items.find(x => x.scene?.dayFocus === '2026-12-01'); assert.match(d.text, /From the central banks: ECB President Lagarde speaking at 10:00\./, 'the speaker on its day');
});
test('WEEK AHEAD 6. the delayed COT report said plainly; the usual week as history, not a forecast; the base rates with their grades', () => {
  const P = ahead(), cot = P.items.find(x => x.scene?.id === 'wacot').text;
  assert.match(cot, /the latest report gives positions as of Tuesday 17 November, published Friday 20 November, so by this Sunday it is twelve days old\. The next report, for positions on Tuesday 24 November, would normally have come out on Friday 27 November; Thanksgiving delayed it to Monday 30 November, the first day of this week\./);
  const r = P.items.find(x => x.scene?.id === 'warange').text;
  assert.match(r, /the typical week for gold has spanned about 5\.1 percent from its high to its low\. For the others: Nasdaq about 4\.0 percent, the S and P about 2\.1 percent, the euro against the dollar about 1\.0 percent and the dollar against the yen about 1\.1 percent\. Those are medians of the last 26 weeks: a yardstick for size, not a forecast for this one\.$/);
  const e = P.items.find(x => x.scene?.id === 'waevid').text;
  assert.match(e, /^What the desk's tests say about weeks like this, each with its Evidence Book grade\./); assert.equal((e.match(/\b(Graded validated|Also validated|Validated in the Evidence Book|That one is validated too)\b/g) ?? []).length, 3);
  assert.doesNotMatch(e, /A big surprise/, 'the surprise result has its own scene');
});

test('WEEK EDITOR SPOKEN (owner 2026-12-12, Grok review): the hook before the greeting, the story after the lead, the people in positioning, the puzzle before the scorecard; the voice says what is on screen; without the words, the template unchanged', () => {
  const key = (WEEK.moves ?? [])[0]?.key ?? 'GOLD', printed = plainMarket(key);
  const editor = { headline: 'Central banks did as told, and markets still lost their footing', dek: 'Five banks met. Nothing was calm.',
    story: { title: 'A week of box-ticking that was not', text: `This was meant to be a quiet week. ${printed} moved 1.1% and 12 bp came off a yield. Traders read the tone, not the rate.` },
    puzzle: { title: 'Everything on forecast, nothing calm', text: 'Every decision matched the forecast. Markets moved anyway, and long yields fell, which does not fit a hawkish story. The last sentence was clipped and…' },
    people: 'Speculators had crowded into one side, so they had the most to lose.' };
  const P = weekly({ ...WEEK, editor }), all = weekLint(P, 'weekly with the editor');
  assert.match(P.items[0].text, /^Central banks did as told, and markets still lost their footing\. Good morning\. This is Helix/, 'the hook opens the programme');
  const segs = P.segments.map(s => s.id);
  assert.equal(segs[0], 'wkstory', 'the story right after the lead');
  if (segs.includes('wkscore')) assert.equal(segs[segs.indexOf('wkscore') - 1], 'wkpuzzle', 'the puzzle before the scorecard'); else assert.ok(segs.includes('wkpuzzle'));
  const story = P.items.find(x => x.seg?.id === 'wkstory' && x.kind === 'scene').text;
  assert.match(story, /1\.1 percent/); assert.match(story, /12 basis points/); assert.ok(!story.includes(' / '), `printed names are spoken: ${story}`);
  const puz = P.items.find(x => x.seg?.id === 'wkpuzzle' && x.kind === 'scene').text;
  assert.match(puz, /^The puzzle of the week\. /); assert.ok(!/…|clipped/.test(puz), 'a clipped field ends on its last whole sentence');
  if (segs.includes('wkcot')) assert.ok(P.items.some(x => x.seg?.id === 'wkcot' && /crowded into one side/.test(x.text ?? '')), 'the people in positioning');
  if (segs.includes('wkcandles')) assert.match(P.items.find(x => x.seg?.id === 'wkcandles' && x.kind === 'scene').text, /^On screen, each candle is one market's whole week/, 'the voice guides the eye');
  assert.equal((all.match(/Central banks did as told/g) ?? []).length, 1, 'the hook once');
  // no words: the template, unchanged; and the Letter's reading (look:false) has no "on screen" lines
  const T = weekly(WEEK); assert.match(T.items[0].text, /^Good morning\. This is Helix/); assert.ok(!T.segments.some(s => /wkstory|wkpuzzle/.test(s.id)));
  const L = planWeek('weekly', { ...WEEK, editor }, { look: false });
  assert.ok(!L.items.some(x => /^On screen|^Read the strip|^Along the timeline/.test(x.text ?? '')), 'no screen lines in print');
});

test('WEEK AHEAD carries last week\'s Editor words (owner 2026-12-12): the calendar hook before the greeting, the week in a line and its question in Last Week; a forecast hook is dropped; the voice says what is on screen', () => {
  const editor = { headline: 'Central banks did as told, and markets still lost their footing', puzzle: { title: 'Everything on forecast, nothing calm' }, next: 'Next week brings UK inflation and the Bank of Japan, with no change priced. Then the holidays thin things out.' };
  const P = ahead({ ...WEEKAHEAD, editor }), all = P.items.map(x => x.text).filter(Boolean).join(' ');
  assert.match(P.items[0].text, /^This week brings UK inflation and the Bank of Japan, with no change priced\. Good evening\. This is Helix/);
  if (P.segments.some(s => s.id === 'walast')) assert.match(P.items.find(x => x.seg?.id === 'walast' && x.kind === 'scene').text, /Last week, in a line: Central banks did as told, and markets still lost their footing\. The question it left: Everything on forecast, nothing calm\.$/);
  for (const bad of NEVER_SAID_AHEAD) assert.doesNotMatch(all, bad);
  const F = ahead({ ...WEEKAHEAD, editor: { ...editor, next: 'Next week the dollar will rise on the Fed.' } });
  assert.match(F.items[0].text, /^Good evening\. This is Helix/, 'a forecast hook is dropped');
  if (P.segments.some(s => s.id === 'wacal')) assert.match(P.items.find(x => x.seg?.id === 'wacal' && x.kind === 'scene').text, /^On the timeline, each pylon is a release/);
  assert.match(ahead().items[0].text, /^Good evening\. This is Helix/, 'no words: the template opening');
});
