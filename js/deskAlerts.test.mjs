// Tests for js/deskAlerts.js.   node js/deskAlerts.test.mjs
import assert from 'node:assert/strict';
import { readStates, updateCarryHist, evaluate, alertMessage, alertMessages, appendLog, ALERT_DEFAULTS } from './deskAlerts.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const H = 3600e3, T0 = Date.parse('2026-11-04T10:00:00Z');
const stress = overall => ({ overall, score: 1, tiles: [{ label: 'Credit', level: overall === 'calm' ? 'ok' : 'watch' }] });

t('board payloads become keyed states', () => {
  const s = readStates({
    stress: stress('watch'),
    skew: { rows: [{ id: 'JPY', pair: 'USD/JPY', rr: 1.2, rrPct: 97, history: 40, slope: 1.4, event: 'near-term vol bid' }, { id: 'EUR', rr: 0.1, rrPct: 3, history: 12, slope: 0.2, event: null }] },
    fair: { rows: [{ area: 'CH', ccy: 'CHF', name: 'Switzerland', devPct: 11.2, period: '2026-09' }, { area: 'JP', ccy: 'JPY', devPct: -9.9, period: '2026-09' }] },
    cli: { rows: [{ area: 'USA', ccy: 'USD', phase: 'slowdown', cli: 100.2, chg3m: -0.3, period: '2026-09' }] },
    drift: { banks: { Fed: { bank: 'Fed', drift: 0.3, big: true, label: 'much more hawkish', speeches: 2, statement: { score: 0.1, date: '2026-10-29' } }, ECB: { bank: 'ECB', drift: null } } },
  });
  assert.equal(s['stress:overall'].state, 'watch');
  assert.equal(s['skew:JPY'].state, 'high'); assert.equal(s['skew:EUR'], undefined, 'under 20 days of history: no read');
  assert.equal(s['skewslope:JPY'].state, 'event'); assert.equal(s['skewslope:EUR'].state, 'normal');
  assert.equal(s['fair:CH'].state, 'over'); assert.equal(s['fair:JP'].state, 'inside');
  assert.equal(s['cli:USA'].state, 'slowdown');
  assert.equal(s['drift:Fed'].state, 'hawkish'); assert.equal(s['drift:ECB'].state, 'inline'); assert.equal(s['drift:ECB'].alert, false);   // no speech since the statement clears an older state (2026-12-28)
});
t('carry collapse: a top pair whose ratio halves in five days', () => {
  let h = {};
  const day = i => `2026-10-${String(20 + i).padStart(2, '0')}`;
  for (let i = 0; i < 6; i++) h = updateCarryHist(h, { rows: [{ pair: 'AUDJPY', ratio: i === 0 ? 0.8 : 0.7 }, { pair: 'EURUSD', ratio: -0.05 }] }, day(i));
  h = updateCarryHist(h, { rows: [{ pair: 'AUDJPY', ratio: 0.5 }, { pair: 'EURUSD', ratio: -0.05 }] }, day(5));   // same day overwritten
  assert.equal(h.AUDJPY.length, 6); assert.equal(h.AUDJPY.at(-1).ratio, 0.5);
  const carry = { rows: [{ pair: 'AUDJPY', ratio: 0.35, carry: 3.5, vol: 10 }, { pair: 'EURUSD', ratio: -0.01 }] };
  const s = readStates({ carry }, h);
  assert.equal(s['carry:AUDJPY'].state, 'collapsed', '0.8 five days ago -> 0.35 now');
  assert.equal(s['carry:EURUSD'], undefined, 'too small to start with');
  assert.equal(readStates({ carry: { rows: [{ pair: 'AUDJPY', ratio: 0.6 }] } }, h)['carry:AUDJPY'].state, 'ok');
});
t('first sight is silent; a change into an alerting state is sent once; back to normal is logged, not sent', () => {
  let r = evaluate({}, { 'skew:JPY': { state: 'normal', alert: false } }, T0);
  assert.equal(r.events.length, 0); assert.equal(r.state.keys['skew:JPY'].state, 'normal');
  r = evaluate(r.state, { 'skew:JPY': { state: 'high', alert: true, text: 'x' } }, T0 + H);
  assert.equal(r.events.length, 1); assert.equal(r.events[0].send, true); assert.equal(r.events[0].from, 'normal');
  const again = evaluate(r.state, { 'skew:JPY': { state: 'high', alert: true } }, T0 + 2 * H);
  assert.equal(again.events.length, 0, 'no change, no message (a restart reading the same state resends nothing)');
  r = evaluate(r.state, { 'skew:JPY': { state: 'normal', alert: false } }, T0 + 3 * H);
  assert.equal(r.events[0].send, false); assert.match(r.events[0].held, /back to normal/);
  r = evaluate(r.state, { 'skew:JPY': { state: 'high', alert: true } }, T0 + 4 * H);
  assert.equal(r.events[0].send, false, 'within the 6 h gap of the last send'); assert.match(r.events[0].held, /min gap/);
  r = evaluate(r.state, { 'skew:JPY': { state: 'normal', alert: false } }, T0 + 5 * H);
  r = evaluate(r.state, { 'skew:JPY': { state: 'high', alert: true } }, T0 + 8 * H);
  assert.equal(r.events[0].send, true);
});
t('world stress is sent on every colour change, either way', () => {
  let r = evaluate({}, { 'stress:overall': { state: 'calm', alert: true } }, T0);
  r = evaluate(r.state, { 'stress:overall': { state: 'watch', alert: true } }, T0 + H); assert.equal(r.events[0].send, true);
  r = evaluate(r.state, { 'stress:overall': { state: 'calm', alert: true } }, T0 + 8 * H); assert.equal(r.events[0].send, true);
});
t('rate limit: at most maxPerHour in an hour; the rest go out later if they still stand', () => {
  const base = {}, flip = {};
  for (let i = 0; i < 9; i++) { base[`cli:A${i}`] = { state: 'expansion', alert: true }; flip[`cli:A${i}`] = { state: 'slowdown', alert: true }; }
  let r = evaluate({}, base, T0);
  r = evaluate(r.state, flip, T0 + 60e3);
  assert.equal(r.events.filter(e => e.send).length, ALERT_DEFAULTS.maxPerHour);
  assert.equal(r.events.filter(e => /rate limit/.test(e.held ?? '')).length, 9 - ALERT_DEFAULTS.maxPerHour);
  const later = evaluate(r.state, flip, T0 + 2 * H);
  assert.equal(later.events.length, 3, 'the held ones go out once the hour has passed'); assert.ok(later.events.every(e => e.send && e.late && e.from === 'expansion' && e.to === 'slowdown'));
  assert.equal(evaluate(later.state, flip, T0 + 9 * H).events.length, 0, 'and only once');
  assert.equal(evaluate(r.state, base, T0 + 2 * H).events.filter(e => e.late).length, 0, 'one that has gone back is not sent late');
});
t('world stress, the real case: "watch" sent, then "stress" inside the gap goes at once; "calm" inside the gap waits and is sent when the gap ends', () => {
  const at = (r, o, h) => evaluate(r.state, readStates({ stress: stress(o) }), T0 + h * H);
  let r = at({ state: {} }, 'calm', 0); r = at(r, 'watch', 1); assert.equal(r.events[0].send, true);
  r = at(r, 'stress', 2.6); assert.equal(r.events[0].send, true, 'worse: at once'); assert.equal(r.events[0].from, 'watch');
  r = at(r, 'calm', 3); assert.equal(r.events[0].send, false); assert.match(r.events[0].held, /goes out then if it still stands/);
  r = at(r, 'calm', 5); assert.equal(r.events.length, 0, 'waiting is not logged again');
  const ends = at(r, 'calm', 8.7); assert.equal(ends.events.length, 1); assert.equal(ends.events[0].send, true); assert.match(alertMessage(ends.events[0]), /World stress has eased to <b>calm<\/b>[^]*was stress, now calm/);
  assert.equal(at(ends, 'calm', 20).events.length, 0);
  const back = at(at(r, 'stress', 6), 'stress', 12); assert.equal(back.events.length, 0, 'back to what was last sent: nothing is owed');
});
t('a full hour never stops the state: stress held by the cap goes out later, and the worst goes first', () => {
  const states = { 'stress:overall': { state: 'calm', alert: true } }, hot = {}; for (let i = 0; i < 8; i++) { states[`fair:A${i}`] = { state: 'inside', alert: false }; hot[`fair:A${i}`] = { state: 'over', alert: true }; }
  const r = evaluate(evaluate({}, states, T0).state, { ...hot, 'stress:overall': { state: 'stress', alert: true } }, T0 + H);
  assert.equal(r.events.find(e => e.key === 'stress:overall').send, true); assert.equal(r.events.filter(e => e.send).length, ALERT_DEFAULTS.maxPerHour);
});
t('chain links that diverge in one check are one message and one place in the cap', () => {
  const link = (id, z) => [id, { ok: true, z, zWin: 1, short: `${id} to VIX`, line: `${id} moved.` }], cs = z => readStates({ chainstats: { links: Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(i => link(i, z))) } });
  const r = evaluate(evaluate({}, cs(0), T0).state, cs(3), T0 + H), m = alertMessages(r.events);
  assert.equal(r.events.filter(e => e.send).length, 8); assert.equal(r.state.sentTimes.length, 1); assert.equal(m.length, 1); assert.match(m[0], /8 chain links moved out of line in the same check/); assert.match(m[0], /and 2 more/);
  assert.equal(alertMessages([{ key: 'fair:CH', send: true, from: 'inside', to: 'over', text: 'x' }, { key: 'fair:JP', send: false, text: 'y' }]).length, 1);
});
t('a recovery reads as a recovery', () => {
  const s = readStates({ skew: { rows: [{ id: 'ES', pair: 'S&P 500', rr: -4.98, rrPct: 86, history: 40, slope: 0.2, event: null, lean: 'paying for downside' }] }, fair: { rows: [{ area: 'CH', name: 'Switzerland', ccy: 'CHF', devPct: 9, period: '2026-11' }] },
    drift: { banks: { Fed: { bank: 'Fed', drift: 0.1, big: false, label: 'in line', speeches: 2 } } }, chainstats: { links: { x: { ok: true, z: -1.76, zWin: 5, short: 'EM credit' } } }, health: { rows: [{ id: 'cpi', kind: 'feed', state: 'fresh', label: 'CPI', last: '2026-12-23' }] },
    core: { datasets: { 'laptop-jobs': { status: 'pass', issues: [] } } }, jobs: { data: { jobs: [{ name: 'Helix Podcast Preview', status: 'pass' }] } } });
  const txt = Object.values(s).map(x => x.text); assert.ok(Object.values(s).every(x => x.alert === false)); assert.equal(txt.length, 8);
  for (const x of txt) assert.doesNotMatch(x, /did not run|diverging|stopped|event is priced|withholds (\d|a )|unusually|than its last statement/, x);
  assert.match(s['job:Helix Podcast Preview'].text, /ran properly again/); assert.match(s['core:laptop-jobs'].text, /no longer withholds/);
});
t('a board that fails to load leaves its stored state alone', () => {
  let r = evaluate({}, { 'fair:CH': { state: 'inside', alert: false } }, T0);
  r = evaluate(r.state, {}, T0 + H);
  assert.equal(r.state.keys['fair:CH'].state, 'inside');
});
t('chain divergence watcher: |z| >= 2.5 alerts once, first sight is silent, links with no stats are skipped', () => {
  const cs = z => ({ links: { 'real-gold': { ok: true, z, zWin: 20, short: 'real yields → gold', line: 'US real yields up 25bp in 20 days, but gold rose 1.2%: 2.9σ away from the usual link.', corr: { 60: { now: -0.2 } } }, 'oil-bei': { ok: false } } });
  let st = readStates({ chainstats: cs(1.1) });
  assert.deepEqual(Object.keys(st), ['chainz:real-gold']); assert.equal(st['chainz:real-gold'].state, 'normal');
  let r = evaluate({}, st, T0); assert.equal(r.events.length, 0);
  st = readStates({ chainstats: cs(2.9) }); assert.equal(st['chainz:real-gold'].state, 'above'); assert.equal(st['chainz:real-gold'].alert, true);
  r = evaluate(r.state, st, T0 + H); assert.equal(r.events.length, 1); assert.equal(r.events[0].send, true);
  assert.match(alertMessage(r.events[0]), /⛓ <b>Desk alert<\/b> · Chain link <b>real yields → gold<\/b> diverging: US real yields up 25bp/); assert.match(alertMessage(r.events[0]), /not a signal/);
  assert.equal(readStates({ chainstats: cs(-2.6) })['chainz:real-gold'].state, 'below');
  assert.equal(evaluate(r.state, readStates({ chainstats: cs(3.4) }), T0 + 2 * H).events.length, 0, 'still diverged: no new message');
});
t('message and log', () => {
  const ev = { key: 'fair:CH', from: 'inside', to: 'over', text: 'Switzerland is dear' };
  assert.match(alertMessage(ev), /⚖️ <b>Desk alert<\/b> · Switzerland is dear\./); assert.match(alertMessage(ev), /not a signal/);
  assert.deepEqual(appendLog([{ key: 'old' }], [{ key: 'a' }, { key: 'b' }]).map(e => e.key), ['b', 'a', 'old']);
});
console.log(`deskAlerts: ${n} tests passed`);

