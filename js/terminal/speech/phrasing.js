// js/terminal/speech/phrasing.js: HOW HELIX SAYS A MOVE, like a person talking to a person (owner, 28 Nov 2026: "You use the same words all the time: x ran, y ran, z ran. Can we
// not use other terms of English, like talking human to human, not machine to machine?"). Pure, no DOM, no Intl.
//
//   voice(key)              a phrasing voice for one scene: key = date | scene id. Every pick is seeded by (key, the pick's index), so a given day's script is the same every time it
//                           is built, while consecutive mentions in the scene get different words (a word just used is skipped while another fits).
//   v.move(dir, x, pct)     a move verb by direction AND size (x = the move against its usual, |x|): "edged up 0.4 percent", "climbed 1.2 percent", "surged 4.6 percent";
//                           "was little changed, up 0.05 percent". tense 'past' (a finished day or week) or 'perfect' (the session so far: "has jumped").
//   v.size(x, unit, exact)  the size in words: "about twice a normal day", "more than five normal weeks' worth", "roughly its usual size". `exact` (the old "4.7 times its usual
//                           day") is said for the FIRST size in the scene only; after that the words carry it.
//   v.range(over, plural)   "went further than its typical range" / "stayed inside its usual range", varied.
//   v.opener(i)             list openers: "The standout", "Close behind", "Meanwhile", ...; v.join(a) joins with "while", "meanwhile", "by contrast".
//   groupOf(key)            the family a market belongs to, for list grammar ("US stocks", "metals", "currencies", "energy", "crypto").
// Every number comes from the caller: the voice never rounds or invents one (the words "twice", "five normal weeks" are a size said in words, and the exact multiple stays on screen).
// DESCRIPTION ONLY: sizes and directions of moves that have happened. Never a forecast.

