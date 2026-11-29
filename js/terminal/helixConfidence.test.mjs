// js/terminal/helixConfidence.test.mjs: SCORE FEEDBACK (helixConfidence.js): the thresholds, the narration hooks, the planner wiring, the calibration report, the Media card line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { confidenceFor, confidenceMap, kindStats, recordPhrase, soften, applyConfidence, calibrationReport, SOFTENER } from './helixConfidence.js';
import { planBroadcast } from './broadcastCore.js';
import { dayScore, scoreText } from './mediaCore.js';
import { lint } from '../jarvis/helixPodcastCore.js';

// a rolling summary with `per` checks a day for `nd` days ending 2026-11-27, hitting `rate` of them
const summary = (kind, nd, per, rate, end = '2026-11-27') => {
  const days = {}; const t = Date.parse(`${end}T12:00:00Z`);
  for (let i = 0; i < nd; i++) days[new Date(t - i * 864e5).toISOString().slice(0, 10)] = { [kind]: [Math.round(per * rate), per] };
  return { to: end, days };
};

test('confidenceFor: plain, normal, soft, insufficient at the stated thresholds', () => {
  assert.equal(confidenceFor('range_used', summary('range_used', 4, 10, 0.8)), 'plain');       // 32/40, Wilson low 0.65
  assert.equal(confidenceFor('range_used', summary('range_used', 3, 10, 0.7)), 'normal');      // 21/30: rate 0.7 but Wilson low 0.52 < 0.6
  assert.equal(confidenceFor('range_used', summary('range_used', 4, 10, 0.4)), 'soft');
  assert.equal(confidenceFor('range_used', summary('range_used', 4, 10, 0.6)), 'normal');
  assert.equal(confidenceFor('range_used', summary('range_used', 29, 1, 1)), 'insufficient');
  assert.equal(confidenceFor('range_used', null), 'insufficient');
  assert.equal(confidenceFor('quiet_start', summary('range_used', 40, 1, 0.8)), 'insufficient', 'another kind has no checks');
});

test('months, not days: only the last 60 days of the rolling summary count', () => {
  const s = summary('mover_big', 120, 1, 1);                       // 120 days, every one held
  assert.equal(kindStats('mover_big', s).n, 60);
  for (let i = 0; i < 60; i++) s.days[new Date(Date.parse('2026-11-27T12:00:00Z') - i * 864e5).toISOString().slice(0, 10)].mover_big = [0, 1];       // the last 60 all missed
  assert.equal(confidenceFor('mover_big', s), 'soft');
  assert.equal(confidenceFor('mover_big', { kinds: { mover_big: { n: 50, rate: 0.9, lo: 0.79 } } }), 'plain', 'a summary with no days falls back to its kinds');
});

test('narration hooks: plain says its record once per programme, soft softens the claim sentence, insufficient says nothing', () => {
  const conf = { range_used: { level: 'plain', rate: 0.8, n: 40 }, mover_big: { level: 'soft', rate: 0.4, n: 40 }, quiet_start: { level: 'insufficient', rate: null, n: 3 } };
  assert.equal(recordPhrase(conf.range_used), 'A read like this has held 8 times in 10 over the last two months.');
  assert.equal(soften('Gold has already used 80 percent of its typical range.'), `Gold has already used 80 percent of its typical range${SOFTENER}.`);
  const st = { plainSaid: false };
  const a = applyConfidence('Ranges. Gold has already used 80 percent of its typical range. The rest are quiet.', [{ kind: 'range_used', cue: 'has already used' }], conf, st);
  assert.equal(a, 'Ranges. Gold has already used 80 percent of its typical range. The rest are quiet. A read like this has held 8 times in 10 over the last two months.');
  assert.equal(applyConfidence('Again it has already used 90 percent.', [{ kind: 'range_used', cue: 'has already used' }], conf, st), 'Again it has already used 90 percent.', 'once per programme');
  assert.equal(applyConfidence('Gold is up 2.1 percent, three times its usual move. Next.', [{ kind: 'mover_big' }], conf, st), `Gold is up 2.1 percent, three times its usual move. Next${SOFTENER}.`);
  assert.equal(applyConfidence('A quiet start. Ten of twelve barely moving.', [{ kind: 'quiet_start' }], conf, st), 'A quiet start. Ten of twelve barely moving.');
  assert.equal(applyConfidence('No claims here.', [], conf, st), 'No claims here.');
  assert.equal(applyConfidence('Amplified moves near the flip.', [{ kind: 'gamma' }], conf, st), 'Amplified moves near the flip.', 'gamma wording is not a scored kind and is untouched');
  for (const t of [recordPhrase(conf.range_used), soften('Gold is up 2 percent.')]) assert.deepEqual(lint(t), [], `voice lint: ${t}`);
});

