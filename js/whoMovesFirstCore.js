/**
 * Who Moves First: the desk's lead-lag grid (js/leadLag.js, GET /api/lead-lag) drawn as a web of markets
 * (who-moves-first.html).
 *
 * This module adds NO statistics. It only lays out what the grid returns:
 *   - a node for every market the grid tested (grid.ids), grouped by class and placed on a circle;
 *   - a directed edge leader -> follower ONLY for the pairs the grid itself marks as passing its own test
 *     (grid.leads with isLead true: Benjamini-Hochberg at 10% across every ordered pair, and both halves agree in sign);
 *   - edge width from |correlation|, colour from its sign, label = the lag in days.
 *
 * DESCRIPTION, NOT A SIGNAL (the grid's own words): daily closes, in-sample to the lockbox.
 * Pure: no DOM, no fetch, no clock, no randomness. Tested in js/whoMovesFirstCore.test.mjs.
 */

export const CLASSES = [
  { key: 'fx-usd', label: 'Dollar pairs' },
  { key: 'fx-cross', label: 'Cross pairs' },
  { key: 'fx-nordic', label: 'Nordic pairs' },
  { key: 'index', label: 'Stock indices' },
  { key: 'metal', label: 'Metals' },
  { key: 'energy', label: 'Energy' },
  { key: 'other', label: 'Other' },
];
const CCY = 'EUR|GBP|AUD|NZD|USD|CAD|CHF|JPY|NOK|SEK';
const FX_RE = new RegExp(`^(${CCY})(${CCY})$`);
const SETS = {
  index: new Set(['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100']),
  metal: new Set(['GOLD', 'SILVER', 'COPPER']),
  energy: new Set(['WTI', 'BRENT', 'NATGAS']),
};

/** The class of a market id as the grid writes it ('EURUSD', 'GOLD', 'NQ' ...). Unknown ids go to 'other'. */
export function classOf(id) {
  const s = String(id ?? '').toUpperCase();
  for (const [k, set] of Object.entries(SETS)) if (set.has(s)) return k;
  const m = FX_RE.exec(s);
  if (!m) return 'other';
  if (m[1] === 'NOK' || m[1] === 'SEK' || m[2] === 'NOK' || m[2] === 'SEK') return 'fx-nordic';
  return m[1] === 'USD' || m[2] === 'USD' ? 'fx-usd' : 'fx-cross';
}

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
export const LAYOUT_DEFAULTS = { cx: 400, cy: 400, radius: 300, classGap: 1.6, minWidth: 1.2, maxWidth: 7 };

/**
 * grid (the /api/lead-lag payload, or leadLagGrid's output) -> { nodes, edges, classes, tested, passed, ... }.
 * Nothing is computed beyond the layout: every number on an edge is the grid's own.
 */
