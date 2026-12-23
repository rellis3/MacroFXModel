// js/deskBiasReview.js: the Desk Bias Process's weekly review of wrong calls. PURE: stored records and outcomes in, rows out.
// Moved here unchanged from js/terminal/deskBiasProcessView.js on 2026-12-22, when the Bias process tab came off the screens (the owner keeps ONE bias
// system on the site: the core swing book -> asset bias chain). The process still runs and is still scored on the server; server.js reads this.
const fin = x => typeof x === 'number' && Number.isFinite(x);
const sideOf = d => (d === 'BULLISH' || d === 1 ? 1 : d === 'BEARISH' || d === -1 ? -1 : 0);
const evList = xs => (xs ?? []).map(e => `${e.ccy ?? e.country ?? ''} ${e.event ?? ''}`.trim()).filter(Boolean);
export function regimeSide(card) {
  const rg = card?.layers?.regime, role = rg?.role;
  if (!rg?.risk || !fin(role) || role === 0 || rg.risk === 'neutral') return null;
  return rg.risk === 'on' ? Math.sign(role) : -Math.sign(role);
}
// ── intraday rechecks ────────────────────────────────────────────────────────────────────────────────────────────
const LAYER_SIDES = [['macro', 'macro'], ['structure', 'structure'], ['w1', 'W1 trend'], ['d1', 'D1 trend'], ['h4', 'H4 trend'], ['regime', 'regime'], ['positioning', 'positioning (contrarian)']];
/** Each layer's side for a card: ±1 or null. */
export function layerSides(card) {
  const L = card?.layers ?? {}, st = L.structure ?? {};
  const s = x => (fin(x) && x !== 0 ? Math.sign(x) : null);
  return { macro: s(L.macro?.side), structure: s(st.side), w1: s(st.w1), d1: s(st.d1), h4: s(st.h4), regime: regimeSide(card), positioning: fin(L.positioning?.crowdedSide) && L.positioning.crowdedSide ? -L.positioning.crowdedSide : null };
}
/**
 * The week's review of the published call (process-ai). records: stored day records; outcomes: { 'MARKET|DATE': { d21: { y, ret } | null } };
 * endDate: the last date to include; days: calendar days back (7). Returns { from, to, rows (wrong calls, newest first), calls, right, wrong,
 * pending, overrides: { n, helped, hurt, same } }. A row: { date, market, dir, conviction, by, system, moveSign, wrongLayers[], override, eventAfter[] }.
 */
export function weeklyReview(records, outcomes, { endDate, days = 7 } = {}) {
  const end = endDate ?? (records ?? []).map(r => r.date).sort().at(-1) ?? null;
  if (!end) return { from: null, to: null, rows: [], calls: 0, right: 0, wrong: 0, pending: 0, overrides: { n: 0, helped: 0, hurt: 0, same: 0 } };
  const from = new Date(Date.parse(`${end}T12:00:00Z`) - (days - 1) * 864e5).toISOString().slice(0, 10);
  const out = { from, to: end, rows: [], calls: 0, right: 0, wrong: 0, pending: 0, overrides: { n: 0, helped: 0, hurt: 0, same: 0 } };
  for (const r of records ?? []) {
    if (!r?.date || r.date < from || r.date > end) continue;
    for (const [market, c] of Object.entries(r.markets ?? {})) {
      const s = sideOf(c.call?.dir), o = outcomes?.[`${market}|${r.date}`]?.d21 ?? null;
      const m = o && fin(o.ret) && o.ret !== 0 ? Math.sign(o.ret) : null;
      if (c.call?.by === 'ai-override' && m != null) {
        const ai = s * m, sys = sideOf(c.system?.dir) * m;
        out.overrides.n++; out.overrides[ai > sys ? 'helped' : ai < sys ? 'hurt' : 'same']++;
      }
      if (!s) continue;
      out.calls++;
      if (m == null) { out.pending++; continue; }
      if (s === m) { out.right++; continue; }
      out.wrong++;
      const sides = layerSides(c);
      const sys = sideOf(c.system?.dir);
      out.rows.push({ date: r.date, market, dir: c.call.dir, conviction: c.call.conviction ?? null, by: c.call.by ?? null, system: c.system?.dir ?? null, moveSign: m,
        wrongLayers: LAYER_SIDES.filter(([k]) => sides[k] === -m).map(([, l]) => l),
        rightLayers: LAYER_SIDES.filter(([k]) => sides[k] === m).map(([, l]) => l),
        override: c.call.by === 'ai-override' ? (sys === m ? 'hurt' : sys === 0 ? 'hurt (rules were Neutral)' : 'same side as the rules') : null,
        eventAfter: evList(c.layers?.event?.laterToday) });
    }
  }
  out.rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.market < b.market ? -1 : 1));
  return out;
}
