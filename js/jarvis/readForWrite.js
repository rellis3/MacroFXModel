// js/jarvis/readForWrite.js: read a stored list that is about to be changed and written back.
//
// WHY: r2.getJSON answers null when the object does not exist and THROWS when the read failed. Callers wrote `.catch(() => null)`, which turned a failed read
// into "the list is empty" and then saved the near-empty list over the real one (found 2026-12-25: the video archive, the Letter index, the podcast index and
// the hidden lists all did it). Here a failed read is tried again and then thrown, so nothing is written. A missing object is still null.
export async function readForWrite(r2, key, { tries = 3, waitMs = 400 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await r2.getJSON(key); } catch (e) { last = e; if (i < tries - 1) await new Promise(r => setTimeout(r, waitMs * (i + 1))); }
  }
  throw new Error(`${key} could not be read, so it was not changed: ${last?.message ?? last}`);
}
