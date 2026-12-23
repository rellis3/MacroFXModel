// node js/marketRadioCore.test.mjs — Market Radio's pure core (js/marketRadioCore.js): the score, the events and the song of the day.
import assert from 'node:assert/strict';
import * as R from './marketRadioCore.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };
const clone = x => JSON.parse(JSON.stringify(x));

// a payload in the shape server.js _mlPayload serves (js/marketLive.js view), trimmed to the fields the radio reads
const mk = (nowU, more = {}) => ({ last: 1, open: 1, hi: 1, lo: 1, nowU, highU: Math.max(nowU ?? 0, 0.4), lowU: Math.min(nowU ?? 0, -0.3), pos: 0.5, touched: [], u: 0.004, spanUsed: 0.6, path: [1, 1.001, 1.002], pathT: [0, 900000, 1800000], ...more });
const REAL = {
  ok: true, date: '2026-12-21', at: '2026-12-21T14:05:00.000Z', open: true,
  markets: { EURUSD: mk(0.42), GBPUSD: mk(-1.2, { touched: ['down p50'] }), USDJPY: mk(1.74, { touched: ['up p50', 'up p75'] }), AUDUSD: mk(0), GBPJPY: mk(3.9),
    NQ: mk(-2.6, { spanUsed: null }), SPX500: mk(-0.8, { spanUsed: null }), DE30: mk(0.3, { spanUsed: null }), GOLD: mk(0.95, { spanUsed: null }), BTCUSD: mk(null, { u: null }) },
  ccy: [{ ccy: 'USD', score: 0.5, rank: 1 }], tape: { score: -0.61, label: 'risk-off', legs: {} },
  reactions: [{ ccy: 'USD', event: 'CPI m/m', ms: 1797860000000, actual: 0.3, estimate: 0.2, z: 1.1, m15: 0.2, m60: null }],
};
const bounded = s => {
  assert.ok(Number.isFinite(s.tempoBpm) && s.tempoBpm >= 50 && s.tempoBpm <= 90, `tempo ${s.tempoBpm}`);
  assert.ok(Array.isArray(s.voices));
  for (const v of s.voices) {
    assert.ok(R.onScale(v.midi), `${v.key} midi ${v.midi} is off the scale`);
    assert.ok(v.midi >= 36 && v.midi <= 84, `${v.key} midi ${v.midi} out of range`);
    assert.ok(Number.isFinite(v.gain) && v.gain >= 0 && v.gain <= 1, `${v.key} gain ${v.gain}`);
    assert.ok(Number.isFinite(v.pan) && v.pan >= -1 && v.pan <= 1, `${v.key} pan ${v.pan}`);
    assert.ok(v.moveU === null || Number.isFinite(v.moveU));
    assert.ok(['fx', 'index', 'metal', 'other'].includes(v.group));
  }
  assert.ok(R.onScale(s.drone.midi) && s.drone.chord.every(R.onScale), 'drone off the scale');
  assert.ok(Number.isFinite(s.drone.gain) && s.drone.gain >= 0 && s.drone.gain <= 1);
  assert.ok(['bright', 'dark', 'neutral', 'none'].includes(s.drone.mood));
};

