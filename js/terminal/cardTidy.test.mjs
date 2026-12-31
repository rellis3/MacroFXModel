import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tidyText, planLevels, mergedLevels, ladderHtml, nearestLevels, statusStripHtml, thenNowHtml, details, ladderBox } from './cardTidy.js';

test('tidyText: field names and timestamps in words, prose left alone', () => {
  const t = tidyText('price is 208.64 with posInRange 0.966, oh_rem 0 and ol_rem 0.23; bandDaily p50; round_half 207.5; macro overlay is stale (asOf 1795132800000).');
  assert.match(t, /position in today's range 0\.966/);
  assert.match(t, /room left to the high 0/);
  assert.match(t, /the daily band p50/);
  assert.match(t, /round number 207\.5/);
  assert.doesNotMatch(t, /1795132800000/);
  assert.match(t, /as of \d{1,2} [A-Z][a-z]{2} 2026/);
  assert.equal(tidyText('The up p50 at 208.7 holds.'), 'The up p50 at 208.7 holds.');
  assert.equal(tidyText(null), '');
});

const card = { rating: 'SHORT', conviction: 'low', why: 'GBP 0 vs JPY +1 risk-off haven. More text.', plan: { zone: 'close below 206.97', invalidation: 'close above 208.0 daily open / 208.5 round_half' },
  levels: { open: 208.12, up: { p50: 208.7, p75: 209.14, p90: 209.7 }, down: { p50: 207.54, p75: 207.08, p90: 206.49 } } };
const m = { last: 208.64, open: 208.12, hi: 208.66, lo: 208.08, u: 0.58, nowU: 0.9, touched: ['up p50'], dayType: 'trend up', spanUsed: 0.5, ref: { pdh: 208.9, pdl: 207.2, pdc: 207.48, wo: 207.9 } };

test('planLevels: zone, invalidation against the card, first target', () => {
  assert.deepEqual(planLevels(card), { dir: -1, zone: [206.97, 206.97], invalid: 208, target: 207.54 });
  assert.equal(planLevels({ rating: 'FLAT' }).target, null);
});

test('planLevels with no open (a weekend card): the level on the wrong side for the card, never just the lowest number', () => {
  const gold = { rating: 'SHORT', call: 'SHORT', invalidation: "A sustained break above the dealers' hedging flip at 3,674.9 would show the positioning backdrop has changed; the lower range line is 3,558." };
  assert.equal(planLevels(gold).invalid, 3674.9);
  assert.equal(planLevels(gold, 3637).invalid, 3674.9);   // with a price: the same answer
  assert.equal(planLevels({ ...gold, rating: 'LONG', invalidation: 'A close below 3,558 would; the flip is 3,674.9.' }).invalid, 3558);
  assert.equal(planLevels({ ...gold, invalidation: 'A hot print on 30 December; the lower line is 3,558.' }).invalid, null, 'no side named: no level');
  assert.equal(planLevels({ ...gold, invalidation: 'A rise above 55% in the odds, or above the 2-year at 4.8%.' }).invalid, null);
  assert.equal(planLevels({ rating: 'SHORT', plan: { invalidation: '1.41837' } }).invalid, 1.41837);
  for (const t of ['dropping its 2027 cuts path', 'the 2y yield gap', 'A close above 1.2862', 'FOMC minutes on 30 December']) assert.equal(planLevels({ rating: 'FLAT', invalidation: t }, 1.28).invalid, null, 'no view: no level');
  assert.equal(planLevels({ rating: 'SHORT', invalidation: 'A dovish repricing of the 2.8 priced hikes.' }, 2.9).invalid, null, 'a number near the price is still not a level unless the text says so');
  assert.deepEqual(mergedLevels(gold, null).map(r => [r.price, r.labels[0]]), [[3674.9, 'would change the view']], 'no plan on the card: not called a plan');
});

test('mergedLevels: every level once, highest first, near ones merged, distance in u', () => {
  const rows = mergedLevels(card, m);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].price > rows[i].price);
  const at = p => rows.find(r => r.price === p);
  // 2026-12-29: the label names the ladder and the line ("card forecast high p50"), no longer "forecast p50 up"
  assert.ok(at(208.7).labels.some(l => /forecast high p50$/.test(l)));
  assert.ok(at(208.7).labels.includes("today's high"));      // 208.66 is within 0.08u of 208.7
  assert.match(ladderHtml(rows, m), /today&#39;s high 208\.66|today's high 208\.66/, 'a merged level keeps its own price in the label (27 Nov: "today\'s open" drawn at 1.42483, true 1.42464)');
  assert.ok(rows.some(r => r.labels.includes('plan invalidation')));
  assert.ok(rows.some(r => r.labels.includes("yesterday's high")));
  assert.equal(at(209.7).dU, 1.83);
  const nl = nearestLevels(rows, 208.64);
  assert.equal(nl.above.price, 208.7);
  assert.ok(nl.below.price < 208.64);
});

