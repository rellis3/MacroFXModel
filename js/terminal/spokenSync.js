// js/terminal/spokenSync.js: the pure half of "the picture follows the voice" in the H.E.L.I.X. broadcast (owner, 2026-12-20).
// Two things, no DOM and no audio API here:
//   1. THE VOICE LEVEL: a clip's loudness over time (voiceEnvelope) and its value at a moment (levelAt), so the helix mark on screen swells with the voice. It is computed from the
//      decoded clip itself, never from a live meter, because the laptop's recorder renders the sound offline (jarvis_broadcast/vclock.js): a live meter would read silence there.
//   2. WHO IS BEING NAMED: where in a spoken line each on-screen item is named (findMentions) and which one is current at a fraction of the line (mentionAt), so the item
//      lights up as its name is said. Position in the line is by character, the same approximation the subtitles use.
// DISPLAY ONLY: nothing here changes a word that is spoken or a number that is shown.
import { spokenAliases } from './jarvisNames.js';

/** A clip's loudness envelope: `hz` values a second, each the RMS of its window, smoothed (fast up, slow down) and scaled so the clip's loud passages reach about 1. */
export function voiceEnvelope(samples, sampleRate, hz = 50) {
  const n = samples?.length ?? 0, sr = +sampleRate; if (!n || !(sr > 0) || !(hz > 0)) return new Float32Array(0);
  const win = Math.max(1, Math.round(sr / hz)), m = Math.ceil(n / win), env = new Float32Array(m);
  for (let i = 0; i < m; i++) { let s = 0; const a = i * win, b = Math.min(n, a + win); for (let k = a; k < b; k++) s += samples[k] * samples[k]; env[i] = Math.sqrt(s / Math.max(1, b - a)); }
  const sorted = Float32Array.from(env).sort(), ref = sorted[Math.min(m - 1, Math.floor(m * 0.95))];      // the 95th percentile, so one click does not flatten the rest
  if (!(ref > 1e-5)) return new Float32Array(m);                                                         // a silent clip stays at zero
  let prev = 0; for (let i = 0; i < m; i++) { const v = Math.min(1, env[i] / ref), k = v > prev ? 0.6 : 0.18; prev += (v - prev) * k; env[i] = prev; }
  return env;
}
/** The envelope's value `seconds` into the clip (0 outside it), linear between its points. */
export function levelAt(env, hz, seconds) {
  const m = env?.length ?? 0, x = seconds * hz; if (!m || !(x >= 0) || x > m - 1) return 0;
  const i = Math.floor(x), f = x - i; return env[i] + ((env[Math.min(m - 1, i + 1)] ?? 0) - env[i]) * f;
}
/** A stand-in level for a voice with no clip to measure (the browser's own voice): a steady syllable-like ripple, 0.25..0.85. tMs is any running clock. */
export const rippleLevel = tMs => 0.55 + 0.2 * Math.sin(tMs / 95) + 0.1 * Math.sin(tMs / 37 + 1.3);

/**
 * Where a spoken line names the items on screen. entries = [{ key, names: [regex source, ...] }] (jarvisNames.spokenAliases gives a market's). Returns the mentions in the
 * order they are said, never overlapping (a longer name wins over a shorter one inside it): [{ key, name (the words matched), from, to }] with from/to as fractions of the line.
 */
export function findMentions(text, entries) {
  const s = String(text ?? ''), L = s.length; if (!L || !Array.isArray(entries)) return [];
  const cands = [];
  for (const e of entries) for (const src of e?.names ?? []) {
    let rx; try { rx = new RegExp(`(?<![A-Za-z0-9])(?:${src})(?![A-Za-z0-9])`, 'gi'); } catch (er) { continue; }
    for (const m of s.matchAll(rx)) if (m[0].length) cands.push({ key: e.key, name: m[0], a: m.index, b: m.index + m[0].length });
  }
  cands.sort((x, y) => (y.b - y.a) - (x.b - x.a) || x.a - y.a);
  const taken = [];
  for (const c of cands) if (!taken.some(t => c.a < t.b && t.a < c.b)) taken.push(c);
  return taken.sort((x, y) => x.a - y.a).map(c => ({ key: c.key, name: c.name, from: c.a / L, to: c.b / L }));
}
/**
 * The mention current at fraction p of the line: the last one whose name has begun (a touch early, `lead`), held until the next one begins or for `hold` after its name ends,
 * whichever comes first. null when nothing is being named.
 */
export function mentionAt(mentions, p, { lead = 0.012, hold = 0.12 } = {}) {
  if (!Array.isArray(mentions) || !mentions.length || !(p >= 0)) return null;
  let cur = null; for (const m of mentions) { if (m.from - lead <= p) cur = m; else break; }
  return cur && p <= cur.to + hold ? cur : null;
}
/** A subtitle chunk as safe HTML with the named words marked (<b class="hot">); esc = the caller's HTML escaper. The chunk is returned whole when the name is not in it. */
export function markName(chunk, name, esc) {
  const t = String(chunk ?? ''); if (!name) return esc(t);
  const i = t.toLowerCase().indexOf(String(name).toLowerCase()); if (i < 0) return esc(t);
  return `${esc(t.slice(0, i))}<b class="hot">${esc(t.slice(i, i + name.length))}</b>${esc(t.slice(i + name.length))}`;
}

/**
 * The cues of one spoken line: which things on screen it names, and when. items = [{ label (a market key, a currency code or the words on a row), key? (the id of a market or
 * chain node on the view or the ticker), row? (anything the caller wants back, e.g. a panel row's element) }]. Items that can be said the same way are one target ("NQ" on
 * the ticker, "Nasdaq" on a row and the chain's "Growth stocks (Nasdaq)" all light together). Returns { mentions (findMentions; each key is a target id), targets: Map id -> { keys: Set, rows: [] } }.
 */
export function buildCues(text, items) {
  const targets = new Map(), names = new Map(), owner = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    const al = spokenAliases(it?.label); if (!al.length) continue;
    const id = al.map(a => owner.get(a)).find(Boolean) ?? al[0];
    if (!targets.has(id)) { targets.set(id, { keys: new Set(), rows: [] }); names.set(id, new Set()); }
    for (const a of al) { if (!owner.has(a)) owner.set(a, id); names.get(id).add(a); }
    const t = targets.get(id); if (it.key != null) t.keys.add(it.key); if (it.row != null) t.rows.push(it.row);
  }
  return { mentions: findMentions(text, [...names].map(([key, n]) => ({ key, names: [...n] }))), targets };
}
