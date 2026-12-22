/**
 * Market Radio: the live session turned into sound (market-radio.html). This module is the pure part: it turns a GET /api/market-live
 * payload (js/marketLive.js `view`, server.js `_mlPayload`) into notes. No DOM, no fetch, no clock, no Math.random.
 *
 *   score(payload, opts)      what to play now: a tempo, one voice per market, a drone for the risk tape
 *   events(prev, next, fired) what changed between two polls that is worth a sound and a log line
 *   songOfDay(payload, opts)  a stored day's 15-minute paths as a timed note sequence of about 60 seconds
 *   demoPayload(tick, opts)   a synthetic payload in the same shape (seeded), for the page's DEMO mode and the tests
 *
 * The mapping, in one place:
 *   pitch   the move since the open in u (the day's p50 distance), half a u a scale step, on a C major pentatonic scale (C D E G A), so
 *           any set of markets sounds consonant. Higher = further above the open, lower = further below. Clamped at 2.5u either side.
 *   gain    how far from the open, |u| / 2, capped at 1. A market at its open is almost silent.
 *   pan     FX from the left to the centre-right by base currency, the equity indices right of centre, gold and silver far right.
 *   tempo   how much of the forecast's usual range the session has used on average (50 bpm = none, 90 bpm = one and a half times it).
 *   drone   the risk tape label: risk-on = a C major chord, risk-off = an A minor chord, mixed = an open fifth on G.
 *
 * What it is not: a forecast, a signal or advice. It describes where each market is against the open, in sound. Tested in
 * js/marketRadioCore.test.mjs.
 */

export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
export const SCALE = [0, 2, 4, 7, 9];            // C major pentatonic, semitones above C
export const ROOT_MIDI = 60;                     // middle C
export const U_CLAMP = 2.5;                      // moves beyond this many u sound the same (the top or bottom note)
export const STEPS_PER_U = 2;                    // half a u = one scale step
export const THRESHOLDS = [1, 1.5, 2];           // the crossings (in u from the open) that make an event
export const GROUPS = {
  fx:    { label: 'FX pairs',        base: 60, wave: 'sine' },
  index: { label: 'Equity indices',  base: 48, wave: 'triangle' },
  metal: { label: 'Gold and silver', base: 72, wave: 'sine' },
  other: { label: 'Other markets',   base: 60, wave: 'sine' },
};
import { riskTape } from './marketLive.js';   // the demo payload's tape label comes from the same rule as the live one
/** The tape's own label (written by js/marketLive.js riskTape, never here) as a key of DRONES: its last word, or 'mixed'. */
export const tapeKey = label => { const k = String(label ?? '').replace(/^risk-/, ''); return k === 'on' || k === 'off' || k === 'mixed' ? k : null; };
export const DRONES = {
  on:  { mood: 'bright',  midi: 48, chord: [48, 55, 64], text: 'a C major chord' },
  off: { mood: 'dark',    midi: 45, chord: [45, 52, 60], text: 'an A minor chord' },
  mixed:      { mood: 'neutral', midi: 43, chord: [43, 50],     text: 'an open fifth on G' },
  none:       { mood: 'none',    midi: 48, chord: [48],         text: 'a single low C' },
};
const INDEX_RE = /^(NQ|NAS100|SPX500|SPX|US500|DE30|DE40|DAX|US30|DOW|UK100|FTSE|JP225|NIKKEI|EU50|FR40|AU200)$/;
const METAL_RE = /^(GOLD|SILVER|XAUUSD|XAGUSD|XAU|XAG)$/;

const fin = x => typeof x === 'number' && Number.isFinite(x);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const r2 = x => Math.round(x * 100) / 100;
const r3 = x => Math.round(x * 1000) / 1000;
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