// a data feed that STOPS is sent once; one already stopped at first sight, and one that comes back, are not (2026-11-28)
{
  const { readStates: rs, evaluate: ev } = await import('./deskAlerts.js');
  const h = rows => ({ health: { rows } });
  const row = (id, state) => ({ id, kind: 'feed', label: id.toUpperCase(), state, last: '2026-11-20', ageDays: 8, why: '8 sessions behind' });
  const t0 = Date.parse('2026-11-28T08:00:00Z');
  let r = ev({}, rs(h([row('cpi', 'fresh'), row('bot', 'stale'), row('odd', 'unknown')])), t0);
  if (Object.keys(r.state.keys).sort().join() !== 'feed:bot,feed:cpi' || r.events.length) throw new Error('first sight: baseline only, unknown left out');
  r = ev(r.state, rs(h([row('cpi', 'lagging'), row('bot', 'stale')])), t0 + 3600e3);
  if (r.events.length) throw new Error('lagging is still live');
  r = ev(r.state, rs(h([row('cpi', 'stale'), row('bot', 'stale')])), t0 + 7200e3);
  if (r.events.length !== 1 || !r.events[0].send || !/Data feed stopped: <b>CPI<\/b>/.test(r.events[0].text)) throw new Error('a feed that stops is sent once');
  r = ev(r.state, rs(h([row('cpi', 'fresh'), row('bot', 'stale')])), t0 + 3 * 3600e3);
  if (r.events.length !== 1 || r.events[0].send) throw new Error('a feed that comes back is logged, not sent');
  console.log('deskAlerts: data feed stops passed');
}