export function graph(grid, opts = {}) {
  const o = { ...LAYOUT_DEFAULTS, ...opts };
  const g = grid && typeof grid === 'object' ? grid : {};
  const ids = Array.isArray(g.ids) ? g.ids.map(String) : [];
  const labels = g.labels && typeof g.labels === 'object' ? g.labels : {};
  const idSet = new Set(ids);

  // nodes: class order first, then the grid's own order inside a class; a gap between classes
  const groups = CLASSES.map(c => ({ ...c, ids: ids.filter(id => classOf(id) === c.key) })).filter(c => c.ids.length);
  const slots = ids.length + (groups.length > 1 ? groups.length * o.classGap : 0);
  const nodes = [], classes = [];
  let slot = groups.length > 1 ? o.classGap / 2 : 0;
  for (const c of groups) {
    const a0 = slot;
    for (const id of c.ids) {
      const angle = slots ? (2 * Math.PI * (slot + 0.5)) / slots - Math.PI / 2 : 0;
      nodes.push({ id, label: String(labels[id] ?? id), cls: c.key, clsLabel: c.label, angle, x: r2(o.cx + Math.cos(angle) * o.radius), y: r2(o.cy + Math.sin(angle) * o.radius), leads: 0, ledBy: 0 });
      slot += 1;
    }
    const mid = (2 * Math.PI * ((a0 + slot) / 2)) / slots - Math.PI / 2;
    classes.push({ key: c.key, label: c.label, count: c.ids.length, angle: mid, from: (2 * Math.PI * a0) / slots - Math.PI / 2, to: (2 * Math.PI * slot) / slots - Math.PI / 2 });
    slot += o.classGap;
  }
  const at = new Map(nodes.map(n => [n.id, n]));

  // edges: only what the grid marks as passing, between two markets it tested
  const seen = new Set(), edges = [];
  for (const x of Array.isArray(g.leads) ? g.leads : []) {
    if (!x || x.isLead !== true) continue;
    const from = String(x.lead), to = String(x.follow), id = `${from}>${to}`;
    if (from === to || !idSet.has(from) || !idSet.has(to) || seen.has(id)) continue;
    seen.add(id);
    const r = fin(x.r) ? x.r : null, mag = r === null ? 0 : Math.min(1, Math.abs(r));
    edges.push({
      id, from, to, lag: fin(x.k) ? x.k : null, r, sign: r === null ? 0 : Math.sign(r),
      // width: |r| of 0 draws at the minimum, 0.25 or more at the maximum (daily lagged correlations are small)
      width: r2(o.minWidth + (o.maxWidth - o.minWidth) * Math.min(1, mag / 0.25)),
      label: fin(x.k) ? `${x.k}d` : '–',
      n: fin(x.n) ? x.n : null, p: fin(x.p) ? x.p : null, z: fin(x.z) ? x.z : null, sameDay: fin(x.sameDay) ? x.sameDay : null,
      halves: Array.isArray(x.halves) ? x.halves.map(h => (fin(h) ? h : null)) : [null, null],
    });
  }
  for (const e of edges) { at.get(e.from).leads += 1; at.get(e.to).ledBy += 1; e.mutual = seen.has(`${e.to}>${e.from}`); }

  return {
    nodes, edges, classes,
    tested: fin(g.tested) ? g.tested : null, passed: edges.length, reported: Array.isArray(g.leads) ? g.leads.length : null,
    markets: ids.length, from: g.from ?? null, to: g.to ?? null, days: fin(g.days) ? g.days : null,
    asOf: g.fetchedAt ?? null, source: g.source ?? null, label: g.label ?? null,
    lags: fin(g.lags) ? g.lags : null, bhQ: fin(g.params?.bhQ) ? g.params.bhQ : null, lockboxEnd: g.params?.lockboxEnd ?? null,
    layout: { cx: o.cx, cy: o.cy, radius: o.radius },
  };
}

/** Who a market leads and who leads it, from the graph's own edges. */
export function nodeSummary(gr, key) {
  const node = (gr?.nodes ?? []).find(n => n.id === key) ?? null;
  if (!node) return { node: null, leads: [], ledBy: [] };
  return { node, leads: gr.edges.filter(e => e.from === key), ledBy: gr.edges.filter(e => e.to === key) };
}

/**
 * The drawn path of an edge: a curve bowed towards the centre, stopping short of each node so the arrowhead shows.
 * A pair that leads both ways gets two curves, one each side. `mid` is where the lag label sits (two thirds along).
 */
export function edgePath(gr, e, nodeR = 9) {
  const a = gr.nodes.find(n => n.id === e.from), b = gr.nodes.find(n => n.id === e.to);
  if (!a || !b) return null;
  const { cx, cy } = gr.layout, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  // bow the curve towards the centre: a little for neighbours, more for markets far apart; a two-way pair is
  // pushed sideways so the two curves part
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, toC = Math.hypot(cx - mx, cy - my);
  const pull = toC > 0 ? Math.min(0.6, (0.3 * len + 36) / toC) : 0;
  let qx = mx + (cx - mx) * pull, qy = my + (cy - my) * pull;
  if (e.mutual) { qx += (-dy / len) * 26; qy += (dx / len) * 26; }
  const trim = (px, py, tx, ty, d) => { const l = Math.hypot(tx - px, ty - py) || 1; return [px + ((tx - px) / l) * d, py + ((ty - py) / l) * d]; };
  const [sx, sy] = trim(a.x, a.y, qx, qy, nodeR + 2), [ex, ey] = trim(b.x, b.y, qx, qy, nodeR + 3), t = 0.66;
  return { d: `M${r2(sx)} ${r2(sy)} Q${r2(qx)} ${r2(qy)} ${r2(ex)} ${r2(ey)}`, mid: { x: r2((1 - t) ** 2 * sx + 2 * t * (1 - t) * qx + t * t * ex), y: r2((1 - t) ** 2 * sy + 2 * t * (1 - t) * qy + t * t * ey) } };
}

/** A plain line for one arrow, using only the grid's numbers. */
export function edgeLine(gr, e) {
  const L = id => gr.nodes.find(n => n.id === id)?.label ?? id;
  const s = v => (v === null || v === undefined ? '–' : `${v > 0 ? '+' : ''}${v}`);
  const way = e.sign > 0 ? 'the same way' : e.sign < 0 ? 'the opposite way' : 'no direction given';
  return `${L(e.from)} today, ${L(e.to)} ${e.lag ?? '–'} day${e.lag === 1 ? '' : 's'} later, ${way} (r ${s(e.r)})`;
}