/** An FX pair's two legs, or null for anything else. */
export function legs(name) {
  const m = /^([A-Z]{3})([A-Z]{3})$/.exec(String(name ?? ''));
  return m && CCYS.includes(m[1]) && CCYS.includes(m[2]) ? [m[1], m[2]] : null;
}
export function groupOf(key) {
  const k = String(key ?? '').toUpperCase();
  return legs(k) ? 'fx' : INDEX_RE.test(k) ? 'index' : METAL_RE.test(k) ? 'metal' : 'other';
}
/** Stereo position, -1 (left) to 1 (right). */
export function panOf(key) {
  const k = String(key ?? '').toUpperCase(), g = groupOf(k);
  if (g === 'fx') { const [b, q] = legs(k); return r2(-0.9 + (CCYS.indexOf(b) / 7) * 1.1 + CCYS.indexOf(q) * 0.01); }
  if (g === 'index') { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 997; return r2(0.45 + (h % 6) * 0.05); }
  return g === 'metal' ? 0.9 : 0;
}
/** The k-th scale note above (or below) a base C: k = 0 is the base, 5 is an octave up. */
export function scaleNote(base, k) {
  const i = Math.round(fin(k) ? k : 0), oct = Math.floor(i / SCALE.length), deg = ((i % SCALE.length) + SCALE.length) % SCALE.length;
  return base + 12 * oct + SCALE[deg];
}
export const onScale = midi => Number.isInteger(midi) && SCALE.includes((((midi - ROOT_MIDI) % 12) + 12) % 12);
export const midiToHz = midi => 440 * 2 ** ((midi - 69) / 12);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => (Number.isInteger(midi) ? `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}` : '–');

/** A move in u -> { midi, gain }. A missing move is the base note at no volume. */
export function pitchOf(key, u) {
  const g = GROUPS[groupOf(key)];
  if (!fin(u)) return { midi: g.base, gain: 0 };
  const c = clamp(u, -U_CLAMP, U_CLAMP);
  return { midi: scaleNote(g.base, Math.round(c * STEPS_PER_U)), gain: r3(clamp(0.04 + 0.96 * (Math.abs(c) / 2), 0, 1)) };
}
const byPan = (a, b) => a.pan - b.pan || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * What to play now. payload: the /api/market-live body (any part may be missing). opts.muted: keys to leave out.
 * Returns { tempoBpm, used, voices: [{ key, label, group, midi, gain, pan, moveU }], drone: { midi, gain, mood, label, chord }, asOf }.
 * A market with no move in u is still a voice (so the page can list it) with gain 0 and moveU null.
 */
export function score(payload, opts = {}) {
  const p = obj(payload), markets = obj(p.markets), muted = new Set(opts.muted ?? []);
  const voices = [], used = [];
  for (const key of Object.keys(markets).sort()) {
    const v = obj(markets[key]), u = fin(v.nowU) ? v.nowU : null, { midi, gain } = pitchOf(key, u), group = groupOf(key);
    voices.push({ key, label: key, group, midi, gain: muted.has(key) ? 0 : gain, pan: panOf(key), moveU: u });
    const s = fin(v.spanUsed) ? v.spanUsed : fin(v.highU) && fin(v.lowU) ? (v.highU - v.lowU) / 2 : null;
    if (fin(s) && s >= 0) used.push(s);
  }
  voices.sort(byPan);
  const avg = used.length ? used.reduce((a, b) => a + b, 0) / used.length : null;
  const tape = obj(p.tape), d = DRONES[tapeKey(tape.label)] ?? DRONES.none;
  return {
    tempoBpm: Math.round(50 + 40 * (fin(avg) ? clamp(avg, 0, 1.5) / 1.5 : 0)),
    used: fin(avg) ? r2(avg) : null,
    voices,
    drone: { midi: d.midi, chord: d.chord.slice(), mood: d.mood, label: tapeKey(tape.label) ? tape.label : null,
      gain: r3(d.mood === 'none' ? 0.25 : clamp(0.45 + 0.55 * Math.min(1, Math.abs(fin(tape.score) ? tape.score : 0)), 0, 1)) },
    asOf: typeof p.at === 'string' ? p.at : null,
  };
}

/** The highest threshold a move has reached, signed by side: 0, ±1, ±1.5 or ±2. */
export function levelOf(u) {
  if (!fin(u)) return 0;
  let t = 0; for (const x of THRESHOLDS) if (Math.abs(u) >= x) t = x;
  return u < 0 ? -t : t;
}
const LINE_TEXT = l => { const m = /^(up|down)\s+(p\d+)$/.exec(String(l)); return m ? `${m[1] === 'up' ? 'upper' : 'lower'} ${m[2]} forecast line` : `${l} forecast line`; };
const fmtNum = x => (fin(x) ? String(x) : typeof x === 'string' && x ? x : '–');
export const reactionKey = r => `${r?.ccy ?? '?'}|${r?.event ?? '?'}|${r?.ms ?? '?'}`;

