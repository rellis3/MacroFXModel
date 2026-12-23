// The Evidence Galaxy, pure part: where every banked test in the Evidence Book sits in a 3D map, and the counts around it.
//
// What the map means, and all it means:
//   - one cluster per domain, set out on a ring;
//   - inside a domain, one sub-cluster per theme (the first word of the entry's id; small themes are pooled as "other");
//   - inside a sub-cluster, an older test sits further from the middle and is dimmer;
//   - the rest is seeded jitter, so the same book always draws the same sky.
// Distance between two stars is not a measure of anything else. An empty coverage cell says "nothing banked here" and no more:
// it is not a recommendation and not a sign that anything is there.
//
// No DOM, no fetch, no clock, no Math.random. The verdict that may be SHOWN comes from deskEvidence.shownVerdict, the same
// rule evidence.html and the Evidence Game use: a verdict the code audit reopened or could not verify is never drawn as settled.

import { shownVerdict } from './deskEvidence.js';

export const VERSION = 'evidence-galaxy-1';
export const DEFAULT_SEED = 'evidence-galaxy-1';

/** Ring order. A domain the book adds later is appended after these, in alphabetical order. */
export const DOMAINS = ['volatility', 'price', 'macro', 'positioning', 'execution', 'events', 'misc'];

/** The five things a star can be shown as. `unconfirmed` is the audit's word, not a verdict. */
export const STATUSES = [
  { id: 'validated', label: 'Validated', colour: '#10b981', gloss: 'held out of sample against a named benchmark' },
  { id: 'null', label: 'Null', colour: '#f85149', gloss: 'tested, with enough data to see an effect, and none was there' },
  { id: 'underpowered', label: 'Underpowered', colour: '#d29922', gloss: 'too little data to say either way' },
  { id: 'context', label: 'Context', colour: '#8b97a6', gloss: 'a description of how things are, not a tested rule' },
  { id: 'unconfirmed', label: 'Unconfirmed', colour: '#c4b5fd', gloss: 'reopened by the code audit, or not verified by it, so the banked word is not shown as settled' },
];
export const STATUS_IDS = STATUSES.map(s => s.id);

export const EMPTY_CELL = 'nothing banked here';
export const NO_INSTRUMENT = '(none listed)';
export const OTHER_THEME = 'other';

const RING_RADIUS = 110, RING_LIFT = 16;

// ── small helpers ─────────────────────────────────────────────────────────────

/** Deterministic PRNG (FNV-1a seed into mulberry32), the same construction as evidenceGame.rngFrom. */
export function rngFrom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const domainOf = e => (typeof e?.domain === 'string' && e.domain.trim() ? e.domain.trim().toLowerCase() : 'misc');
const instrumentsOf = e => (Array.isArray(e?.instruments) ? e.instruments.filter(i => typeof i === 'string' && i.trim()).map(i => i.trim()) : []);

/** The domains present, in ring order. */
export function domainList(entries) {
  const seen = new Set((entries ?? []).map(domainOf));
  const extra = [...seen].filter(d => !DOMAINS.includes(d)).sort();
  return [...DOMAINS.filter(d => seen.has(d)), ...extra];
}

/**
 * What a star is shown as: the banked verdict when the audit lets it stand, `unconfirmed` when the audit reopened it or
 * could not verify it. `shown` is injectable for tests; the default is the book's own rule.
 */
export function statusOf(e, shown = shownVerdict) {
  const sv = shown(e);
  if (!sv?.settled) return { id: 'unconfirmed', word: 'UNCONFIRMED', settled: false, banked: e?.verdict ?? null, note: sv?.note ?? '' };
  const id = String(e?.verdict ?? '').toLowerCase();
  // A verdict word the book does not define is not guessed at: it is drawn with the unsettled colour and says so.
  if (!STATUS_IDS.includes(id) || id === 'unconfirmed') return { id: 'unconfirmed', word: 'UNKNOWN', settled: false, banked: e?.verdict ?? null, note: 'verdict word not recognised' };
  return { id, word: id.toUpperCase(), settled: true, banked: e.verdict, note: '' };
}

