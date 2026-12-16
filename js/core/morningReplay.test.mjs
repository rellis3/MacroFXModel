// node js/core/morningReplay.test.mjs — The Morning, Replayed (js/core/morningReplay.js).
// The two that matter: the walk is in the desk's documented order and not the storage order, and no scene can carry
// anything that happened after the run — a replay that peeks is not a replay.
import assert from 'node:assert/strict';
import * as M from './morningReplay.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

const report = (headline, extra = {}) => ({ skill: 'x', headline, confidence: 'medium',
  points: [{ claim: 'a claim with a number in it', evidence: 'some-feed', impact: { RISK: -2, USD: 1 } }],
  gaps: ['one feed was five weeks old'], ...extra });

// a run shaped like the real thing (js/deskRun.js return), stored alphabetically as the real one is
const RUN = {
  version: 'desk-run-v9', date: '2026-12-15', packBuiltAt: '2026-12-15T06:40:00Z',
  startedAt: '2026-12-15T06:50:00Z', finishedAt: '2026-12-15T06:54:00Z', mode: 'full', trigger: 'manual', rolesHash: 'abc123',
  packHealth: { ok: 121, stale: 11, total: 139 },
  dataQuality: { decision: 'run', reasons: [], usableShare: 0.95, unknownAgeCritical: ['oi-levels'],
    byAnalyst: [{ skill: 'yields_curve', usable: 7, total: 11, share: 0.64 }, { skill: 'global_market', usable: 19, total: 19, share: 1 }] },
  analysts: {
    cot_positioning: { id: 'cot_positioning', layer: 'currency', ok: true, report: report('specs are crowded in EURUSD'), input: { feeds: 3, usable: 3, evidence: ['cot-crowding-a1'] } },
    credit_funding: { id: 'credit_funding', layer: 'global', ok: true, report: report('credit is at one-year wides'), input: { feeds: 9, usable: 9, evidence: [] } },
    events_news: { id: 'events_news', layer: 'global', ok: true, report: report('PPI at 13:30'), input: { feeds: 6, usable: 5, evidence: [] } },
    evidence_memory: { id: 'evidence_memory', layer: 'evidence', ok: true, report: report('what is already settled'), input: { feeds: 10, usable: 9, evidence: ['x'] } },
    global_market: { id: 'global_market', layer: 'global', ok: true, report: report('risk is being sold'), input: { feeds: 19, usable: 19, evidence: [] } },
    levels_structure: { id: 'levels_structure', layer: 'asset', ok: true, report: report('narrow overnight session'), input: { feeds: 8, usable: 8, evidence: [] } },
    macro_economy: { id: 'macro_economy', layer: 'currency', ok: true, report: report('CAD and JPY top the scorecard'), input: { feeds: 13, usable: 12, evidence: [] } },
    options_oi: { id: 'options_oi', layer: 'asset', ok: true, report: report('short gamma in EURUSD'), input: { feeds: 4, usable: 4, evidence: [] } },
    rates_cb: { id: 'rates_cb', layer: 'currency', ok: true, report: report('the Fed hiked 12-0'), input: { feeds: 15, usable: 15, evidence: [] } },
    vol_iv: { id: 'vol_iv', layer: 'asset', ok: false, report: null, errors: ['model refused'], input: { feeds: 7, usable: 7, evidence: [] } },
    yields_curve: { id: 'yields_curve', layer: 'currency', ok: true, report: report('the curve flattened 10bp'), input: { feeds: 11, usable: 7, evidence: [] } },
  },
  failed: ['vol_iv'],
  debate: {
    global: {
      debate: {
        openings: { risk_on: { headline: 'the risk case is thin', cases: { GLOBAL: { argument: 'opening argument on', evidence: ['risk-flags'] } } },
          risk_off: { headline: 'credit is widening', cases: { GLOBAL: { argument: 'opening argument off', evidence: ['credit-board'] } } } },
        risk_on: { ok: true, view: { headline: 'the risk case is thin', cases: {}, rebuttal: 'the risk-off case fails its own confirmation set' } },
        risk_off: { ok: true, view: { headline: 'credit is widening', cases: {}, rebuttal: 'the risk-on opening leans on absent havens' } },
      },
      ok: true, view: { tone: 'risk_off', conviction: 'medium', summary: 'the risk-off side wins on breadth' },
    },
    currency: {
      debate: {
        openings: { ccy_strengthen: { headline: 'USD is the expression', cases: {} }, ccy_weaken: { headline: 'EUR is the funder', cases: {} } },
        ccy_strengthen: { ok: true, view: { headline: 'USD is the expression', rebuttal: 'the weaken case leans on stale drivers' } },
        ccy_weaken: { ok: true, view: { headline: 'EUR is the funder', rebuttal: 'the other side over-reads positioning' } },
      },
      ok: true,
      view: { currencies: { USD: { bias: 2, conviction: 'medium', why: 'widest differential', flip: 'a dovish surprise' },
        EUR: { bias: -1, conviction: 'medium', why: 'the gap to the Fed', flip: 'a hawkish ECB' },
        JPY: { bias: -1, conviction: 'low', why: 'carry', flip: 'intervention' } }, ranking: ['USD', 'EUR', 'JPY'] },
    },
    assets: {
      fx_majors: { ok: true, view: { summary: 'the group leans on the strong dollar',
        instruments: { EURUSD: { rating: 'SHORT', conviction: 'medium', why: 'legs agree' } } } },
      metals: { ok: false, view: null, errors: ['timeout'] },
    },
    risk: {
      risk_aggressive: { ok: true, view: { headline: 'take the highest-conviction cards', adjustments: [{ target: 'ALL', size: 1, veto: false, reason: 'already concentrated' }], warnings: [] } },
      risk_conservative: { ok: true, view: { headline: 'the book is one dollar bet', adjustments: [{ target: 'EURUSD', size: 0.5, veto: false, reason: 'crowded' }], warnings: ['event risk'] } },
      risk_neutral: { ok: true, view: { headline: 'half dollar, half risk-on', adjustments: [], warnings: [] } },
    },
    redTeam: { ok: true, view: { headline: 'the draft is one leveraged dollar bet',
      challenges: [{ id: 1, target: 'ALL', kind: 'crowding', severity: 'high', challenge: 'nine cards are the same bet', ask: 'cut or justify' },
        { id: 2, target: 'EURUSD', kind: 'evidence', severity: 'medium', challenge: 'leans on a banked null', ask: 'cite the entry' }] } },
    failed: [],
  },
  head: { ok: true, book: { headline: 'risk-off booked as one dollar bet',
    redTeamAnswers: [{ id: 1, answer: 'cut sizes by a third', changed: true }, { id: 2, answer: 'the entry is CONTEXT, kept', changed: false }],
    currencies: { USD: { bias: 2 } }, risks: ['PPI at 13:30'], gaps: ['no credit print today'],
    exposure: { USD: 9 },
    instruments: { EURUSD: { rating: 'STRONG_SHORT', conviction: 'medium', why: 'EUR -1 vs USD +2', size: 0.47,
      invalidation: '1.08127', plan: { zone: '1.07698-1.07902', target: '1.0715', timing: 'London afternoon' } } } } },
};

