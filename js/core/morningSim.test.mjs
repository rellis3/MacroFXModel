// js/core/morningSim.test.mjs — the shot list for THE MORNING, LIVE.
// The thing worth guarding: a citation that is not a feed must never be shown as a missing feed, a feed must keep its
// monitor when the desk comes back to it, and nothing the page draws may be invented here.
import assert from 'node:assert/strict';
import { cleanCite, citationKind, panelRows, dwellOf, assignMonitors, clockAt, londonClock, noteOf, marksOf, shotList, gradeOf, GRADES, MONITORS, N_MONITORS, STAGING } from './morningSim.js';

// ── cleanCite: the evidence field is hand-written ─────────────────────────────
assert.equal(cleanCite('global-read'), 'global-read');
assert.equal(cleanCite('BAMLH0A3HYC)'), 'BAMLH0A3HYC');
assert.equal(cleanCite('(swaplines)'), 'swaplines');
assert.equal(cleanCite('  desk-watch   watch-breadth-all-down '), 'desk-watch watch-breadth-all-down');
assert.equal(cleanCite('byRegime),'), 'byRegime');
assert.equal(cleanCite(''), '');
assert.equal(cleanCite(null), '');

// ── citationKind: three different things arrive in one field ─────────────────
const FEEDS = ['global-read', 'desk-watch', 'credit-board', 'fiscal/events'];
const EV = ['surprise-size-pooled-fx', 'pre-release-ranging'];
const k = (c) => citationKind(c, { feedIds: FEEDS, evidenceIds: EV });

assert.equal(k('global-read').kind, 'feed');
assert.equal(k('global-read').id, 'global-read');
assert.equal(k('fiscal/events').kind, 'feed');
{ const r = k('desk-watch watch-breadth-all-down'); assert.equal(r.kind, 'feed'); assert.equal(r.id, 'desk-watch'); assert.equal(r.within, 'watch-breadth-all-down'); }
{ const r = k('surprise-size-pooled-fx'); assert.equal(r.kind, 'evidence'); assert.match(r.why, /Evidence Book/); }
{ const r = k('BAMLH0A3HYC)'); assert.equal(r.kind, 'series'); assert.equal(r.id, 'BAMLH0A3HYC'); }
{ const r = k('rrp'); assert.equal(r.kind, 'field'); }
{ const r = k('byRegime)'); assert.equal(r.kind, 'field'); assert.equal(r.id, 'byRegime'); }
assert.equal(k('').kind, 'unknown');
// a feed id wins over the field pattern even though it would match neither
assert.equal(k('credit-board').kind, 'feed');

// ── dwell is paid for by what is on the screen ───────────────────────────────
assert.equal(panelRows({ kind: 'bars', items: [1, 2, 3] }), 3);
assert.equal(panelRows({ kind: 'series', points: new Array(100).fill(0) }), 5);
assert.equal(panelRows({ kind: 'nothing' }), 0);
assert.equal(panelRows(null), 0);
{
  const small = dwellOf({ panels: [{ kind: 'kv', items: [1, 2] }], words: 10 });
  const big = dwellOf({ panels: [{ kind: 'bars', items: new Array(12).fill(0) }], words: 60 });
  assert.ok(big > small, 'a fuller screen is held longer');
  assert.ok(dwellOf({ panels: [], words: 0 }) >= 3, 'never a flash');
  assert.ok(dwellOf({ panels: [{ kind: 'rows', items: new Array(99).fill(0) }], words: 999 }) <= 11, 'never a stall');
}

// ── a feed keeps its monitor ─────────────────────────────────────────────────
{
  const placed = assignMonitors([
    { feedId: 'a' }, { feedId: 'b' }, { feedId: 'a' }, { feedId: 'c' },
  ], 6);
  assert.equal(placed[0].slot, 0);
  assert.equal(placed[1].slot, 1);
  assert.equal(placed[2].slot, 0, 'coming back to a feed lights the same screen');
  assert.equal(placed[2].fresh, false);
  assert.equal(placed[3].slot, 2);
}
{
  // seven feeds on six screens: the one not looked at longest is the one reused
  const placed = assignMonitors(['a', 'b', 'c', 'd', 'e', 'f', 'b', 'g'].map(feedId => ({ feedId })), 6);
  const g = placed[7];
  assert.equal(g.replaces, 'a', 'b was refreshed, so a is the stalest');
  assert.equal(g.slot, placed[0].slot, 'and g takes a\'s screen');
  assert.equal(placed[6].slot, placed[1].slot, 'b never moved');
}
assert.equal(assignMonitors([]).length, 0);
assert.equal(MONITORS.length, N_MONITORS);

// ── the clock is the run's own stamps ────────────────────────────────────────
{
  const w = { from: '2026-12-15T06:39:15.631Z', to: '2026-12-15T06:43:02.637Z' };
  const a = clockAt(0, 10, w), z = clockAt(9, 10, w);
  assert.equal(a.label, '06:39:15', 'winter: London is UTC');
  assert.equal(z.label, '06:43:02');
  assert.ok(Date.parse(z.iso) > Date.parse(a.iso));
  assert.equal(clockAt(0, 1, {}).label, null, 'no stamps, no clock');
}
// through BST the wall clock is an hour on from the stamp
assert.equal(londonClock(Date.parse('2026-07-15T06:39:00Z')), '07:39:00');
assert.equal(londonClock(NaN), null);

