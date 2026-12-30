// js/core/ccyLine.js: one line per currency (2026-12-29), for Currencies (js/terminal/ccyLineView.js): six answers a morning reader looks up in six places, side by side.
//   strength today     core ccy-strength (js/terminal/ccyStrengthRead.js, the board above)
//   policy rate        the page's own policy row (/api/policy-rates); next meeting's pricing: core rates-read pricing
//   2-year gap to US   core rates-read gap and its 20-session change
//   last surprise      core surprise-z: the newest print that had a forecast, with the point-in-time z every calendar here prints, by the same rule (shownZ)
//   positioning        core cot percentile, leveraged funds
//   the desk's word    the morning run's view of the currency, as the cards below print it
// The eight currencies the site scores. NOK and SEK have no strength, pricing, gap or positioning in the core, so they have no line. No fetch, no store, no second calculation.
import { shownZ } from './surpriseZ.js';
import { parseCalNumber } from '../econSurprise.js';

export const VERSION = 'core-ccyline-1';
export const CCYS8 = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The newest release of a currency that had a forecast to beat. Two at the same minute: the one further from usual. null when none is held. */
export function lastSurprise(releases, ccy) {
  let best = null;
  for (const r of releases ?? []) {
    if (r.ccy !== ccy || r.withheld || r.actual == null || r.actual === '' || r.estimate == null || r.estimate === '' || !fin(r.ms)) continue;
    const a = parseCalNumber(r.actual), e = parseCalNumber(r.estimate), z = shownZ(fin(r.zPit) ? r.zPit : null, fin(a) && fin(e) ? a - e : null, r.event);
    if (!best || r.ms > best.ms || (r.ms === best.ms && Math.abs(z ?? 0) > Math.abs(best.z ?? 0))) best = { event: r.event, ms: r.ms, country: r.country ?? null, actual: r.actual, estimate: r.estimate, beat: r.beat ?? null, z };
  }
  return best;
}

/**
 * strength = ccyStrengthRead payload, policy = { CCY: { text, asOf } }, rr = core rates-read, sz = core surprise-z, cot = core cot, desk = { CCY: bias }.
 * undefined inputs are still loading. Rows come strongest first when the strength read is in, else in the fixed order.
 */
export function ccyLines({ strength, policy = {}, rr, sz, cot, desk = {} } = {}) {
  const h = strength?.horizons?.TODAY, S = h?.available ? new Map(h.scores.map(s => [s.ccy, s])) : null;
  const rows = CCYS8.map(ccy => {
    const s = S?.get(ccy) ?? null, R = rr?.data?.ccys?.[ccy] ?? null, p = R?.pricing, g = R?.gap, c = cot?.data?.markets?.[ccy], b = desk?.[ccy];
    return { ccy,
      strength: s ? { score: s.score, rank: s.rank } : null,
      policy: policy?.[ccy]?.text ? policy[ccy] : null,
      next: !R ? null : fin(p?.nextBp) ? { bp: p.nextBp, date: p.nextMeeting ?? null, asOf: p.asOf ?? null } : { bp: null, date: p?.nextMeeting ?? null, why: p?.why ?? 'no market pricing held' },
      gap: ccy === 'USD' ? { usd: true } : !R ? null : g?.ok && fin(g.bp) ? { bp: g.bp, date: g.date, d20: fin(g.chg?.d20?.bp) ? g.chg.d20.bp : null, from: g.chg?.d20?.fromDate ?? null, ...(g.estimated ? { est: true } : {}) } : { bp: null, why: g?.why ?? g?.staleWhy ?? 'no 2-year yield held' },
      last: sz ? lastSurprise(sz.data?.releases, ccy) : null,
      cot: fin(c?.pct) ? { pct: c.pct, net: c.net, date: c.reportDate } : null,
      desk: fin(b) ? b : null };
  });
  return { rows: S ? rows.sort((a, b) => (b.strength?.score ?? -99) - (a.strength?.score ?? -99)) : rows, words: h?.words ?? null, why: S ? null : h?.reason ?? strength?.error ?? null };
}