/** Raw theme: the first word of the id ("ladder-touch-fade-eurusd" is "ladder"). No id, or no letters in it, is "other". */
export function themeOf(e) {
  const first = String(e?.id ?? '').toLowerCase().split(/[^a-z0-9]+/).find(Boolean) ?? '';
  return /[a-z]/.test(first) ? first : OTHER_THEME;
}

/**
 * The themes a domain is split into. A raw theme with fewer than `minSize` entries in that domain, or beyond the `maxThemes`
 * largest, is pooled into "other". Returns { byDomain: { domain: [{ theme, count }] }, themeFor(e) }.
 * Order inside a domain: largest first, ties by name, "other" last.
 */
export function themePlan(entries, { minSize = 4, maxThemes = 14 } = {}) {
  const raw = {};
  for (const e of entries ?? []) { const d = domainOf(e), t = themeOf(e); (raw[d] ??= {})[t] = (raw[d][t] ?? 0) + 1; }
  const byDomain = {}, keep = {};
  for (const d of domainList(entries)) {
    const ranked = Object.entries(raw[d] ?? {}).filter(([t, n]) => t !== OTHER_THEME && n >= minSize)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, maxThemes);
    keep[d] = new Set(ranked.map(([t]) => t));
    const kept = ranked.reduce((s, [, n]) => s + n, 0);
    const total = Object.values(raw[d] ?? {}).reduce((s, n) => s + n, 0);
    byDomain[d] = ranked.map(([theme, count]) => ({ theme, count }));
    if (total - kept > 0) byDomain[d].push({ theme: OTHER_THEME, count: total - kept });
  }
  const themeFor = e => { const t = themeOf(e); return keep[domainOf(e)]?.has(t) ? t : OTHER_THEME; };
  return { byDomain, themeFor };
}

const dayNumber = s => { const t = Date.parse(`${String(s ?? '').slice(0, 10)}T00:00:00Z`); return Number.isFinite(t) ? Math.round(t / 86400000) : null; };

/** 0 for the newest dated entry in the list, 1 for the oldest. An entry with no readable date gets 0.5 and `dated: false`. */
export function ageScale(entries) {
  const days = (entries ?? []).map(e => dayNumber(e?.date)).filter(d => d !== null);
  const lo = days.length ? Math.min(...days) : 0, hi = days.length ? Math.max(...days) : 0;
  return e => {
    const d = dayNumber(e?.date);
    if (d === null) return { age01: 0.5, days: null, dated: false };
    return { age01: hi > lo ? (hi - d) / (hi - lo) : 0, days: hi - d, dated: true };
  };
}

// A point on a unit sphere, spread evenly (Fibonacci lattice): i of n.
function fib(i, n) {
  if (n <= 1) return [0, 0, 0];
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963229728653;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}
// A seeded direction, uniform on the unit sphere.
function direction(rnd) {
  const z = 2 * rnd() - 1, a = 2 * Math.PI * rnd(), r = Math.sqrt(Math.max(0, 1 - z * z));
  return [Math.cos(a) * r, z, Math.sin(a) * r];
}
const r3 = v => Math.round(v * 1000) / 1000;

// ── the layout ────────────────────────────────────────────────────────────────

/**
 * Every entry gets one position. Deterministic in (entries, seed): a star's jitter is seeded by its own id, so adding an
 * entry to the book does not move the others inside their sub-cluster (a sub-cluster itself moves only when the theme list
 * of its domain changes).
 *
 * Returns
 *   stars    [{ index, id, domain, theme, status, x, y, z, age01, bright }]   one per entry, in book order
 *   domains  [{ domain, x, y, z, radius, count }]                              cluster centres; every star of a domain is inside `radius`
 *   clusters [{ domain, theme, x, y, z, radius, count }]
 *   extent   the radius of a sphere round the origin that holds everything
 */