// CORE BRAIN quality (2026-12-04): a withheld core dataset is an alerting state; a warn is not
{
  const { readStates } = await import('./deskAlerts.js');
  const st = readStates({ core: { datasets: { oi: { status: 'fail', issues: [{ key: 'GOLD', status: 'fail', why: 'price not finite' }] }, curve: { status: 'warn', issues: [] } } } });
  if (st['core:oi']?.state !== 'withheld' || !st['core:oi'].alert || !/GOLD: price not finite/.test(st['core:oi'].text)) throw new Error('core withheld state');
  if (st['core:curve']?.alert !== false) throw new Error('a core warn is not an alert');
  console.log('  ok  core quality: withheld is an alert, warn is not');
}

// THE PROGRAMMES' LAPTOP JOBS (2026-12-24): each failed run is one message; a data job is left to the core's own quality alert
{
  const { readStates: rs, evaluate: ev } = await import('./deskAlerts.js'), { default: A } = await import('node:assert/strict');
  const j = (status, last) => rs({ jobs: { data: { jobs: [{ name: 'Helix Podcast Diary', status, prevSlot: last, result: 1, why: 'exit 1' }, { name: 'Download OI data', status: 'fail', prevSlot: last }] } } });
  const ok = j('pass', '2026-12-16T22:00:00Z'), f1 = j('warn', '2026-12-23T22:00:00Z'), f2 = j('warn', '2026-12-30T22:00:00Z'); A.deepEqual(Object.keys(ok), ['job:Helix Podcast Diary']);
  const a = ev({}, ok, 0), b = ev(a.state, f1, 7 * 864e5), c = ev(b.state, f1, 7 * 864e5 + 9e5), d = ev(c.state, f2, 14 * 864e5); A.deepEqual([a, b, c, d].map(x => x.events.filter(e => e.send).length), [0, 1, 0, 1]);
}

