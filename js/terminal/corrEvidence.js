/**
 * What the Evidence Book (js/deskEvidence.js) says next to each view of the Correlations & hedges tab.
 *
 * Every chip is the entry's own verdict, quoted through citable(), so an entry the code audit left unverified says
 * so. Where nothing in the book tests the thing on screen, the chip says UNTESTED. The Book hedge (the top row held
 * against the book's biggest net currency exposure) is tested by hedge-finder-book (2026-11-06): the daily 5% tail
 * fell (hedge-finder-book-es, VALIDATED), drawdowns and Sharpe were not shown (hedge-finder-book, UNDERPOWERED). The
 * per-market finder (hedging one instrument) is still untested.
 */
import { DESK_EVIDENCE, citable } from '../deskEvidence.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// view -> [entry id, why it sits here]; `untested` lines are claims the tab touches that nothing in the book tests
export const VIEW_EVIDENCE = {
  matrix: {
    ids: [['rule-a-portfolio-budget', 'Correlated legs (>= 0.30) behave as one bet: sizing by cluster beat 1R per trade, but within noise.'],
      ['stock-bond-flip', 'How long a sign flip in a 20-day correlation has lasted; nothing about what follows.']],
  },
  rolling: {
    ids: [['stock-bond-flip', 'Episodes of a flipped 20-day correlation: median 5 sessions. Description, not a forecast.'],
      ['cross-iv', 'An input to the cross range lines: a trailing leg correlation works there; it is not a trading signal.']],
  },
  factors: {
    ids: [['spread-sleeve-factor-audit', 'Shared dollar and risk factors: what sits behind the USD pairs, from a book audit since deflated.'],
      ['fx-factor-book-v2', 'A correlation-factor overlay on trend: no large improvement, realistic ones untestable here.'],
      ['fx-dollar-funding-exposure-hit', 'Which currencies get hit in risk-off weeks: the dollar-funding ranking banked null, unverified by the code audit.']],
  },
  hedges: {
    untested: ['Per-market hedges: the variance a ratio removes out of sample is measured (hedge-method-comparison, 12 sets), but no entry tests that hedging one market with these rows cuts its losses, tail or drawdowns. Past co-movement only.'],
    ids: [['hedge-method-comparison', 'Sizing the hedge: on 12 target/hedge sets 2016-2026 a recency-weighted (EWMA) ratio removed +1.10pp more variance than the 60-day one out of sample [+0.62, +1.71], on all 12; longer windows, ridge and Kalman were within noise; a tail-tuned or downside-weighted ratio was worse. The pair matters far more than the method (0% to 60% removed).'],
      ['hedge-downside-beta', 'Hedge ratio on bad days: the apparent halving of beta when conditioning on the target\'s own losses is a statistical artefact; conditioned on the hedge leg the beta barely moves.'],
      ['rule-a-portfolio-budget', 'A tested use of correlation for risk: cluster budgets, underpowered. The Book hedge card carries its own test (hedge-finder-book).'],
      ['hedge-residual-mr', 'Trading a row as a spread (long the market, short the top row at its ratio), fading the residual hourly: net Sharpe -1.19 [-1.76, -0.60] on 2017-2026, about 0.9bp gross per trade against 3.3bp of spreads.'],
      ['hedge-residual-mom', 'The same spread, following the residual: net Sharpe -1.78 [-2.45, -1.08]. Carry of the spread underpowered (hedge-residual-carry).']],
  },
  today: {
    untested: ["Costs, carry and whether hedging one session makes money: the Today card measures session variance removed, nothing else. Partners that carry the currency you are betting on are a display rule, not tested."],
    ids: [["hedge-today", "Session size vs daily size for a hedge held 08:00-17:00 London: +5.0pp of the session variance removed [+3.3, +6.7], 12 of 12 test sets, 2017-2026; UNDERPOWERED only on a placebo clause every method failed, the daily benchmark included."],
      ["hedge-today-pick", "Ranking partners by in-session moves beat ranking by daily moves: +2.2pp [+1.1, +3.5], 7 of 8 markets."],
      ["hedge-today-daytype", "Sizing from past release days only did not help (-0.7pp): no event-day switch."]],
  },
  bookHedge: {
    ids: [['hedge-finder-book-es', 'Daily 5% tail -9.2% [-11.4, -7.0] on a 26-year proxy book; nothing for USD or JPY exposures; the currency\'s own USD pair cut 16.6%.'],
      ['hedge-finder-book', 'Drawdowns and Sharpe not shown: max drawdown +0.5% [-18, +32], Sharpe -0.06 [-0.14, +0.03] after spreads.']],
  },
  // `signals` (the hedge-signal generator's card) was removed on 2026-11-06 with the signals themselves: retired, untested.
  regimes: {
    ids: [['stock-bond-flip', 'Regime-dependent correlation as a base rate only.']],
  },
};

