// Tests for js/newsStore.js with a fake store (no network, no real key).   node js/newsStore.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNewsStore, joinWire, DAY_MAX } from './newsStore.js';
import { mergeWire } from './newsAnalyst.js';
import { reactionStart, appendRecord } from './newsImpact.js';

let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const H = 3600e3, NOW = Date.parse('2026-12-24T12:00:00Z'), day = ms => new Date(ms).toISOString().slice(0, 10);
/** `perm` outlives a restart, `local` does not. fail(key) makes a strict read throw and a plain read return null, as kv.js does. */
function world() {
  const w = { perm: new Map(), local: new Map(), fail: () => false, puts: [], now: NOW };
  const at = k => (k === 'wire' ? w.local : w.perm);
  w.kv = { get: async k => (w.fail(k) ? null : at(k).get(k) ?? null), getStrict: async k => { if (w.fail(k)) throw new Error('503'); return at(k).get(k) ?? null; }, put: async (k, v) => { w.puts.push(k); at(k).set(k, v); } };
  w.start = () => { w.local.clear(); return createNewsStore({ kv: w.kv, wireKey: 'wire', recordKey: 'rec', dayKey: d => `day_${d}`, londonDate: day, now: () => w.now, log: { warn() {} } }); };
  return w;
}
const head = (h, o = {}) => ({ id: `id${h}`, title: `Headline number ${h} about something`, ms: NOW - h * H, source: 'A', sources: ['A'], tier: 1, touches: ['USD'], topic: 'data', firstSeen: NOW - h * H + 6e4, read: { tier: 2, impact: { USD: 1 }, why: 'w' }, react: { t0: NOW - h * H, m30: { label: 'with', units: 2 }, done: true }, ...o });
/** Three days of a running server: each day saved while it was today. */
async function threeDays(w) { const s = w.start(); for (let back = 70; back >= 0; back -= 2) { w.now = NOW - back * H; const { wire } = await s.load(); const all = joinWire(wire, [head(back)]); await s.saveWire({ wire: all }); await s.saveDays(all, { force: true }); } w.now = NOW; return s; }

