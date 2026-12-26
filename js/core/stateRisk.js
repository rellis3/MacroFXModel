// js/core/stateRisk.js: CORE BRAIN, layer 3 (derived engines). State engine 7 of plans/STATE_ENGINES_SPEC.md: RISK APPETITE. THE PILOT.
//
// WHY THIS FILE EXISTS (owner, 2026-12-21: "start the state engines build with the risk appetite pilot"). The spec gives each of eleven questions
// about the market one engine whose output every reader uses. Risk appetite goes first because the core already chose its definition
// (js/core/riskState.js, adopted 2026-12-05): this engine adds NO maths. It reads the core risk-state envelope and re-states it in the state
// contract (js/core/stateContract.js): one word, the four drivers as components each with its window, the alarm tier beside it, the Evidence
// Book verdicts, and what would falsify the read. The pilot's exit test is that state and score equal risk-state's, every saved day.
//
// DESCRIPTION ONLY. Risk appetite was tested as a direction signal and did not pass (gr-risk-tone-direction NULL; dbp-without-v1 NULL). The one
// validated use is range, not direction (vix-inversion). Nothing here forecasts, and nothing reads this to make a call.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/stateRisk.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastChange } from './stateContract.js';

export const DATASET = 'state-risk', VERSION = 'state-risk-2'   /* 2: the stock-bond line beside the score */;
export const WORDS = ['risk-on', 'neutral', 'risk-off'];

export const QUALITY = [
  { id: 'source', what: 'the core risk state answered', fail: 'no risk-state envelope: no state' },
  { id: 'mirror', what: 'state and score equal the core risk state\'s direction and R (this engine adds no maths)', fail: 'they differ' },
  { id: 'inherited', what: 'the core risk state\'s own quality check', warn: 'it warned', fail: 'it failed (the state is withheld there, so it is null here)' },
  { id: 'components', what: 'at least 2 of the 4 drivers are held', warn: 'fewer' },
];

/** The lookback each driver is measured over (the bias engine's riskScore, unchanged). Stated so no percentile or change travels without its window. */
export const COMPONENTS = [
  { id: 'vixLevel', name: 'VIX level', window: 'percentile of the last 252 daily closes (1 year)', value: c => c.pct1y, unit: 'percentile' },
  { id: 'vixTerm', name: 'VIX curve (VIX / VIX3M)', window: 'spot ratio, latest close (no lookback)', value: c => c.ratio, unit: 'ratio' },
  { id: 'credit', name: 'Credit (HY OAS)', window: 'change over 20 daily prints', value: c => c.chg20bp, unit: 'bp' },
  { id: 'spxTrend', name: 'Equities (S&P 500)', window: 'return over 20 daily bars', value: c => c.ret20Pct, unit: '%' },
];
export const EVIDENCE = [
  { id: 'gr-risk-tone-direction', verdict: 'null', note: 'risk tone as a direction signal' },
  { id: 'dbp-without-v1', verdict: 'null', note: 'the bias engine (which carries R) added nothing to the desk bias' },
  { id: 'credit-leads-equities', verdict: 'null', note: 'the credit driver does not move before equities' },
  { id: 'vix-inversion', verdict: 'validated', note: 'range, not direction' },
  { id: 'stock-bond-flip', verdict: 'context', note: 'stocks and bonds moving together: how long it lasts, never what follows' },
];
export const FALSIFIER = 'The word is wrong if the drivers it averages stop describing the same thing: equities and credit pulling opposite ways for more than a few sessions (see disagree), '
  + 'or stocks and bonds falling together, which the word itself cannot show (its drivers are all equity and credit): read the stockBond line beside it.';

/**
 * THE STOCK-BOND LINE (owner, 2026-12-26). C.OG's course: stocks down and bonds up = growth fear, the two falling together = inflation fear. It sits BESIDE the
 * state and never enters the word or the score. The correlation is the site's one number (server _stockBondCorr, 20 daily returns of SPY and TLT); `flag` is the
 * same +0.3 the risk flags use, mirrored for the opposite case (20 returns: standard error about 0.23, so a smaller number is noise). `move` is a reading
 * cut-off, not a fitted one: under 1% either way over the window is too small to name a fear. The usual reading of the pattern, not a proof of its cause.
 */
export const STOCK_BOND = { flag: 0.3, move: 1, words: ['growth-fear', 'growth-relief', 'opposite', 'inflation-fear', 'inflation-relief', 'together', 'no-link'],
  window: '20 daily returns of SPY (US shares) and TLT (long US government bonds); each one\'s move over the same 20 days',
  lasts: { episodes: 71, medianSessions: 5, p75Sessions: 17, sharePct: 17, since: 2008, measuredOn: 'S&P 500 against the 10-year yield, 20-day', from: 'stock-bond-flip' } };
export function stockBondOf(sb) {
  const S = STOCK_BOND, base = { window: S.window, flag: S.flag, move: S.move, words: S.words, lasts: S.lasts };
  if (!sb || !Number.isFinite(sb.corr)) return { ...base, held: false, state: null, why: 'the SPY and TLT closes were not read' };
  const s = sb.stocksPct, b = sb.bondsPct, side = v => (!Number.isFinite(v) || Math.abs(v) < S.move ? 0 : Math.sign(v)), x = side(s), y = side(b);
  const state = sb.corr >= S.flag ? (x < 0 && y < 0 ? 'inflation-fear' : x > 0 && y > 0 ? 'inflation-relief' : 'together')
    : sb.corr <= -S.flag ? (x < 0 && y > 0 ? 'growth-fear' : x > 0 && y < 0 ? 'growth-relief' : 'opposite') : 'no-link';
  return { ...base, held: true, state, corr: sb.corr, stocksPct: s ?? null, bondsPct: b ?? null, n: sb.n ?? null, asOf: sb.asOf ?? null, source: 'SPY and TLT daily closes (Yahoo), as /api/risk-flags' };
}