const SCORECARD = { days: 27, from: '2026-11-04', to: '2026-12-15', label: 'interim, descriptive',
  analysts: { levels_structure: { layer: 'asset', days: 27, calls: 118, decided: 108, hits: 62, hitRate: 0.574, status: 'no clear edge',
    buckets: { low: { n: 89, hits: 54, rate: 0.607, stated: 0.55 }, medium: { n: 15, hits: 6, rate: 0.4, stated: 0.6 }, high: { n: 4, hits: 2, rate: 0.5, stated: 0.7 } },
    calibration: { brier: 0.2489, brierSkill: 0.0044, gap: 0.0097, slope: -0.107 } } } };

const R = M.buildReplay({ run: RUN, scorecard: SCORECARD, now: Date.parse('2026-12-16T09:00:00Z') });
const act = id => R.scenes.filter(s => s.act === id);
const who = id => R.scenes.find(s => s.who === id);

// ── THE ORDER GUARD ──────────────────────────────────────────────────────────
check('the walk is in the desk order, not the storage order', () => {
  const order = R.acts.map(a => a.id);
  assert.deepEqual(order, ['desk', 'know', 'world', 'world-debate', 'ccy', 'ccy-debate', 'asset', 'asset-desks', 'risk', 'redteam', 'book']);
  // the scenes themselves must be grouped in that order, never interleaved
  const seen = [];
  for (const s of R.scenes) if (seen[seen.length - 1] !== s.act) seen.push(s.act);
  assert.deepEqual(seen, order, 'an act was revisited out of order');
  // and it is NOT the alphabetical order the run stores
  const analystOrder = R.scenes.filter(s => s.kind === 'analyst').map(s => s.who);
  assert.notDeepEqual(analystOrder, [...analystOrder].sort(), 'this is storage order, not process order');
  assert.deepEqual(analystOrder.slice(0, 4), ['evidence_memory', 'global_market', 'credit_funding', 'events_news']);
  assert.equal(analystOrder[analystOrder.length - 1], 'levels_structure', 'the chart is read last');
  assert.ok(M.ORDER_NOTE.includes('this page\'s choice'), 'the order must admit it is a presentation choice');
});