await t('a restart brings back all 72 hours with their first-seen times, reads and reactions, not only today', async () => {
  const w = world(); await threeDays(w); const { wire } = await w.start().load();
  assert.equal(wire.length, 36); assert.equal(wire.at(-1).id, 'id70'); for (const h of wire) { assert.equal(h.firstSeen, h.ms + 6e4); assert.equal(h.react.m30.label, 'with'); assert.equal(h.read.why, 'w'); }
});
await t('the feeds listing the same stories after the restart change nothing: no new item, no new first-seen time, no re-timed reaction', async () => {
  const w = world(); await threeDays(w); const s = w.start(), { wire } = await s.load();
  const again = mergeWire(wire, wire.map(({ id, firstSeen, read, react, ...h }) => ({ ...h, id })), { now: NOW + 6e4, catchUp: true });
  assert.equal(again.added.length, 0); assert.ok(again.wire.every(h => reactionStart(h).basis === 'published'));
});
await t('a failed read never overwrites the saved copy; it is read again a minute later and then nothing is missing', async () => {
  const w = world(); await threeDays(w); const before = w.perm.get('day_2026-12-24'); w.fail = k => k.startsWith('day_'); const s = w.start();
  let { wire } = await s.load(); assert.equal(wire.length, 0); assert.equal(s.restored(), false);
  const fresh = mergeWire(wire, [{ id: 'x', title: 'One fresh headline from the feed', ms: NOW - 6e4, source: 'B' }, { ...head(4), read: undefined, react: undefined, firstSeen: undefined }], { now: NOW, catchUp: true }).wire.map(h => ({ ...h, tier: 1 }));
  await s.saveWire({ wire: fresh }); assert.deepEqual(await s.saveDays(fresh, { force: true }), []); assert.equal(w.perm.get('day_2026-12-24'), before);
  w.fail = () => false; w.now = NOW + 2 * 6e4; ({ wire } = await s.load()); assert.equal(s.restored(), true); assert.equal(wire.length, 37);
  const four = wire.find(h => h.id === 'id4'); assert.equal(four.firstSeen, four.ms + 6e4, 'the real first-seen time beats the stand-in'); assert.equal(four.react.done, true); assert.equal(four.seenGuess, undefined);
  await s.saveDays(wire, { force: true }); assert.ok(JSON.parse(w.perm.get('day_2026-12-24')).items.length > JSON.parse(before).items.length);
});
await t('a saved copy that is not readable JSON counts as a failed read', async () => {
  const w = world(); w.perm.set('day_2026-12-24', '{"items":'); const s = w.start(); await s.load(); assert.deepEqual(await s.saveDays([head(1)], { force: true }), []); assert.equal(w.perm.get('day_2026-12-24'), '{"items":');
});
await t('writes are bounded and rare: 15 minutes apart, only a changed day, at most 150 headlines a day, tier 1 kept first', async () => {
  const w = world(), s = w.start(); await s.load(); const wire = Array.from({ length: 400 }, (_, i) => head(1 + i / 1000, { id: `m${i}`, tier: 2, summary: 'long', read: { tier: i === 399 ? 1 : 2, impact: {} } }));
  assert.deepEqual(await s.saveDays(wire), ['2026-12-24']); const items = JSON.parse(w.perm.get('day_2026-12-24')).items; assert.equal(items.length, DAY_MAX); assert.equal(items[0].id, 'm399'); assert.equal(items[0].summary, undefined);
  w.now += 5 * 6e4; assert.deepEqual(await s.saveDays([head(0.5), ...wire]), []); w.now += 11 * 6e4; assert.deepEqual(await s.saveDays(wire), [], 'nothing changed'); w.now += 16 * 6e4; assert.deepEqual(await s.saveDays([head(0.5), ...wire]), ['2026-12-24']);
  const reads = w.puts.length; await s.load(); assert.equal(w.puts.length, reads);
});
await t("a reaction that finishes after midnight is saved to yesterday's record", async () => {
  const w = world(), s = w.start(); await s.load(); const late = head(12.2, { react: undefined }); await s.saveDays([late], { force: true });
  w.now = NOW + 1; assert.deepEqual(await s.saveDays([{ ...late, react: { done: true, m30: { label: 'with' } } }], { force: true }), ['2026-12-23']);
});
await t('the reaction record: a failed read is never saved over, and the rows that came meanwhile wait and are added', async () => {
  const w = world(); w.perm.set('rec', JSON.stringify({ rows: [{ id: 'a', ms: NOW - H, m30: 'with' }] })); w.fail = k => k === 'rec'; const s = w.start(), add = (r, x) => appendRecord(r, x, { now: w.now });
  assert.equal((await s.loadRecord()).unread, true); assert.equal(await s.addRows([{ id: 'b', ms: NOW, m30: 'none' }], add), false); assert.equal(await s.saveRecord(), false); assert.equal(JSON.parse(w.perm.get('rec')).rows.length, 1);
  w.fail = () => false; assert.equal(await s.addRows([], add), true); assert.equal(await s.saveRecord(), true); assert.deepEqual(JSON.parse(w.perm.get('rec')).rows.map(r => r.id), ['b', 'a']);
});
await t('server.js uses the store and has no other writer of these keys', () => {
  const src = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  assert.match(src, /_createNewsStore\(\{ kv, wireKey: _NW_KEY/); assert.match(src, /catchUp: !_nwState\.at \|\| !_nwStore\.restored\(\)/); assert.doesNotMatch(src, /kv\.put\(_NW_(KEY|REC_KEY|DAY_KEY)/);
});
await t('a background headline frozen beside a currency\'s hour is kept through a restart, and an older day is never replaced by a shorter list', async () => {
  const w = world(), s = w.start(), bg = { id: 'bg', title: 'Tankers on fire in the strait', ms: NOW - 2 * H, source: 'A', sources: ['A'], tier: 3, touches: [], pin: { USD: NOW - 2 * H } }, plain = { ...bg, id: 'plain', title: 'Another background story', pin: undefined };
  await s.load(); await s.saveDays([bg, plain], { force: true });
  const kept = JSON.parse(w.perm.get(`day_${day(NOW)}`)).items; assert.deepEqual(kept.map(h => h.id), ['bg']);
  const back = (await w.start().load()).wire.find(h => h.id === 'bg'); assert.deepEqual(back.pin, { USD: NOW - 2 * H });
  // three days on, the day holds two headlines; a wire that now carries one of them must not overwrite it
  const old = day(NOW - 60 * H), two = [1, 2].map(k => ({ id: `o${k}`, title: `Old main story ${k}`, ms: NOW - 60 * H - k * 6e4, source: 'A', sources: ['A'], tier: 1, touches: [] }));
  w.perm.set(`day_${old}`, JSON.stringify({ date: old, items: two })); const s2 = w.start(); await s2.load(); await s2.saveDays([two[0]], { force: true });
  assert.equal(JSON.parse(w.perm.get(`day_${old}`)).items.length, 2);
});
console.log(`newsStore: ${n} tests passed`);
