/**
 * The news wire's memory across restarts. The live wire (desk_news_wire) is a local file, so every deploy empties it. Each London day's tier 1-2 headlines are also kept under
 * desk_news_day_<date> with their first-seen times, reads and reactions; this puts them back.
 *   Restore  after a start, the day records covering the wire's five days are read once and merged into it (review 2026-12-25: only today's was, so 135 of 168 were gone).
 *   Save     today's record at most every 15 minutes, yesterday's too when a late reaction or read changed it; nothing is written when nothing changed.
 *   Rule     a day is never written until that day's saved copy has been read: a failed read must not replace a full day with the few headlines fetched since the restart.
 *            The reaction record (desk_news_record_v1) follows the same rule; rows that arrive while it cannot be read wait in memory.
 * Pure apart from the injected store. Tested with a fake one in js/newsStore.test.mjs.
 */
const HOUR = 3600e3, tierOf = h => h.read?.tier ?? h.tier;
export const DAY_MAX = 150, SAVE_EVERY_MS = 15 * 60e3, RETRY_MS = 60e3;

/** Two copies of the wire as one list by id, newest first: the earlier first-seen time, and any read, pairs or finished reaction either copy has. */
export function joinWire(a = [], b = []) {
  const by = new Map();
  for (const h of [...a, ...b]) {
    if (!h?.id) continue;
    const o = by.get(h.id); if (!o) { by.set(h.id, h); continue; }
    // a reaction timed from the earlier sighting is the right one: the later copy's clock may have started at a restart. A guessed time (mergeWire catchUp) never beats a real one
    const seen = x => (x.seenGuess ? Infinity : x.firstSeen ?? Infinity), first = seen(h) < seen(o) ? h : o, other = first === h ? o : h;
    const read = first.read ?? other.read, pairs = first.pairs ?? other.pairs, react = first.react?.done ? first.react : other.react?.done && !first.react ? other.react : first.react ?? other.react;
    const { seenGuess, ...rest } = other; by.set(h.id, { ...rest, ...first, sources: [...new Set([...(first.sources ?? []), ...(other.sources ?? [])])], ...(read ? { read, tier: first.read ? first.tier : other.read ? other.tier : first.tier } : {}), ...(pairs ? { pairs } : {}), ...(react ? { react } : {}) });
  }
  return [...by.values()].sort((x, y) => y.ms - x.ms);
}

/** deps: { kv: { get, getStrict, put }, wireKey, recordKey, dayKey(date), londonDate(ms), now(), log, hours } */
export function createNewsStore({ kv, wireKey, recordKey, dayKey, londonDate, now = () => Date.now(), log = console, hours = 120 }) {
  const days = new Map();   // London date -> { ok, triedAt, sig }: a day is known once its saved copy was read (or is known not to exist)
  let saved = [], savedAt = 0, record = null, waiting = [], restoring = null;
  const wanted = t => { const out = []; for (let ms = t; ms > t - hours * HOUR - 12 * HOUR; ms -= 12 * HOUR) { const d = londonDate(ms); if (!out.includes(d) && out.length < 7) out.push(d); } return out; };
  // `tier` too: a headline the rules put at 1-2 and the read lowered to 3 is kept, or it would be read (and paid for) again after a restart
  // a headline frozen beside the hour a currency moved (`pin`, set by the server from js/terminal/worldStoryCore.js hourHead) is kept whatever its tier
  const forDay = (wire, d) => (wire ?? []).filter(h => (Math.min(tierOf(h), h.tier ?? 3) <= 2 || h.pin) && londonDate(h.ms) === d).map(({ summary, ...h }) => h).sort((a, b) => tierOf(a) - tierOf(b) || b.ms - a.ms).slice(0, DAY_MAX);

  async function restore() {
    const t = now(), todo = wanted(t).filter(d => !days.get(d)?.ok && t - (days.get(d)?.triedAt ?? -Infinity) >= RETRY_MS);
    for (const d of todo) {
      try {
        const raw = await kv.getStrict(dayKey(d)), items = raw ? JSON.parse(raw).items : [];
        if (!Array.isArray(items)) throw new Error('the record has no headline list');
        days.set(d, { ok: true, triedAt: t, sig: null, n: items.length }); saved = joinWire(saved, items);
      } catch (e) { days.set(d, { ok: false, triedAt: t }); log.warn?.(`[news] day record ${d} could not be read, so it will not be written: ${e.message}`); }
    }
    return todo.length;
  }
  /** The wire: the live copy with what the day records hold. The first call after a start reads them; later calls cost nothing. */
  async function load() {
    let st = null; try { const raw = await kv.get(wireKey); st = raw ? JSON.parse(raw) : null; } catch { st = null; }
    await (restoring ??= restore().finally(() => { restoring = null; }));
    const cut = now() - hours * HOUR;
    if (!saved.length) return { ...(st ?? {}), wire: st?.wire ?? [] };
    return { ...(st ?? {}), wire: joinWire(st?.wire ?? [], saved.filter(h => h.ms >= cut)) };
  }
  /** The live copy after a pass. The restored headlines are in it now, so they are let go. */
  async function saveWire(store) { await kv.put(wireKey, JSON.stringify(store)); saved = []; }
  /** The day records, at most every 15 minutes. Returns the dates written. */
  async function saveDays(wire, { force = false } = {}) {
    const t = now(), out = []; if (!force && t - savedAt < SAVE_EVERY_MS) return out;
    savedAt = t;
    // today and yesterday, and the two days before them so a headline frozen late is kept: an older day is only ever added to, never replaced by a shorter list
    const recent = new Set([londonDate(t), londonDate(t - 24 * HOUR)]);
    for (const d of new Set([...recent, londonDate(t - 48 * HOUR), londonDate(t - 72 * HOUR)])) {
      const k = days.get(d); if (!k?.ok) continue;
      const items = forDay(wire, d); if (!items.length || (!recent.has(d) && items.length < (k.n ?? 0))) continue;
      const sig = JSON.stringify(items); if (sig === k.sig) continue;
      try { await kv.put(dayKey(d), JSON.stringify({ date: d, savedAt: new Date(t).toISOString(), items })); k.sig = sig; k.n = items.length; out.push(d); } catch (e) { log.warn?.(`[news] day record: ${e.message}`); }
    }
    return out;
  }

  /** The reaction record. A failed read gives an empty one marked `unread`, which is never saved. */
  async function loadRecord() {
    if (record) return record;
    try { const raw = await kv.getStrict(recordKey); record = raw ? JSON.parse(raw) : {}; }
    catch (e) { log.warn?.(`[news] record could not be read, so it will not be written: ${e.message}`); return { rows: [], alerts: { sent: {}, times: [] }, unread: true }; }
    record.rows ??= []; record.alerts ??= { sent: {}, times: [] };
    return record;
  }
  /** Add rows with `append(rows, add)`. While the record cannot be read they wait. Returns true when they are in it. */
  async function addRows(add, append) {
    waiting.push(...(add ?? [])); if (!waiting.length) return false;
    const r = await loadRecord(); if (r.unread) return false;
    r.rows = append(r.rows, waiting); waiting = []; return true;
  }
  async function saveRecord() {
    if (!record) return false;
    record.updatedAt = new Date(now()).toISOString();
    try { await kv.put(recordKey, JSON.stringify(record)); return true; } catch (e) { log.warn?.(`[news] record save: ${e.message}`); return false; }
  }
  return { load, saveWire, saveDays, loadRecord, addRows, saveRecord, restored: () => wanted(now()).every(d => days.get(d)?.ok), _waiting: () => waiting.length };
}