check('every scene is numbered in walk order', () => {
  assert.deepEqual(R.scenes.map(s => s.i), R.scenes.map((_, i) => i));
});

// ── THE NO-HINDSIGHT GUARD ───────────────────────────────────────────────────
check('no scene carries anything from after the run', () => {
  const banned = /\b(outcome|whatHappened|result|pnl|closed|scoredAt|actual)\b/;
  for (const s of R.scenes) {
    const keys = Object.keys(s).join(' ');
    assert.ok(!banned.test(keys), `scene ${s.i} (${s.who}) carries a post-run field: ${keys}`);
  }
});

check('the replay reads only the run and the scorecard', () => {
  // a run with no scorecard still builds; every record is simply null
  const bare = M.buildReplay({ run: RUN });
  assert.equal(bare.scenes.length, R.scenes.length);
  assert.ok(bare.scenes.filter(s => s.kind === 'analyst').every(s => s.record === null));
  assert.equal(bare.scorecard, null);
});

// ── the desk check ───────────────────────────────────────────────────────────
check('the morning opens on what is broken, not on a price', () => {
  const d = R.scenes[0];
  assert.equal(d.kind, 'desk');
  assert.match(d.body.join(' '), /121 of 139 feeds landed clean; 11 came back stale/);
  assert.match(d.body.join(' '), /95% of what the analysts asked for was usable/);
  assert.ok(d.blind.some(b => /Yields & the curve: 7 of 11/.test(b)), 'an analyst reading under 80% is named');
  assert.ok(!d.blind.some(b => /Global market/.test(b)), 'one reading everything is not');
});

// ── analysts ─────────────────────────────────────────────────────────────────
check('an analyst scene carries what it read, what it wrote and what it could not see', () => {
  const g = who('global_market');
  assert.equal(g.kind, 'analyst');
  assert.equal(g.whoLabel, 'Global market');
  assert.equal(g.headline, 'risk is being sold');
  assert.equal(g.confidence, 'medium');
  assert.deepEqual(g.read, { feeds: 19, usable: 19, evidence: 0 });
  assert.equal(g.points.length, 1);
  assert.deepEqual(g.points[0].impact, { RISK: -2, USD: 1 });
  assert.deepEqual(g.gaps, ['one feed was five weeks old']);
  assert.ok(g.about.length > 20, 'every step says what it is for');
});

check('an analyst that failed is shown failing, not left out', () => {
  const v = who('vol_iv');
  assert.ok(v, 'the scene must still exist');
  assert.equal(v.ok, false);
  assert.match(v.headline, /failed this morning; its area was treated as unseen/);
  assert.equal(R.scenes.filter(s => s.kind === 'analyst').length, 11, 'all eleven are walked');
});

check('the record badge carries the conviction slope, not just a hit rate', () => {
  const l = who('levels_structure');
  assert.equal(l.record.hitRate, 0.57);
  assert.equal(l.record.slope, -0.11, 'its confident calls come off LESS often than its hedged ones');
  assert.equal(l.record.status, 'no clear edge');
  assert.equal(l.record.reads, 'No clear edge on this record.');
  assert.deepEqual(l.record.buckets.map(b => b.k), ['low', 'medium', 'high']);
  assert.equal(l.record.buckets[2].rate, 0.5);
  assert.equal(who('global_market').record, null, 'an analyst the scorecard has no row for gets no badge');
});

// ── the debate, all four beats ───────────────────────────────────────────────
check('a debate is opening, opening, rebuttal, rebuttal, then a ruling', () => {
  const d = act('world-debate');
  assert.deepEqual(d.map(s => s.kind), ['case', 'rebuttal', 'case', 'rebuttal', 'ruling']);
  assert.match(d[0].whoLabel, /risk-on case — opening/);
  assert.match(d[1].whoLabel, /risk-on case — rebuttal/);
  assert.equal(d[0].headline, 'the risk case is thin');
  assert.equal(d[1].headline, 'the risk-off case fails its own confirmation set', 'the rebuttal is the rebuttal, not the headline again');
  assert.equal(d[0].cases[0].key, 'GLOBAL');
  assert.deepEqual(d[0].cases[0].evidence, ['risk-flags']);
  assert.equal(d[4].headline, 'the risk-off side wins on breadth');
  assert.deepEqual(d[4].tags, ['Tone: risk_off', 'Conviction: medium']);
});

