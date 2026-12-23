// node js/core/rangeLine.test.mjs: the range line switch. OFF cannot change a byte; ON moves every reader that follows it, pins the rest, never restates a day.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as RL from './rangeLine.js';
import * as VF from './volForecast.js';
import * as RU from './rangeUsed.js';
import { rangeFacts, rangeLine, factLines, coreFacts } from '../jarvis/helixConsistency.js';
import { mapAndPlan, decide } from './dayCard.js';
import { buildVolClock } from '../volClockCore.js';
import { setupRow } from '../dailyReadCore.js';
import { serviceEnabled } from '../serviceFlags.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const NOW = Date.parse('2026-12-23T03:00:00Z'), FREEZE = Date.parse('2026-12-23T06:00:00Z');
const lad = (a, k = 1.5, m = 2) => ({ p50: a, p75: +(a * k).toFixed(2), p90: +(a * m).toFixed(2) });
const inst = (hl, old) => ({ vol_annual: 20, vol_pct: 50, hl_median: old, hl_75: old * 1.4, oc_median: old / 2, oc_75: old * 0.8, oh_median: old / 2, oh_75: old * 0.8, ol_median: old / 2, ol_75: old * 0.8, hl_5d: old * 2,
  ladder: { sigma_daily_pct: 1, sigma_used_pct: 1, event_tag: 'none', event_mult: 1, hl: lad(hl), oh: lad(hl / 2), ol: lad(hl / 2), oc: lad(hl / 2) }, ladder_flat: RL.flatOf({ hl: lad(hl), oh: lad(hl / 2), ol: lad(hl / 2), oc: lad(hl / 2) }) });
const fc = { ok: true, session_date: '2026-12-23', session_label: 'Wed', computed_at: '2026-12-22T22:15:00Z', instruments: { NQ: inst(2.79, 2.96), WTI: inst(3.07, 3.86) } };
const chosen = { form: 'persist+iv', sigma_used_pct: 1.2, hl: lad(1.96), oh: lad(0.88), ol: lad(0.8), oc: lad(0.9) };
const built = { instruments: { NQ: { ladder: chosen } }, adjusted: [{ name: 'NQ' }], skipped: [{ name: 'WTI', reason: 'no persistence params (plain ladder)' }] };
const J = JSON.stringify, before = J(fc);

// ── the flag is off by default
assert.equal(serviceEnabled(RL.FLAG, {}), false); assert.equal(serviceEnabled(RL.FLAG, { SVC_CHOSEN_RANGE_LINE: '1' }), true);

