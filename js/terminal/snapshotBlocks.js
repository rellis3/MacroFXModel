// js/terminal/snapshotBlocks.js: read a long stretch of the saved desk snapshots (/api/desk-snapshots). The route answers at most 31 days at a time (js/deskSnapshotStore.js), so a
// longer window is asked for in blocks, ONE AT A TIME: the server never holds more than one block in memory. A block that fails is an error the caller must show. It is never
// passed on as "nothing is held": that is how the time machine and the risk lights went blank when the record passed 31 days (15 Dec 2026).
const DAY = 86_400_000;
export const BLOCK_DAYS = 30;

/** [{ from, to }] in ms covering from..to, each at most `days` long, oldest first. */
export function blocksOf(from, to, days = BLOCK_DAYS) {
  const out = [];
  if (!(Number.isFinite(from) && Number.isFinite(to))) return out;
  for (let a = from; a < to; a += days * DAY) out.push({ from: a, to: Math.min(to, a + days * DAY) });
  return out;
}

/** Every point in from..to: { points (ascending, no repeats), stepMin (the widest spacing the route used in any block; 0 = every saved point), blocks }. Throws when any block fails.
 *  fetchJson(url) -> the parsed body (it may throw, or return the route's own { ok:false, error }). */
export async function readSnapshots(fetchJson, { fields, step = 5, max = 2000, from, to, days = BLOCK_DAYS }) {
  const blocks = blocksOf(from, to, days), seen = new Map(); let stepMin = 0;
  for (const b of blocks) {
    const j = await fetchJson(`/api/desk-snapshots?fields=${fields}&step=${step}&max=${max}&from=${new Date(b.from).toISOString()}&to=${new Date(b.to).toISOString()}`);
    if (!j || j.ok === false || !Array.isArray(j.points)) throw new Error(`the saved snapshots from ${new Date(b.from).toISOString().slice(0, 10)} to ${new Date(b.to).toISOString().slice(0, 10)} did not load: ${j?.error ?? 'no answer'}`);
    for (const p of j.points) if (Number.isFinite(p?.ts)) seen.set(p.ts, p);
    stepMin = Math.max(stepMin, Number(j.stepMin) || 0);
  }
  return { points: [...seen.values()].sort((a, b) => a.ts - b.ts), stepMin, blocks: blocks.length };
}
