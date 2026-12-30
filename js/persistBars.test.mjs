// The chosen forecast and the IV-adjusted one are built from the bars they were tested on (OANDA New York close), never the
// cash-session bars of the incumbent forecast. Broken live from 2026-10-07 to 2026-12-30 (plans/DATA_SPEC.md fault 36).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LADDER_OANDA_INDICES } from './volForecastScheduler.js';

test('no builder of the chosen or IV-adjusted forecast reads the cash-bar cache', () => {
  const L = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8').split(/\r?\n/);
  const bad = [];
  let seen = 0;
  L.forEach((l, i) => {
    if (!/\b(buildPersistInstruments|buildPersistExportText|buildIvAdjInstruments)\(/.test(l) || /^\s*(import|\/\/)/.test(l)) return;
    seen++;
    const last = [...L.slice(Math.max(0, i - 14), i + 1).join('\n').matchAll(/await (ensure\w*OhlcCache)\(\)/g)].at(-1)?.[1];
    if (last === 'ensureOhlcCache') bad.push(i + 1);
  });
  assert.ok(seen >= 8, `only ${seen} builders found: has the code moved?`);
  assert.deepEqual(bad, []);
});
test('all six indices are on those bars', () => assert.deepEqual([...LADDER_OANDA_INDICES].sort(), ['DE30', 'NQ', 'SPX500', 'UK100', 'US2000', 'US30']));
