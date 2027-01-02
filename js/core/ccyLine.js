// js/core/ccyLine.js: one line per currency (2026-12-29), for Currencies (js/terminal/ccyLineView.js): six answers a morning reader looks up in six places, side by side.
//   strength today     core ccy-strength (js/terminal/ccyStrengthRead.js, the board above)
//   policy rate        the page's own policy row (/api/policy-rates); next meeting's pricing: core rates-read pricing
//   2-year gap to US   core rates-read gap and its 20-session change
//   12-month pricing   core rates-read pricing (rate futures): what is priced a year ahead less the Fed's, every bank read at the same moment, so the column can be read down (2 Jan 2027)
//   last surprise      core surprise-z: the newest print that had a forecast, with the point-in-time z every calendar here prints, by the same rule (shownZ)
//   positioning        core cot percentile, leveraged funds
//   the desk's word    the morning run's view of the currency, as the cards below print it
//   next release       the one calendar (core event-calendar rows), 2026-12-30: the first medium or high row still to come, however far ahead
//   widest gap         the currency furthest from it on the same strength board: which pair the line hands off to
// The eight currencies the site scores. NOK and SEK have no strength, pricing, gap or positioning in the core, so they have no line. No fetch, no store, no second calculation.
import { shownZ } from './surpriseZ.js';
import { parseCalNumber } from '../econSurprise.js';
import { laterVersion } from './surpriseShown.js';

export const VERSION = 'core-ccyline-1';
export const CCYS8 = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The newest release of a currency that had a forecast to beat. Two at the same minute: the one further from usual. null when none is held. */
export function lastSurprise(releases, ccy, { first = false } = {}) {
  let best = null;
  for (const r of releases ?? []) {
    if (r.ccy !== ccy || r.withheld || r.actual == null || r.actual === '' || r.estimate == null || r.estimate === '' || !fin(r.ms)) continue;
    if (first && laterVersion(r, releases)) continue;   // a final version of a figure whose first estimate is held: the Economy page scores the first (pages only; the macro bias is frozen on the newest)
    const a = parseCalNumber(r.actual), e = parseCalNumber(r.estimate), z = shownZ(fin(r.zPit) ? r.zPit : null, fin(a) && fin(e) ? a - e : null, r.event);
    if (!best || r.ms > best.ms || (r.ms === best.ms && Math.abs(z ?? 0) > Math.abs(best.z ?? 0))) best = { event: r.event, ms: r.ms, country: r.country ?? null, actual: r.actual, estimate: r.estimate, beat: r.beat ?? null, z };
  }
  return best;
}

/** What the market prices a year ahead for a bank less the Fed's (bp), only when both were read on the same day. { vs, own, asOf } | { usd, own, asOf } | { vs: null, why }. */
export function yearPriced(rr, ccy) {
  const C = rr?.data?.ccys, p = C?.[ccy]?.pricing, u = C?.USD?.pricing, day = x => String(x?.asOf ?? '').slice(0, 10) || null; if (!fin(p?.m12Bp)) return { vs: null, why: p?.why ?? 'no rate futures held' };
  if (ccy === 'USD') return { usd: true, own: p.m12Bp, asOf: day(p) }; if (!fin(u?.m12Bp)) return { vs: null, own: p.m12Bp, asOf: day(p), why: 'the Fed\u2019s own pricing is not held' };
  return day(p) !== day(u) ? { vs: null, own: p.m12Bp, asOf: day(p), why: `read on ${day(p)}, the Fed\u2019s on ${day(u)}: not comparable` } : { vs: Math.round((p.m12Bp - u.m12Bp) * 10) / 10, own: p.m12Bp, asOf: day(p) };
}

/** What is next on the one calendar for a currency (rows = core event-calendar data.rows, the Calendar tab's own list): the first row still to come that the calendar rates medium
 *  or high (a release, a decision or a document; a holiday is not one). `expected` = a date the calendar expects and the publisher has not confirmed. null when none is listed.
 *  Read, not computed: the Calendar is the one home of "what is due next" (plans/SITE_MAP.md section 3). */
export function nextRelease(rows, ccy, now = Date.now()) {
  let best = null, same = 0;
  for (const r of rows ?? []) {
    if (r.ccy !== ccy || !fin(r.ms) || r.ms <= now || r.kind === 'holiday' || /holiday/i.test(r.impact ?? '') || !(r.tier === 1 || r.tier === 2)) continue;
    if (best && r.ms === best.ms) { same++; if (r.tier < best.tier) best = r; continue; }
    if (!best || r.ms < best.ms) { best = r; same = 0; }
  }
  return best ? { event: best.event, ms: best.ms, impact: best.impact ?? null, kind: best.kind ?? 'release', expected: best.certainty === 'expected', more: same } : null;
}

/** The currency furthest from this one on today's strength board, so the pair between them is the one with the widest gap in today's strength. A description of today's
 *  prices, not a call. null without a strength read. */
export function widestGap(scores, ccy) {
  const me = (scores ?? []).find(s => s.ccy === ccy); if (!me || !fin(me.score)) return null;
  let best = null;
  for (const s of scores) { if (s.ccy === ccy || !fin(s.score)) continue; const gap = me.score - s.score; if (!best || Math.abs(gap) > Math.abs(best.gap)) best = { ccy: s.ccy, gap }; }
  return best;
}

/**
 * strength = ccyStrengthRead payload, policy = { CCY: { text, asOf } }, rr = core rates-read, sz = core surprise-z, cot = core cot, desk = { CCY: bias }.
 * undefined inputs are still loading. Rows come strongest first when the strength read is in, else in the fixed order.
 */
export function ccyLines({ strength, policy = {}, rr, sz, cot, desk = {}, cal, now = Date.now() } = {}) {
  const h = strength?.horizons?.TODAY, S = h?.available ? new Map(h.scores.map(s => [s.ccy, s])) : null;
  const rows = CCYS8.map(ccy => {
    const s = S?.get(ccy) ?? null, R = rr?.data?.ccys?.[ccy] ?? null, p = R?.pricing, g = R?.gap, c = cot?.data?.markets?.[ccy], b = desk?.[ccy];
    return { ccy,
      strength: s ? { score: s.score, rank: s.rank } : null,
      policy: policy?.[ccy]?.text ? policy[ccy] : null,
      next: !R ? null : fin(p?.nextBp) ? { bp: p.nextBp, date: p.nextMeeting ?? null, asOf: p.asOf ?? null } : { bp: null, date: p?.nextMeeting ?? null, why: p?.why ?? 'no market pricing held' },
      gap: ccy === 'USD' ? { usd: true } : !R ? null : g?.ok && fin(g.bp) ? { bp: g.bp, date: g.date, d20: fin(g.chg?.d20?.bp) ? g.chg.d20.bp : null, from: g.chg?.d20?.fromDate ?? null, ...(g.estimated ? { est: true } : {}) } : { bp: null, why: g?.why ?? g?.staleWhy ?? 'no 2-year yield held' },
      year: R ? yearPriced(rr, ccy) : null,
      last: sz ? lastSurprise(sz.data?.releases, ccy, { first: true }) : null,
      cot: fin(c?.pct) ? { pct: c.pct, net: c.net, date: c.reportDate } : null,
      due: Array.isArray(cal) ? nextRelease(cal, ccy, now) : undefined,
      far: S ? widestGap(h.scores, ccy) : null,
      desk: fin(b) ? b : null };
  });
  return { rows: S ? rows.sort((a, b) => (b.strength?.score ?? -99) - (a.strength?.score ?? -99)) : rows, words: h?.words ?? null, why: S ? null : h?.reason ?? strength?.error ?? null };
}