check('the currency ruling is read off the table it stored, in bias order', () => {
  const r = act('ccy-debate').find(s => s.kind === 'ruling');
  assert.equal(r.headline, 'USD +2  EUR -1  JPY -1', 'a one-liner built from the stored table, highest bias first');
  assert.deepEqual(r.currencies.map(c => c.ccy), ['USD', 'EUR', 'JPY']);
  assert.equal(r.currencies[0].flip, 'a dovish surprise', 'what would make it wrong travels with the call');
});

check('a ruling that failed says so instead of going quiet', () => {
  const broken = { ...RUN, debate: { ...RUN.debate, global: { ...RUN.debate.global, view: null } } };
  const r = M.buildReplay({ run: broken }).scenes.find(s => s.kind === 'ruling');
  assert.equal(r.ok, false);
  assert.match(r.about, /failed this morning/);
});

// ── desks, risk, red team, book ──────────────────────────────────────────────
check('an asset desk carries its summary and its instrument calls', () => {
  const f = who('fx_majors');
  assert.equal(f.headline, 'the group leans on the strong dollar');
  assert.deepEqual(f.instruments, [{ key: 'EURUSD', rating: 'SHORT', conviction: 'medium', why: 'legs agree' }]);
  assert.equal(who('metals').ok, false);
  assert.match(who('metals').headline, /failed this morning/);
});

check('the risk desk sizes and vetoes, and never creates a position', () => {
  const r = act('risk');
  assert.equal(r.length, 3);
  assert.match(r[0].about, /They size and veto; they never create a position/);
  assert.equal(who('risk_conservative').adjustments[0].target, 'EURUSD');
  assert.deepEqual(who('risk_conservative').warnings, ['event risk']);
});

check('the red team challenges are numbered and carry their severity', () => {
  const rt = act('redteam')[0];
  assert.equal(rt.challenges.length, 2);
  assert.equal(rt.challenges[0].id, 1);
  assert.equal(rt.challenges[0].severity, 'high');
  assert.equal(rt.challenges[0].ask, 'cut or justify');
});

check('the Head answers every challenge, and the page says which ones moved a card', () => {
  const a = R.scenes.find(s => s.kind === 'answer');
  assert.equal(a.headline, '1 of 2 challenges changed a card.');
  assert.equal(a.answers[0].changed, true);
  assert.equal(a.answers[1].changed, false, 'an answered challenge that changed nothing is still on the record');
});

check('the book card carries the reason and the level that would say it is wrong', () => {
  const b = R.scenes.find(s => s.kind === 'book');
  assert.equal(b.headline, 'risk-off booked as one dollar bet');
  const c = b.cards[0];
  assert.equal(c.key, 'EURUSD');
  assert.equal(c.rating, 'STRONG_SHORT');
  assert.equal(c.invalidation, '1.08127');
  assert.equal(c.plan.target, '1.0715');
  assert.ok(c.why.length > 5);
  assert.match(b.about, /the engines give permission, the analysts give context/);
});