// ── score ──
check('score is deterministic and does not mutate its input', () => {
  const before = clone(REAL), a = R.score(REAL), b = R.score(clone(REAL));
  assert.deepEqual(a, b); assert.deepEqual(REAL, before);
});
check('score is bounded for a realistic payload', () => {
  const s = R.score(REAL); bounded(s);
  assert.equal(s.voices.length, 10); assert.equal(s.asOf, REAL.at);
  assert.deepEqual(s.drone.mood, 'dark'); assert.equal(s.drone.label, 'risk-off');
});
check('higher above the open is a higher note, and further is louder', () => {
  const v = Object.fromEntries(R.score(REAL).voices.map(x => [x.key, x]));
  assert.ok(v.USDJPY.midi > v.EURUSD.midi && v.EURUSD.midi > v.GBPUSD.midi);
  assert.ok(v.USDJPY.gain > v.EURUSD.gain && v.GBPUSD.gain > v.EURUSD.gain);
  assert.equal(v.AUDUSD.midi, 60); assert.ok(v.AUDUSD.gain < 0.05);
  assert.equal(v.GBPJPY.midi, R.pitchOf('GBPJPY', R.U_CLAMP).midi, 'a move beyond the clamp is the top note');
  assert.equal(v.BTCUSD.moveU, null); assert.equal(v.BTCUSD.gain, 0);
});
check('pan: FX on the left by base currency, indices right of centre, gold far right; voices come sorted by pan', () => {
  const s = R.score(REAL), v = Object.fromEntries(s.voices.map(x => [x.key, x]));
  assert.ok(v.USDJPY.pan < v.EURUSD.pan && v.EURUSD.pan < v.GBPUSD.pan && v.GBPUSD.pan < v.AUDUSD.pan && v.AUDUSD.pan < v.NQ.pan && v.NQ.pan < v.GOLD.pan);
  assert.deepEqual(s.voices.map(x => x.pan), s.voices.map(x => x.pan).slice().sort((a, b) => a - b));
  assert.equal(v.NQ.group, 'index'); assert.equal(v.GOLD.group, 'metal'); assert.equal(v.EURUSD.group, 'fx'); assert.equal(v.BTCUSD.group, 'other');
});
check('tempo rises with the range used', () => {
  const at = u => R.score({ markets: { EURUSD: mk(0, { spanUsed: u }) } }).tempoBpm;
  assert.equal(at(0), 50); assert.equal(at(1.5), 90); assert.equal(at(40), 90); assert.ok(at(0.3) < at(0.9));
  assert.equal(R.score({ markets: { NQ: mk(0, { spanUsed: null, highU: 2, lowU: -1 }) } }).tempoBpm, 90, 'no spanUsed: half the range in u');
});
check('muted markets keep their place but make no sound', () => {
  const v = R.score(REAL, { muted: ['USDJPY'] }).voices.find(x => x.key === 'USDJPY');
  assert.equal(v.gain, 0); assert.equal(v.moveU, 1.74);
});
check('score survives empty, partial and hostile payloads', () => {
  for (const p of [undefined, null, {}, [], 'x', 7, { ok: false, error: 'shut' }, { markets: null, tape: null }, { markets: [], tape: 'x', at: 5 },
    { markets: { EURUSD: null, GBPUSD: {}, USDJPY: { nowU: NaN, spanUsed: Infinity }, NQ: { nowU: '1.2' }, GOLD: { nowU: -Infinity, highU: null, lowU: undefined }, X: { nowU: 1e308, spanUsed: -4 } }, tape: { label: 'weird', score: NaN } }]) {
    const s = R.score(p); bounded(s);
    assert.deepEqual(s, R.score(p));
  }
  const e = R.score({}); assert.equal(e.voices.length, 0); assert.equal(e.tempoBpm, 50); assert.equal(e.asOf, null); assert.equal(e.drone.mood, 'none'); assert.equal(e.used, null);
});
check('every move from -6u to +6u lands on the scale', () => {
  for (const key of ['EURUSD', 'NQ', 'GOLD', 'BTCUSD']) for (let u = -6; u <= 6; u += 0.01) assert.ok(R.onScale(R.pitchOf(key, u).midi), `${key} at ${u}`);
  assert.ok(!R.onScale(61) && !R.onScale(65) && R.onScale(57) && !R.onScale(60.5));
  assert.equal(R.scaleNote(60, 5), 72); assert.equal(R.scaleNote(60, -1), 57); assert.equal(R.noteName(60), 'C4');
  assert.ok(Math.abs(R.midiToHz(69) - 440) < 1e-9);
});

