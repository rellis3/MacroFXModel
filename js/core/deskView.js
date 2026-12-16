// js/core/deskView.js: CORE BRAIN, layer 6 (a view). Surface: THE MORNING, REPLAYED — the screen, not the write-up.
//
// WHY THIS FILE EXISTS (owner, 2026-12-16: "show me what to look for, highlight the info and a sentence on what is being looked at and what was
// found, then move on ... each stage actually show me what numbers are looked at"). The first build walked the morning as PROSE, which is what the
// desk wrote, not what the desk looked at. The numbers it looked at are stored too: `desk_pack_<date>` keeps every feed's actual payload, per
// analyst, for all 34 mornings. This file is what turns one of those payloads into a screen.
//
// THE TRICK, AND WHY IT IS HONEST. An analyst's point carries its claim and the feed it cites. The claim quotes numbers ("risk axis score -0.62 ...
// USD axis +0.93"). So we take the numbers OUT of the claim and look for those exact values INSIDE the cited feed. Where one is found, we know the
// field it came from — `axes.risk.score` — and we can show the reader the number in its own habitat with its neighbours. Nothing is paraphrased and
// nothing is generated: a highlight is only drawn where the analyst's figure is literally present in the data it cited. A quoted figure we cannot
// find is reported as NOT FOUND IN THIS FEED rather than quietly dropped, because "the analyst cited a number that is not in the feed it named" is
// exactly the thing a reader should be able to see.
//
// THEN WE PRUNE. A feed can be 58 KB; the reader wants the five numbers and their context. `focus()` keeps only the branches on the way to a traced
// value, and at the last container keeps that container's SIBLINGS, so `axes.risk.score` brings the other four axes with it. That is the picture a
// person actually wants: the thing quoted, next to the things it is being compared with.
//
// PANELS ARE SHAPE-DRIVEN, NOT FEED-DRIVEN. There are 107 feeds and no appetite for 107 bespoke renderers, so `panels()` reads the SHAPE of the
// pruned tree: sibling objects that each carry one number become bars; an array of numbers or of {d,v} becomes a series; an array of flat objects
// becomes rows; anything else becomes a key-value list. A feed that gains a field still renders.
//
// Pure: no fetch, no clock. Tested in js/core/deskView.test.mjs.

export const DATASET = 'desk-view', VERSION = 'core-dv-1';

export const MAX_NODES = 4000;      // how much of a payload is indexed before we stop; a 58 KB feed is ~3k leaves
export const MAX_ARRAY = 60;        // how far into an array a value is still worth tracing
export const MAX_PANEL_ROWS = 14;
const SCORE_KEYS = ['score', 'value', 'v', 'level', 'z', 'pct', 'bp', 'chg'];

const isNum = x => typeof x === 'number' && Number.isFinite(x);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

// ── the numbers in a sentence ────────────────────────────────────────────────
/**
 * Every number a claim quotes, longest first so "-0.62" is matched before "0.6".
 * Bare one- and two-digit integers are dropped: "3/4 inputs" and "2026" would otherwise match half the payload by luck.
 */
export function numbersIn(text) {
  const raw = String(text ?? '').match(/[-+]?\d+(?:\.\d+)?/g) ?? [];
  const keep = raw.filter(t => {
    if (t.includes('.')) return true;                       // a decimal is specific enough to trace
    if (!/^[-+]/.test(t)) return false;                     // an UNSIGNED integer is nearly always a name or a count:
    return t.replace(/^[-+]/, '').length >= 2;              // "S&P 500", "NAS100", "JP225", "3/4 inputs" — never a reading
  });
  return [...new Set(keep)].sort((a, b) => b.length - a.length);
}

