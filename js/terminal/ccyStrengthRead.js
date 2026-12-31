// js/terminal/ccyStrengthRead.js: THE ONE READ of currency strength for the Desk Terminal (owner, 2026-12-22: "I don't want the same site showing
// contradictory info"). Every strength display on the terminal (the Currencies board, the Overview and Insight lines, the at-a-glance tile, the
// pair-by-pair grid, the Jarvis FX matrix, the live-layer price read) asks this file, and this file asks the CORE dataset /api/core/ccy-strength
// (js/core/ccyStrength.js: the same engine, with the quality checks in front). Before this the Currencies tab stacked four reads at once: a board on
// the raw /api/ccy-strength with a 1-hour default whose leader flipped twice in 30 seconds, a core "today" strip, a per-card figure and a grid.
//
// The rules a display follows, all read off the core's answer (no maths here):
//   HEADLINE  the London day so far: "today", since 00:00 London, adjusted for the time of day. 1H / 4H / 1D / 1W are a switch on the same board,
//             each labelled; the rolling ones say "not adjusted for time of day".
//   LEADER    a leader or laggard is named only when its gap to the next currency exceeds the window's noise floor (the typical 5-minute move of a
//             pair in the window's unit, measured from the feed's own 5-minute bars: core windows[k].noise / .lead). Otherwise: "no clear leader".
//   UNIT      "typical moves" (short: ×). The scores were labelled σ until 2026-12-22, but the unit is a median absolute move, about 0.67 of a
//             standard deviation. The numbers did not change; the notice is shown for the first week.
// Pure except load(), which keeps one answer for 45 s so every reader on a page shows the same numbers at the same moment.
import { UNIT, CCYS } from '../core/ccyStrength.js';
import { concentrationText } from '../ccyStrengthCore.js';
export { UNIT, CCYS };

/** The board's windows, headline first: key (what the views call it), core (the core's window key), words for the label and the tooltip. */
export const WINDOWS = [
  { key: 'TODAY', core: 'today', pill: 'Today', words: 'today, since 00:00 London' },
  { key: '1H', core: 'h1', pill: '1H', words: 'the last hour' },
  { key: '4H', core: 'h4', pill: '4H', words: 'the last 4 hours' },
  { key: '1D', core: 'd1', pill: '1D', words: 'the last 24 hours' },
  { key: '1W', core: 'w1', pill: '1W', words: 'the last week' },
];
export const KEYS = WINDOWS.map(w => w.key), HEADLINE = 'TODAY';
export const windowOf = key => WINDOWS.find(w => w.key === key) ?? null;
/** The first-week notice: shown from the rename for seven days (owner's standing rule: a display whose unit or scale changes says so on screen). */
export const NOTICE_DAYS = 7;
export const noticeOn = (now = Date.now()) => now < Date.parse(`${UNIT.changed}T00:00:00Z`) + NOTICE_DAYS * 864e5;

const fin = v => typeof v === 'number' && Number.isFinite(v);
/** A score for display: "+1.2×" ("0.0×" for a rounded zero, "–" when missing). d = decimals. */
export const fmt = (v, d = 1, unit = true) => (!fin(v) ? '\u2013' : `${Number(Math.abs(v).toFixed(d)) === 0 ? '' : v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(d)}${unit ? UNIT.short : ''}`);

/** The core envelope as the board's payload: { ok, error, asOf, closed, anchored, closeLabel, stale, staleWhy, quality, unit, horizons: { KEY: h } }.
 *  h = { available, reason, key, words, scores [{ ccy, score, rank }] strongest first, unitPct, from, to, flat, sinceClose, spread, concentration,
 *        adjusted, adjustedNote, noise { floor, basis }, lead { leader, laggard, gapTop, gapBottom } }. Scores are the core's, copied. */