const CLS = { validated: 'up', null: 'dn', underpowered: 'gold', context: '' };
const WORD = { validated: 'VALIDATED', null: 'TESTED: NO BETTER THAN CHANCE', underpowered: 'UNDERPOWERED', context: 'BASE RATE' };

/** One chip for an entry id: the verdict word (plus what the code audit made of it when it did not clear it), the claim
 *  and the citable tag in the tooltip. '' for an unknown id. */
/** opts.word / opts.cls (2026-12-29): the pill's own verdict words where the entry's verdict would overstate it. 'positioning-into-release-direction' is
 *  banked VALIDATED (it passed as registered) while its own prereg and USE line call it a hypothesis awaiting held-out years: the pill said "VALIDATED"
 *  beside a paragraph saying exactly that. The entry itself is not changed. */
export function chipFor(id, why = '', list = DESK_EVIDENCE, opts = {}) {
  list = list ?? DESK_EVIDENCE;
  const e = list.find(x => x.id === id); if (!e) return '';
  const c = citable(e), audit = opts.word || !c.audit || c.audit.status === 'stands' ? null : c.audit.status;
  // 2026-12-29: "VALIDATED · unconfirmed" on one pill reads as a contradiction. A pass the code audit has not cleared says what happened to it instead.
  const word = !audit ? null : e.verdict === 'validated' ? 'PASSED ONCE' : null, unconf = !audit ? '' : audit === 'reopened' ? ' · REOPENED BY OUR AUDIT' : audit === 'resolved' ? ' · RE-RUN SINCE' : ' · NOT YET RE-CHECKED';
  // a pill with its own plain name keeps its hover plain too: the claim, what it means here and the date, not the registry's audit wording
  const title = opts.name ? `${e.claim}. ${why} Tested ${e.date}.` : `${e.id} (${e.date}): ${e.claim}. ${why ? why + ' ' : ''}${c.tag}. USE: ${e.use ?? ''}`;
  // the pill reads the test in plain words (its id stays in the tooltip and data-ev): review 2026-11-27, "Evidence Book ids on every pill"
  return `<span class="chip ${opts.cls ?? CLS[e.verdict] ?? ''} ct-ev" style="white-space:normal" title="${esc(title)}" data-ev="${esc(e.id)}">${esc(opts.word ?? word ?? WORD[e.verdict] ?? String(e.verdict).toUpperCase())}${esc(unconf)} · ${esc(opts.name ?? plainName(e.id, why))}</span>`;
}
/** A short plain name for a test: the lead of its why line up to a colon ("Sizing the hedge"), else its first words, else its id in words. */
export function plainName(id, why = '') {
  const w = String(why ?? '').trim(), lead = w.split(/:\s/)[0];
  if (w && lead.length <= 40 && lead !== w) return lead;
  // 2026-12-29: the whole first clause when it is short enough to read on a pill; a longer one is cut at a word (every pill used to be cut after five words)
  if (w) { const clause = w.replace(/\s*(?:\(|[:;.](?:\s|$)).*$/s, ''), words = clause.split(/\s+/); if (clause.length >= 8 && clause.length <= 64) return clause; if (words.slice(0, 5).join(' ').length >= 8) return `${words.slice(0, 8).join(' ')}…`; }
  return String(id ?? '').replace(/-/g, ' ');
}
export const untestedChip = line => `<span class="chip ct-ev" title="${esc(line)}">UNTESTED</span>`;

/** The chip row for a view: untested lines first, then each entry's verdict. */
export function chipsFor(view, list = DESK_EVIDENCE) {
  const v = VIEW_EVIDENCE[view]; if (!v) return '';
  const parts = [...(v.untested ?? []).map(untestedChip), ...(v.ids ?? []).map(([id, why]) => chipFor(id, why, list))].filter(Boolean);
  return parts.length ? `<div class="ct-evrow"><span class="lbl">Evidence Book</span>${parts.join('')}</div>` : '';
}
