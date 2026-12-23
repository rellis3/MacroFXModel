// js/terminal/riverTree.js: the Multiverse drawn as a BRANCHING TIMELINE TREE (the owner's reference, 2026-12-13:
// the Loki/Dr Strange look) instead of a flat fan of threads.
//
// WHY THIS IS HONEST, NOT DECORATION. /api/multiverse/cloud returns its sample paths through systematic() on the kernel
// weights (js/core/multiverse.js:269), so every drawn path carries the SAME weight: one path = one equally likely future.
// Futures that are still close together at slot s are, at that moment, the same story; they only become different stories
// where they separate. So bundling the paths and splitting a bundle where its members diverge draws the real structure:
//   - trunk thickness  = how many of today's futures travel that way (not an artistic choice);
//   - a fork           = the slot at which those futures stop agreeing;
//   - a thin filament  = a future few of the weighted past sessions support.
// Nothing is invented: every branch's spine is the mean of real past London sessions, and the leaf count always sums to
// the number of paths drawn.
//
// NOT direction. The cloud is mirror-symmetric by construction (every session enters with its reflection), so the tree is
// symmetric about the current price by design. It says how far and how soon the futures part company, never which way.
//
// Pure: no canvas, no DOM, no clock. drawTree() takes a 2D context; buildTree()/explainPath() are tested in
// js/terminal/riverTree.test.mjs.

const fin = v => typeof v === 'number' && Number.isFinite(v);

/** Mean of ids' values at slot s. */
function meanAt(paths, ids, s) {
  let t = 0, n = 0;
  for (const i of ids) { const v = paths[i].pts[s]; if (fin(v)) { t += v; n++; } }
  return n ? t / n : NaN;
}

/** Population sd of ids' values at slot s. */
function sdAt(paths, ids, s) {
  const m = meanAt(paths, ids, s);
  if (!fin(m)) return NaN;
  let t = 0, n = 0;
  for (const i of ids) { const v = paths[i].pts[s]; if (fin(v)) { t += (v - m) ** 2; n++; } }
  return n ? Math.sqrt(t / n) : NaN;
}