/** Every numeric leaf of a payload, indexed by the exact text of its value, with the path it sits at. */
export function indexNumbers(data, { maxNodes = MAX_NODES, maxArray = MAX_ARRAY } = {}) {
  const idx = new Map();
  let n = 0;
  const add = (v, path) => {
    for (const form of new Set([String(v), Number.isInteger(v) ? String(v) : v.toFixed(2)])) {
      if (!idx.has(form)) idx.set(form, []);
      const at = idx.get(form);
      if (at.length < 6) at.push(path);
    }
  };
  const walk = (o, path) => {
    if (n++ > maxNodes) return;
    if (isNum(o)) return add(o, path);
    if (Array.isArray(o)) { for (let i = 0; i < Math.min(o.length, maxArray); i++) walk(o[i], `${path}[${i}]`); return; }
    if (isObj(o)) for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(data, '');
  return idx;
}

/**
 * Where a figure appears inside the feed's TEXT rather than as a field of its own. A lot of what an analyst quotes is
 * written into a feed's own prose ("VIX +3.9 -> USD/JPY +1.0%, against the textbook direction"), and the sentence it
 * came from is as good a thing to put on the screen as a number would have been.
 */
export function findInStrings(data, token, { maxNodes = MAX_NODES, maxArray = MAX_ARRAY, limit = 3 } = {}) {
  const bare = token.replace(/^\+/, '');
  const rx = new RegExp(`(^|[^\\d.])\\${'+'}?${bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d.])`);
  const out = [];
  let n = 0;
  const walk = (o, path) => {
    if (n++ > maxNodes || out.length >= limit) return;
    if (typeof o === 'string') { if (o.length < 400 && rx.test(o)) out.push({ path, text: o }); return; }
    if (Array.isArray(o)) { for (let i = 0; i < Math.min(o.length, maxArray); i++) walk(o[i], `${path}[${i}]`); return; }
    if (isObj(o)) for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(data, '');
  return out;
}

/**
 * Where each number in the claim actually lives in the feed it cited. `found: false` is kept and shown:
 * a figure quoted from a feed that does not contain it is worth a reader's attention, not a silent drop.
 */
export function traceClaim(claim, data, opts = {}) {
  const idx = indexNumbers(data, opts);
  return numbersIn(claim).map(token => {
    const bare = token.replace(/^\+/, '');
    const all = idx.get(bare) ?? idx.get(token) ?? [];
    const paths = [...all].sort((a, b) => splitPath(a).length - splitPath(b).length || a.length - b.length);
    const inText = paths.length ? [] : findInStrings(data, token, opts);
    return { token, value: Number(token), paths, inText, found: paths.length > 0 || inText.length > 0, asText: !paths.length && inText.length > 0 };
  });
}

// ── pruning ──────────────────────────────────────────────────────────────────
export function splitPath(p) { return String(p ?? '').match(/[^.[\]]+/g) ?? []; }
const at = (o, parts) => parts.reduce((x, k) => (x == null ? x : Array.isArray(x) ? x[+k] : x[k]), o);

const SMALL = 400;   // a sibling bigger than this is replaced by a marker rather than copied in
function compact(v) {
  if (typeof v === 'string') return v.length <= SMALL ? v : v.slice(0, SMALL) + '…';
  if (v == null || isNum(v) || typeof v === 'boolean') return v;
  let size = 0;
  try { size = JSON.stringify(v).length; } catch { return '[unserialisable]'; }
  if (size <= SMALL) return v;
  return Array.isArray(v) ? { _elided: `${v.length} items` } : { _elided: `${Object.keys(v).length} fields` };
}

/**
 * The feed, cut down to what was quoted plus the company it is read against.
 *
 * For each traced path we keep the branch down to the quoted field's PARENT and all of that parent's fields. Then, if
 * the GRANDPARENT holds several siblings of the same shape — five axes, eight currencies, six gauges — we keep those
 * too, because a reading means nothing without the others it is being compared with. Quoting `axes.risk.score`
 * therefore puts all five axes on the screen, which is the picture a person actually wants.
 */
export function focus(data, paths) {
  const out = {};
  for (const p of paths ?? []) {
    const parts = splitPath(p);
    if (!parts.length) continue;
    const leafKey = parts[parts.length - 1];
    const parentPath = parts.slice(0, -1);
    const parent = at(data, parentPath);
    if (parent == null) continue;

    // the siblings-of-the-parent case: a grandparent whose children share this parent's shape
    const gp = parentPath.length ? at(data, parentPath.slice(0, -1)) : null;
    const parentKey = parentPath[parentPath.length - 1];

    // THE RECORD-IN-A-LIST CASE (2026-12-16). `flags[2].value` used to land here with an ARRAY grandparent, which `isObj`
    // rejects, so no siblings were kept and the branch was rebuilt as an object keyed "2" — a shape `panels()` draws
    // nothing from. On the page that was a blank panel; in the 3D sim it is a monitor that comes up empty, which reads as
    // missing data when the figure was found. A record inside a list is read against the OTHER records in that list, so
    // the list is kept whole (capped) under its own key and becomes a rows panel with the quoted cell marked.
    if (Array.isArray(gp) && isObj(parent) && /^\d+$/.test(String(parentKey))) {
      let cur = out;
      const upto = parentPath.slice(0, -1);
      for (const kk of upto.slice(0, -1)) cur = (cur[kk] ??= {});
      const listKey = upto[upto.length - 1];
      if (listKey != null && !(listKey in cur)) cur[listKey] = gp.slice(0, MAX_ARRAY).map(r => (isObj(r) ? Object.fromEntries(Object.entries(r).map(([k2, v2]) => [k2, compact(v2)])) : compact(r)));
      continue;
    }
    const kin = isObj(gp) && isObj(parent)
      ? Object.entries(gp).filter(([k, v]) => k !== parentKey && isObj(v) && Object.keys(v).some(kk => kk in parent))
      : [];

    if (kin.length >= 1) {
      let cur = out;
      for (const k of parentPath.slice(0, -1)) cur = (cur[k] ??= {});
      cur[parentKey] = Object.fromEntries(Object.entries(parent).map(([k, v]) => [k, compact(v)]));
      for (const [k, v] of kin) if (!(k in cur)) cur[k] = Object.fromEntries(Object.entries(v).map(([kk, vv]) => [kk, compact(vv)]));
      continue;
    }

    let cur = out;
    for (const k of parentPath) cur = (cur[k] ??= {});
    if (isObj(parent)) for (const [k, v] of Object.entries(parent)) { if (!(k in cur)) cur[k] = compact(v); }
    else if (Array.isArray(parent)) cur[leafKey] = compact(parent[+leafKey]);
    else cur[leafKey] = parent;
  }
  return out;
}

// ── panels ───────────────────────────────────────────────────────────────────
const numKeyOf = o => (isObj(o) ? SCORE_KEYS.find(k => isNum(o[k])) : null);
const labelOf = o => (isObj(o) ? ['label', 'name', 'text', 'id', 'title'].map(k => o[k]).find(v => typeof v === 'string') : null);
const pathOf = (base, k) => (base ? `${base}.${k}` : k);

/**
 * Render instructions for a pruned tree. One pass, shape-driven:
 *   bars   a node whose children are objects that each carry one number (axes, gauges, scores)
 *   series an array of numbers, or of {d,v} / {date,value} points
 *   rows   an array of flat objects
 *   kv     anything else: the leaf values, in order
 * `hot` is the set of traced value strings, so the renderer can mark the ones the analyst actually quoted.
 */
export function panels(tree, hot = new Set(), base = '', depth = 0) {
  const out = [];
  if (!isObj(tree) || depth > 4) return out;
  const leaves = [], children = Object.entries(tree);

  const barable = children.filter(([, v]) => numKeyOf(v));
  if (barable.length >= 2) {
    out.push({ kind: 'bars', title: base || 'values', path: base,
      items: barable.slice(0, MAX_PANEL_ROWS).map(([k, v]) => {
        const nk = numKeyOf(v);
        return { key: k, value: v[nk], field: nk, path: pathOf(base, `${k}.${nk}`),
          hot: hot.has(String(v[nk])), note: labelOf(v) ?? null,
          sub: Array.isArray(v.inputs) ? v.inputs.slice(0, 4).map(i => ({ text: labelOf(i) ?? '', value: isNum(i?.v) ? i.v : null })) : [],
          extra: Object.entries(v).filter(([kk, vv]) => kk !== nk && (typeof vv === 'string' || isNum(vv))).slice(0, 2).map(([kk, vv]) => `${kk} ${vv}`) };
      }) });
  }

  for (const [k, v] of children) {
    const p = pathOf(base, k);
    if (barable.some(([bk]) => bk === k)) continue;
    if (Array.isArray(v)) {
      const nums = v.filter(isNum);
      if (nums.length >= 4 && nums.length === v.length) { out.push({ kind: 'series', title: k, path: p, points: v.slice(-120), hot: v.some(x => hot.has(String(x))) }); continue; }
      // A LIST OF RECORDS IS NOT ALWAYS A SERIES (2026-12-16). `[{name, state, value} x4]` was drawn as a 4-point line,
      // which is a chart of nothing: the x axis was the order the flags happen to be listed in. A series needs a
      // time key (d / date / t / ts / time) or OHLC bars; a record that carries a NAME instead is a row.
      const pts = v.filter(x => isObj(x) && (isNum(x.v) || isNum(x.value) || isNum(x.close)));
      const dated = pts.filter(x => x.d != null || x.date != null || x.t != null || x.ts != null || x.time != null || isNum(x.close));
      if (pts.length >= 4 && dated.length > pts.length / 2) {
        out.push({ kind: 'series', title: k, path: p, hot: false,
          points: pts.slice(-120).map(x => (isNum(x.v) ? x.v : isNum(x.value) ? x.value : x.close)),
          labels: pts.slice(-120).map(x => x.d ?? x.date ?? x.t ?? null) });
        continue;
      }
      const flat = v.filter(x => isObj(x) && !Object.values(x).some(y => isObj(y) || Array.isArray(y)));
      if (flat.length) {
        const cols = [...new Set(flat.flatMap(r => Object.keys(r)))].slice(0, 6);
        out.push({ kind: 'rows', title: k, path: p, cols,
          items: flat.slice(0, MAX_PANEL_ROWS).map(r => ({ cells: cols.map(c => ({ v: r[c] ?? null, hot: hot.has(String(r[c])) })) })) });
        continue;
      }
      if (v.length) leaves.push({ key: k, value: `${v.length} items`, path: p, hot: false });
      continue;
    }
    if (isObj(v)) {
      if (v._elided) { leaves.push({ key: k, value: v._elided, path: p, hot: false, elided: true }); continue; }
      out.push(...panels(v, hot, p, depth + 1));
      continue;
    }
    if (v != null) leaves.push({ key: k, value: v, path: p, hot: hot.has(String(v)) });
  }

  if (leaves.length) {
    const ranked = [...leaves].sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0));
    const keep = ranked.filter(l => l.hot).length ? Math.min(ranked.length, 8) : Math.min(ranked.length, MAX_PANEL_ROWS);
    out.unshift({ kind: 'kv', title: base || 'readings', path: base, items: ranked.slice(0, keep), of: leaves.length });
  }
  return out;
}