/**
 * What changed between two polls. Each event: { at, key, kind, text, dir } where kind is 'cross' | 'line' | 'tape' | 'reaction', text is a
 * plain description and dir is +1 / -1 / 0 (which side of the open, for the sound). No event without a previous poll to compare with.
 *   cross     a market's move reaches 1u, 1.5u or 2u from the open, on either side, having been below that level at the last poll
 *   line      a forecast line appears in the market's `touched` list
 *   tape      the risk tape label changes
 *   reaction  a release reaction that was not in the last poll
 * fired (optional Set, mutated): keys already sounded today. With it, a market that dips back under a level and crosses it again does
 * not sound twice, the way the live layer's own nudges work (js/marketLive.js nudges).
 */
export function events(prev, next, fired = null) {
  const out = [];
  if (!prev || typeof prev !== 'object' || !next || typeof next !== 'object') return out;
  const at = typeof next.at === 'string' ? next.at : null;
  const add = (key, kind, text, dir = 0) => { if (fired?.has(key)) return; fired?.add(key); out.push({ at, key, kind, text, dir }); };
  const pm = obj(prev.markets), nm = obj(next.markets);
  for (const key of Object.keys(nm).sort()) {
    const was = pm[key], now = obj(nm[key]);
    if (!was || typeof was !== 'object') continue;                    // no baseline for this market yet
    if (fin(was.nowU) && fin(now.nowU)) {
      const a = levelOf(was.nowU), b = levelOf(now.nowU);
      if (b !== 0 && (Math.sign(a) !== Math.sign(b) || Math.abs(b) > Math.abs(a))) {
        const side = b > 0 ? 'above' : 'below';
        add(`cross:${key}:${side}:${Math.abs(b)}`, 'cross', `${key} is now more than ${Math.abs(b)}u ${side} the open (${now.nowU > 0 ? '+' : ''}${now.nowU}u)`, Math.sign(b));
      }
    }
    const had = new Set(Array.isArray(was.touched) ? was.touched : []);
    for (const l of Array.isArray(now.touched) ? now.touched : []) {
      if (!had.has(l)) add(`line:${key}:${l}`, 'line', `${key} touched its ${LINE_TEXT(l)}`, /^up/.test(String(l)) ? 1 : /^down/.test(String(l)) ? -1 : 0);
    }
  }
  const pl = obj(prev.tape).label, nl = obj(next.tape).label;
  if (pl && nl && pl !== nl) add(`tape:${pl}>${nl}:${at ?? ''}`, 'tape', `The risk tape changed from ${pl} to ${nl}`, tapeKey(nl) === 'on' ? 1 : tapeKey(nl) === 'off' ? -1 : 0);
  if (Array.isArray(prev.reactions)) {
    const seen = new Set(prev.reactions.map(reactionKey));
    for (const r of Array.isArray(next.reactions) ? next.reactions : []) {
      if (!r || typeof r !== 'object' || seen.has(reactionKey(r))) continue;
      add(`reaction:${reactionKey(r)}`, 'reaction', `New release: ${r.ccy ?? '–'} ${r.event ?? '–'} (actual ${fmtNum(r.actual)}, estimate ${fmtNum(r.estimate)})`, 0);
    }
  }
  return out;
}

/**
 * A day as a song. Each market's 15-minute closes (`path`, times in `pathT`) become its move in u at each step; the whole day is squeezed
 * into opts.durationMs (default 60 s). At each step only the opts.top (default 4) markets furthest from the open sound, so it stays clear.
 * Returns { date, durationMs, stepMs, startClock, endClock, steps: [{ t, clock, moves: { KEY: u } }], notes: [{ t, clock, key, group,
 * midi, gain, pan, moveU, durMs }] } with notes in time order. t is milliseconds from the start of the song; clock is the real time (ms).
 * A market with no unit or no open has no notes. An empty or partial payload gives an empty song.
 */