/** Split ids in two at slot s by their value: 1-D 2-means, seeded at the extremes, deterministic. */
function split2(paths, ids, s) {
  let lo = Infinity, hi = -Infinity;
  for (const i of ids) { const v = paths[i].pts[s]; if (fin(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
  if (!(hi > lo)) return null;
  let a = lo, b = hi;
  for (let it = 0; it < 12; it++) {
    let sa = 0, na = 0, sb = 0, nb = 0;
    for (const i of ids) {
      const v = paths[i].pts[s]; if (!fin(v)) continue;
      if (Math.abs(v - a) <= Math.abs(v - b)) { sa += v; na++; } else { sb += v; nb++; }
    }
    if (!na || !nb) return null;
    const a2 = sa / na, b2 = sb / nb;
    if (a2 === a && b2 === b) break;
    a = a2; b = b2;
  }
  const A = [], B = [];
  for (const i of ids) {
    const v = paths[i].pts[s];
    if (!fin(v)) { (A.length <= B.length ? A : B).push(i); continue; }
    (Math.abs(v - a) <= Math.abs(v - b) ? A : B).push(i);
  }
  return A.length && B.length ? [A, B] : null;
}

/**
 * Bundle `paths` into a branching tree.
 * A bundle runs forward from its start slot and forks at the first slot where its members' spread exceeds BOTH
 * `splitSd` x the spread of the whole cloud at 22:00 (so a fork means "these futures are now a meaningful part of the
 * day's whole disagreement", and the trunk cannot fork at slot 0 merely because it contains everything) AND `minAbs` x
 * `scale`, one sigma in price units (so futures sitting within a few hundredths of a sigma of each other are one story,
 * however the numbers round). Bundles below `minLeaf` members, or past `maxDepth`, run to the end without forking.
 * Returns { branches, n, slots, depth }: each branch is { s0, s1, y: [price per slot s0..s1], w, share, depth, parent, leaf }.
 */
export function buildTree(paths, { minLeaf = 6, splitSd = 0.62, maxDepth = 7, minRun = 2, scale = null, minAbs = 0.06 } = {}) {
  const list = (paths ?? []).filter(p => Array.isArray(p?.pts) && p.pts.length);
  const n = list.length;
  if (!n) return { branches: [], n: 0, slots: 0, depth: 0 };
  const slots = Math.min(...list.map(p => p.pts.length));
  const all = list.map((_, i) => i);
  const wide = [];                                                   // spread of the whole cloud at each slot
  for (let s = 0; s < slots; s++) wide.push(sdAt(list, all, s));
  const ref = wide[slots - 1];                                       // the day's whole disagreement, by 22:00
  const floor = minAbs * (fin(scale) && scale > 0 ? scale : (fin(ref) ? ref : 0));
  const branches = [];
  let maxDepthSeen = 0;

  const walk = (ids, s0, depth, parent) => {
    maxDepthSeen = Math.max(maxDepthSeen, depth);
    let cut = -1;
    if (ids.length >= minLeaf && depth < maxDepth) {
      for (let s = s0 + minRun; s < slots; s++) {
        const sd = sdAt(list, ids, s);
        if (fin(sd) && fin(ref) && ref > 0 && sd > splitSd * ref && sd > floor) { cut = s; break; }
      }
    }
    const s1 = cut < 0 ? slots - 1 : cut;
    const y = [];
    for (let s = s0; s <= s1; s++) y.push(meanAt(list, ids, s));
    const idx = branches.length;
    // yJoin: where this bundle leaves its parent. A child's own mean at the fork slot is NOT its parent's mean there,
    // so without this the branches float free instead of growing out of the trunk.
    const yJoin = parent >= 0 ? branches[parent].y[branches[parent].y.length - 1] : y[0];
    branches.push({ s0, s1, y, yJoin, w: ids.length, share: ids.length / n, depth, parent, leaf: cut < 0, ids });
    if (cut < 0) return idx;
    const parts = split2(list, ids, cut);
    if (!parts) { branches[idx].leaf = true; branches[idx].s1 = slots - 1; const yy = []; for (let s = s0; s <= slots - 1; s++) yy.push(meanAt(list, ids, s)); branches[idx].y = yy; return idx; }
    for (const part of parts) walk(part, cut, depth + 1, idx);
    return idx;
  };
  walk(all, 0, 0, -1);
  const leaves = branches.filter(b => b.leaf).reduce((t, b) => t + b.w, 0);
  return { branches, n, slots, depth: maxDepthSeen, leaves, src: list };   // src: the paths the ids index into (the input minus any without points), so an explainer never reads the wrong day
}

/**
 * Why a given past session is (or is not) the line: its kernel weight broken into the six things the kernel actually
 * measures. `lib` rows are the library's own feature values for that day, `today` the same features for today.
 * Returns the parts in descending "cost" order, each a multiplier in (0, 1]: 1.0 = this feature matched today exactly.
 */
export function explainPath(day, today, kernel) {
  if (!day || !today || !kernel) return null;
  // The core spells its constants in camelCase (js/core/multiverse.js KERNEL); the snake spellings are the older local names.
  const k0 = kernel, K = { bw_volmom: k0.bwVolmom ?? k0.bw_volmom, bw_range: k0.bwRange ?? k0.bw_range, bw_rv: k0.bwRv ?? k0.bw_rv,
    rv_eps: k0.rvEps ?? k0.rv_eps, tag_miss: k0.tagMiss ?? k0.tag_miss, wd_miss: k0.wdMiss ?? k0.wd_miss, half_life_years: k0.halfLifeYears ?? k0.half_life_years };
  const parts = [];
  const g = (x, bw) => Math.exp(-0.5 * (x / bw) ** 2);
  if (fin(day.volmom) && fin(today.volmom) && day.volmom > 0 && today.volmom > 0)
    parts.push({ id: 'volmom', label: 'volatility momentum', v: g(Math.log(today.volmom / day.volmom), K.bw_volmom),
      detail: `${day.volmom.toFixed(2)} vs today ${today.volmom.toFixed(2)}` });
  if (fin(day.range) && fin(today.range))
    parts.push({ id: 'range', label: 'range travelled so far (in σ, the cloud\'s own kernel scale; not the range-used figure)', v: g(today.range - day.range, K.bw_range),
      detail: `${day.range.toFixed(2)}σ vs today ${today.range.toFixed(2)}σ` });
  if (fin(day.rv) && fin(today.rv))
    parts.push({ id: 'rv', label: 'realised vol so far', v: g(Math.log((today.rv + K.rv_eps) / (day.rv + K.rv_eps)), K.bw_rv),
      detail: `${day.rv.toFixed(2)} vs today ${today.rv.toFixed(2)}` });
  if (day.tag != null && today.tag != null)
    parts.push({ id: 'tag', label: 'calendar day', v: day.tag === today.tag ? 1 : K.tag_miss,
      detail: day.tag === today.tag ? 'same kind of calendar day' : 'a different kind of calendar day' });
  if (day.wd != null && today.wd != null)
    parts.push({ id: 'wd', label: 'weekday', v: day.wd === today.wd ? 1 : K.wd_miss,
      detail: day.wd === today.wd ? 'same weekday' : 'a different weekday' });
  if (fin(day.ageYears))
    parts.push({ id: 'age', label: 'how long ago', v: 0.5 ** (day.ageYears / K.half_life_years),
      detail: `${day.ageYears.toFixed(1)} years ago` });
  const weight = parts.reduce((t, p) => t * p.v, 1);
  parts.sort((a, b) => a.v - b.v);
  return { date: day.date, mirror: !!day.mirror, weight, parts,
    worst: parts[0] ?? null, best: parts[parts.length - 1] ?? null };
}

/** One plain sentence for a thread: what kept it in, or what pushed it out. */
export function explainWords(e, chosen = false) {
  if (!e) return '';
  const pct = v => `${Math.round(v * 100)}%`;
  const head = `${e.date}${e.mirror ? ' (mirrored)' : ''}`;
  if (chosen) return `${head} is THE LINE: the most typical of all the futures once the tested layers are laid on. Its weight is ${e.weight.toExponential(1)} — closest match: ${e.best.label} (${pct(e.best.v)}).`;
  const w = e.worst;
  return `${head} carries weight ${e.weight.toExponential(1)}. What held it back most: ${w.label} — ${w.detail} (${pct(w.v)} of full weight). Closest match: ${e.best.label} (${pct(e.best.v)}).`;
}

/**
 * WHY THIS BRANCH. A branch is a bundle of equally weighted futures, so it is explained by what its members have in
 * common and by the one the kernel liked best. `paths` is the cloud's own path list (each carrying the six kernel
 * features), `today`/`kernel` come from the same payload (todayK, kernel), `chosenDate` marks the gold line.
 * Nothing here re-weights anything: it reads the numbers the engine already used.
 */
export function explainBranch(tree, b, paths, today, kernel, chosenDate = null, price = null) {
  if (!tree || !b || !paths?.length) return null;
  const src = tree.src ?? paths, ids = b.ids ?? [], mine = ids.map(i => src[i]).filter(Boolean);
  if (!mine.length) return null;
  const ex = mine.map(p => explainPath(p, today, kernel)).filter(Boolean);
  if (!ex.length) return null;
  const byW = [...ex].sort((a, c) => c.weight - a.weight);
  const holds = new Map();                                  // the feature that costs this bundle the most, counted over its members
  for (const e of ex) if (e.worst) holds.set(e.worst.id, (holds.get(e.worst.id) ?? 0) + 1);
  const common = [...holds.entries()].sort((a, c) => c[1] - a[1])[0] ?? null;
  const dates = [...new Set(mine.map(p => p.date))];
  const carriesLine = !!chosenDate && dates.includes(chosenDate);
  // THE WHOLE FUTURE THIS BOUGH STANDS FOR, IN PRICE. A branch holds only the slots since it parted company, so on its own
  // it starts mid-air; the spine walks the parent chain back to the gate, giving the price path from now to 22:00 and with
  // it the end, and the highest and lowest the bundle's mean reaches on the way. Means of real sessions, not a forecast.
  const spine = [];
  for (let i = tree.branches.indexOf(b), guard = 0; i >= 0 && guard < 64; i = tree.branches[i].parent, guard++) {
    const seg = tree.branches[i];
    for (let s = seg.s0; s <= seg.s1; s++) if (spine[s] === undefined) spine[s] = seg.y[s - seg.s0];
  }
  const run = spine.filter(fin);
  const end = b.y[b.y.length - 1];
  return { n: mine.length, share: b.share, s0: b.s0, s1: b.s1, depth: b.depth, end,
    hi: run.length ? Math.max(...run) : NaN, lo: run.length ? Math.min(...run) : NaN,
    price: fin(price) ? price : NaN, move: fin(price) && fin(end) ? end - price : NaN, spine,
    best: byW[0], worst: byW[byW.length - 1], dates, carriesLine,
    holdBack: common ? { id: common[0], label: ex.find(e => e.worst?.id === common[0]).worst.label, share: common[1] / ex.length } : null };
}

/** Plain words for a branch: how many futures take it, when it parted company, and what marks the days on it. */
export function branchWords(x, hhmm = s => `slot ${s}`, fmt = v => String(Math.round(v * 1e5) / 1e5)) {
  if (!x) return '';
  const pct = v => `${Math.round(v * 100)}%`;
  const head = x.depth === 0
    ? `THE TRUNK: every one of today's futures starts here and holds together until ${hhmm(x.s1 + 1)}.`
    : `${pct(x.share)} of today's futures take this branch. It parts from its parent at ${hhmm(x.s0)} and runs to ${hhmm(x.s1 + 1)}.`;
  // WHERE IT GOES, IN PRICE. The owner, 2026-12-13: "is there no prices included in this analysis? Even price right now?"
  // This is the bundle's own mean path, so it is a description of those past sessions, not a call: the cloud carries every
  // session with its mirror, so a bough the same distance the other way is in there too. That is why it says how far, not which way.
  let where = '';
  if (fin(x.end)) {
    const mv = fin(x.move) ? ` ${x.move >= 0 ? 'up' : 'down'} ${fmt(Math.abs(x.move))}${fin(x.price) && x.price ? ` (${x.move >= 0 ? '+' : '-'}${(Math.abs(x.move) / Math.abs(x.price) * 100).toFixed(2)}%)` : ''} from ${fmt(x.price)} now` : '';
    const band = fin(x.hi) && fin(x.lo) && x.hi !== x.lo ? `, after running between ${fmt(x.lo)} and ${fmt(x.hi)} on the way` : '';
    where = ` Follow it and today ends at ${fmt(x.end)}${mv}${band}. Its mirror runs the same distance the other way: the cloud holds both.`;
  }
  const line = x.carriesLine ? ' The gold line runs inside it.' : '';
  const hold = x.holdBack ? ` What costs these days the most weight: ${x.holdBack.label} (worst feature for ${pct(x.holdBack.share)} of them).` : '';
  const best = x.best ? ` Its best-matching day is ${x.best.date}${x.best.mirror ? ' (mirrored)' : ''}: ${x.best.best.label} ${pct(x.best.best.v)}, ${x.best.worst.label} ${pct(x.best.worst.v)}.` : '';
  return head + where + line + hold + best;
}

/** Mean of each kernel feature's multiplier over a set of explainPath results, by feature id. */
function featMeans(ex) {
  const m = new Map();
  for (const e of ex) for (const p of e.parts) { const a = m.get(p.id) ?? { label: p.label, t: 0, n: 0 }; a.t += p.v; a.n++; m.set(p.id, a); }
  for (const a of m.values()) a.mean = a.n ? a.t / a.n : NaN;
  return m;
}

/**
 * THE FORKS ALONG THE LINE (owner, 2026-12-14: "fly the path with every decisional point where price dissects, we explain
 * why we chose the path we did instead of veering off the other directions").
 *
 * The gold line is ONE REAL PAST SESSION, so nothing decides anything at a fork: a fork is the slot at which the futures
 * that were travelling with it stop agreeing, and the line carries on inside one of the two groups. This walks the tree
 * from the trunk, at each fork follows whichever child the line's own prices sit nearer to, and keeps BOTH sides, so a
 * reader can be shown where the line went, where the other group went, and what actually separates the two sets of days.
 *   chosenPts  the line's prices per future slot (d.chosen.pts), same indexing as a branch's y
 * Returns [{ slot, tookIdx, otherIdx, took, other, sep }], one per fork, trunk outward; `sep` is the kernel feature whose
 * mean multiplier differs most between the two groups (the honest answer to "why that side and not the other").
 */
export function forkWalk(tree, chosenPts, today, kernel, price = null) {
  const bs = tree?.branches ?? [];
  if (!bs.length || !Array.isArray(chosenPts) || !chosenPts.length) return [];
  const kids = new Map();
  bs.forEach((b, i) => { if (b.parent >= 0) { if (!kids.has(b.parent)) kids.set(b.parent, []); kids.get(b.parent).push(i); } });
  /** How far the line runs from a branch's spine over the branch's own slots (mean |difference|). */
  const away = b => {
    let t = 0, n = 0;
    for (let s = b.s0; s <= b.s1; s++) { const v = b.y[s - b.s0], c = chosenPts[s]; if (fin(v) && fin(c)) { t += Math.abs(v - c); n++; } }
    return n ? t / n : Infinity;
  };
  const side = i => {
    const b = bs[i], ex = (b.ids ?? []).map(j => (tree.src ?? [])[j]).filter(Boolean).map(p => explainPath(p, today, kernel)).filter(Boolean);
    return { idx: i, x: explainBranch(tree, b, tree.src ?? [], today, kernel, null, price), means: featMeans(ex) };
  };
  const out = [];
  let at = bs.findIndex(b => b.parent < 0);
  for (let guard = 0; at >= 0 && guard < 64; guard++) {
    const ch = kids.get(at) ?? [];
    if (ch.length < 2) break;
    const ranked = [...ch].sort((a, b) => away(bs[a]) - away(bs[b]));
    const took = side(ranked[0]), other = side(ranked[1]);
    let sep = null;
    for (const [id, a] of took.means) {
      const b = other.means.get(id); if (!b || !fin(a.mean) || !fin(b.mean)) continue;
      const gap = Math.abs(a.mean - b.mean);
      if (!sep || gap > sep.gap) sep = { id, label: a.label, gap, took: a.mean, other: b.mean };
    }
    out.push({ slot: bs[ranked[0]].s0, tookIdx: ranked[0], otherIdx: ranked[1], took: took.x, other: other.x, sep });
    at = ranked[0];
  }
  return out;
}

/**
 * Plain words for one fork: where the futures part, where each group goes, and what separates the two sets of days.
 * `alike`: below this gap in the best-separating feature, the two groups are NOT meaningfully different days and the
 * words say so instead of naming a feature. Without that guard the panel reports the largest gap even when the largest
 * gap is five points, which reads as an explanation and is not one. When the line's side scores WORSE on the feature
 * named, that is said too, because the alternative implies the feature is why the line is there.
 */
export function forkWords(f, hhmm = s => `slot ${s}`, fmt = v => String(v), total = null, alike = 0.08) {
  if (!f?.took || !f?.other) return '';
  const pct = v => `${Math.round(v * 100)}%`, n = x => (total ? `${x.n} of ${total}` : `${x.n}`);
  const goes = x => (fin(x.end) ? `${fmt(x.end)}${fin(x.move) ? ` (${x.move >= 0 ? '+' : '-'}${fmt(Math.abs(x.move))})` : ''}` : 'no close');
  // "chose" is the owner's word and the wrong one for what happens here, so the panel says what does happen instead.
  const head = `${hhmm(f.slot)} · the futures travelling together stop agreeing. ${n(f.took)} (${pct(f.took.share)}) carry on to ${goes(f.took)} by 22:00; ${n(f.other)} (${pct(f.other.share)}) go the other way, to ${goes(f.other)}. Each of those is that group's own average.`;
  const line = ` The gold line stays with the ${f.took.n >= f.other.n ? 'larger' : 'smaller'} group. Nothing picks a side here: the line is one real past session and these are the sessions still with it.`;
  let why = '';
  if (f.sep && f.sep.gap >= alike) {
    why = ` What most separates the two sets of days: ${f.sep.label} — the line's side averages ${pct(f.sep.took)} of full weight on it, the other side ${pct(f.sep.other)}.`;
    if (f.sep.took < f.sep.other) why += ' So on that feature the line\'s side is the weaker of the two: it is here on the rest of its weight, not on this.';
  } else if (f.sep) {
    why = ` The two sets of days look alike to the kernel: no feature separates them by more than ${pct(f.sep.gap)} of full weight. What parts them here is where they travelled, not what kind of days they were.`;
  }
  const mir = ' Both groups are in the cloud with their mirrors, so the same two distances exist the other way round.';
  return head + line + why + mir;
}

/** Nearest branch to a canvas point, for click/hover. `map` converts (slot, price) -> {x, y}. */
export function pickBranch(tree, map, px, py, tol = 14) {
  let best = null, bd = tol * tol;
  for (const b of tree?.branches ?? []) {
    for (let s = b.s0; s <= b.s1; s++) {
      const p = map(s, b.y[s - b.s0]);
      if (!p) continue;
      const d = (p.x - px) ** 2 + (p.y - py) ** 2;
      if (d < bd) { bd = d; best = b; }
    }
  }
  return best;
}

/**
 * Draw the tree. `map(slot, price) -> {x, y}` places a point; the caller owns the axes, so this works for the terminal
 * panel and for a Helix full-screen alike. Thickness is sqrt(share) so a trunk reads as a trunk without a thin branch
 * vanishing. Glow is additive, drawn thickest-first so the fine filaments sit on top.
 */
/** A polyline drawn through its own midpoints: branches peel away from the trunk instead of stepping at right angles. */
function stroke(ctx, p) {
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
  ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
}

export function drawTree(ctx, tree, map, opts = {}) {
  const C = { fil: 'lightskyblue', glow: 'steelblue', gold: 'goldenrod', ...(opts.C ?? {}) };   // named fallbacks only; the caller passes the theme's tokens in opts.C (themeTokens guard)
  const maxW = opts.maxWidth ?? 9, alpha = opts.alpha ?? 1, reveal = Math.max(0, Math.min(1, opts.reveal ?? 1));
  const upto = tree.slots ? (tree.slots - 1) * reveal : 0;
  const order = [...(tree.branches ?? [])].sort((a, b) => b.w - a.w);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = opts.additive === false ? prev : 'lighter';
  for (const pass of [0, 1]) {                                        // 0 = soft glow, 1 = bright core
    for (const b of order) {
      if (b.s0 > upto) continue;
      const w = Math.max(0.35, Math.sqrt(b.share) * maxW);
      const pts = [];
      let from = b.s0;
      if (b.parent < 0 && opts.origin) pts.push(opts.origin);          // the trunk grows out of "now"
      if (b.parent >= 0 && fin(b.yJoin)) {                            // start at the fork on the parent, so the tree connects
        const j = map(b.s0, b.yJoin);
        // ...and let the branch peel away over the next slot rather than jumping vertically at the fork's own x
        if (j) { pts.push(j); from = b.s0 + 1; }
      }
      for (let s = from; s <= Math.min(b.s1, Math.ceil(upto)); s++) {
        const p = map(s, b.y[s - b.s0]);
        if (p) pts.push(p);
      }
      if (pts.length < 2) continue;
      ctx.beginPath();
      stroke(ctx, pts);
      if (pass === 0) { ctx.strokeStyle = C.glow; ctx.lineWidth = w * 3.2; ctx.globalAlpha = 0.12 * alpha; }
      else { ctx.strokeStyle = C.fil; ctx.lineWidth = w; ctx.globalAlpha = (0.30 + 0.55 * Math.sqrt(b.share)) * alpha; }
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = prev;
  ctx.restore();
  return tree;
}