const fin = Number.isFinite;
const wordOf = d => (!fin(d) ? null : d > 0 ? 'risk-on' : d < 0 ? 'risk-off' : 'neutral');

/**
 * inputs: { riskState: the core risk-state envelope (js/core/riskState.js coreStore), stockBond: the site's 20-day SPY/TLT reading, index: the saved days' index rows (may be empty) },
 * today: the London date (YYYY-MM-DD) -> the state-risk envelope.
 */
export function coreStore({ riskState = null, stockBond = null, index = [] } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const rs = riskState?.data ?? null, comps = rs?.components ?? {};
  const state = rs?.direction ?? null, score = fin(rs?.score) ? rs.score : null;
  const components = COMPONENTS.map(def => {
    const c = comps[def.id];
    if (!c || c.missing || !fin(c.d)) return { id: def.id, name: def.name, held: false, why: c?.missing ?? 'not in the risk score', window: def.window, value: null, state: null, asOf: null, source: null };
    return { id: def.id, name: def.name, held: true, value: fin(def.value(c)) ? def.value(c) : null, unit: def.unit, d: c.d, contrib: c.contrib, weight: c.w, state: wordOf(c.d),
      window: def.window, asOf: c.asOf, source: c.source, reading: c.reading };
  });
  const held = components.filter(c => c.held).length;
  const data = stateData({ words: WORDS, state, score, scale: rs?.scale ?? '-2..+2 (+ = risk-on)', components,
    changed: lastChange(index, today, state),
    windows: Object.fromEntries(COMPONENTS.map(d => [d.id, d.window])), evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'market-prices',
    extra: {
      stockBond: stockBondOf(stockBond),
      strength: rs?.strength ?? null, coverage: rs?.coverage ?? null, neutralWhy: rs?.neutralWhy ?? null, ...(rs?.withheld ? { withheld: rs.withheld } : {}),
      alarm: rs?.alarm ? { level: rs.alarm.level, active: rs.alarm.active, available: rs.alarm.available, flags: rs.alarm.flags, move: rs.alarm.move,
        note: 'One-sided stress alarms (/api/risk-flags, unchanged): CALM means no alarm, not risk-on.' } : null,
      from: riskState ? { dataset: riskState.dataset, version: riskState.version, direction: rs?.direction ?? null, score: rs?.score ?? null, issue: rs?.issue ?? null } : null,
      record: { alarm: rs?.alarm?.level ?? null, issueDate: rs?.issue?.date ?? null, coverage: rs?.coverage ?? null, stockBond: fin(stockBond?.corr) ? { state: stockBondOf(stockBond).state, corr: stockBond.corr, asOf: stockBond.asOf ?? null } : null },
    } });
  const inh = riskState?.quality?.status ?? null;
  const quality = Q.summarise({ state: Q.item([
    Q.rule('source', !!riskState && riskState.ok !== false, 'fail', riskState ? `the core risk state has no score (${riskState.staleWhy ?? 'not ok'})` : 'no core risk-state envelope'),
    riskState ? Q.rule('mirror', data.state === (rs?.direction ?? null) && data.score === (fin(rs?.score) ? rs.score : null), 'fail', 'state or score differs from the core risk state') : null,
    inh === 'fail' ? Q.rule('inherited', false, 'fail', `core risk state quality failed: ${(riskState.quality.issues ?? []).map(i => i.why).filter(Boolean).slice(0, 3).join('; ')}`)
      : inh === 'warn' ? Q.rule('inherited', false, 'warn', `core risk state quality warned: ${(riskState.quality.issues ?? []).map(i => i.why).filter(Boolean).slice(0, 3).join('; ')}`) : null,
    riskState ? Q.rule('components', held >= 2, 'warn', `${held} of ${COMPONENTS.length} drivers held`) : null,
  ]) }, { now });
  return envelope(DATASET, { ok: !!riskState && riskState.ok !== false, version: VERSION, builtAt: new Date(now).toISOString(), asOf: riskState?.asOf ?? null,
    stale: !riskState || !!riskState.stale, staleWhy: !riskState ? 'no core risk state' : riskState.staleWhy ?? null,
    sources: [...(riskState?.sources ?? []), ...(riskState ? [{ id: '/api/core/risk-state', label: `Core risk state (${riskState.version})`, asOf: riskState.asOf ?? null, ageH: null }] : [])],
    notes: [
      'A DESCRIPTION OF RISK APPETITE, NOT A FORECAST. As a direction signal it is banked null (gr-risk-tone-direction, dbp-without-v1).',
      'No maths of its own: state and score are the core risk state\'s direction and R. Each driver\'s own word is the sign of its d (above 0 risk-on, below 0 risk-off).',
      'Saved once each London weekday 22:30 to 23:30 (KV core_state_risk_<date>); "changed" is read from those saved days, so it is null until two different days are held.',
    ],
    quality, data });
}
