// node --test js/jarvis/publishedCheck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPage, checkReaders, missingIssue, toTell, readerParts } from './publishedCheck.js';

const held = { series: { vix: { points: [['2026-12-22', 17.35], ['2026-12-23', 15.68], ['2026-12-24', 14]] } } };
const issue = (lastDate, last, more = {}) => ({ id: '2026-12-24-morning', date: '2026-12-24', editor: { headline: 'A quiet day', chapters: { pos: { title: 'Calm', text: 'Quiet.' } } },
  sections: [{ id: 'pos', items: [{ id: 'a', text: 'Old words of 2026-12-22.', figure: { label: 'closes of 23 December' } }] }], charts: { series: { vix: { name: 'VIX', last, lastDate } } }, ...more });

test('the 24 December fault: a chart a day behind its caption is found, and an up-to-date one passes', () => {
  const bad = checkPage(issue('2026-12-22', 17.35), { held }); assert.deepEqual(bad.map(x => x.id), ['chart:vix']); assert.match(bad[0].text, /17\.35 .*15\.68/);
  assert.deepEqual(checkPage(issue('2026-12-23', 15.68), { held }), []);
  assert.deepEqual(checkPage(issue('2026-12-23', 15.68), {}), [], 'no core reading: nothing is claimed');
});
test('the reader sees the Editor\'s chapter, not the plain text under it; a plain issue and a raw date are faults', () => {
  assert.ok(!readerParts(issue('2026-12-23', 15.68)).some(p => /Old words/.test(p[1])));
  const plain = checkPage(issue('2026-12-23', 15.68, { editor: null }), { held }).map(x => x.id); assert.deepEqual(plain, ['plain', 'date:scene pos']);
});
test('a route behind the core, or with another figure for the same day, is found; one ahead or within rounding is not', () => {
  const core = { vix: { date: '2026-12-23', value: 15.68 } }, f = v => checkReaders(core, { '/api/x': { vix: v, other: { date: '2020-01-01', value: 1 } } }).map(x => x.id);
  assert.deepEqual(f({ date: '2026-12-22', value: 17.35 }), ['behind:/api/x:vix']); assert.deepEqual(f({ date: '2026-12-23', value: 17.35 }), ['differs:/api/x:vix']);
  assert.deepEqual(f({ date: '2026-12-23', value: 15.67 }), []); assert.deepEqual(f({ date: '2026-12-24', value: 14 }), []); assert.deepEqual(f(null), []);
});
test('a missing issue: late on a weekday only', () => {
  const at = (h, m, dow = 4) => missingIssue(['2026-12-23-evening'], { date: '2026-12-24', min: h * 60 + m, dow })?.id ?? null;
  assert.equal(at(8, 30), null); assert.equal(at(9, 0), 'missing:2026-12-24-morning'); assert.equal(at(21, 30), null); assert.equal(at(22, 20), 'missing:2026-12-24-evening'); assert.equal(at(9, 0, 6), null);
});
test('a page fault is told at once and once; a route only when it has been behind for hours', () => {
  const page = [{ id: 'chart:vix', text: 't' }], readers = [{ id: 'behind:/api/x:vix', text: 'r' }], H = 3600e3, at = (now, prev, r = readers) => toTell({ page, readers: r, day: 'd1', scope: 'p1', now }, prev);
  const a = at(0); assert.deepEqual(a.due.map(x => x.id), ['p1:chart:vix']); const b = at(2 * H, a.next); assert.deepEqual(b.due, []);
  const c = at(8 * H, b.next); assert.deepEqual(c.due.map(x => x.id), ['behind:/api/x:vix']); assert.deepEqual(at(9 * H, c.next).due, []);
  assert.deepEqual(at(8 * H, at(4 * H, b.next, []).next).due, [], 'it caught up in between: the clock starts again');
});
