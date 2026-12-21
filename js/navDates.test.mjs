// The page-dates file behind the command strip's search (scripts/build_nav_dates.mjs -> js/navDates.json). Run: node --test js/navDates.test.mjs
// Checks the parser and the stored file's shape only. It does NOT fail when the file is a few commits behind: the nightly job refreshes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseLog } from '../scripts/build_nav_dates.mjs';

test('parseLog: newest commit is "changed", oldest is "added"', () => {
  const out = '@@2026-12-19\n\na.html\nb.html\n@@2026-11-02\n\na.html\n@@2026-07-01\n\na.html\nc.html\n';
  assert.deepEqual(parseLog(out), { 'a.html': ['2026-07-01', '2026-12-19'], 'b.html': ['2026-12-19', '2026-12-19'], 'c.html': ['2026-07-01', '2026-07-01'] });
});

test('parseLog: a block without a date is skipped', () => {
  assert.deepEqual(parseLog('@@not-a-date\n\nx.html\n'), {});
});

test('the stored file: every entry is [added, changed, title] with added <= changed', () => {
  const j = JSON.parse(fs.readFileSync(new URL('./navDates.json', import.meta.url), 'utf8'));
  const rows = Object.entries(j.files);
  assert.ok(rows.length > 100, 'holds the site\'s pages');
  for (const [f, v] of rows) {
    assert.ok(/\.html$/.test(f) && /^\d{4}-\d{2}-\d{2}$/.test(v[0]) && /^\d{4}-\d{2}-\d{2}$/.test(v[1]) && typeof v[2] === 'string', f);
    assert.ok(v[0] <= v[1], `${f}: added after changed`);
  }
});