// ── events ──
const day = u => ({ at: '2026-12-21T10:00:00.000Z', markets: { EURUSD: mk(u) }, tape: { label: 'mixed' }, reactions: [] });
check('a crossing fires once, and not again while the market stays beyond it', () => {
  assert.deepEqual(R.events(day(0.8), day(0.95)), []);
  const e = R.events(day(0.95), day(1.04));
  assert.equal(e.length, 1); assert.equal(e[0].kind, 'cross'); assert.equal(e[0].key, 'cross:EURUSD:above:1'); assert.equal(e[0].dir, 1);
  assert.equal(e[0].text, 'EURUSD is now more than 1u above the open (+1.04u)'); assert.equal(e[0].at, '2026-12-21T10:00:00.000Z');
  assert.deepEqual(R.events(day(1.04), day(1.2)), []);
  assert.deepEqual(R.events(day(1.2), day(1.49)), []);
  assert.equal(R.events(day(1.49), day(1.5))[0].key, 'cross:EURUSD:above:1.5');
  assert.deepEqual(R.events(day(1.9), day(1.1)), [], 'falling back through a level is not an event');
  assert.equal(R.events(day(0.2), day(2.3)).length, 1, 'a jump over several levels is one event, the highest');
  assert.equal(R.events(day(0.2), day(2.3))[0].key, 'cross:EURUSD:above:2');
});
check('crossings work on the downside and across sides', () => {
  const e = R.events(day(-0.9), day(-1.6));
  assert.equal(e[0].key, 'cross:EURUSD:below:1.5'); assert.equal(e[0].dir, -1); assert.match(e[0].text, /more than 1\.5u below the open \(-1\.6u\)/);
  assert.equal(R.events(day(1.2), day(-1.1))[0].key, 'cross:EURUSD:below:1');
});
check('with a fired set, a second crossing of the same level stays silent', () => {
  const fired = new Set();
  assert.equal(R.events(day(0.9), day(1.1), fired).length, 1);
  assert.equal(R.events(day(1.1), day(0.9), fired).length, 0);
  assert.equal(R.events(day(0.9), day(1.1), fired).length, 0);
  assert.equal(R.events(day(0.9), day(1.1)).length, 1, 'without the set the pair alone decides');
});
check('a new forecast line, a tape change and a new release each make one event', () => {
  const a = clone(REAL), b = clone(REAL);
  b.at = '2026-12-21T14:06:00.000Z';
  b.markets.GBPUSD.touched = ['down p50', 'down p75'];
  b.tape.label = 'mixed';
  b.reactions.unshift({ ccy: 'GBP', event: 'Retail Sales m/m', ms: 1797861000000, actual: null, estimate: 0.4 });
  const e = R.events(a, b);
  assert.deepEqual(e.map(x => x.kind), ['line', 'tape', 'reaction']);
  assert.equal(e[0].text, 'GBPUSD touched its lower p75 forecast line'); assert.equal(e[0].dir, -1);
  assert.equal(e[1].text, 'The risk tape changed from risk-off to mixed');
  assert.equal(e[2].text, 'New release: GBP Retail Sales m/m (actual –, estimate 0.4)');
  assert.ok(e.every(x => x.at === b.at && typeof x.key === 'string' && typeof x.text === 'string'));
  assert.deepEqual(R.events(b, clone(b)), [], 'no change, no event');
});
check('event text is description only', () => {
  const b = clone(REAL); b.markets.EURUSD.nowU = 2.2; b.markets.NQ.touched = ['down p90']; b.tape.label = 'risk-on'; b.reactions.push({ ccy: 'EUR', event: 'PMI', ms: 5 });
  for (const e of R.events(REAL, b)) assert.ok(!/watch|expect|should|buy|sell|likely|signal|target|will /i.test(e.text), e.text);
});
check('events needs a baseline and survives junk', () => {
  assert.deepEqual(R.events(null, REAL), []); assert.deepEqual(R.events(REAL, null), []); assert.deepEqual(R.events({}, {}), []);
  assert.deepEqual(R.events({ markets: {} }, REAL), [], 'a market with no earlier reading does not fire');
  assert.deepEqual(R.events({ markets: { EURUSD: { nowU: null } } }, { markets: { EURUSD: { nowU: 2.5 } } }), []);
  assert.deepEqual(R.events({ markets: 'x', tape: 3, reactions: 'no' }, { markets: { A: null, B: { touched: 'x', nowU: NaN } }, tape: null, reactions: [null, 4] }), []);
  assert.deepEqual(R.events({ markets: {} }, { markets: {}, reactions: [{ ccy: 'USD', event: 'CPI', ms: 1 }] }), [], 'no earlier reaction list (a failed read) is not a baseline');
});