test('the planner applies the wording to the lead claim; without a confidence input nothing changes', () => {
  const now = new Date('2026-11-25T07:05:00Z'), movers = [{ key: 'GOLD', oc: 2.1, ratio: 3.2, tone: 'up', hl: 2.5, range: 1.6 }, { key: 'NQ', oc: 1.4, ratio: 2.4, tone: 'up' }];
  const base = { now, closed: false, movers, rows: movers, extra: {} };
  const P0 = planBroadcast(base, { mode: 'full' }), lead0 = P0.items.filter(x => x.kind === 'lead').map(x => x.text);
  assert.ok(lead0.length >= 1);
  const plain = planBroadcast({ ...base, confidence: confidenceMap(summary('mover_big', 60, 1, 0.85)) }, { mode: 'full' }), lp = plain.items.filter(x => x.kind === 'lead').map(x => x.text);
  assert.equal(lp.filter(t => /A read like this has held/.test(t)).length, 1, 'one record phrase in the programme');
  const soft = planBroadcast({ ...base, confidence: confidenceMap(summary('mover_big', 60, 1, 0.3)) }, { mode: 'full' }), ls = soft.items.filter(x => x.kind === 'lead').map(x => x.text);
  assert.ok(ls.every(t => t.includes('less than half the time')));
  const none = planBroadcast({ ...base, confidence: confidenceMap(summary('mover_big', 10, 1, 1)) }, { mode: 'full' });
  assert.deepEqual(none.items.filter(x => x.kind === 'lead').map(x => x.text), lead0, 'insufficient: the words are as before');
});

test('the monthly calibration report: per kind rate, n, interval, trend, wording; fact-check feeds; what to fix', () => {
  const s = summary('range_used', 60, 1, 0.4);
  for (let i = 0; i < 30; i++) s.days[new Date(Date.parse('2026-11-27T12:00:00Z') - (30 + i) * 864e5).toISOString().slice(0, 10)].range_used = [1, 1];      // the earlier 30 days all held
  const facts = { to: '2026-11-27', days: { '2026-11-26': { feeds: { 'oanda-daily': { checked: 8, disagrees: 1 } } }, '2026-11-27': { feeds: { 'oanda-daily': { checked: 8, disagrees: 2 }, 'fred-vix': { checked: 1, disagrees: 0 } } } } };
  const r = calibrationReport(s, facts, { now: 0 });
  const k = r.kinds.range_used;
  assert.equal(k.n, 60); assert.equal(k.level, 'normal'); assert.equal(k.trend.dir, 'down'); assert.ok(k.lo < k.rate && k.rate < k.hi);
  assert.deepEqual(r.factcheck.feeds['oanda-daily'], { checked: 16, disagrees: 3, days: 2 });
  assert.ok(r.fix.some(x => /Range already used: the last 30 days held less often/.test(x)));
  assert.ok(r.fix.some(x => /Feed oanda-daily: a second source disagreed on 2 day/.test(x)));
  assert.equal(r.kinds.quiet_start.level, 'insufficient');
  assert.ok(calibrationReport(null, null).kinds.mover_big.n === 0);
});

test('Media: the day score on a video card', () => {
  const s = dayScore({ counts: { mover_big: [3, 4], range_used: [7, 8] } }, { counts: { agrees: 5, disagrees: 0 } });
  assert.deepEqual(s, { claims: 12, held: 10, disputed: 0 });
  assert.equal(scoreText(s), '12 claims, 10 held, 0 numbers disputed');
  assert.equal(scoreText(dayScore({ counts: { mover_big: [1, 1] } }, null)), '1 claim, 1 held');
  assert.equal(scoreText(dayScore(null, { counts: { disagrees: 1 } })), '1 number disputed');
  assert.equal(scoreText(dayScore(null, null)), '');
});

test('Diary panel: the day fact check and the calibration section render (pure)', async () => {
  const { factcheckHtml, calibrationHtml } = await import('./jarvisModDiary.js');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = factcheckHtml({ ok: true, counts: { agrees: 2, disagrees: 1 }, disputedFeeds: ['oanda-daily'], spoken: [{ kind: 'mkt_move', key: 'USDJPY', value: 0.94, outcome: 'disagrees', why: 'Yahoo JPY=X says 0.13' }] }, esc);
  assert.match(h, /2 agree · 1 disputed/); assert.match(h, /oanda-daily/);
  assert.match(factcheckHtml({ ok: false, error: 'not checked' }, esc), /not checked/);
  const c = calibrationHtml({ ok: true, ...calibrationReport(summary('range_used', 4, 10, 0.4), null, { now: 0 }) }, esc);
  assert.match(c, /Range already used/); assert.match(c, /soft/); assert.match(c, /FOR YOU TO DECIDE/);
});