export function songOfDay(payload, opts = {}) {
  const p = obj(payload), markets = obj(p.markets), muted = new Set(opts.muted ?? []);
  const durationMs = fin(opts.durationMs) && opts.durationMs > 0 ? opts.durationMs : 60_000;
  const top = Number.isInteger(opts.top) && opts.top > 0 ? opts.top : 4;
  const series = [];
  for (const key of Object.keys(markets).sort()) {
    const v = obj(markets[key]);
    if (!fin(v.open) || !fin(v.u) || !(v.u > 0) || !Array.isArray(v.path)) continue;
    const hasT = Array.isArray(v.pathT) && v.pathT.length === v.path.length && v.pathT.every(fin);
    const pts = v.path.map((px, i) => [hasT ? v.pathT[i] : i, px]).filter(x => fin(x[1])).sort((a, b) => a[0] - b[0]);
    if (pts.length) series.push({ key, open: v.open, u: v.u, pts, hasT });
  }
  const empty = { date: typeof p.date === 'string' ? p.date : null, durationMs, stepMs: 0, startClock: null, endClock: null, steps: [], notes: [] };
  if (!series.length) return empty;
  // one clock for all: real times when every market has them, else the step index
  const timed = series.every(s => s.hasT);
  if (!timed) for (const s of series) s.pts = s.pts.map((x, i) => [i, x[1]]);
  const times = [...new Set(series.flatMap(s => s.pts.map(x => x[0])))].sort((a, b) => a - b);
  const stepMs = durationMs / times.length, steps = [], notes = [];
  const idx = series.map(() => 0), last = series.map(() => null);
  times.forEach((clock, i) => {
    const t = Math.round(i * stepMs), moves = {}, row = [];
    series.forEach((s, j) => {
      while (idx[j] < s.pts.length && s.pts[idx[j]][0] <= clock) last[j] = s.pts[idx[j]++][1];
      if (!fin(last[j])) return;
      const u = r2((last[j] - s.open) / s.u);
      if (!fin(u)) return;
      moves[s.key] = u;
      if (!muted.has(s.key)) row.push({ key: s.key, u });
    });
    steps.push({ t, clock: timed ? clock : null, moves });
    row.sort((a, b) => Math.abs(b.u) - Math.abs(a.u) || (a.key < b.key ? -1 : 1));
    for (const { key, u } of row.slice(0, top).sort((a, b) => panOf(a.key) - panOf(b.key) || (a.key < b.key ? -1 : 1))) {
      const { midi, gain } = pitchOf(key, u);
      notes.push({ t, clock: timed ? clock : null, key, group: groupOf(key), midi, gain, pan: panOf(key), moveU: u, durMs: Math.round(stepMs * 1.8) });
    }
  });
  return { ...empty, stepMs: r2(stepMs), startClock: timed ? times[0] : null, endClock: timed ? times.at(-1) : null, steps, notes };
}