// ── the whole scene ──────────────────────────────────────────────────────────
/** The top of a payload, for a feed whose quoted numbers could not be located: better a real reading than a blank screen. */
export function shallow(data, { keys = 14 } = {}) {
  if (!isObj(data)) return {};
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(data)) {
    if (k === 'ok' || /^(fetchedAt|generatedAt|computed_at|at|updatedAt)$/.test(k)) continue;
    if (n++ >= keys) break;
    out[k] = compact(v);
  }
  return out;
}

/** The feed ids an analyst's point cites. The field is free text: "fomc/latest; speech-drift" is two feeds. */
export function citedFeeds(point) {
  return String(point?.evidence ?? '').split(/[;,]/).map(s => s.trim()).filter(Boolean);
}

/**
 * The analyst cites a feed by name, sometimes with the row inside it ("desk-watch watch-breadth-all-down").
 * Resolve to the longest feed id the pack actually holds, and keep the rest as the row it meant.
 */
export function resolveFeed(cited, available) {
  const ids = Array.isArray(available) ? available : Object.keys(available ?? {});
  if (ids.includes(cited)) return { id: cited, within: null };
  const hit = ids.filter(id => cited.startsWith(id + ' ') || cited.startsWith(id + '/') || cited.startsWith(id + ':'))
    .sort((a, b) => b.length - a.length)[0];
  if (hit) return { id: hit, within: cited.slice(hit.length).trim() || null };
  const loose = ids.filter(id => cited.split(/\s+/)[0] === id)[0];
  return loose ? { id: loose, within: cited.split(/\s+/).slice(1).join(' ') || null } : { id: cited, within: null };
}