// ── deterministic seed: FNV-1a over the key, then a small mixer per pick index ──
export function seedOf(...parts) {
  let h = 0x811c9dc5; const s = parts.map(p => String(p ?? '')).join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const mix = (seed, i) => { let x = (seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0; x ^= x >>> 16; return x >>> 0; };

const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = n => (n >= 0 && n < W.length ? W[n] : String(n));
const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ── the move verbs, by direction and size band. Each entry: [past template, present-perfect template], p = the spoken percent ("2.4 percent") ──
// band by |x|: flat < 0.25 <= small < 0.8 <= normal < 1.5 <= big < 2.5 <= huge. A small move is never "surged"; a move of twice its usual is never "edged".
export const BAND_EDGES = { small: 0.25, normal: 0.8, big: 1.5, huge: 2.5 };
export const bandOf = x => { if (x == null || !Number.isFinite(+x)) return 'normal'; const a = Math.abs(+x); return a < BAND_EDGES.small ? 'flat' : a < BAND_EDGES.normal ? 'small' : a < BAND_EDGES.big ? 'normal' : a < BAND_EDGES.huge ? 'big' : 'huge'; };
const V = (past, perf) => [past, perf];
export const VERBS = {
  up: {
    small: [V(p => `edged up ${p}`, p => `has edged up ${p}`), V(p => `crept ${p} higher`, p => `has crept ${p} higher`), V(p => `inched up ${p}`, p => `has inched up ${p}`)],
    normal: [V(p => `rose ${p}`, p => `has risen ${p}`), V(p => `climbed ${p}`, p => `has climbed ${p}`), V(p => `gained ${p}`, p => `has gained ${p}`)],
    big: [V(p => `jumped ${p}`, p => `has jumped ${p}`), V(p => `climbed ${p}`, p => `has climbed ${p}`), V(p => `rallied ${p}`, p => `has rallied ${p}`)],
    huge: [V(p => `surged ${p}`, p => `has surged ${p}`), V(p => `soared ${p}`, p => `has soared ${p}`), V(p => `jumped ${p}`, p => `has jumped ${p}`)],
  },
  down: {
    small: [V(p => `slipped ${p}`, p => `has slipped ${p}`), V(p => `eased ${p}`, p => `has eased ${p}`), V(p => `dipped ${p}`, p => `has dipped ${p}`)],
    normal: [V(p => `fell ${p}`, p => `has fallen ${p}`), V(p => `dropped ${p}`, p => `has dropped ${p}`), V(p => `slid ${p}`, p => `has slid ${p}`)],
    big: [V(p => `dropped ${p}`, p => `has dropped ${p}`), V(p => `slid ${p}`, p => `has slid ${p}`), V(p => `tumbled ${p}`, p => `has tumbled ${p}`)],
    huge: [V(p => `tumbled ${p}`, p => `has tumbled ${p}`), V(p => `plunged ${p}`, p => `has plunged ${p}`), V(p => `sank ${p}`, p => `has sunk ${p}`)],
  },
  flat: [V((p, d) => `was little changed${p ? `, ${d} ${p}` : ''}`, (p, d) => `is little changed${p ? `, ${d} ${p}` : ''}`), V((p, d) => `barely moved${p ? `, ${d} ${p}` : ''}`, (p, d) => `has barely moved${p ? `, ${d} ${p}` : ''}`),
    V((p, d) => `held steady${p ? `, ${d} ${p}` : ''}`, (p, d) => `is holding steady${p ? `, ${d} ${p}` : ''}`)],
};
/** Every verb word the voice can say (the lint counts these), and the present-perfect forms with their past (weekend mode turns "has jumped" into "jumped" at Friday's close). */
export const VERB_WORDS = ['edged', 'crept', 'inched', 'rose', 'risen', 'climbed', 'gained', 'jumped', 'rallied', 'surged', 'soared', 'slipped', 'eased', 'dipped', 'fell', 'fallen', 'dropped', 'slid', 'tumbled', 'plunged', 'sank', 'sunk', 'ran', 'moved'];
export const PERFECT_TO_PAST = { 'has edged up': 'edged up', 'has crept': 'crept', 'has inched up': 'inched up', 'has risen': 'rose', 'has climbed': 'climbed', 'has gained': 'gained', 'has jumped': 'jumped', 'has rallied': 'rallied',
  'has surged': 'surged', 'has soared': 'soared', 'has slipped': 'slipped', 'has eased': 'eased', 'has dipped': 'dipped', 'has fallen': 'fell', 'has dropped': 'dropped', 'has slid': 'slid', 'has tumbled': 'tumbled', 'has plunged': 'plunged',
  'has sunk': 'sank', 'has barely moved': 'barely moved', 'is little changed': 'closed little changed', 'is holding steady': 'held steady' };
/** A line with present-perfect move verbs said as finished ("Gold has jumped 2.4 percent" -> "Gold jumped 2.4 percent"), for a programme played after the close. */
export const perfectToPast = t => String(t ?? '').replace(/\b(has (?:edged up|crept|inched up|risen|climbed|gained|jumped|rallied|surged|soared|slipped|eased|dipped|fallen|dropped|slid|tumbled|plunged|sunk|barely moved)|is little changed|is holding steady)\b/g, m => PERFECT_TO_PAST[m] ?? m);

// ── size in words, by |x| against the usual for the unit ('day', 'week', 'half hour', 'move') ──
const plural = u => (u === 'half hour' ? 'half hours' : `${u}s`);
function sizeOptions(x, unit) {
  const a = Math.abs(+x), u = unit, us = plural(u), gen = u === 'move';
  const norm = gen ? 'its usual size' : `a normal ${u}`, normMove = gen ? 'its usual size' : `a normal ${u}'s move`;
  if (a < 0.35) return [`well under ${normMove}`, `a fraction of ${normMove}`];
  if (a < 0.65) return [gen ? 'about half its usual size' : `about half ${normMove}`, gen ? 'roughly half its usual size' : `half a normal ${u}'s move`];
  if (a < 0.9) return [gen ? 'a touch smaller than usual' : `a little under ${normMove}`, 'a touch smaller than usual'];
  if (a < 1.15) return ['roughly its usual size', gen ? 'a typical-sized move' : `about ${normMove}`, 'a typical-sized move'];
  if (a < 1.4) return ['a touch bigger than usual', gen ? 'a bit more than its usual size' : `a bit more than ${norm}`];
  if (a < 1.75) return [gen ? 'about one and a half times the norm' : `about one and a half normal ${us}' worth`, gen ? 'half as big again as usual' : `half as big again as ${norm}`];
  if (a < 2.25) return [gen ? 'about twice its usual size' : `about twice ${norm}`, gen ? 'roughly double its usual size' : `roughly double ${norm}`];
  if (a < 2.75) return [gen ? 'well over twice its usual size' : `well over twice ${norm}`, gen ? 'about two and a half times the norm' : `about two and a half normal ${us}' worth`];
  const r = a >= 10 ? Math.round(a) : null, k = Math.floor(a), f = a - k;
  if (gen) return r != null ? [`about ${r} times the norm`] : f < 0.25 ? [`about ${word(k)} times the norm`] : f < 0.75 ? [`more than ${word(k)} times the norm`] : [`nearly ${word(k + 1)} times the norm`];
  const worth = n => `${n} normal ${us}' worth`;
  const main = r != null ? `about ${worth(r)}` : f < 0.25 ? `about ${worth(word(k))}` : f < 0.75 ? `more than ${worth(word(k))}` : `nearly ${worth(word(k + 1))}`;
  return a >= 3 ? [main, `an unusually big ${u}${r != null ? '' : `, ${f < 0.25 ? 'about' : f < 0.75 ? 'more than' : 'nearly'} ${worth(word(f < 0.75 ? k : k + 1))}`}`] : [main];
}
/** All the size phrases for x (the test checks each respects its band). */
export const sizeWords = (x, unit = 'day') => sizeOptions(x, unit);
/** Range phrases: over (true) or inside (false) the typical range, singular or plural subject. */
const RANGE = {
  over: { one: ['went further than its typical range', 'stretched beyond its normal range', 'covered more ground than a typical day'], many: ['went further than their typical range', 'stretched beyond their normal range', 'covered more ground than a typical day'] },
  inside: { one: ['stayed inside its usual range', 'kept within its normal range'], many: ['stayed inside their usual range', 'kept within their normal range'] },
};
export const OPENERS = ['The standout', 'Close behind', 'Meanwhile', 'On the other side', 'By contrast'];

/** A phrasing voice for one scene. key: anything stable for the day and scene ("2026-11-27|wkcandles"). */
export function voice(...key) {
  const seed = seedOf(...key); let n = 0; const last = new Map(), used = new Map(); let exactSaid = false;
  const pick = (pool, arr) => {
    const fresh = arr.filter(x => !(used.get(pool) ?? new Set()).has(x)), from = fresh.length ? fresh : arr.filter(x => x !== last.get(pool));
    const opts = from.length ? from : arr, x = opts[mix(seed, n++) % opts.length];
    last.set(pool, x); if (!used.has(pool)) used.set(pool, new Set()); used.get(pool).add(x);
    return x;
  };
  const vc = {
    seed, pick: arr => pick(`pick:${arr.join('|')}`, arr),
    /** The verb phrase for a move: dir 'up'|'down' (or a signed number), x its size against usual, p the spoken percent ("2.4 percent", or '' for none). */
    move(dir, x, p = '', { tense = 'past' } = {}) {
      const d = typeof dir === 'number' ? (dir > 0 ? 'up' : dir < 0 ? 'down' : 'flat') : dir, b = d === 'flat' ? 'flat' : bandOf(x), t = tense === 'perfect' ? 1 : 0;
      if (b === 'flat' || d === 'flat') { const e = pick('flat', VERBS.flat); return e[t](p, d === 'down' ? 'down' : 'up'); }
      // the words pool is shared across bands, so "climbed" once in a big band is not said again in the normal band straight after
      const arr = VERBS[d][b], words = arr.map(e => e[0]('X').split(' ')[0]), pool = `verb:${d}`;
      const seen = used.get(pool) ?? new Set(), fresh = arr.filter((e, i) => !seen.has(words[i])), opts = fresh.length ? fresh : arr.filter((e, i) => words[i] !== last.get(pool)), from = opts.length ? opts : arr;
      const e = from[mix(seed, n++) % from.length], w = e[0]('X').split(' ')[0];
      last.set(pool, w); if (!used.has(pool)) used.set(pool, new Set()); used.get(pool).add(w);
      return e[t](p);
    },
    /** The size in words. exact = the precise phrase ("5.5 times its usual weekly move"): said for the first size of the scene only. */
    size(x, unit = 'day', exact = null) {
      if (exact && !exactSaid) { exactSaid = true; return exact; }
      return pick(`size:${unit}:${sizeOptions(x, unit)[0]}`, sizeOptions(x, unit));
    },
    /** True once the scene has said its one exact multiple. */
    get exactSaid() { return exactSaid; },
    range(over, plural = false) { const r = RANGE[over ? 'over' : 'inside'][plural ? 'many' : 'one']; return pick(`range:${over}:${plural}`, r); },
    opener(i = 0) { return i === 0 ? pick('open0', ['The standout', 'First']) : pick('open', OPENERS.slice(1)); },
    /** Clauses joined as speech: two with "while" (or "and"), three or more as "a, b, and c". */
    join(a) {
      const xs = a.filter(Boolean); if (xs.length <= 1) return xs.join('');
      if (xs.length === 2) return `${xs[0]}, ${pick('join2', ['while', 'and'])} ${xs[1]}`;
      return `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`;
    },
  };
  return vc;
}

// ── market families, for list grammar ("US stocks had a huge week: ...") ──
const FAM = [
  ['US stocks', ['NQ', 'SPX500', 'US30', 'US2000']], ['stocks', ['DE30', 'UK100', 'JP225', 'EU50', 'FR40', 'HK50', 'AU200']], ['metals', ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM']],
  ['energy', ['WTI', 'BRENT', 'NATGAS']], ['crypto', ['BTCUSD', 'ETHUSD']], ['farm goods', ['SOYBEAN', 'WHEAT', 'CORN', 'SUGAR']],
];
/** The family a market key belongs to: 'US stocks', 'stocks', 'metals', 'energy', 'crypto', 'currencies', or null. */
export function groupOf(key) {
  const k = String(key ?? '').toUpperCase();
  for (const [g, ks] of FAM) if (ks.includes(k)) return g;
  return /^[A-Z]{6}$/.test(k) ? 'currencies' : null;
}
/** Items [{ key, dir }] grouped: runs of 2+ of the same family and direction first (in the order of their first member), then the rest one by one. [{ fam, items }]. */
export function groupRuns(items) {
  const out = [], by = new Map();
  for (const it of items) { const g = groupOf(it.key), k = g ? `${g}|${it.dir}` : null; if (k && by.has(k)) by.get(k).items.push(it); else { const e = { fam: g, items: [it] }; out.push(e); if (k) by.set(k, e); } }
  return out;
}
const listAnd = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/**
 * A short run of movers said as speech, not a table. items = [{ key, name (spoken), dir (+1 / -1), p (the spoken percent), x (the move against its usual), exact (the precise multiple
 * phrase, or null) }], biggest first. Markets of one family moving the same way are said together ("US stocks had a big week: the Dow surged 4.6 percent, 5.5 times its usual weekly
 * move, while the Russell climbed 5.1 percent and the S and P gained 4.1 percent, each roughly four normal weeks' worth."); the rest one by one with varied openers ("Close behind",
 * "By contrast"). sizes: false gives a size for the first mover only (a short line). The exact multiple is said once (the voice's first size); every percent the caller gives is said. Returns an array of sentences.
 */
export function moversSay(items, v, { unit = 'day', tense = 'past', first = '', sizes = true } = {}) {      // first: said before a lone first mover (a family run has its own head)
  const runs = groupRuns((items ?? []).map(it => ({ ...it, dir: it.dir > 0 ? 1 : it.dir < 0 ? -1 : 0 }))), out = [];
  const mv = it => `${it.name} ${v.move(it.dir > 0 ? 'up' : it.dir < 0 ? 'down' : 'flat', it.x, it.p, { tense })}`;
  const sizeOf = it => v.size(it.x, unit, it.exact ?? null);
  let prevDir = null;
  runs.forEach((r, i) => {
    const [a, ...rest] = r.items, lead = i === 0 ? (rest.length && r.fam ? '' : first) : `${r.items[0].dir !== prevDir && prevDir != null ? v.pick(['By contrast', 'On the other side']) : v.pick(['Close behind', 'Meanwhile', 'Behind that'])}, `;
    if (rest.length && r.fam) {
      const lo = Math.min(...r.items.map(it => Math.abs(it.x ?? 1))), adj = lo >= 3 ? 'a huge' : lo >= 1.5 ? 'a big' : lo >= 0.8 ? 'a solid' : 'a quiet';
      const had = tense === 'perfect' ? `${r.fam === 'crypto' ? 'is' : 'are'} having` : 'had';
      const head = `${r.fam} ${had} ${adj} ${unit}: ${mv(a)}, ${sizeOf(a)}`;
      const rx = rest.map(it => Math.abs(it.x ?? 1)), rlo = Math.min(...rx), rhi = Math.max(...rx), avg = rx.reduce((s, x) => s + x, 0) / rx.length;
      const shared = !sizes ? '' : rest.length === 1 ? `, ${sizeOf(rest[0])}` : rlo >= 2.75 && rhi - rlo < 0.8 ? `, each roughly ${word(Math.round(avg))} normal ${plural(unit)}' worth` : sizeOptions(rlo, unit)[0] === sizeOptions(rhi, unit)[0] ? `, each ${sizeOptions(avg, unit)[0]}` : null;
      const tail = shared != null ? `${listAnd(rest.map(mv))}${shared}` : listAnd(rest.map(it => `${mv(it)}, ${sizeOf(it)}`));
      out.push(`${lead}${head}, while ${tail}.`.replace(/^([a-z])/, m => m.toUpperCase()));
    } else out.push(`${lead}${mv(a)}${i === 0 || sizes ? `, ${sizeOf(a)}` : ''}.`.replace(/^([a-z])/, m => m.toUpperCase()));
    prevDir = r.items[0].dir;
  });
  return out;
}
/** "Two of them", "all three": a count said as a person would. */
export const eachWord = n => (n === 2 ? 'both' : `all ${word(n)}`);
export { cap1, word };