// ── OFF: the very same objects, and no output gains a key
assert.equal(RL.viewForecast(fc), fc); assert.equal(RL.viewForecast(fc, { ladder: true }), fc); assert.equal(RL.viewInstrument(fc.instruments.NQ), fc.instruments.NQ);
assert.equal(RL.lineTag(fc.instruments.NQ), null); assert.equal(RL.tagWords(null), ''); assert.equal(RL.stampedLadders(fc), null);
assert.equal(RL.stampAction({ on: false, forecast: fc, prev: null, now: NOW, freezeMs: FREEZE }), 'none');
const live = { NQ: { open: 100, hi: 101.2, lo: 100, at: NOW }, WTI: { open: 100, hi: 101.2, lo: 100, at: NOW } };
const vfOff = VF.coreStore(fc, NOW), ruOff = RU.coreStore({ date: '2026-12-23', live, latest: fc }, NOW);
for (const o of [vfOff, ruOff, coreFacts({ vf: vfOff })]) assert.ok(!/range_line|"line":\{|chosen/.test(J(o)), 'nothing about a line is said while the switch is off');
assert.equal(vfOff.data.instruments.NQ.hl_p50, 2.79); assert.equal(ruOff.data.markets.NQ.medianPct, 2.79); assert.equal(RU.usedText(ruOff.data.markets.NQ), 'range used 43% of the forecast median day (high-low), forecast of 23 Dec');
assert.equal(ruOff.data.definition, RU.DEFINITION);

// ── ON: the forecast is stamped, its own fields untouched
const on = RL.stampForecast(fc, built, { now: NOW });
assert.equal(J(fc), before, 'the input is not changed');
for (const k of ['NQ', 'WTI']) { const { range_line, ...rest } = on.instruments[k]; assert.equal(J(rest), J(fc.instruments[k]), `${k}: every existing field as it was`); }
assert.equal(on.range_line.chosen, 1); assert.equal(on.range_line.export, 1); assert.equal(on.instruments.WTI.range_line.why, RL.NOT_COVERED);
const vf = VF.coreStore(on, NOW), ru = RU.coreStore({ date: '2026-12-23', live, latest: on }, NOW), site = RL.viewForecast(on, { ladder: true });
// one figure wherever it is read
assert.deepEqual([vf.data.instruments.NQ.hl_p50, ru.data.markets.NQ.medianPct, rangeFacts(vf).rows.NQ.p50, site.instruments.NQ.hl_median, site.instruments.NQ.ladder_flat.hl_p50, site.instruments.NQ.ladder.hl.p50, RL.dayLinesOf(vf.data.instruments.NQ).hl50], Array(7).fill(1.96));
assert.deepEqual([vf.data.instruments.WTI.hl_p50, ru.data.markets.WTI.medianPct, rangeFacts(vf).rows.WTI.p50, site.instruments.WTI.hl_median, RL.dayLinesOf(vf.data.instruments.WTI).hl50], Array(5).fill(3.07), 'not covered: the export ladder, one figure too');
assert.equal(vf.data.instruments.NQ.hl_median, 2.96, 'the forecaster\'s older band stays in the core as it was'); assert.equal(vf.data.instruments.NQ.ladder.sigma_daily_pct, 1, 'swing stops read this sigma: pinned');
assert.equal(vf.quality.status, vfOff.quality.status); assert.equal(ru.quality.status, 'pass'); assert.match(ru.data.definition, /chosen line/);
// the words say which line and its forecast date
assert.match(RU.usedText(ru.data.markets.NQ), /range used 61% .*forecast of 23 Dec \(on the chosen line: persistence and implied vol\)$/);
assert.match(RU.usedText(ru.data.markets.WTI), /\(on the older export line: the chosen line does not cover this market\)$/);
assert.match(RU.usedText(ru.data.markets.NQ, { date: false }), /\(chosen line\)$/);
assert.match(rangeLine(rangeFacts(vf)), /23 December, chosen line\).*NQ 1\.96 percent.*\(WTI: older export line\.\)/); assert.ok(factLines(coreFacts({ vf })).length);
// the vol clock draws the chosen marks for that session only, and its Daily Read tag and record do not move
const dr = d => ({ days: { [d]: { setup: { rows: [setupRow('NQ', on.instruments.NQ, { iv: 25 })] } } } });
assert.equal(buildVolClock({ dailyRead: dr('2026-12-23'), vf, now: NOW }).tiles[0].lines.p50, 1.96); assert.equal(buildVolClock({ dailyRead: dr('2026-12-22'), vf, now: NOW }).tiles[0].lines.p50, 2.79);
// ── PINNED consumers read the same thing on or off
assert.equal(J(setupRow('NQ', on.instruments.NQ, { iv: 25 })), J(setupRow('NQ', fc.instruments.NQ, { iv: 25 })));
const range = (line, h1) => ({ h1, oh: 1.4, oh75: 2.2, ol: 1.4, ol75: 2.2, hl75: 4, ...(line ? { line } : {}) }), x = r => ({ asset: 'NAS100', cls: 'INDEX', lastClose: 100, range: r, horizons: { h1: {}, h5: {}, h20: {} } });
const dec = { ...decide(x(range(null, 2.96))), bias: 'LONG' }, off1 = mapAndPlan(x(range(null, 2.96)), dec), on1 = mapAndPlan(x(range({ id: 'chosen', words: 'w', oh: 0.88, oh75: 1.3, ol: 0.8, ol75: 1.2 }, 1.96)), dec);
assert.deepEqual(on1.plan, off1.plan, 'the graded plan stays on the export line'); assert.deepEqual([on1.map.graded.high, on1.map.graded.low], [off1.map.high, off1.map.low], 'and so does the map check'); assert.equal(on1.map.high, 100.88);