// ── song of the day ──
check('songOfDay: length, ordering and bounds on a full demo day', () => {
  const p = R.demoPayload(R.DEMO_STEPS), s = R.songOfDay(p);
  assert.equal(s.durationMs, 60_000); assert.equal(s.steps.length, R.DEMO_STEPS + 1); assert.equal(s.notes.length, 4 * (R.DEMO_STEPS + 1));
  assert.deepEqual(s, R.songOfDay(clone(p)));
  for (let i = 1; i < s.notes.length; i++) assert.ok(s.notes[i].t >= s.notes[i - 1].t, 'notes out of order');
  for (let i = 1; i < s.steps.length; i++) assert.ok(s.steps[i].t > s.steps[i - 1].t && s.steps[i].clock > s.steps[i - 1].clock, 'steps out of order');
  assert.equal(s.notes[0].t, 0); assert.ok(s.notes.at(-1).t < s.durationMs);
  assert.equal(s.startClock, p.markets.EURUSD.pathT[0]); assert.equal(s.endClock, p.markets.EURUSD.pathT.at(-1));
  for (const n of s.notes) { assert.ok(R.onScale(n.midi)); assert.ok(n.gain >= 0 && n.gain <= 1 && n.pan >= -1 && n.pan <= 1 && n.durMs > 0 && Number.isFinite(n.moveU)); }
  assert.equal(s.steps.at(-1).moves.EURUSD, p.markets.EURUSD.nowU, 'the last step is where the day ended');
  assert.equal(R.songOfDay(p, { durationMs: 30_000, top: 2 }).notes.length, 2 * (R.DEMO_STEPS + 1));
  assert.ok(!R.songOfDay(p, { muted: ['NQ', 'EURUSD'] }).notes.some(n => n.key === 'NQ' || n.key === 'EURUSD'));
});
check('songOfDay plays only the markets furthest from the open at each step', () => {
  const p = { markets: { EURUSD: { open: 1, u: 0.01, path: [1, 1.02], pathT: [0, 900000] }, GBPUSD: { open: 1, u: 0.01, path: [1, 0.97], pathT: [0, 900000] }, AUDUSD: { open: 1, u: 0.01, path: [1, 1.001], pathT: [0, 900000] } } };
  const s = R.songOfDay(p, { top: 2 }), second = s.notes.filter(n => n.t > 0);
  assert.deepEqual(second.map(n => n.key).sort(), ['EURUSD', 'GBPUSD']);
  assert.equal(second.find(n => n.key === 'GBPUSD').moveU, -3); assert.equal(s.steps.length, 2); assert.equal(s.stepMs, 30000);
});
check('songOfDay survives empty and partial payloads', () => {
  for (const p of [undefined, null, {}, { markets: {} }, { markets: { EURUSD: null, GBPUSD: { open: 1, u: null, path: [1, 2] }, NQ: { open: 1, u: 0, path: [1] }, X: { open: null, u: 1, path: [1] }, Y: { open: 1, u: 1, path: 'x' }, Z: { open: 1, u: 1, path: [null, NaN] } } }]) {
    const s = R.songOfDay(p); assert.deepEqual(s.notes, []); assert.deepEqual(s.steps, []); assert.equal(s.durationMs, 60_000);
  }
  // a stored day from before pathT existed: paths are laid out by step index
  const old = R.songOfDay({ date: '2026-11-25', markets: { EURUSD: { open: 1, u: 0.01, path: [1, 1.01, null, 1.02] }, GOLD: { open: 2000, u: 10, path: [2000, 1990], pathT: [5, 6] } } });
  assert.equal(old.date, '2026-11-25'); assert.equal(old.steps.length, 3); assert.equal(old.startClock, null); assert.ok(old.notes.every(n => n.clock === null && R.onScale(n.midi)));
});

// ── the demo payload ──
check('demoPayload is deterministic, grows with the tick and makes events', () => {
  assert.deepEqual(R.demoPayload(40), R.demoPayload(40));
  assert.notDeepEqual(R.demoPayload(40), R.demoPayload(40, { seed: 'other' }));
  const a = R.demoPayload(40), b = R.demoPayload(41);
  assert.equal(a.demo, true); assert.equal(Object.keys(a.markets).length, 15);
  assert.deepEqual(b.markets.EURUSD.path.slice(0, 41), a.markets.EURUSD.path);
  assert.equal(R.demoPayload(0).markets.NQ.nowU, 0); assert.deepEqual(R.demoPayload(999), R.demoPayload(R.DEMO_STEPS));
  bounded(R.score(a));
  const fired = new Set(); let n = 0, kinds = new Set();
  for (let t = 1; t <= R.DEMO_STEPS; t++) for (const e of R.events(R.demoPayload(t - 1), R.demoPayload(t), fired)) { n++; kinds.add(e.kind); }
  assert.ok(n >= 8, `the demo day makes only ${n} events`); assert.ok(kinds.has('cross') && kinds.has('line') && kinds.has('reaction'), [...kinds].join());
  assert.equal(fired.size, n, 'every event key is unique across the day');
});

if (problems.length) { console.error(problems.map(p => `FAIL ${p}`).join('\n')); process.exit(1); }
console.log('marketRadioCore: ok');