export function fromCore(env) {
  const d = env?.data;
  if (!env || env.ok === false || !d?.windows) return { ok: false, error: env?.staleWhy ?? env?.error ?? 'the core currency strength is not available', horizons: {} };
  const horizons = {};
  // Markets closed and the window ended on an earlier London day (a weekend, a holiday): the words name that day, never "today" (site review, 2026-12-27:
  // on Sunday the board said "today, since 00:00 London" over Thursday's prices). The numbers are the core's, untouched.
  const ldnDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const dayName = t => new Date(t).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const pastDay = cw => (d.closed && cw?.to && env.builtAt && ldnDay(cw.to) < ldnDay(env.builtAt) ? dayName(cw.to) : null);
  for (const w0 of WINDOWS) {
    const cw = d.windows[w0.core], day = pastDay(cw);
    const w = day ? { ...w0, words: w0.key === HEADLINE ? `${day}, from 00:00 London to the last price` : `${w0.words} before the close on ${day}` } : w0;
    if (!cw?.available) { horizons[w.key] = { available: false, key: w.key, words: w.words, reason: cw?.reason ?? 'no data for this window' }; continue; }
    const scores = CCYS.map(c => ({ ccy: c, score: d.ccys?.[c]?.[w.core]?.score, rank: d.ccys?.[c]?.[w.core]?.rank })).filter(s => fin(s.score)).sort((a, b) => b.score - a.score).map((s, i) => ({ ...s, rank: fin(s.rank) ? s.rank : i + 1 }));
    horizons[w.key] = { available: scores.length >= 2, key: w.key, words: w.words, day, scores, unitPct: cw.unitPct ?? null, from: cw.from ?? null, to: cw.to ?? null, flat: !!cw.flat, sinceClose: !!cw.sinceClose,
      spread: cw.spread ?? null, concentration: cw.concentration ?? null, adjusted: !!cw.adjusted, adjustedNote: cw.adjustedNote ?? null,
      noise: cw.noise ?? null, lead: cw.lead ?? { leader: null, laggard: null, gapTop: null, gapBottom: null }, ...(scores.length >= 2 ? {} : { reason: 'no scores for this window' }) };
  }
  const q = env.quality ?? null;
  return { ok: true, asOf: env.asOf ?? null, builtAt: env.builtAt ?? null, closed: !!d.closed, anchored: !!d.anchored, closeLabel: d.closeLabel ?? null, stale: !!env.stale, staleWhy: env.staleWhy ?? null,
    quality: q ? { status: q.status, issues: (q.issues ?? []).slice(0, 4).map(x => `${x.key}: ${x.why ?? x.id}`) } : null,
    unit: d.unit ?? UNIT.name, source: '/api/core/ccy-strength', version: env.version ?? null, horizons };
}

/** The first window with a reading, headline first. */
export const firstAvailable = (payload, order = KEYS) => order.find(k => payload?.horizons?.[k]?.available) ?? null;

/** Who leads and who trails one window, by the noise-floor rule: { leader, laggard } each { ccy, score } or null, plus the two words to print. */
export function endsOf(h) {
  if (!h?.available || h.flat) return { leader: null, laggard: null, text: h?.flat ? 'no currency has moved' : '' };
  const s = h.scores, top = s[0], bot = s.at(-1), L = h.lead ?? {};
  const leader = L.leader === top.ccy ? top : null, laggard = L.laggard === bot.ccy ? bot : null;
  const text = leader && laggard ? `${leader.ccy} strongest, ${laggard.ccy} weakest` : leader ? `${leader.ccy} strongest; no clear weakest` : laggard ? `no clear leader; ${laggard.ccy} weakest` : 'no clear leader or laggard';
  return { leader, laggard, text };
}