/** The one line under the picture: what is being looked at, and what was found. The finding is the analyst's own words. */
export function caption(point, feedIds) {
  const claim = String(point?.claim ?? '').trim();
  const colon = claim.indexOf(': ');
  const found = colon > 20 && colon < 160 ? claim.slice(colon + 2) : claim;
  return { looking: feedIds.length ? feedIds.join(' + ') : 'no feed named', found: found.replace(/\s+/g, ' ') };
}

/**
 * One beat of the film: the point, the feeds it cited, where each quoted number really sits, the pruned data and
 * the panels to draw. `feeds` is { id: payload } taken from the stored pack for that morning.
 */
export function scene({ point, feeds = {} } = {}) {
  const ids = citedFeeds(point);
  const parts = [], done = new Set();
  for (const cited of ids) {
    // the same feed cited twice under two row names is still one screen
    const pre = resolveFeed(cited, feeds);
    if (feeds[pre.id] !== undefined) { if (done.has(pre.id)) continue; done.add(pre.id); }
    const { id, within } = resolveFeed(cited, feeds);
    const data = feeds[id];
    if (data === undefined) { parts.push({ feed: cited, resolved: null, missing: true, traced: [], panels: [] }); continue; }
    const traced = traceClaim(point?.claim, data);
    const paths = traced.filter(t => t.paths.length).map(t => t.paths[0]);
    const quotes = traced.filter(t => t.asText).flatMap(t => t.inText.slice(0, 1).map(x => ({ ...x, token: t.token })));
    const hot = new Set(traced.filter(t => t.paths.length).map(t => String(t.value)));
    const located = paths.length > 0;
    const tree = located ? focus(data, paths) : (quotes.length ? {} : shallow(data));
    const all = panels(tree, hot);
    // THE FIGURE IS IN THE FEED'S OWN SENTENCE (2026-12-16). Plenty of feeds carry their readings as prose —
    // "Canada November CPI 2.4% y/y vs 2.6% expected" at items[16].title. `traceClaim` already finds those and marks
    // them `asText`, but nothing drew them, so eleven of the thirty-nine live screens in the world act came up blank
    // when the figure was sitting right there in words. A quote is its own panel: the feed's sentence, the field it
    // is in, and the token inside it that the analyst quoted.
    if (quotes.length) {
      const qp = { kind: 'quotes', title: 'in the feed\'s own words', path: '', items: quotes.slice(0, MAX_PANEL_ROWS).map(q => ({ path: q.path, text: q.text, token: q.token })) };
      // a located FIELD is the better lead: `global-read` quotes five axis scores as fields and one figure in prose,
      // and the five fields are what the point is about. The sentence goes underneath them, not over them.
      if (located) all.push(qp); else all.unshift(qp);
    }
    const hasHot = pn => pn.kind === 'quotes' || (pn.items ?? []).some(x => x.hot || (x.cells ?? []).some(c => c.hot)) || pn.hot;
    const ordered = [...all].sort((a, b) => (hasHot(b) ? 1 : 0) - (hasHot(a) ? 1 : 0));
    parts.push({ feed: cited, resolved: id, within, missing: false, traced, quotes,
      panels: ordered.slice(0, 3), panelsOf: all.length, located,
      showing: located && !quotes.length ? 'what was quoted, with its neighbours'
        : located ? 'what was quoted, with its neighbours — and the feed\'s own words where a figure was written into prose'
        : quotes.length ? 'the feed\'s own words, where the figure was read from'
        : 'the top of the feed: none of the quoted figures are in it' });
  }
  // one row per token across every feed cited: a figure counts as located if ANY cited feed holds it
  const byToken = new Map();
  for (const p of parts) for (const t of p.traced) {
    const cur = byToken.get(t.token);
    if (!cur || (!cur.found && t.found)) byToken.set(t.token, t);
  }
  const tokens = [...byToken.values()];
  return {
    claim: point?.claim ?? null, impact: point?.impact ?? null,
    caption: caption(point, ids), feeds: parts,
    quoted: tokens.length, located: tokens.filter(t => t.found).length,
    unlocated: tokens.filter(t => !t.found).map(t => t.token),
  };
}