// ── history is not restated, and the switch is reversible
const act = o => RL.stampAction({ forecast: fc, freezeMs: FREEZE, now: NOW, on: true, prev: null, ...o });
assert.equal(act({}), 'stamp'); assert.equal(act({ now: FREEZE }), 'none', 'turned on during the day: today keeps its line'); assert.equal(act({ now: FREEZE + 1, prev: on }), 'carry', 'rebuilt during the day: the same line');
assert.equal(act({ on: false, now: FREEZE + 1, prev: on }), 'carry', 'turned off during the day: today keeps its line'); assert.equal(act({ on: false }), 'none', 'turned off: the next forecast is unstamped');
assert.equal(act({ prev: { ...on, session_date: '2026-12-22' }, now: FREEZE + 1 }), 'none', 'yesterday\'s stamp never moves onto today');
assert.equal(J(RL.carryStamp(fc, on).instruments.NQ.range_line), J(on.instruments.NQ.range_line));
const stored = RU.coreStore({ date: '2026-12-22', live, latest: fc, dated: { ...on, session_date: '2026-12-22' } }, NOW); assert.equal(stored.data.markets.NQ.medianPct, 1.96, 'a stored day is read on the line it was made with whatever the switch says now');
assert.equal(RL.stampForecast(fc, { instruments: {}, adjusted: [], skipped: [] }), fc, 'nothing built: not stamped, the next try may succeed');
assert.equal(RL.stampForecast({ ...fc, instruments: { NQ: { ...fc.instruments.NQ, stale: true }, WTI: fc.instruments.WTI } }, built, { now: NOW }).range_line, undefined, 'a carried-over market is not given a new line');

// a remake that has lost its implied vol keeps the earlier line; another session's never does
const noIv = { ...built, instruments: { NQ: { ladder: { ...chosen, form: 'persist', hl: lad(2.43) } } } };
assert.equal(RL.stampForecast(fc, noIv, { now: NOW, prev: on }).instruments.NQ.range_line.ladder.hl.p50, 1.96); assert.equal(RL.stampForecast(fc, noIv, { now: NOW }).instruments.NQ.range_line.ladder.hl.p50, 2.43);
assert.equal(RL.stampForecast(fc, noIv, { now: NOW, prev: { ...on, session_date: '2026-12-22' } }).instruments.NQ.range_line.ladder.hl.p50, 2.43);
assert.match(RL.lineTag(RL.stampForecast(fc, noIv, { now: NOW }).instruments.NQ).words, /no implied vol/);

// ── every file that reads the export ladder says whether it follows the switch or is pinned
const lists = new Set([...Object.keys(RL.FOLLOWS), ...Object.keys(RL.PINNED), 'js/core/rangeLine.js', 'js/core/registry.js', 'js/deskEvidence.js']), missing = [];
const files = [...fs.readdirSync(root).filter(f => /\.html$|^server\.js$|^_worker\.js$/.test(f)), ...(function walk(d) { return fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.js$/.test(e.name) ? [`${d}/${e.name}`] : [])); })('js')];
for (const f of files) if (!lists.has(f) && fs.readFileSync(path.join(root, f), 'utf8').includes('ladder_flat')) missing.push(f);
assert.deepEqual(missing, [], 'these read ladder_flat: add each to FOLLOWS (through viewInstrument) or PINNED in js/core/rangeLine.js, with the reason');
for (const f of [...Object.keys(RL.FOLLOWS), ...Object.keys(RL.PINNED)]) assert.ok(fs.existsSync(path.join(root, f)), f);
console.log('core range line switch: ok');
