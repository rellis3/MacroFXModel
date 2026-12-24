/**
 * SWING MARKS (owner 2026-12-24: "mark up charts directly in the page and then click submit"). The owner's marks from swing-pulls.html, kept so the
 * swing sizes in plans/TECHNICAL_ENGINE_PLAN.md can be set from what the owner counts as a swing. Pure: checks one submission and merges it into the store.
 * A batch is one browser's set of marks: sending it again replaces it (so an undone mark goes), and clearing the page starts a new batch, so nothing sent is lost.
 */
export const KEY = 'swing_marks_v1', MAX_MARKS = 5000, MAX_BATCHES = 60;
const PULL = /^[A-Z0-9_]{2,16} (0\.5|1|2|4) (newest|random) \d{9,10} \d{9,10}$/;                                    // a fib pull judged by eye
const POINT = /^(missed|own) [A-Z0-9_]{2,16} (0\.5|1|2|4) (newest|random) \d{9,10} [HL] \d+(\.\d+)?$/;             // a swing point put on the chart

/** One submission, checked: { ok, batch } or { ok:false, error }. Anything unreadable refuses the whole lot, so a mark is never dropped quietly. */
export function readBatch(body, now) {
  const id = String(body?.id ?? ''), marks = body?.marks;
  if (!/^[a-z0-9]{8,40}$/.test(id)) return { ok: false, error: 'no batch id' };
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) return { ok: false, error: 'no marks' };
  const e = Object.entries(marks);
  if (!e.length) return { ok: false, error: 'nothing marked yet' };
  if (e.length > MAX_MARKS) return { ok: false, error: `more than ${MAX_MARKS} marks` };
  const bad = e.find(([k, v]) => { const p = POINT.exec(k); return p ? v !== p[1] : !(PULL.test(k) && ['right', 'wrong', 'unsure'].includes(v)); });
  if (bad) return { ok: false, error: `unreadable mark: ${String(bad[0]).slice(0, 80)}` };
  return { ok: true, batch: { id, at: now, n: e.length, marks: Object.fromEntries(e) } };
}

/** The store with this batch in it. A full store refuses a new batch instead of dropping an old one. */
export function putBatch(store, batch) {
  const old = store?.batches ?? [], had = old.find(b => b.id === batch.id);
  if (!had && old.length >= MAX_BATCHES) return { ok: false, error: `the store is full (${MAX_BATCHES} batches)` };
  return { ok: true, store: { v: 1, batches: [...old.filter(b => b.id !== batch.id), { ...batch, firstAt: had?.firstAt ?? batch.at }] } };
}
