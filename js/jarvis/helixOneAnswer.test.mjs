// The five faults found in the 24 December 2026 morning issue: each one said two things about one quantity, or refused a true sentence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sentenceIssues, coreFacts, rangeLine, factLines, correctText } from './helixConsistency.js';
import { fallbackStory, leaveOutFlagged } from './helixStoryCore.js';
import { closedMarkets, closuresBetween } from '../marketCalendars.js';
import { withNewerCloses } from '../core/macroSeries.js';
import { buildLadder } from '../terminal/jarvisGammaCore.js';
import { buildPillar, pillarScript } from '../terminal/gammaHoloCore.js';

const kinds = (s, f) => sentenceIssues(s, f).map(x => x.kind);
const strength = { leader: 'AUD', laggard: 'JPY', line: 'Currency strength since midnight London (at 06:52): the strongest is the Australian dollar and the weakest the yen.' };

test('a true sentence naming both ends is not refused, a false one is', () => {
  const f = { strength };
  for (const s of ['Since midnight the Australian dollar is strongest, the yen weakest.', 'The Aussie is the strongest and the yen the weakest.', 'The yen is weakest, the Australian dollar strongest.', 'The strongest is the Australian dollar and the weakest the yen.']) assert.deepEqual(kinds(s, f), [], s);
  for (const s of ['The yen is strongest, the Australian dollar weakest.', 'The Australian dollar is strongest, the euro weakest.', 'The strongest is the yen.', 'Strongest: the yen.']) assert.deepEqual(kinds(s, f), ['strength'], s);
});

const risk = { ok: true, data: { direction: 'risk-on', score: 0.75, components: { vixLevel: { level: 15.7, asOf: '2026-12-23T23:59:00.000Z' } } } };
test('one VIX, with its close', () => {
  const f = coreFacts({ date: '2026-12-24', risk });
  assert.ok(factLines(f).includes('The VIX closed at 15.7 on 23 December.'));
  assert.equal(correctText('The VIX, the fear gauge, is at 17.35, and its curve slopes upward.', f).text, 'The VIX, the fear gauge, is at 15.7, and its curve slopes upward.');
  for (const s of ['The VIX is at 15.7.', 'The VIX was at 17.35 on 22 December.', 'A VIX above 25 would change that.', 'The VIX is at the 19th percentile of the year.', 'VIX3M is at 20.13.']) assert.ok(!kinds(s, f).includes('vix'), s);
});
test('newer Cboe closes join the FRED series only when the two agree', () => {
  const pts = [{ date: '2026-12-21', value: 17 }, { date: '2026-12-22', value: 17.35 }], cb = [...pts, { date: '2026-12-23', value: 15.7 }, { date: '2026-12-24', value: 15 }];
  assert.deepEqual(withNewerCloses(pts, cb, { before: '2026-12-24' }), [{ date: '2026-12-22', value: 17.35 }, { date: '2026-12-23', value: 15.7 }]);
  assert.equal(withNewerCloses(pts, pts), pts);
  assert.equal(withNewerCloses(pts, [{ date: '2026-12-22', value: 19 }, { date: '2026-12-23', value: 15.7 }]), pts);
});

test('a market that is shut has no range, move or opening today', () => {
  assert.deepEqual(Object.keys(closedMarkets('2026-12-24')), ['DE30']); assert.deepEqual(Object.keys(closedMarkets('2026-12-25')).sort(), ['DE30', 'UK100']); assert.deepEqual(closedMarkets('2026-12-23'), {});
  assert.ok(closuresBetween('2026-12-24', '2026-12-24').some(c => c.market === 'London stock market' && /12:30/.test(c.kind)));
  const f = coreFacts({ date: '2026-12-24', vf: { ok: true, data: { sessionDate: '2026-12-24', instruments: { NQ: { hl_p50: 2.57 }, DE30: { hl_p50: 1.19 } } } } });
  assert.doesNotMatch(rangeLine(f.ranges), /DE30/); assert.match(factLines(f).join(' '), /German stock market is closed on 24 December \(Christmas Eve\)/);
  assert.deepEqual(kinds('The DAX has a forecast range of 1.19 percent today.', f), ['closed']);
  for (const s of ['The DAX is closed today.', 'The DAX rose 1.18 percent on 23 December.', 'The Nasdaq is quiet today.']) assert.ok(!kinds(s, f).includes('closed'), s);
});

test('25 December and 1 January: the whole board is shut, so no market but crypto has a range or a move today', async () => {
  const { factsPrompt } = await import('./helixConsistency.js'), vf = { ok: true, data: { sessionDate: '2026-12-25', instruments: { NQ: { hl_p50: 2.57 }, GOLD: { hl_p50: 1.9 }, BTCUSD: { hl_p50: 3.1 } } } };
  const f = coreFacts({ date: '2026-12-25', vf });
  assert.deepEqual(Object.keys(f.ranges.rows), ['BTCUSD']); assert.equal(f.closed, undefined); assert.equal(f.boardClosed.lastDay, 'Thursday');
  assert.match(factsPrompt(f), /MARKETS ARE CLOSED TODAY: Markets are closed on 25 December \(Christmas Day\)/); assert.match(factLines(f).join(' '), /only crypto trades/);
  for (const s of ['Gold is up 0.4 percent so far today.', 'The Nasdaq is barely moving this morning.', 'The euro rose 0.2 percent overnight.']) assert.deepEqual(kinds(s, f), ['closed'], s);
  for (const s of ['Gold closed up 0.4 percent on Thursday.', 'Markets are closed today for Christmas Day, gold included.', 'Bitcoin is up 1 percent today.', 'The US 2-year yield was 4.86 percent on 23 December.', 'Japan\'s inflation figure is due today.']) assert.ok(!kinds(s, f).includes('closed'), s);
  assert.equal(coreFacts({ date: '2027-01-01' }).boardClosed.name, "New Year's Day"); assert.equal(coreFacts({ date: '2026-12-28' }).boardClosed, undefined);
});

