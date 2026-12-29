// Tests for js/terminal/evidenceWeekView.js.   node --test js/terminal/evidenceWeekView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekHtml, plainTitle } from './evidenceWeekView.js';
import { PANELS } from './insightView.js';
import { SURFACES } from './tabRegistry.js';
import { INSIGHT_WORDS } from './commandCore.js';

const w7 = { ok: true, from: '2026-12-07', to: '2026-12-13', n: 2, counts: { validated: 1, null: 1, underpowered: 0, context: 0 }, entries: [
  { id: 'a', verdict: 'validated', date: '2026-12-12', domain: 'volatility', claim: 'c <b>', result: 'r', use: 'u', instruments: ['EURUSD'] },
  { id: 'b', verdict: 'null', date: '2026-12-10', domain: 'price', claim: 'c2', result: '', use: '', instruments: [] }] };
const w30 = { ok: true, n: 3, counts: { validated: 1, null: 1, underpowered: 1, context: 0 }, entries: [...w7.entries, { id: 'old', verdict: 'underpowered', date: '2026-11-20', domain: 'macro', claim: 'c3', result: 'r', use: 'u', instruments: [] }] };

// 2026-12-29: validated cards lead, the rest fold by theme and outcome with a count, and the id moved into the fold
test('the board: the week head with counts, validated cards first, the rest counted by theme, older entries under their own heading, text escaped', () => {
  const h = weekHtml(w7, w30);
  assert.match(h, /<b>2<\/b> studies banked 2026-12-07 to 2026-12-13/); assert.match(h, /1 validated<\/span> <span class="in-vd null">1 null/); assert.match(h, /Over 30 days: <b>3<\/b>/);
  assert.match(h, /c &lt;b&gt;/); assert.match(h, /Earlier in the last 30 days/); assert.match(h, /Evidence Book id: old</);
  assert.match(h, /<b>1<\/b> test of price levels and patterns: nothing found/); assert.match(h, /<b>1<\/b> test of economic data and interest rates: too little data to say/);
  assert.equal((h.match(/class="in-gcard"/g) ?? []).length, 1, 'only the validated study is a card'); assert.equal(plainTitle('A claim (with a note). And more'), 'A claim (with a note)'); assert.ok(plainTitle('word '.repeat(90)).length < 225);
  assert.match(weekHtml({ ok: true, from: 'f', to: 't', n: 0, counts: {}, entries: [] }, null), /No study was banked this week/);
  assert.match(weekHtml({ ok: false, error: 'down' }), /down\./);
});

test('the board is registered everywhere: Insight panel, surface (preview), command word', () => {
  assert.ok(PANELS.some(p => p.key === 'evidence' && p.surface === 'panel.insight.evidence'));
  const s = SURFACES.find(x => x.id === 'panel.insight.evidence'); assert.ok(s && s.hidden === 'preview' && s.kind === 'panel');
  assert.equal(INSIGHT_WORDS.evidence[0], 'EVIDENCEWEEK');
});