// ── the note is the analyst's own words, cut, never a summary ────────────────
{
  const long = 'risk axis score -0.62 (core risk state -1.25 on a -2..+2 scale, 3/4 inputs agreeing), USD axis +0.93, credit +0.49, vol +0.43, rates -0.06 — money is moving away from risk, with no single market standing out.';
  const n = noteOf({ found: long, marks: [{ value: -0.62, path: 'axes.risk.score' }], feedId: 'global-read' });
  assert.ok(long.startsWith(n.text.replace(/…$/, '')), 'the card is a prefix of what was written, not a rewrite');
  assert.ok(n.text.length <= 150);
  assert.equal(n.figure, '-0.62');
  assert.equal(n.where, 'axes.risk.score');
  assert.equal(n.from, 'global-read');
  assert.equal(noteOf({ found: 'short enough' }).text, 'short enough');
  assert.equal(noteOf({ found: '' }), null);
  assert.equal(noteOf({}), null);
}

// ── the highlight lands only where a figure was located ──────────────────────
{
  const panels = [
    { kind: 'bars', path: 'axes', items: [{ key: 'risk', value: -0.62, hot: true, path: 'axes.risk.score' }, { key: 'usd', value: 0.93, hot: false }] },
    { kind: 'rows', path: 'flags', items: [{ cells: [{ v: 'HY', hot: false }, { v: 25, hot: true }] }] },
    { kind: 'series', path: 'hist', hot: true, title: 'oas', points: [1, 2, 3, 4] },
    { kind: 'kv', path: 'top', items: [{ key: 'n', value: 3, hot: false }] },
  ];
  const m = marksOf(panels);
  assert.equal(m.length, 3, 'three hot things, not four panels');
  // a figure traced into two panels of the same tree is ONE highlight, not two
  assert.equal(marksOf([
    { kind: 'kv', path: 'a', items: [{ key: 'x', value: 57, hot: true, path: 'a.x' }] },
    { kind: 'kv', path: 'b', items: [{ key: 'x', value: 57, hot: true, path: 'a.x' }] },
  ]).length, 1);
  // a quote is a highlight too: the figure sits in the feed's own sentence
  const qm = marksOf([{ kind: 'quotes', items: [{ path: 'items[16].title', text: 'Canada November CPI 2.4% y/y vs 2.6% expected', token: '2.4' }] }]);
  assert.equal(qm.length, 1);
  assert.equal(qm[0].value, '2.4');
  assert.equal(qm[0].asText, true);
  assert.deepEqual(m[0], { panel: 0, kind: 'bars', row: 0, key: 'risk', value: -0.62, path: 'axes.risk.score' });
  assert.equal(m[1].col, 1);
  assert.equal(m[2].kind, 'series');
  assert.equal(marksOf([]).length, 0);
  assert.equal(marksOf(null).length, 0);
}