// ── DEMO: a synthetic day in the payload's shape. Made-up numbers, labelled as such wherever they are shown. ──
/** Deterministic PRNG (mulberry32 over an FNV hash of the seed), as js/core/evidenceGame.js rngFrom. */
export function rngFrom(seed) {
  let h = 2166136261 >>> 0;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const DEMO_STEPS = 84;                    // 00:00 to 21:00 in 15-minute steps
const DEMO_MARKETS = [
  ['EURUSD', 1.0850, 0.0042, 0.030], ['GBPUSD', 1.2710, 0.0055, 0.018], ['USDJPY', 151.20, 0.62, -0.028], ['AUDUSD', 0.6570, 0.0034, 0.024],
  ['NZDUSD', 0.6010, 0.0033, 0.012], ['USDCAD', 1.3620, 0.0040, -0.010], ['USDCHF', 0.8830, 0.0036, -0.022], ['EURGBP', 0.8540, 0.0022, 0.004],
  ['EURJPY', 164.00, 0.70, -0.006], ['GBPJPY', 192.10, 0.85, -0.012], ['NQ', 20150, 130, 0.026], ['SPX500', 5820, 28, 0.020],
  ['DE30', 19300, 95, 0.008], ['US30', 42500, 190, 0.014], ['GOLD', 2650, 14, -0.016],
];
/**
 * A synthetic payload after `tick` 15-minute steps of a made-up day (tick 0..DEMO_STEPS; beyond that the day is complete). The same seed
 * and tick always give the same payload, and tick+1 extends tick's paths, so two ticks differ the way two polls do.
 * opts: { seed = 'market-radio-demo', startMs = 00:00 UTC on 2026-01-05, date }.
 */
export function demoPayload(tick = DEMO_STEPS, opts = {}) {
  const n = clamp(Math.round(fin(tick) ? tick : DEMO_STEPS), 0, DEMO_STEPS), seed = opts.seed ?? 'market-radio-demo';
  const startMs = fin(opts.startMs) ? opts.startMs : Date.UTC(2026, 0, 5), STEP = 15 * 60_000;
  const markets = {};
  for (const [key, open, u, drift] of DEMO_MARKETS) {
    const rnd = rngFrom(`${seed}|${key}`), path = [open], pathT = [startMs];
    let x = 0, hi = 0, lo = 0;
    for (let i = 1; i <= n; i++) {
      x += drift * 0.5 + (rnd() + rnd() + rnd() - 1.5) * 0.24;          // in u: a small drift and a roughly bell-shaped step
      hi = Math.max(hi, x); lo = Math.min(lo, x);
      path.push(+(open + x * u).toPrecision(8)); pathT.push(startMs + i * STEP);
    }
    const touched = [['p50', 1], ['p75', 1.5], ['p90', 2.1]].flatMap(([q, d]) => [hi >= d ? `up ${q}` : null, lo <= -d ? `down ${q}` : null]).filter(Boolean)
      .sort((a, b) => (a.startsWith('up') === b.startsWith('up') ? 0 : a.startsWith('up') ? -1 : 1));
    markets[key] = { last: path.at(-1), open, hi: +(open + hi * u).toPrecision(8), lo: +(open + lo * u).toPrecision(8), at: pathT.at(-1),
      chgPct: r3(((path.at(-1) - open) / open) * 100), nowU: r2(x), highU: r2(hi), lowU: r2(lo), pos: hi > lo ? r2((x - lo) / (hi - lo)) : null,
      touched, u, spanUsed: r2((hi - lo) / 2), path, pathT };
  }
  const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null), acc = Object.fromEntries(CCYS.map(c => [c, []]));
  for (const [k, v] of Object.entries(markets)) { const lg = legs(k); if (lg) { acc[lg[0]].push(v.nowU); acc[lg[1]].push(-v.nowU); } }
  const ccy = CCYS.map(c => ({ ccy: c, score: r2(mean(acc[c]) ?? 0), pairs: acc[c].length })).sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));
  const c = Object.fromEntries(ccy.map(r => [r.ccy, r.score]));
  const tl = { equities: r2(mean(['NQ', 'SPX500', 'DE30', 'US30'].map(k => markets[k].nowU))), havens: r2((c.JPY + c.CHF) / 2), commodityFx: r2((c.AUD + c.NZD) / 2), gold: markets.GOLD.nowU };
  const ts = r2((tl.equities - tl.havens + tl.commodityFx) / 3);
  const reactions = [[30, 'GBP', 'CPI y/y', 2.6, 2.4, 1.1], [54, 'USD', 'Retail Sales m/m', 0.2, 0.4, -0.9]].filter(r => n >= r[0])
    .map(([s, cc, event, actual, estimate, z]) => ({ ccy: cc, event, ms: startMs + s * STEP, actual, estimate, z, direction: z > 0 ? 'above' : 'below', m15: n >= s + 1 ? r2(z * 0.2) : null, m60: n >= s + 4 ? r2(z * 0.3) : null }))
    .sort((a, b) => b.ms - a.ms);
  return { ok: true, demo: true, date: opts.date ?? new Date(startMs).toISOString().slice(0, 10), at: new Date(startMs + n * STEP).toISOString(), open: true,
    markets, ccy, tape: { score: ts, label: riskTape(markets, ccy)?.label ?? 'mixed', legs: tl }, reactions,
    note: 'DEMO: a made-up day from a seeded random walk. Not market data.' };
}