test('ladderHtml puts the price row between the levels around it', () => {
  const h = ladderHtml(mergedLevels(card, m), m);
  const iNow = h.indexOf('price now'), iAbove = h.indexOf('208.70'), iBelow = h.indexOf('208.12');
  assert.ok(iAbove < iNow && iNow < iBelow);
  assert.equal(ladderHtml([], m), '');
  assert.match(ladderBox([], null), /No levels on this card yet/); assert.equal(ladderBox(mergedLevels(card, m), m), h);
});

test('status strip, then and now, details', () => {
  // 2026-12-22 (one answer per quantity): the strip prints the core's range used (the one definition, in its own words), where price sits in the range
  // (no day-type word) and the CORE risk word; the live price tape's own label ("mixed") is never the risk word
  const mm = { ...m, where: "near the high of the day's range", rangeUsed: 0.79, rangeUsedOf: { forecastDate: '2026-12-22', basis: 'hl_p50' } };
  const risk = { direction: 'neutral', score: -0.12 }, tape = { label: 'mixed', equity: { u: -1.15, word: 'down' } };
  const s = statusStripHtml({ card, m: mm, against: ['the day is +0.90u from the open'], nextEvent: '⏱ GBP PMI in 42m', tape, risk });
  assert.match(s, /208\.64/); assert.match(s, /0\.9× a usual day/); assert.match(s, /day against the call/); assert.match(s, /near the high of the day&#39;s range/);
  assert.match(s, /range used 79% of the forecast median day \(high-low\), forecast of 22 Dec/); assert.match(s, />risk neutral</);
  assert.doesNotMatch(s, /trend up|p50 span|mixed/, 'no day-type word, no p50-span figure, no tape label as the risk word');
  assert.doesNotMatch(statusStripHtml({ card, m, tape: { label: 'risk-on' } }), /risk-on|range used/, 'without the core there is no risk word and no figure from another definition');
  const t = thenNowHtml({ card, m: mm, against: ['x'], tape, risk, rows: mergedLevels(card, m) });
  assert.match(t, /<b>short<\/b>, low conviction: GBP 0 vs JPY \+1 risk-off haven\./);
  assert.match(t, /\+0\.90u from the open · up p50 hit · near the high of the day&#39;s range · range used 79% of the forecast median day \(high-low\) · core risk neutral, equities −1\.15u today/);
  assert.doesNotMatch(t, /tilt/, 'the bias engine\'s hourly tilt is off the screens (2026-12-22)');
  assert.doesNotMatch(t, /Call now/, 'an unchanged card has no "call now" row');
  // the Pair page asks for the block in two parts (2026-12-28): the nearest levels on their own, and every other row; together they are the whole block
  const o2 = { card, m: mm, against: ['x'], tape, risk, rows: mergedLevels(card, m) }, lv = thenNowHtml({ ...o2, part: 'levels' }), cl = thenNowHtml({ ...o2, part: 'call' });
  assert.match(lv, /Next levels/); assert.doesNotMatch(lv, /Morning|Since/);
  assert.match(cl, /Morning/); assert.match(cl, /Since/); assert.doesNotMatch(cl, /Next levels/);
  assert.equal((t.match(/ct-tn-row/g) ?? []).length, (lv.match(/ct-tn-row/g) ?? []).length + (cl.match(/ct-tn-row/g) ?? []).length, 'no row is lost between the two parts');
  assert.equal(thenNowHtml({ card: null, m: null, part: 'levels' }), '');
  // a card a session update changed: the morning as written, then the call now (owner 2026-11-29: the current card is the call)
  const u = thenNowHtml({ card: { ...card, rating: 'FLAT', size: 0, update: { label: 'London open update', was: 'SHORT', why: 'New fact contradicts the short. More.' } }, m: null, rows: [] });
  assert.match(u, /Morning<\/span><span class=""><b>short<\/b>/);
  assert.match(u, /Call now<\/span><span class="gold"><b>flat<\/b> <span class="muted">\(London open update\): New fact contradicts the short\.<\/span>/, 'the call now is a direction, never a size (owner 2026-11-29)');
  const u2 = thenNowHtml({ card: { ...card, rating: 'LONG', conviction: 'medium', size: 0.4, update: { label: 'New York open update', was: 'SHORT', why: 'Turned.' } }, m: null, rows: [], change: '<div class="bl-chg">x</div>' });
  assert.match(u2, /<b>long<\/b>, medium conviction <span/); assert.doesNotMatch(u2, /0\.4/); assert.match(u2, /ct-tn-chg"><div class="bl-chg">x/);
  assert.match(t, /Next levels/);
  assert.match(t, /Plan out/);
  assert.equal(details('x', ''), '');
  assert.match(details('Sum', '<p>b</p>', true), /<details class="ct-acc " open><summary>Sum<\/summary>/);
});
test('tidyText drops source citations in brackets and names pivots and bands', () => {
  assert.equal(tidyText('put wall 1.10148 (trade-decision/state:EURUSD, options oi). Next.'), 'put wall 1.10148. Next.');
  assert.match(tidyText('the 1.31 pivot_s; 1.0942 vol_band; 1.11 (round_big)'), /1\.31 pivot; 1\.0942 volatility band; 1\.11 \(big round number\)/);
  assert.equal(tidyText('the Fed (a hike priced) holds'), 'the Fed (a hike priced) holds');
});

test('tidyText keeps the data pack\'s names off the page: field names in words, a bracket of nothing but names dropped (site review 2026-12-28)', () => {
  assert.equal(tidyText('Fed statement was hawkish (hawkishScore 0.75, 12-0 vote to hike)'), 'Fed statement was hawkish (tone score 0.75, 12-0 vote to hike)');
  assert.equal(tidyText('EUR -19.2bp (gap -183.3bp) per the board (global-yields gapMove20d)'), 'EUR -19.2bp (gap -183.3bp) per the board');
  assert.match(tidyText("credit_funding's read and global_market/global-read agree (risk-off)"), /^the credit and funding analyst's read and the global-market analyst's agree \(risk-off\)$/);
  assert.doesNotMatch(tidyText('staleWhy shows ageH 798.8 and someOtherField 2'), /staleWhy|ageH|someOtherField/);
  assert.equal(tidyText('iPhone sales and GDPNow at 0.8%'), 'iPhone sales and GDPNow at 0.8%', 'ordinary words with capitals are left alone');
});

// site review 2026-12-28 (Options and Positioning): a route's own field names and a repo file path reached the reader
test('tidyText: the positioning note\'s field names and a cited repo file are put into words or dropped', () => {
  assert.equal(tidyText('long = long USD, SHORT the currency); ccySide / ccyPct / ccyShare / ccyReads give those three in currency terms.'), // 2026-12-29: the clause about what the reply also carries is dropped altogether (it described the feed, not the market)
    'long = long USD, SHORT the currency).');
  assert.equal(tidyText('ccyShare is 12 and ccyReads is neutral'), 'currency share of open interest is 12 and currency reading is neutral');
  assert.equal(tidyText('Shadow only, scored forward (forge/HEDGING_PLAN_OI_PREREG.md).'), 'Shadow only, scored forward.');
  assert.equal(tidyText('averaged -0.03R on NQ and -0.08R on EURUSD/GBPUSD/AUDUSD after costs (risk-off)'), 'averaged -0.03R on NQ and -0.08R on EURUSD/GBPUSD/AUDUSD after costs (risk-off)', 'ordinary prose is left alone');
});

// site review 2026-12-29: internal names shown to the reader, one line per new term
import { plainSource, plainDriverLine, idsToHover, alertChipWords, alertLogText, coreName } from './cardTidy.js';
test('tidyText 2026-12-29: a figure survives its citation, feeds read by name, long ages in days, the forecast file fields and a route in words', () => {
  assert.equal(tidyText('no hawkish signal (drift -0.25, rates_cb/speech-drift) and ~27bp (rates_cb/cb-expectations)'), 'no hawkish signal (drift -0.25) and ~27bp');
  assert.equal(tidyText('macro soft (-0.10, macro-scorecard)'), 'macro soft (-0.10, the macro scorecard board)');
  assert.equal(tidyText('cot_positioning/cot-state says crowded'), "the positioning analyst's CFTC positioning read says crowded");
  assert.equal(tidyText('the feed is 798.8h old'), 'the feed is 33 days old');
  assert.equal(tidyText('the feed is 30h old'), 'the feed is 30h old');
  assert.equal(tidyText(`the fitted median range (${'ladder'}_flat.hl_p50) for that market`), 'the fitted median range for that market');
  assert.equal(tidyText('scored against hl_median'), 'scored against the older median range');
  assert.equal(tidyText("the forecaster's older median line (hl_median, the one the desk's vol check scores) was exceeded"), "the forecaster's older median line (the one the desk's vol check scores) was exceeded");
  assert.equal(tidyText('a 25bp move (/api/cb-pricing, futures and OIS)'), 'a 25bp move (futures and OIS)');
  assert.match(tidyText("global_market's global-read prints +0.5"), /^the global-market analyst's global read prints \+0\.5$/);
});
test('plainSource and plainDriverLine: an analyst id and its feed as names', () => {
  assert.equal(plainSource('rates_cb/fomc'), 'Central banks & rates · FOMC statement');
  assert.equal(plainSource('yields_curve/global-yields'), 'Yields & the curve · ' + plainSource('yields_curve/global-yields').split(' · ')[1]);
  assert.doesNotMatch(plainSource('yields_curve/global-yields') + plainSource('cot_positioning/cot-state') + plainSource('global_market/global-read') + plainSource('credit_funding/credit-board') + plainSource('events_news/desk-news'), /_|\//);
  assert.equal(plainSource('rates_cb analyst, point 2 (evidence: cb-expectations, fed-path)'), 'Central banks & rates analyst, point 2 (from: Rate expectations (futures), Fed path)');
  assert.equal(plainSource("Head's book"), "Head's book");
  assert.match(plainDriverLine('credit_funding/credit-board: US HY 355bp, -22bp over 20 days'), /^Credit & funding · [A-Z][a-z ]+: US HY 355bp, -22bp over 20 days$/);
});
test('idsToHover: a bracket of Evidence Book ids becomes a count with the ids in the hover', () => {
  const h = idsToHover('tested: null (g10-2y-gap-l20h5, rate-diff-xsmom); (cot-crowding-p9, cot-crowding-p10); (risk-off)');
  assert.doesNotMatch(h.replace(/title="[^"]*"/g, ''), /g10-2y-gap-l20h5|cot-crowding-p9/);
  assert.match(h, /title="Evidence Book entries: g10-2y-gap-l20h5, rate-diff-xsmom"/); assert.match(h, /\(risk-off\)/);
});
test('desk alerts in words: a dataset by name, a failed programme as its last run, store keys and exit codes out of the log', () => {
  assert.equal(coreName('yield-2y'), '2-year yields'); assert.equal(coreName('some-new-set'), 'some new set');
  assert.equal(alertChipWords('core:yield-2y', 'withheld').text, 'Core data · 2-year yields');
  assert.match(alertChipWords('job:Helix Podcast Diary', 'failed (2026-12-23 22:00 UTC)').text, /^H\.E\.L\.I\.X\. podcast: Diary · its last run failed \(23 Dec, 22:00 UTC\) and it has not run since$/);
  assert.equal(alertChipWords('fair:US', 'over'), null);
  assert.equal(alertLogText('Data feed stopped: <b>Gold ETF flows (KV gold_etf_flow_history)</b>, last 2026-12-15.'), 'Data feed stopped: <b>Gold ETF flows</b>, last 2026-12-15.');
  assert.equal(alertLogText('Core data <b>laptop-jobs</b> withholds 1 value: MacroFX CogLegs refresh: exit 2147943467 (0x8007042B) at 2026-12-28 16:53 UTC'), "Core data <b>the laptop's scheduled jobs</b> withholds 1 value: MacroFX CogLegs refresh: stopped by Windows before it finished at 2026-12-28 16:53 UTC");
  assert.equal(alertLogText('Core data <b>econ-levels</b> withholds 4 values: EUR.gdpGrowth: no print date'), 'Core data <b>economy figures</b> withholds 4 values: EUR GDP growth: no print date');
});

test('reasoningLeft: sentences the commentary already printed are not printed twice (2026-12-29)', async () => {
  const { reasoningLeft } = await import('./cardTidy.js');
  const com = 'The site has no view on the euro against the dollar: risk leans positive. With no layer leaning far enough, the call stays flat.';
  assert.deepEqual(reasoningLeft(com, com), { text: '', same: true });
  assert.deepEqual(reasoningLeft(com + ' Positioning is crowded short at the 0th percentile.', com), { text: 'Positioning is crowded short at the 0th percentile.', same: false });
  assert.deepEqual(reasoningLeft('A different line entirely.', com), { text: 'A different line entirely.', same: false });
  assert.deepEqual(reasoningLeft('', com), { text: '', same: false });
  assert.equal(tidyText('a bear flattening (global-yields curve20d).'), 'a bear flattening.');
});

test('sweep 2026-12-29: the Chain tab data problems, an Evidence Book bracket, an id ending in a pair, a pair written with an underscore', async () => {
  const { plainProblem, alertLogText } = await import('./cardTidy.js');
  assert.equal(plainProblem('feed kv:index_book_ibkr_ndx_v1: lagging'), 'Data feed index book IBKR NDX is running late');
  assert.equal(plainProblem('feed fredDash: stale'), 'The set of official US series (from the St. Louis Fed) has stopped updating');
  assert.equal(plainProblem('broad dollar last printed 2026-12-24 (5d old) (today.html)'), 'broad dollar last printed 2026-12-24 (5d old)');
  assert.equal(plainProblem('intraday HMM (5m/1h) serve {}: those services are off by default (SVC_HMM5M_V2/SVC_HMM1H), so the input is absent (not on today.html)'), 'intraday HMM (5m/1h) return nothing: those services are off by default, so the input is absent');
  assert.equal(tidyText('no move has been shown to give direction (Evidence Book cog-spread-direction, yield-ladder-nq), and'), 'no move has been shown to give direction (tested; the entries are in the Evidence Book), and');
  assert.equal(tidyText('the VIX haven add is tested null (market-drivers-usdchf).'), 'the VIX haven add is tested null.');
  assert.equal(tidyText('a mark-to-market loss (like-for-like)'), 'a mark-to-market loss (like-for-like)');
  assert.equal(alertLogText('FRED dashboard cache (worst leg: aud_usd), last 2026-12-18'), 'FRED dashboard cache (worst leg: AUD/USD), last 2026-12-18');
});

test('clipWords: a long line is cut at a word, never inside an open bracket', async () => {
  const { clipWords } = await import('./cardTidy.js');
  assert.equal(clipWords('short line', 20), 'short line');
  assert.equal(clipWords('Tested: no forward link to squeeze size found (yen-funding-squeeze, underpowered); context only.', 62), 'Tested: no forward link to squeeze size found…');
  assert.equal(clipWords('one two three four five six', 14), 'one two three…');
  assert.equal(clipWords('the gap (as of Friday) widened by a long way today', 30), 'the gap (as of Friday) widened…');
});