// ── the whole shot list ──────────────────────────────────────────────────────
{
  const beats = [
    { n: 1, of: 2, claim: 'Global-read labels it risk-off: risk axis score -0.62, USD axis +0.93.', impact: { RISK: -2 },
      caption: { looking: 'global-read', found: 'risk axis score -0.62, USD axis +0.93.' }, quoted: 2, located: 2, unlocated: [],
      feeds: [{ feed: 'global-read', resolved: 'global-read', missing: false, located: true, panelsOf: 1, showing: 'what was quoted, with its neighbours',
        panels: [{ kind: 'bars', path: 'axes', items: [{ key: 'risk', value: -0.62, hot: true, path: 'axes.risk.score' }, { key: 'usd', value: 0.93, hot: true, path: 'axes.usd.score' }] }] }] },
    { n: 2, of: 2, claim: 'Credit is the active flag, and a banked result says the breadth wipe-out matters.', impact: null,
      caption: { looking: 'desk-watch + surprise-size-pooled-fx', found: 'HY 3.8, +57bp over 20d.' }, quoted: 3, located: 2, unlocated: ['1.002'],
      feeds: [
        { feed: 'desk-watch', resolved: 'desk-watch', missing: false, located: true, panelsOf: 1, panels: [{ kind: 'kv', path: 'hy', items: [{ key: 'oas', value: 3.8, hot: true, path: 'hy.oas' }] }] },
        { feed: 'surprise-size-pooled-fx', resolved: null, missing: true, located: false, panelsOf: 0, panels: [] },
      ] },
  ];
  const out = shotList({
    act: 'world',
    analysts: [{ id: 'global_market', name: 'Global market', about: 'What is the world doing.', headline: 'Risk is being sold.', confidence: 'medium', gaps: ['oi-levels undated'], beats, quoted: 5, located: 4 }],
    run: { startedAt: '2026-12-15T06:39:15.631Z', finishedAt: '2026-12-15T06:43:02.637Z' },
    evidenceIds: ['surprise-size-pooled-fx'],
    evidence: { 'surprise-size-pooled-fx': { verdict: 'validated', use: 'Size only, never a direction.' } },
  });

  // one shot for the analyst, one per LIVE feed, one for the verdict. Beat 2 cites a feed and an Evidence Book
  // entry; the entry rides along on the feed's shot rather than taking a blank screen of its own.
  assert.equal(out.shots.length, 1 + 2 + 1);
  assert.deepEqual(out.shots.map(s => s.kind), ['analyst', 'read', 'read', 'verdict']);
  assert.equal(out.reads, 2);
  assert.equal(out.dark, 0);

  const live = out.shots.filter(s => s.kind === 'read' && s.state === 'ok');
  assert.equal(live.length, 2);
  assert.deepEqual(live.map(s => s.slot), [0, 1], 'two feeds, two screens');
  assert.ok(live.every(s => s.framing.target === 'monitor'));

  const aside = live[1].alsoCited;
  assert.equal(aside.length, 1, 'the banked result is carried beside the reading');
  assert.equal(aside[0].cited, 'surprise-size-pooled-fx');
  assert.equal(aside[0].kind, 'evidence');
  assert.match(aside[0].why, /Evidence Book/);
  assert.equal(live[0].alsoCited.length, 0);

  // a beat with NOTHING live still gets one card: resting entirely on banked results is worth seeing
  const only = shotList({ act: 'world', evidenceIds: ['pre-release-ranging'],
    analysts: [{ id: 'events_news', name: 'Events & news', beats: [{ n: 1, of: 1, claim: 'x', caption: { looking: 'pre-release-ranging', found: 'y' },
      feeds: [{ feed: 'pre-release-ranging', resolved: null, missing: true, panels: [] }] }] }] });
  const card = only.shots.filter(s => s.kind === 'read');
  assert.equal(card.length, 1);
  assert.equal(card[0].state, 'evidence');
  assert.equal(card[0].slot, null, 'and it takes no monitor');
  assert.equal(only.dark, 1);

  // the note wall gets one card per beat, off the lead feed, with the located figure
  const notes = out.shots.filter(s => s.note);
  assert.equal(notes.length, 2);
  assert.equal(notes[0].note.figure, '-0.62');
  assert.equal(notes[0].note.from, 'global-read');

  // each note is graded by what it leans on: a feed alone is a reading; a cited banked result carries its verdict and its use line
  assert.equal(notes[0].note.grade.kind, 'reading');
  assert.deepEqual(notes[0].note.grade.entries, []);
  assert.equal(notes[1].note.grade.kind, 'validated');
  assert.equal(notes[1].note.grade.word, GRADES.validated.word);
  assert.deepEqual(notes[1].note.grade.entries, [{ id: 'surprise-size-pooled-fx', verdict: 'validated', use: 'Size only, never a direction.' }]);
  assert.deepEqual(out.focus, { notes: 2, validated: 1, context: 0, underpowered: 0, null: 0, reading: 1 });
  assert.match(out.gradeNote, /not the note itself/);
  // with no verdict map (an older caller) every note is a reading, never a guess
  assert.equal(only.shots.find(s => s.note)?.note.grade.kind ?? 'reading', 'reading');

  // the clock runs across the act and the first shot is the run's own start
  assert.equal(out.shots[0].clock.label, '06:39:15');
  assert.equal(out.shots[out.shots.length - 1].clock.label, '06:43:02');

  // nothing is invented: every claim and every number on a shot came in on a beat
  for (const s of out.shots.filter(x => x.kind === 'read')) {
    if (s.claim) assert.ok(beats.some(b => b.claim === s.claim));
    for (const m of s.marks) assert.ok(JSON.stringify(beats).includes(JSON.stringify(m.value)));
  }
  assert.ok(out.runtime > 0);
  assert.equal(out.staging, STAGING);
  assert.match(out.staging, /The ROOM is not/);
}

// an empty act is an empty shot list, not a crash
{ const e = shotList({ act: 'world' }); assert.equal(e.shots.length, 0); assert.equal(e.runtime, 0); }

console.log('morning sim: ok (citations told apart — feed, Evidence Book entry, series, field; a feed keeps its monitor; the clock is the run\'s own stamps; nothing on a shot is invented)');

// ── the grade: the strongest thing cited leads, every cited result is listed, unknown ids are ignored ──
{
  const ev = { a: { verdict: 'null', use: 'x' }, b: { verdict: 'validated', use: 'y' }, c: { verdict: 'context' }, d: { verdict: 'made-up' } };
  const g = gradeOf(['a', 'b', 'c', 'd', 'zzz', 'b'], ev);
  assert.equal(g.kind, 'validated');
  assert.deepEqual(g.entries.map(e => e.id), ['b', 'c', 'a']);
  assert.equal(g.entries[1].use, null);
  assert.equal(gradeOf(['a'], ev).kind, 'null');
  assert.equal(gradeOf([], ev).kind, 'reading');
  assert.equal(gradeOf(null, null).kind, 'reading');
  assert.equal(gradeOf(['b']).kind, 'reading');
}
