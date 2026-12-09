// js/terminal/decisionCardCore.js: THE DECISION CARD, one card per central-bank decision on the Calendar tab (owner, 9 Dec 2026: "if we know the FOMC is due,
// and we know the hike is priced in ... why do we not present this anywhere in the desk terminal as key data? We pull priced-in % etc").
// Layer 6 (a view): it joins numbers the core already holds and adds no calculation of its own beyond matching rows by currency and time.
//   PRICED       core catalysts (L3, /api/core/catalysts) meetings: the step priced in bp, the chance of 25bp, what a hold or a move would surprise by, the week's change
//   CONSENSUS    core catalysts events (the ForexFactory week): the rate row's consensus and previous
//   SIZE         /api/event-moves: the options-implied move on the decision day (and against a quiet day), the session move after past releases where history is held
//   TESTED LEAN  the Evidence Book (js/deskEvidence.js): the ONE directional result about a decision that survived its placebo, the dollar's drift after an FOMC
//                meeting, in-sample only; every other bank says no tested direction. The statement's tone is priced inside 30 minutes (cb-tone-direction, NULL).
//   AFTERWARDS   /api/release-reactions live rows: what printed against consensus and each market's first 30 minutes against its usual half hour.
// Priced, not forecast. It never says which way the currency goes because of the decision: the decision's own direction was tested and is not predictable.
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in js/terminal/decisionCard.test.mjs; drawn by decisionCardView.js.

const fin = v => typeof v === 'number' && Number.isFinite(v);
const HOUR = 3600e3;
/** A rate-decision row (not the statement, minutes, press conference or a speech). */
export const RATE_ROW = /\b(funds rate|cash rate|policy rate|bank rate|overnight rate|refinancing rate|main refi|deposit (facility )?rate|interest rate decision|rate decision)\b/i;
const BANK_OF = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };

/**
 * The tested lean per currency, cited by Evidence Book id (decisionCard.test.mjs checks each id exists with this verdict).
 * Only the Fed has one. The text is the evidence's own result in plain words; it is a five-session base rate, not a call on the decision.
 */
export const LEANS = {
  USD: { id: 'post-fomc-usd-drift', verdict: 'validated', text: 'After FOMC meetings (2016 on) the dollar basket has risen about 0.3% more than its usual drift over the next five sessions, in 70% of meetings, whatever the decision; it beat a 10,000-draw placebo and held in both halves. In-sample only and weaker since 2022 (+0.2%, 34 meetings, not significant), so not forward-proven.' },
};
export const NO_LEAN = { id: 'cb-tone-direction', verdict: 'null', short: 'none: a decision is read for size, not direction', text: 'No tested direction for this decision. The Fed statement\'s tone is priced inside 30 minutes and did not predict the next day (82 meetings), so the decision is read for size, not direction.' };

/** The rate row for a currency on a London date from the catalysts events (the first rate-decision row, else the first cb-decision row). */
function rateRow(events, ccy, date) {
  const rows = (events ?? []).filter(e => e && e.ccy === ccy && e.date === date && e.kind === 'cb-decision');
  return rows.find(e => RATE_ROW.test(e.event ?? '')) ?? rows[0] ?? null;
}
/** The event-moves entry for a currency nearest a time (within 3 hours). */
function movesFor(moves, ccy, ms) {
  if (!fin(ms)) return null;      // no time yet (not on this week's calendar): never borrow another release's size
  const ev = (moves?.events ?? []).filter(e => e && e.ccy === ccy && fin(e.ms) && Math.abs(e.ms - ms) <= 3 * HOUR);
  return ev.sort((a, b) => (RATE_ROW.test(b.events?.join(' ') ?? '') - RATE_ROW.test(a.events?.join(' ') ?? '')) || (a.ms - b.ms))[0] ?? null;
}
const sizeOf = e => (e?.markets ?? []).map(m => ({
  label: m.label, implied: fin(m.implied?.move) ? m.implied.move : null, quiet: fin(m.implied?.premium?.quietDayMove) ? m.implied.premium.quietDayMove : null,
  vsQuiet: fin(m.implied?.premium?.ratio) ? m.implied.premium.ratio : null, tenor: m.implied?.tenor ?? null,
  past: m.realised?.session ? { med: m.realised.session.med, p80: m.realised.session.p80, n: m.realised.session.n } : null,
}));

