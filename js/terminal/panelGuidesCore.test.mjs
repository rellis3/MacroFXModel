import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GUIDES, GUIDED, EVIDENCE_IDS, soRisk, soEvents, soLine } from './panelGuidesCore.js';
import { STARTERS } from './workspaceCore.js';
import { SURFACES } from './tabRegistry.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

test('the guided panels are exactly the Morning walk screen\'s, each with a line, a real lesson and no trade wording', () => {
  assert.deepEqual([...GUIDED].sort(), STARTERS.find(s => s.name === 'Morning walk').tiles.map(t => t.id).sort());
  const ids = new Set(SURFACES.map(s => s.id)); assert.ok(ids.has('widget.panelguides'));
  for (const [id, g] of Object.entries(GUIDES)) {
    assert.ok(ids.has(id), id); assert.ok(g.so.length > 60 && / so /.test(g.so), `${id}: the line says what follows`);
    assert.ok(fs.existsSync(new URL(`../../${g.lesson}`, import.meta.url)), `${id}: ${g.lesson} does not exist`); assert.ok(g.lessonName);
    assert.doesNotMatch(g.so, /\b(buy|sell|go long|go short|enter|stop loss|take profit|target)\b/i, id);
  }
});
test('every Evidence Book id a line leans on is in the book and passed its test', () => {
  const book = Object.fromEntries(DESK_EVIDENCE.map(e => [e.id, e]));
  for (const id of EVIDENCE_IDS) assert.equal(book[id]?.verdict, 'validated', id);
});
test('the stress-flag line counts only flags that were read, names the ones on, and never says which way', () => {
  const rf = { flags: [{ key: 'a', label: 'VIX elevated', on: true }, { key: 'b', label: 'Credit widening', on: false }, { key: 'c', label: 'Not read', on: null }, { key: 'old', label: 'Retired', on: true }] };
  const s = soRisk(rf, k => k === 'old');
  assert.match(s, /^1 of 2 stress flags is on \(VIX elevated\), so expect/); assert.match(s, /do not say which way/);
  assert.match(soRisk({ flags: [{ key: 'a', on: false }, { key: 'b', on: false }] }), /^None of the 2 stress flags read is on, so/);
  assert.equal(soRisk({ flags: [{ key: 'c', on: null }] }), null); assert.equal(soRisk(null), null);
  assert.match(soRisk({ flags: Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, label: `F${i}`, on: true })) }), /5 of 5 stress flags are on \(F0, F1, F2, and more\)/);
});
test('the next-release line: today\'s next high-impact release with the wait, else the next day\'s, else none', () => {
  const now = Date.UTC(2026, 11, 16, 9, 0), at = (d, h, m = 0) => Date.UTC(2026, 11, d, h, m);
  const ev = [{ country: 'US', event: 'CPI m/m', impact: 'high', ms: at(16, 13, 30) }, { country: 'US', event: 'Core CPI', impact: 'high', ms: at(16, 13, 30) }, { country: 'GB', event: 'GDP', impact: 'high', ms: at(16, 7) }, { country: 'US', event: 'Oil', impact: 'medium', ms: at(16, 10) }, { country: 'EU', event: 'ECB', impact: 'high', ms: at(17, 13, 15) }];
  assert.equal(soEvents(ev, now), 'The next high-impact release is US CPI m/m (with 1 more at the same time) at 13:30 London, in 4 h 30 min, so the hours into it tend to be quieter and about half of a release day\'s range comes after the print.');
  assert.match(soEvents(ev, at(16, 14)), /^No high-impact release is left today; the next is EU ECB at 13:15 London on 2026-12-17, so/);
  assert.match(soEvents(ev, at(18, 0)), /^No high-impact release is left on this week's calendar, so/);
  assert.match(soEvents(ev, at(16, 13, 5)), /in 25 min, so/);
  assert.equal(soEvents([], now), null); assert.equal(soEvents(null, now), null); assert.equal(soEvents(ev, NaN), null);
});
test('a panel\'s line is its built sentence when the data is there, its fixed one otherwise, and null for an unguided panel', () => {
  assert.equal(soLine('panel.ov.riskstate', {}), GUIDES['panel.ov.riskstate'].so);
  assert.match(soLine('panel.ov.riskstate', { riskFlags: { flags: [{ key: 'a', on: false }] } }), /^The one stress flag read is off, so/);
  assert.equal(soLine('panel.ov.releases', { events: [], now: 1 }), GUIDES['panel.ov.releases'].so);
  assert.equal(soLine('panel.ov.book', { riskFlags: { flags: [{ key: 'a', on: true }] } }), GUIDES['panel.ov.book'].so);
  assert.equal(soLine('panel.nope'), null);
  assert.equal(soLine('panel.ov.riskstate', { riskFlags: { flags: [{ key: 'a', on: true }] }, retired: () => { throw new Error('x'); } }), GUIDES['panel.ov.riskstate'].so, 'a failing data read falls back to the fixed line');
});