test('Helix\'s gamma pictures say the core\'s switch price and side, not the front expiry\'s', () => {
  const gexProfile = Array.from({ length: 21 }, (_, i) => ({ strike: 26900 + i * 100, callOI: 100, putOI: 120, netGex: i - 9 }));
  const e = { spot: 27878, gammaFlip: 27821, callWall: 27946, putWall: 27746, gexProfile, gamma: { state: 'long', switchPrice: 27381 } };
  assert.equal(buildLadder(e).flip, 27381); assert.match(pillarScript(buildPillar(e, 'NAS100_USD'), 'NQ'), /gamma flip at 27,381, in the zone where dealers are modelled long gamma/);
  const short = buildPillar({ ...e, gamma: { state: 'short', switchPrice: 27381 } }, 'NAS100_USD'); assert.equal(short.longAt(short.spot), false);
  assert.equal(buildLadder({ ...e, gamma: { state: null, switchPrice: null } }).flip, null); assert.equal(buildLadder({ ...e, gamma: undefined }).flip, 27821);
});

const board = [{ key: 'GOLD', label: 'Gold', oc: 1.03, ratio: 0.76 }, { key: 'PLATINUM', label: 'Platinum', oc: 2.73, ratio: 1.38 }, { key: 'EURUSD', label: 'Euro-dollar', oc: -0.02, ratio: -0.1 }];
test('the story of last resort leads on the same market as the Letter', () => {
  const mw = { movers: [{ id: 'HK33', label: 'Hang Seng', move: 0.8, z: 0.72 }, { id: 'GOLD', label: 'Gold', move: 0.8, z: 0.5, peak: { from: '2026-12-24T01:30:00Z', to: '2026-12-24T02:30:00Z', fromHm: '01:30', toHm: '02:30' }, causes: [{ at: '2026-12-23T23:19:00Z', time: '23:19', text: 'Gold recovers above $3,600' }] }] };
  const s = fallbackStory(mw, board);
  assert.match(s.thesis.headline, /^Platinum rose 2\.73 percent/); assert.match(s.thesis.say, /1\.4 times its usual day\. 1 of the 3 markets on the board has moved more than a usual day/);
  assert.doesNotMatch(JSON.stringify(s), /Hang Seng|23:19/); assert.match(s.stories[1].say, /busiest stretch was 01:30 to 02:30 London/);
  assert.match(fallbackStory({ movers: mw.movers }).thesis.headline, /Hang Seng/);      // no board: as before
});
test('the last draft loses its flagged story, not everything', () => {
  const st = { thesis: { headline: 'Metals led', say: 'Platinum rose.' }, stories: [{ title: 'Funding', say: 'SOFR sits 2 basis points above the rate the Fed pays banks, the 92nd percentile.' }, { title: 'Platinum', say: 'Platinum rose 2.7 percent.' }] };
  const q = { quote: 'SOFR sits 2 basis points above the rate the Fed pays banks' };
  assert.deepEqual(leaveOutFlagged(st, [q]).stories.map(s => s.title), ['Platinum']);
  assert.equal(leaveOutFlagged(st, [q, { quote: 'words that appear nowhere here' }]), null); assert.equal(leaveOutFlagged({ ...st, thesis: { headline: 'x', say: st.stories[0].say } }, [q]), null);
});

test('a gamma flip that is not the core\'s is found, and codes and ISO dates never reach print', async () => {
  const { plainPrint } = await import('./plainPrint.js');
  const f = coreFacts({ date: '2026-12-24', oi: { ok: true, data: { markets: { NAS100_USD: { gamma: { switchPrice: 27380.8 } } } } } });
  assert.deepEqual(kinds('In Nasdaq options, the price sits just above the gamma flip at 27,821.', f), ['flip']); assert.deepEqual(kinds('In Nasdaq options, the price is above the gamma flip at 27,381.', f), []);
  assert.deepEqual(kinds('In options, the Nasdaq sits above its gamma flip, between a call wall at 27,946 and a put wall at 27,746.', f), []);
  assert.equal(plainPrint('Range: NQ 2.57 percent, SPX500 1.63 percent, EURUSD 0.52 percent, GOLD 1.91 percent.', '2026-12-24'), 'Range: Nasdaq 2.57 percent, S&P 500 1.63 percent, euro-dollar 0.52 percent, gold 1.91 percent.');
  assert.equal(plainPrint('USD policy rate 4.125% (2026-12-23), priced: plus 22.5 basis points at the 2027-01-27 meeting.', '2026-12-24'), 'The US policy rate 4.125% (23 December), with markets pricing plus 22.5 basis points at the 27 January 2027 meeting.');
  const plain = 'WTI crude fell. The euro slipped; iPhone sales rose.'; assert.equal(plainPrint(plain, '2026-12-24'), plain);
});

test('the 90-day FRED history route reads the held series, not an older joined copy; the boards take the newest VIX', async () => {
  const { readFileSync } = await import('node:fs'), w = readFileSync(new URL('../../_worker.js', import.meta.url), 'utf8'), r = w.slice(w.indexOf("if (path === '/api/fredhistory')"));
  const held = r.indexOf('fredhistory_series_${key}'), joined = r.indexOf('FX_SCORES.get(cacheKey)'); assert.ok(held > 0 && joined > held);
  const s = readFileSync(new URL('../../server.js', import.meta.url), 'utf8'); assert.match(s, /const _mbFred = async[^\n]*_vixNewest\(id/); assert.match(s, /_vixNewest\(id, await _fredCsv\(id\)\)/);
});
