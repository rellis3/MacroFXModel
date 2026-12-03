// node js/core/cbLanguage.test.mjs
import assert from 'node:assert/strict';
import { checkEnvelope } from './registry.js';
import * as M from './cbLanguage.js';

const NOW = Date.parse('2026-12-03T12:00:00Z');
const p = (kind, meetingDate, score, generatedAt, extra = {}) => ({ kind, meetingDate, generatedAt, sourceUrl: extra.url ?? null, vote: null, diffSegments: [{ big: 1 }],
  analysis: { hawkishScore: score, regime: 'MIXED', confidence: 'MEDIUM', headline: `${kind} ${meetingDate}`, whatChanged: 'x', dimensions: { inflationConcern: 0.5 }, keyQuotes: ['q'] } });

// keys: statements for the last 10 meetings, every kind for the last 4
const fomc = M.BANKS.find(b => b.id === 'fomc');
const keys = M.keysFor(fomc, NOW);
assert.ok(keys.some(k => k.key === 'fomc_analysis_minutes_2026-10-28'));
assert.ok(keys.every(k => k.kind === 'statement' || k.meetingDate >= '2026-06-17'));
assert.equal(M.keyOf('beige', 'beigebook', '2026-11-25'), 'beigebook_analysis_2026-11-25');

// compact drops the big arrays and is idempotent
const c = M.compact(p('statement', '2026-10-28', 0.35, '2026-11-17T04:17:10Z'));
assert.equal(c.diffSegments, undefined); assert.equal(c.analysis.keyQuotes, undefined);
assert.deepEqual(M.compact(c), c);
assert.equal(M.compact({ analysis: { hawkishScore: null } }), null);

// publication time: calendar, URL, window (latest possible), scored
const cal = M.publishedAtFor(fomc, 'statement', '2026-10-28', Date.parse('2026-11-17T04:17:10Z'));
assert.equal(cal.basis, 'calendar'); assert.equal(new Date(cal.at).toISOString(), '2026-10-28T18:05:00.000Z');
const ecb = M.BANKS.find(b => b.id === 'ecb');
const acc = M.publishedAtFor(ecb, 'accounts', '2026-09-10', Date.parse('2026-10-08T14:18:25Z'), 'https://www.ecb.europa.eu//press/accounts/2026/html/ecb.mg261008~a1.en.html');
assert.equal(acc.basis, 'url'); assert.equal(new Date(acc.at).toISOString().slice(0, 10), '2026-10-08');
const boj = M.BANKS.find(b => b.id === 'boj');
const mins = M.publishedAtFor(boj, 'minutes', '2026-07-31', Date.parse('2026-11-22T01:24:00Z'));
assert.equal(mins.basis, 'window'); assert.equal(new Date(mins.at).toISOString().slice(0, 10), '2026-10-09');   // window end, before the late scoring
const minsEarly = M.publishedAtFor(boj, 'minutes', '2026-07-31', Date.parse('2026-09-20T00:00:00Z'));
assert.equal(new Date(minsEarly.at).toISOString().slice(0, 10), '2026-09-20');                             // scored inside the window: no later than that
assert.equal(M.knownAt({ publishedAt: '2026-10-28T18:05:00Z', scoredAt: '2026-11-17T04:17:10Z' }), '2026-11-17T04:17:10.000Z');

// the store
const reads = { fomc: {
  '2026-09-16': { statement: p('statement', '2026-09-16', 0.7, '2026-09-16T19:00:00Z') },
  '2026-10-28': { statement: p('statement', '2026-10-28', 0.35, '2026-11-17T04:17:10Z'), minutes: p('minutes', '2026-10-28', 0.55, '2026-11-19T05:00:00Z'), transcript: null },
}, ecb: { '2026-09-10': { statement: p('statement', '2026-09-10', 0.85, '2026-09-12T05:00:00Z') } } };
const log = [{ bank: 'Fed', ccy: 'USD', date: '2026-11-20', score: 0.75, relevance: 1, tier: 'voter', speaker: 'Cook' }];
const core = M.coreStore({ reads, speechLog: log }, NOW);
assert.deepEqual(checkEnvelope(core), []);
const f = core.data.banks.fomc;
assert.equal(f.status, 'read'); assert.equal(f.statement.score, 0.35); assert.equal(f.change.delta, -0.35);
assert.equal(f.statement.backfilled, true);
assert.equal(f.latest.kind, 'minutes');                                   // the newest PUBLISHED document, not the newest meeting's statement
assert.deepEqual(f.followUps.map(x => [x.kind, x.vsStatement]), [['minutes', 0.2]]);
assert.equal(f.speakers.drift, 0.4);                                      // 0.75 - 0.35, one speech
assert.equal(core.data.banks.ecb.status, 'no_read');                      // newest ECB meeting (10-29) unread: no fall back
assert.equal(core.data.banks.rbnz.status, 'none');
assert.equal(core.stale, true); assert.match(core.staleWhy, /ECB 2026-10-29/);
assert.deepEqual(M.scorecardStance(core), { USD: { score: 0.35, meetingDate: '2026-10-28', regime: 'NEUTRAL', aiRegime: 'MIXED' } });
assert.deepEqual(Object.keys(M.statementsOf(core.data.banks)), ['USD']);

// compare: agree on the same numbers, differ when the old way reads another
const cmp = M.compare({ core, scorecard: { USD: { score: 0.35, meetingDate: '2026-10-28' } }, board: { banks: [{ id: 'fomc', status: 'read', read: { score: 0.35 }, change: { delta: -0.35 } }] },
  drift: { banks: { Fed: { statement: { score: 0.45 }, drift: 0.4 } } }, now: NOW });
assert.equal(cmp.summary.differ, 1);
assert.equal(cmp.rows.find(r => r.verdict === 'differ').way, 'speech-drift');
assert.equal(cmp.context.backfilled, 1);                              // the 10-28 statement (scored 19 days late); the minutes were scored the next day
console.log('cbLanguage core: ok');

// the quant check (js/core/quality.js): a statement scored before it was published is withheld (bank status 'withheld'); an out-of-range score likewise
{
  const { docQuality } = await import('./cbLanguage.js');
  const ok = { kind: 'statement', meetingDate: '2026-10-28', score: 0.35, publishedAt: '2026-10-28T18:05:00.000Z', publishedBasis: 'calendar', scoredAt: '2026-11-17T04:17:10.000Z' };
  assert.equal(docQuality(ok, false, NOW).status, 'pass');
  assert.equal(docQuality({ ...ok, score: 3.5 }, false, NOW).status, 'fail');
  assert.equal(docQuality({ ...ok, scoredAt: '2026-10-27T10:00:00.000Z' }, false, NOW).status, 'fail');
  assert.equal(docQuality({ ...ok, publishedBasis: 'scored' }, false, NOW).status, 'warn');
  assert.equal(docQuality(ok, true, NOW).status, 'fail');
  const early = { fomc: { ...reads.fomc, '2026-10-28': { statement: p('statement', '2026-10-28', 0.35, '2026-10-27T10:00:00Z') } } };   // scored the day before the meeting
  const c = M.coreStore({ reads: early, speechLog: log }, NOW);
  assert.equal(c.data.banks.fomc.status, 'withheld'); assert.equal(c.data.banks.fomc.statement, null);
  assert.ok(!M.statementsOf(c.data.banks).USD, 'a withheld statement is never the speech-drift baseline');
  assert.equal(c.quality.status, 'fail'); assert.deepEqual(checkEnvelope(c), []);
  assert.equal(core.quality.byKey.fomc, 'pass');
  console.log('cbLanguage quality: ok');
}