/** The rule-built sentence under the board. Names a leader or laggard only past the noise floor, and says how big the floor is. */
export function describe(payload, key) {
  const h = payload?.horizons?.[key];
  if (!payload?.ok || !h?.available) return null;
  if (h.flat) return `The market has not moved over ${h.words}: every currency is at zero.`;
  const s = h.scores, e = endsOf(h), floor = h.noise?.floor, fl = fin(floor) ? floor.toFixed(2) : '?';
  const when = payload.anchored && key !== HEADLINE ? ` (the window ends at the last price before the close)` : h.sinceClose ? ' (from the Friday close: the window would have started while the market was shut)' : '';
  const top = e.leader ? `Strongest over ${h.words}${when}: ${s[0].ccy} at ${fmt(s[0].score)}, ${fin(h.lead?.gapTop) ? h.lead.gapTop.toFixed(2) : '?'} clear of ${s[1].ccy}.`
    : `No clear leader over ${h.words}${when}: ${s[0].ccy} ${fmt(s[0].score)} and ${s[1].ccy} ${fmt(s[1].score)} are ${fin(h.lead?.gapTop) ? h.lead.gapTop.toFixed(2) : '?'} apart, inside the noise floor of ${fl}.`;
  const bot = e.laggard ? ` Weakest: ${s.at(-1).ccy} at ${fmt(s.at(-1).score)}.` : ` No clear weakest: ${s.at(-1).ccy} ${fmt(s.at(-1).score)} and ${s.at(-2).ccy} ${fmt(s.at(-2).score)} are inside the noise floor.`;
  return `${top}${bot}${concentrationText(h)}`;
}

/** The footer every strength display can print: the unit's definition, the window's adjustment, the noise floor and where it came from. */
export function footer(payload, key) {
  const h = payload?.horizons?.[key], parts = [`Unit: ${UNIT.name} (${UNIT.short}). ${UNIT.definition}`];
  if (h?.available) {
    if (fin(h.unitPct)) parts.push(`Over ${h.words} 1.0${UNIT.short} is about ${h.unitPct < 0.1 ? h.unitPct.toFixed(3) : h.unitPct.toFixed(2)}% against the other seven.`);
    parts.push(h.adjusted ? 'This window is adjusted for the time of day.' : `This window is ${h.adjustedNote ?? 'not adjusted for time of day'}.`);
    if (h.noise) parts.push(`A leader or laggard is named only when its gap to the next currency is over ${h.noise.floor.toFixed(2)}${UNIT.short}, the noise floor: ${h.noise.basis === 'm5-bars' ? 'the typical 5-minute move of a pair in this window\'s unit, measured from the last 5-minute bars' : 'a fixed 0.25 (the 5-minute bars were not available to measure it)'}.`);
  }
  parts.push('One read: the core strength dataset; every strength figure on the terminal comes from it. Ordering and size only, not a trade.');
  return parts.join(' ');
}

// ── the shared load: one answer per 45 s, so the board, the grid, the cards and the tile show the same numbers at the same moment ──
const S = { at: 0, payload: null, inflight: null };
export const MAX_AGE_MS = 45e3;
export async function load(getJson, { maxAgeMs = MAX_AGE_MS, now = Date.now() } = {}) {
  if (S.payload && now - S.at < maxAgeMs) return S.payload;
  if (S.inflight) return S.inflight;
  S.inflight = Promise.resolve().then(() => getJson('/api/core/ccy-strength')).then(env => { const p = fromCore(env); if (p.ok || !S.payload) { S.payload = p; S.at = Date.now(); } return S.payload; })
    .catch(e => S.payload ?? { ok: false, error: `the core currency strength is not available right now${e?.message ? ` (${e.message})` : ''}`, horizons: {} }).finally(() => { S.inflight = null; });
  return S.inflight;
}
export const last = () => S.payload;
/** The board's answer while it is under three minutes old, so the story above a board quotes the same numbers as the board (31 Dec 2026: the franc was "soft" on the buttons and "weak" under them). */
export const fresh = (now = Date.now()) => (S.payload?.ok && now - S.at < 180e3 ? S.payload : null);
export const _reset = () => { S.at = 0; S.payload = null; S.inflight = null; };