// ── the frame ────────────────────────────────────────────────────────────────
// ── the afternoon ────────────────────────────────────────────────────────────
const RECHECKS = {
  date: '2026-12-15',
  schedule: [
    { id: 'london-open', kind: 'fixed', at: '2026-12-15T08:06:00Z', state: 'done' },
    { id: 'post-event-1330', kind: 'post-event', at: '2026-12-15T14:02:00Z', state: 'done' },
    { id: 'review', kind: 'review', at: '2026-12-15T21:00:00Z', state: 'done' },
  ],
  markets: {
    EURUSD: { timeline: [
      { slot: 'morning', at: '2026-12-15T06:02:00Z', status: 'ISSUED', dir: 'NEUTRAL', conviction: null, by: 'ai-accept', reason: 'tier-1 release pending' },
      { slot: 'london-open', kind: 'fixed', at: '2026-12-15T08:06:00Z', status: 'STAND_ASIDE', dir: 'NEUTRAL', by: 'rule', reason: 'tier-1 release pending' },
      { slot: 'post-event-1330', kind: 'post-event', at: '2026-12-15T14:02:00Z', status: 'ACTIVE', dir: 'BEARISH', conviction: 3, by: 'ai-accept', reason: 'reaction is negligible and does not contradict the bearish side' },
      { slot: 'review', kind: 'review', at: '2026-12-15T21:00:00Z', status: 'HOLD', dir: 'BEARISH', conviction: 3, by: 'ai-accept', reason: 'macro and structure still agree' },
    ] },
    GBPUSD: { timeline: [
      { slot: 'morning', at: '2026-12-15T06:02:00Z', status: 'ISSUED', dir: 'NEUTRAL', by: 'ai-accept', reason: 'no macro side' },
      { slot: 'london-open', kind: 'fixed', at: '2026-12-15T08:06:00Z', status: 'STAND_ASIDE', dir: 'NEUTRAL', by: 'rule', reason: 'tier-1 release pending' },
      { slot: 'review', kind: 'review', at: '2026-12-15T21:00:00Z', status: 'STAND_ASIDE', dir: 'NEUTRAL', by: 'rule', reason: 'legs cancel' },
    ] },
  },
};

check('the afternoon is one scene per recheck, in clock order', () => {
  const a = M.afternoonScenes(RECHECKS);
  assert.deepEqual(a.map(s => s.who), ['morning-call', 'london-open', 'post-event-1330', 'review']);
  assert.ok(a.every(s => s.act === 'afternoon' && s.kind === 'recheck'));
  assert.equal(a[1].whoLabel, '08:06 · London open');
  assert.equal(a[2].whoLabel, '14:02 · After the print');
  assert.equal(a[3].whoLabel, '21:00 · End-of-day review');
});

check('a recheck counts what every market was read as, and names what changed', () => {
  const a = M.afternoonScenes(RECHECKS);
  const lon = a.find(s => s.who === 'london-open');
  assert.equal(lon.rows.length, 2);
  assert.match(lon.headline, /2 markets read again: 2 stood aside\. 2 changed\./);
  assert.equal(lon.changed.length, 2, 'both moved off ISSUED');
  assert.equal(lon.changed[0].from.status, 'ISSUED');
  assert.equal(lon.changed[0].status, 'STAND_ASIDE');

  const post = a.find(s => s.who === 'post-event-1330');
  assert.equal(post.rows.length, 1, 'only the market that was rechecked at that slot appears');
  assert.match(post.headline, /1 markets read again: 1 went active\. 1 changed\./);
  assert.match(post.about, /A tier-1 print has landed/);
  assert.equal(post.changed[0].market, 'EURUSD');
  assert.equal(post.changed[0].dir, 'BEARISH');
  assert.match(post.changed[0].reason, /does not contradict the bearish side/);
});

check('a market that did not move is still shown, and not counted as a change', () => {
  const rev = M.afternoonScenes(RECHECKS).find(s => s.who === 'review');
  const gbp = rev.rows.find(r => r.market === 'GBPUSD');
  assert.equal(gbp.moved, false, 'STAND_ASIDE to STAND_ASIDE is not a change');
  assert.ok(rev.rows.some(r => r.market === 'EURUSD' && r.moved));
  assert.match(rev.headline, /1 held, 1 stood aside/);
});

check('the morning issue opens the afternoon as the thing being rechecked', () => {
  const first = M.afternoonScenes(RECHECKS)[0];
  assert.equal(first.whoLabel, 'The call the day is measured against');
  assert.match(first.headline, /2 markets issued at 06:02 London/);
  assert.deepEqual(first.changed, []);
  assert.match(first.about, /may accept it or override it in writing/);
});

check('no rechecks is no afternoon, not an empty act', () => {
  assert.deepEqual(M.afternoonScenes(null), []);
  assert.deepEqual(M.afternoonScenes({ empty: true, note: 'none stored' }), []);
  assert.deepEqual(M.afternoonScenes({ markets: {} }), []);
});

check('marketAt finds a slot and the state it came from', () => {
  const tl = RECHECKS.markets.EURUSD.timeline;
  assert.equal(M.marketAt(tl, 'post-event-1330').cur.status, 'ACTIVE');
  assert.equal(M.marketAt(tl, 'post-event-1330').prev.status, 'STAND_ASIDE');
  assert.equal(M.marketAt(tl, 'morning').prev, null);
  assert.equal(M.marketAt(tl, 'nope'), null);
});