// a feed that is no longer graded (retired, hand-written) drops out of the states: its old "stopped" does not stand for ever (2026-12-28)
{
  const live = { state: 'live', alert: false }, stopped = { state: 'stopped', alert: true, text: 'x' };
  const a = evaluate({}, { 'feed:kv:old_bot': stopped, 'feed:oanda': live, 'skew:JPY': { state: 'normal', alert: false } }, 0);
  const b = evaluate(a.state, { 'feed:oanda': live, 'skew:JPY': { state: 'normal', alert: false } }, 3600e3);
  assert.deepEqual(Object.keys(b.state.keys).sort(), ['feed:oanda', 'skew:JPY']);
  const c = evaluate(a.state, { 'skew:JPY': { state: 'normal', alert: false } }, 3600e3);   // the health board did not answer: nothing is forgotten
  assert.ok(c.state.keys['feed:kv:old_bot'] && c.state.keys['feed:oanda']);
}

// a programme the laptop no longer lists (renamed or retired) drops out: its old "failed" does not stand for ever (2026-12-29)
{
  const failed = { state: 'failed (2026-12-23 22:00 UTC)', alert: true, text: 'x' }, ok = { state: 'ok', alert: false };
  const a = evaluate({}, { 'job:Helix Podcast Diary': failed, 'job:Jarvis Broadcast': ok }, 0);
  const b = evaluate(a.state, { 'job:Jarvis Broadcast': ok }, 3600e3);
  assert.deepEqual(Object.keys(b.state.keys), ['job:Jarvis Broadcast']);
  const c = evaluate(a.state, { 'skew:JPY': { state: 'normal', alert: false } }, 3600e3);   // the laptop did not report: nothing is forgotten
  assert.ok(c.state.keys['job:Helix Podcast Diary']);
}