/** Upcoming decisions within `days` (ten by default, so next week's meetings show before the calendar week holds them) (from core catalysts meetings), each joined to its rate row, size and lean. */
export function upcoming({ catalysts, moves, now, days = 10 }) {
  const d = catalysts?.data ?? catalysts, out = [];
  for (const m of d?.meetings ?? []) {
    const t0 = Date.parse(`${m.date}T00:00:00Z`); if (!fin(t0) || t0 < now - 36 * HOUR || t0 > now + days * 864e5) continue;
    const row = rateRow(d.events, m.ccy, m.date), ms = row ? Date.parse(row.at) : null;
    if (fin(ms) && ms < now) continue;             // decided: the afterwards card has it
    const mv = movesFor(moves, m.ccy, ms);
    out.push({
      kind: 'upcoming', ccy: m.ccy, bank: m.bank ?? BANK_OF[m.ccy] ?? m.ccy, date: m.date, ms: fin(ms) ? ms : null, event: row?.event ?? null,
      priced: { text: m.priced ?? null, stepBp: fin(m.stepBp) ? m.stepBp : null, prob: fin(m.probOf25) ? m.probOf25 : null, w1Bp: fin(m.w1Bp) ? m.w1Bp : null },
      surprise: { text: m.surprise ?? null, holdBp: fin(m.holdSurpriseBp) ? m.holdSurpriseBp : null, moveBp: fin(m.moveSurpriseBp) ? m.moveSurpriseBp : null },
      consensus: row?.consensus ?? null, prev: row?.prev ?? null,
      size: sizeOf(mv), sizeNote: mv?.note ?? (row ? null : 'the size reads once the decision is on this week’s calendar'),
      lean: LEANS[m.ccy] ?? NO_LEAN,
    });
  }
  return out.sort((a, b) => (a.ms ?? Date.parse(`${a.date}T12:00:00Z`)) - (b.ms ?? Date.parse(`${b.date}T12:00:00Z`)));
}

/** Decisions printed in the last `hours` (release-reactions live rows on a rate decision), with the print against consensus and each market's first half hour. */
export function decided({ reactions, now, hours = 36 }) {
  const seen = new Set(), out = [];
  for (const r of reactions?.live ?? []) {
    const ms = +r?.ms; if (!fin(ms) || ms > now || now - ms > hours * HOUR || !RATE_ROW.test(r.event ?? '')) continue;
    const k = `${r.ccy}|${ms}`; if (seen.has(k)) continue; seen.add(k);
    const s = r.surprise ?? {};
    out.push({
      kind: 'decided', ccy: r.ccy, bank: BANK_OF[r.ccy] ?? r.ccy, ms, event: r.event, actual: s.actual ?? null, consensus: s.estimate ?? null, size: s.size ?? null, direction: s.direction ?? null,
      markets: (r.markets ?? []).filter(m => fin(m.m30)).map(m => ({ label: m.label, unit: m.unit, m30: m.m30, usual30: fin(m.usual30) ? m.usual30 : null, x: fin(m.usual30) && m.usual30 > 0 ? Math.abs(m.m30) / m.usual30 : null })),
      pending: !(r.markets ?? []).some(m => fin(m.m30)),
      lean: LEANS[r.ccy] ?? NO_LEAN,
    });
  }
  return out.sort((a, b) => b.ms - a.ms);
}

/** Both lists for the panel. */
export function buildDecisionCards({ catalysts, moves, reactions, now, days = 10 }) {
  return { upcoming: upcoming({ catalysts, moves, now, days }), decided: decided({ reactions, now }), asOf: (catalysts?.builtAt ?? catalysts?.asOf ?? null) };
}
