import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CW from './ccyWhy.js';
import { DATASETS, checkEnvelope } from './registry.js';
const now = Date.parse('2026-12-31T11:00:00Z');
test('a feed that did not answer is named, and no strength means no reason, never "barely moved"', () => {
  const e = CW.coreStore({}, { now }); assert.equal(e.ok, false); assert.deepEqual(e.data.rows, {}); assert.equal(e.data.missing.length, Object.keys(CW.SOURCES).length);
  const a = CW.answer('EUR', { today: { EUR: 1.2 }, week: { EUR: 0 }, now }); assert.match(a.text, /^The euro is strong today, with no clear reason in the data\.$/); assert.equal(a.dir, 1);
});
test('it reads what the pages read, is in the registry, and answers in the core envelope', () => {
  const src = fs.readFileSync(new URL('../terminal/storyData.js', import.meta.url), 'utf8'); for (const [k, p] of Object.entries(CW.SOURCES)) assert.ok(src.includes(`${k}: '${p}'`), `${k} is read from another route on the pages`);
  assert.equal(DATASETS[CW.DATASET].layer, 4); if (typeof checkEnvelope === 'function') assert.ok(checkEnvelope(CW.coreStore({}, { now })));
});
test('Helix takes its reasons from here', () => { const s = fs.readFileSync(new URL('../../server.js', import.meta.url), 'utf8'); assert.match(s, /_coreCcyWhyStore\(\)\)/); assert.match(s, /qlike, why, now/); });
