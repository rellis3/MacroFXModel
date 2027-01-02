/**
 * What the futures market prices for each central bank (Desk Terminal, Macro tab; plans/DESK_ANALYST_PIPELINE.md §9r data).
 * From the laptop's IBKR pull (scripts/rates_line/refresh_cb_expectations.py → KV cb_rate_futures_v1) and the policy rates.
 *
 * Each rung's implied rate is 100 - price. For '1m' and '3m' contracts (an average or compounded overnight rate) the
 * difference from today's policy rate is the change priced by that month, in bp and in 25 bp steps. A 'bill' contract
 * (90-day bank bill, bankers' acceptance) carries a credit spread over the policy rate, so its path is read against
 * the front contract instead, and its level is never called a cut or a hike against the policy rate.
 *
 * Pure. Tested in js/cbExpectations.test.mjs.
 */
import { meetingPath, MEETINGS } from './cbMeetingPath.js';
import { priceDay, rungDay, weekRef } from './terminal/cbPricingCore.js';
const ym = s => { const y = +String(s).slice(0, 4), m = +String(s).slice(4, 6); return y * 12 + (m - 1); };

/** The rung nearest a horizon `months` ahead of `nowYm` (YYYYMM). */
export function at(rungs, nowYm, months) {
  const want = ym(nowYm) + months; let best = null;
  for (const r of rungs ?? []) { const d = Math.abs(ym(r.month) - want); if (!best || d < best.d) best = { d, r }; }
  return best && best.d <= 2 ? best.r : null;
}

/** One bank. b: { source, kind, rungs }, policy: the current policy rate (%), nowYm: 'YYYYMM', pulledAt: the pull's own time (the bank then carries the day its prices are from). */
export function bankView(b, policy, nowYm, pulledAt = null) {
  const rungs = (b?.rungs ?? []).filter(r => Number.isFinite(r.rate)).sort((x, y) => String(x.month).localeCompare(String(y.month)));
  if (!rungs.length) return null;
  const base = b.kind === 'bill' ? rungs[0].rate : policy, vsPolicy = b.kind !== 'bill' && Number.isFinite(policy);
  const bp = r => (Number.isFinite(base) ? Math.round((r.rate - base) * 100) : null);
  const row = r => ({ month: r.month, local: r.local, rate: +r.rate.toFixed(3), bp: bp(r), steps: bp(r) == null ? null : +(bp(r) / 25).toFixed(1),
    weekBp: Number.isFinite(r.rateWeekAgo) ? Math.round((r.rate - r.rateWeekAgo) * 100) : null,
    // 2026-12-30 (Rates tab, "what repriced"): the same contract's move over one day and four weeks, from the closes the pull already stores beside the week-ago one.
    // Present only when the pull holds them; nothing else in the row changes.
    ...(Number.isFinite(r.rateDayAgo) ? { dayBp: Math.round((r.rate - r.rateDayAgo) * 100) } : {}),
    ...(Number.isFinite(r.rate4wAgo) ? { w4Bp: Math.round((r.rate - r.rate4wAgo) * 100) } : {}),
    // 2027-01-02 (panel review): the day the price is really from, the day its week-ago close is from, and whether that is about a week (Tokyo's newest bar is booked to the next
    // trading day, so its "week" on 1 Jan 2027 was one day). Additive: weekBp keeps the value it had for the readers that use it.
    ...(rungDay(r, pulledAt) ? { on: rungDay(r, pulledAt) } : {}), ...(r.dateWeekAgo ? { weekFrom: r.dateWeekAgo, weekOk: weekRef([r], rungDay(r, pulledAt)).ok } : {}), ...(Number.isFinite(r.rateWeekReal) ? { weekRealBp: Math.round((r.rate - r.rateWeekReal) * 100) } : {}), ...(r.dateDayAgo ? { dayFrom: r.dateDayAgo } : {}), ...(r.carried ? { carried: true } : {}) });
  const h = m => { const r = at(rungs, nowYm, m); return r ? row(r) : null; };
  return { source: b.source, kind: b.kind, against: vsPolicy ? 'policy rate' : 'front contract', policy: Number.isFinite(policy) ? policy : null,
    ...(d => (d ? { pricedOn: d.asOf, carried: d.carried, ...(d.oldest ? { oldest: d.oldest } : {}) } : {}))(priceDay(rungs, pulledAt)),
    rungs: rungs.map(row), m3: h(3), m6: h(6), m12: h(12) };
}

/** Every bank in the pull. rates: { CCY: policy rate }. */
export function expectations(payload, rates, now = Date.now()) {
  const d = new Date(now), nowYm = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`, out = {};
  for (const [c, b] of Object.entries(payload?.banks ?? {})) {
    const v = bankView(b, rates?.[c], nowYm, payload?.asOf ?? null); if (!v) continue;
    // the ECB, BoE and BoJ also get the meeting-by-meeting reading (js/cbMeetingPath.js): only for a compounded 3-month strip, never a bill strip
    if (MEETINGS[c] && b.kind === '3m') { try { const p = meetingPath(b.rungs, c, rates?.[c], now); if (p) v.path = p; } catch { /* the month view still serves */ } }
    out[c] = v;
  }
  return { asOf: payload?.asOf ?? null, ageH: payload?.asOf ? +((now - Date.parse(payload.asOf)) / 3.6e6).toFixed(1) : null, banks: out, errors: payload?.errors ?? {} };
}
