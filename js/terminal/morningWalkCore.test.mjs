import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, STEP_IDS, EVIDENCE_IDS, gradedSteps, evidenceMap, sanitizeLines, withLines, lastBefore, londonDay, LINES_KEEP, LINE_MAX } from './morningWalkCore.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { SURFACES } from './tabRegistry.js';
import { GROUPS, tabOf } from './tabGroupsCore.js';
import { OV_SUBS } from './overviewSubtabs.js';
import { groupKeyIndex } from './tabGroups.js';

test('every step is complete, points at a registered surface in a real tab, and its Overview section holds that panel', () => {
  assert.equal(new Set(STEP_IDS).size, STEPS.length);
  const ids = new Set(SURFACES.map(s => s.id)), tabs = new Set(GROUPS.flatMap(g => g.tabs).map(tabOf));   // a nav page may be a VIEW of a tab ("macro@rates", 2026-12-27): the step names the tab
  for (const s of STEPS) {
    for (const k of ['q', 'why', 'look', 'limit']) assert.ok(typeof s[k] === 'string' && s[k].length > 12, `${s.id}.${k}`);
    assert.ok(ids.has(s.go.surface), `${s.id}: ${s.go.surface} is not registered`);
    assert.ok(tabs.has(s.go.tab) && ids.has(`tab.${s.go.tab}`), `${s.id}: tab ${s.go.tab}`);
    if (s.go.ov) assert.ok(OV_SUBS.find(x => x.id === s.go.ov)?.blocks.includes(s.go.surface), `${s.id}: ${s.go.surface} is not in the Overview section "${s.go.ov}"`);
    if (s.go.macro) assert.equal(s.go.macro, s.go.surface);
    if (s.go.alt) { assert.ok(ids.has(s.go.alt.surface) && tabs.has(s.go.alt.tab), `${s.id}: alt ${s.go.alt.surface}`); assert.equal(s.go.alt.alt, undefined); }
  }
  assert.ok(ids.has('widget.morningwalk'));
});
test('no step is a call: nothing in its words reads as a trade instruction', () => {
  for (const s of STEPS) assert.doesNotMatch(`${s.q} ${s.why} ${s.look} ${s.limit}`, /\b(buy|sell|go long|go short|enter|stop loss|take profit|target)\b/i, s.id);
});
test('every Evidence Book id a step cites exists in the book, and the grade is the book\'s own verdict', () => {
  const book = Object.fromEntries(DESK_EVIDENCE.map(e => [e.id, e]));
  for (const id of EVIDENCE_IDS) assert.ok(book[id], `the Evidence Book has no entry "${id}"`);
  const steps = gradedSteps(evidenceMap(DESK_EVIDENCE));
  assert.equal(steps.length, STEPS.length);
  for (const s of steps) {
    assert.equal(s.of, STEPS.length + 1);
    assert.deepEqual(s.grade.entries.map(e => e.id).sort(), [...s.evidence].sort(), s.id);
    for (const e of s.grade.entries) assert.equal(e.verdict, book[e.id].verdict);
    if (!s.evidence.length) assert.equal(s.grade.kind, 'reading');
  }
  // a step that leans on a result tested and found nothing must say so in its own limit line, not only in the chip
  for (const s of steps) if (s.grade.entries.some(e => e.verdict === 'null')) assert.match(s.limit, /nothing found/i, s.id);
});
test('with no Evidence Book every step is a reading, never a guess', () => {
  for (const s of gradedSteps()) assert.equal(s.grade.kind, 'reading');
  assert.deepEqual(evidenceMap(null), {});
});
test('the three lines: cleaned, kept by day, capped, and the last day before today is found', () => {
  let st = withLines({}, '2026-12-18', ['  dollar   firmer ', '', 'x'.repeat(999)]);
  assert.deepEqual(st['2026-12-18'][0], 'dollar firmer'); assert.equal(st['2026-12-18'][2].length, LINE_MAX);
  st = withLines(st, '2026-12-21', ['a', 'b', 'c']);
  assert.deepEqual(lastBefore(st, '2026-12-21'), { day: '2026-12-18', lines: st['2026-12-18'] });
  assert.equal(lastBefore(st, '2026-12-18'), null);
  assert.equal(withLines(st, '2026-12-21', ['', ' ', ''])['2026-12-21'], undefined, 'three empty lines remove the day');
  assert.deepEqual(withLines(st, 'not-a-date', ['a']), sanitizeLines(st));
  assert.deepEqual(sanitizeLines('junk'), {}); assert.deepEqual(sanitizeLines({ '2026-12-01': 'no', bad: ['a'], '2026-12-02': ['', '', ''] }), {});
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, k) => [`2026-${String(1 + Math.floor(k / 28)).padStart(2, '0')}-${String(1 + (k % 28)).padStart(2, '0')}`, ['x', '', '']]));
  const kept = Object.keys(sanitizeLines(many)); assert.equal(kept.length, LINES_KEEP); assert.ok(kept.includes('2026-03-24'), 'the newest days are the ones kept');
  assert.equal(londonDay(Date.UTC(2026, 11, 20, 23, 30)), '2026-12-20'); assert.equal(londonDay(Date.UTC(2026, 6, 1, 23, 30)), '2026-07-02');
});
test('number keys: a plain digit asks for a nav button; typing, modifiers and open windows do not', () => {
  const doc = sel => ({ querySelector: s => (s === sel ? { hidden: false } : null) }), none = { querySelector: () => null };
  const ev = (key, o = {}) => ({ key, target: { tagName: 'BODY' }, ...o });
  assert.equal(groupKeyIndex(ev('1'), none), 0); assert.equal(groupKeyIndex(ev('9'), none), 8); assert.equal(groupKeyIndex(ev('0'), none), 9);
  assert.equal(groupKeyIndex(ev('a'), none), null); assert.equal(groupKeyIndex(ev('1', { ctrlKey: true }), none), null); assert.equal(groupKeyIndex(ev('1', { shiftKey: true }), none), null);
  for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(groupKeyIndex(ev('2', { target: { tagName: tag } }), none), null);
  assert.equal(groupKeyIndex(ev('2', { target: { tagName: 'DIV', isContentEditable: true } }), none), null);
  for (const sel of ['#jarvis', '#cmdk-back', '#modal']) assert.equal(groupKeyIndex(ev('3'), doc(sel)), null, sel);
  assert.equal(groupKeyIndex(ev('3'), { querySelector: () => ({ hidden: true }) }), 2, 'a hidden window does not own the keyboard');
});