export function layout(entries, { seed = DEFAULT_SEED, shown = shownVerdict, minSize = 4, maxThemes = 14 } = {}) {
  const list = entries ?? [];
  const doms = domainList(list), plan = themePlan(list, { minSize, maxThemes }), age = ageScale(list);
  const nDom = {};
  for (const e of list) nDom[domainOf(e)] = (nDom[domainOf(e)] ?? 0) + 1;

  // The ring is sized so that two neighbours can never touch: each radius is capped at 0.45 of the gap between centres.
  const n = Math.max(1, doms.length);
  const gap = n > 1 ? 2 * RING_RADIUS * Math.sin(Math.PI / n) : Infinity;
  const domains = doms.map((domain, i) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    const radius = Math.min(12 + 1.25 * Math.sqrt(nDom[domain]), 0.45 * gap, 40);
    return { domain, x: r3(n > 1 ? Math.cos(a) * RING_RADIUS : 0), y: r3(n > 1 ? (i % 2 ? -RING_LIFT : RING_LIFT) : 0), z: r3(n > 1 ? Math.sin(a) * RING_RADIUS : 0), radius: r3(radius), count: nDom[domain] };
  });
  const domAt = Object.fromEntries(domains.map(d => [d.domain, d]));

  const clusters = [], clAt = {};
  for (const d of domains) {
    const themes = plan.byDomain[d.domain] ?? [];
    const max = Math.max(1, ...themes.map(t => t.count));
    themes.forEach((t, i) => {
      const single = themes.length === 1;
      const [ux, uy, uz] = fib(i, themes.length);
      const off = single ? 0 : 0.54 * d.radius;
      const radius = single ? 0.7 * d.radius : d.radius * Math.max(0.17, 0.46 * Math.cbrt(t.count / max));
      const c = { domain: d.domain, theme: t.theme, x: r3(d.x + ux * off), y: r3(d.y + uy * off), z: r3(d.z + uz * off), radius: r3(radius), count: t.count };
      clusters.push(c); clAt[`${d.domain}|${t.theme}`] = c;
    });
  }

  const stars = list.map((e, index) => {
    const domain = domainOf(e), theme = plan.themeFor(e), c = clAt[`${domain}|${theme}`] ?? domAt[domain];
    const rnd = rngFrom(`${seed}|${e?.id ?? index}`);
    const [ux, uy, uz] = direction(rnd);
    const a = age(e);
    // Older is further out. The jitter term keeps same-day tests from stacking on one shell.
    const r = c.radius * (0.35 + 0.65 * a.age01) * (0.45 + 0.55 * rnd());
    return {
      index, id: e?.id ?? null, domain, theme, status: statusOf(e, shown).id,
      x: r3(c.x + ux * r), y: r3(c.y + uy * r), z: r3(c.z + uz * r),
      age01: r3(a.age01), bright: r3(1 - 0.55 * a.age01),
    };
  });

  let extent = 0;
  for (const d of domains) extent = Math.max(extent, Math.hypot(d.x, d.y, d.z) + d.radius);
  return { version: VERSION, seed, stars, domains, clusters, extent: r3(extent) };
}

// ── counts ────────────────────────────────────────────────────────────────────

/**
 * Counts by shown status and by domain, and the cross table the live legend reads.
 * `banked` counts the verdict word as written in the book, before the audit: it is there so the page can say how many
 * banked words are not being shown as settled, never to colour a star.
 */
export function counts(entries, { shown = shownVerdict } = {}) {
  const list = entries ?? [], doms = domainList(list);
  const byStatus = Object.fromEntries(STATUS_IDS.map(s => [s, 0]));
  const byDomain = Object.fromEntries(doms.map(d => [d, 0]));
  const cross = Object.fromEntries(doms.map(d => [d, Object.fromEntries(STATUS_IDS.map(s => [s, 0]))]));
  const banked = {};
  for (const e of list) {
    const s = statusOf(e, shown).id, d = domainOf(e);
    byStatus[s]++; byDomain[d]++; cross[d][s]++;
    const b = String(e?.verdict ?? '').toLowerCase() || 'none';
    banked[b] = (banked[b] ?? 0) + 1;
  }
  return { total: list.length, byStatus, byDomain, cross, banked, domains: doms };
}