// ── the close ────────────────────────────────────────────────────────────────
const SCORE = { score: { date: '2026-12-15', S: 0.7297, unweighted: 0.4842, drift: -0.056, live: 26, scored: 26,
    placebo: { mean: 0.0824, p95: 0.6809 } },
  reflection: { headline: 'the book finished ahead of its placebo',
    worked: ['the risk-off leg carried it'], failed: ['the EUR crosses lost'],
    lessons: [{ lesson: 'check whether the leg or the pair is the bet', scope: 'currency', about: 'EUR', evidence: 'four EUR cards lost' }],
    watch: ['whether EUR -1 holds into the ECB'] } };

check('the close puts the benchmark on the same row as the score', () => {
  const [sc] = M.closeScenes(SCORE);
  assert.equal(sc.act, 'close');
  const keys = sc.rows.map(r => r.key);
  assert.ok(keys.includes('Placebo mean'), 'the shuffle is never off the page');
  assert.ok(keys.includes('Size-weighted') && keys.includes('Drift side'));
  assert.equal(sc.rows.find(r => r.key === 'Size-weighted').value, '+0.730');
  assert.equal(sc.rows.find(r => r.key === 'Placebo mean').value, '+0.082');
  assert.equal(sc.beat, +(0.7297 - 0.0824).toFixed(4));
  assert.match(sc.about, /one draw/);
});

check('the reflection is carried as the desk\'s own, and labelled as untested', () => {
  const [, r] = M.closeScenes(SCORE);
  assert.equal(r.who, 'reflection');
  assert.match(r.about, /a reflection, not a result: nothing here has been tested/);
  const lessons = r.lists.find(l => l.title === 'Lessons it drew');
  assert.equal(lessons.items[0].text, 'check whether the leg or the pair is the bet');
  assert.equal(lessons.items[0].tag, 'currency · EUR', 'a lesson row keeps its scope');
  assert.equal(lessons.items[0].evidence, 'four EUR cards lost');
  const watch = r.lists.find(l => l.title === 'What it will watch');
  assert.equal(watch.items[0].text, 'whether EUR -1 holds into the ECB');
  assert.equal(watch.items[0].tag, null, 'a plain sentence stays a plain sentence');
});

check('an unscored day has no close', () => {
  assert.deepEqual(M.closeScenes(null), []);
  assert.deepEqual(M.closeScenes({}), []);
  assert.equal(M.closeScenes({ score: { S: 1 } }).length, 1, 'a score with no reflection is still a close');
});

check('the whole day runs morning, afternoon, close', () => {
  const full = M.buildReplay({ run: RUN, rechecks: RECHECKS, score: SCORE });
  const acts = full.acts.map(a => a.id);
  assert.equal(acts[acts.length - 2], 'afternoon');
  assert.equal(acts[acts.length - 1], 'close');
  assert.ok(full.scenes.length > R.scenes.length, 'the afternoon adds to the morning, it does not replace it');
  assert.equal(full.scenes[full.scenes.length - 1].who, 'reflection');
  assert.deepEqual(M.buildReplay({ run: RUN }).acts.map(a => a.id).filter(a => a === 'afternoon'), [], 'a morning with no stored afternoon simply ends at the book');
});

check('the commit gate sits before the ruling it asks about', () => {
  const g = R.commits.find(c => c.id === 'tone');
  assert.ok(g.after < g.at, 'you are asked before the reveal');
  assert.equal(R.scenes[g.at].kind, 'ruling');
  assert.equal(R.scenes[g.at].act, 'world-debate');
});

check('the frame carries the run it came from and the warning it needs', () => {
  assert.equal(R.date, '2026-12-15');
  assert.equal(R.minutes, 4);
  assert.equal(R.runVersion, 'desk-run-v9');
  assert.equal(R.rolesHash, 'abc123', 'which version of the prompts wrote this morning');
  assert.deepEqual(R.failed, ['vol_iv']);
  assert.match(R.notProven, /not a proven edge/);
  assert.equal(R.cast.length, 11);
  assert.equal(R.scorecard.days, 27);
});

check('a missing run is refused rather than half-drawn', () => {
  assert.throws(() => M.buildReplay({ run: null }), /no stored run/);
  assert.throws(() => M.buildReplay({ run: { version: 'x' } }), /no stored run/);
});

if (problems.length) {
  console.error(`morning replay: ${problems.length} FAILED`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log(`morning replay: ok (${R.scenes.length} scenes over ${R.acts.length} acts, desk order not storage order, no scene reads past the run)`);