// ── search ────────────────────────────────────────────────────────────────────

/** First sentence-ish of a claim, cut at `max` characters on a word boundary. A missing claim is "–". */
export function oneLine(text, max = 120) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '–';
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1), sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.(]+$/, '')}…`;
}

/**
 * Text search over id, claim and instruments. Every word of the query must be found somewhere in the entry.
 * Ranked: exact id, id starts with the query, id contains it, an instrument equals a word, then claim only.
 * Ties keep book order (newest first, as the book is written). Returns [{ index, id, domain, rank }].
 */
export function search(entries, query, { limit = 30 } = {}) {
  const q = String(query ?? '').toLowerCase().trim();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const out = [];
  (entries ?? []).forEach((e, index) => {
    const id = String(e?.id ?? '').toLowerCase(), claim = String(e?.claim ?? '').toLowerCase();
    const ins = instrumentsOf(e).map(i => i.toLowerCase());
    const hay = `${id} ${claim} ${ins.join(' ')}`;
    if (!words.every(w => hay.includes(w))) return;
    const rank = id === q ? 0 : id.startsWith(q) ? 1 : id.includes(q) ? 2 : words.every(w => id.includes(w)) ? 3 : words.some(w => ins.includes(w)) ? 4 : 5;
    out.push({ index, id: e?.id ?? null, domain: domainOf(e), rank });
  });
  out.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return limit > 0 ? out.slice(0, limit) : out;
}

// ── coverage ──────────────────────────────────────────────────────────────────

/**
 * The coverage grid: how many entries are banked in each cell.
 *   by 'theme'       rows are themes (first word of the id, small ones pooled per domain). Each entry is in exactly one
 *                    cell, so the cells sum to the book size.
 *   by 'instrument'  rows are instruments. An entry that lists four instruments is counted in four cells, and an entry
 *                    that lists none is counted once in the "(none listed)" row, so the cells sum to `cellSum`, not to the
 *                    book size. `entries` is still the number of distinct entries.
 * A cell with 0 carries the label "nothing banked here" and nothing else. No cell is scored, ranked or flagged.
 * Rows are ordered by total (largest first), ties by name.
 */
export function coverage(entries, { by = 'theme', minSize = 4, maxThemes = 14 } = {}) {
  const list = entries ?? [], cols = domainList(list);
  const plan = by === 'theme' ? themePlan(list, { minSize, maxThemes }) : null;
  const grid = {};
  let cellSum = 0;
  for (const e of list) {
    const d = domainOf(e);
    const keys = by === 'theme' ? [plan.themeFor(e)] : (instrumentsOf(e).length ? [...new Set(instrumentsOf(e))] : [NO_INSTRUMENT]);
    for (const k of keys) { (grid[k] ??= Object.fromEntries(cols.map(c => [c, 0])))[d]++; cellSum++; }
  }
  const last = by === 'theme' ? OTHER_THEME : NO_INSTRUMENT;
  const rows = Object.entries(grid).map(([key, row]) => ({
    key, total: cols.reduce((s, c) => s + row[c], 0),
    cells: cols.map(c => ({ domain: c, count: row[c], label: row[c] === 0 ? EMPTY_CELL : String(row[c]) })),
  })).sort((a, b) => (a.key === last) - (b.key === last) || b.total - a.total || (a.key < b.key ? -1 : 1));
  const colTotals = cols.map(c => rows.reduce((s, r) => s + r.cells.find(x => x.domain === c).count, 0));
  return { by, cols, rows, colTotals, cellSum, entries: list.length, empty: rows.reduce((s, r) => s + r.cells.filter(c => c.count === 0).length, 0) };
}

/** Indexes of the other entries that cite the same study doc (the q1/q2/q3 siblings of one pre-registration). */
export function siblings(entries, index) {
  const doc = entries?.[index]?.doc;
  if (typeof doc !== 'string' || !doc.trim()) return [];
  const out = [];
  (entries ?? []).forEach((e, i) => { if (i !== index && e?.doc === doc) out.push(i); });
  return out;
}
