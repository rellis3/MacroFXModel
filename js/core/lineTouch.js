// js/core/lineTouch.js: CORE BRAIN, layer 3 (derived). Dataset: LINE TOUCHES IN THE LAST HOUR (after price reaches one of the vol engine's lines, the chance
// that the hour after it is a big one).
//
// WHY THIS FILE EXISTS (owner, 2026-12-23: "wire in the others now"). The live vol line engine (js/volLineEngine.js, /api/vol-line-engine) writes these odds
// at every touch, and only its own page read them. This is the one short, dated answer the market cards, Helix and the Ask agent quote. The odds are the
// engine's, copied: nothing is computed here but the choice of the newest touch and the age test.
//
// WHAT BACKS IT (plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md). The pass rule was written before the numbers and the test years were not used to fit (walk-forward):
//   section 48 / 51 / 52   touches from inside: better than the clock-and-forecast benchmark with the 95% range clear of zero and both halves positive, on
//                          10 of 10, 20 of 20 and 6 of 6 markets the engine had never seen (the first four: section 39)
//   section 53             touches coming back from outside: 40 of 40 with their own fit
//   section 52             PLATINUM and PALLADIUM: the ranking holds but the odds run about 4 to 7 points HIGH. Said on the line.
// WHAT IS NOT CLAIMED: the study is in the research book, NOT the Evidence Book, and the live record (it needs 500 touches a market) has not been read yet.
// THE WHICH-WAY ODDS ARE NEVER PASSED ON: their calibration test is UNDERPOWERED (vts-touch-calibration), so this file does not read them.
//
// The lines are the engine's own (the QLIKE board the Chart tab draws), not the lines on the market cards: the words say so.
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/lineTouch.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'line-touch', VERSION = 'core-lt-1';
export const WINDOW_MIN = 60, STALE_MIN = 10;   // a touch is shown for the hour its odds are about; the engine ticks every minute while the week is open
export const RUNS_HIGH = ['PLATINUM', 'PALLADIUM'];
export const EVIDENCE = 'passed a pre-set test on years it was not fitted to (vol research book, not the Evidence Book); its live record has not been read yet';

export const QUALITY = [
  { id: 'odds', what: 'the odds are between 0 and 1', fail: 'they are not (the touch is withheld)' },
  { id: 'future', what: 'the touch is not after now', fail: 'it is (a clock fault; withheld)' },
];
const fin = v => typeof v === 'number' && Number.isFinite(v);
const Q_WORD = { p50: 'median', p75: '75th', p90: '90th' };
/** The line's name in words: "the day's open", "the upper close line (median)", "the projected high (75th)". */
export function lineWords(r) {
  if (r?.fam === 'open' || r?.key === 'open') return 'the day\'s open';
  const q = Q_WORD[r?.q] ?? String(r?.q ?? ''), up = (r?.side ?? 0) > 0;
  return r?.fam === 'proj' ? `the projected ${up ? 'high' : 'low'} (${q})` : `the ${up ? 'upper' : 'lower'} close line (${q})`;
}
const pct = v => Math.round(v * 100);
const hhmm = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

/** One touch in words. */
export function touchLine(t) {
  return `Touched ${t.lineWords} at ${t.at}: ${t.chancePct}% chance the hour after it is a big one${t.usualPct != null ? ` (usual ${t.usualPct}%)` : ''}`;
}

/** in: the engine's payload ({ session, lastRun: { at }, markets: { SYM: { rows[], ret[] } } }), open: the FX week is open. The newest touch per market whose odds hour has not ended. */
export function coreStore(engine, now = Date.now(), { open = true } = {}) {
  const markets = {}, qItems = {};
  for (const [sym, m] of Object.entries(engine?.markets ?? {})) {
    const all = [...(m?.rows ?? []).map(r => ({ r, from: 'inside' })), ...(m?.ret ?? []).map(r => ({ r, from: 'outside' }))]
      .map(x => ({ ...x, ms: Date.parse(x.r?.time ?? '') })).filter(x => Number.isFinite(x.ms) && !x.r.late && x.r.p != null && now - x.ms < WINDOW_MIN * 60e3);
    if (!all.length) continue;
    const { r, from, ms } = all.sort((a, b) => b.ms - a.ms)[0];
    const qi = Q.item([Q.rule('odds', fin(r.p) && r.p >= 0 && r.p <= 1, 'fail', `odds ${r.p}`), Q.rule('future', ms <= now + 60e3, 'fail', `touch at ${r.time}`)]);
    qItems[sym] = qi;
    if (qi.status === 'fail') continue;
    const t = { market: sym, time: new Date(ms).toISOString(), at: hhmm(ms), key: r.key, lineWords: lineWords(r), level: r.level ?? null, from, chancePct: pct(r.p), usualPct: fin(r.p_old) ? pct(r.p_old) : null, touches: all.length, runsHigh: RUNS_HIGH.includes(sym) };
    markets[sym] = { ...t, line: touchLine(t) + (t.runsHigh ? '. On this market the odds have run 4 to 7 points high' : ''), evidence: EVIDENCE };
  }
  const at = engine?.lastRun?.at ?? null, ageMin = at ? (now - Date.parse(at)) / 60e3 : null, stale = !at || (open && ageMin > STALE_MIN);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!engine?.markets, version: VERSION, builtAt: new Date(now).toISOString(), asOf: at, stale, staleWhy: stale ? (at ? `the engine last ran ${Math.round(ageMin)} minutes ago` : 'the engine has not run since the restart') : null,
    sources: [{ id: '/api/vol-line-engine', label: 'The live vol line engine: every touch of its lines with the big-hour odds written when the touch bar closed', asOf: at, ageH: ageMin == null ? null : Math.round(ageMin / 6) / 10 }],
    data: { session: engine?.session ?? null, windowMin: WINDOW_MIN, n: Object.keys(markets).length, markets, evidence: EVIDENCE,
      words: { big: 'a big hour = realised variance at least 1.5 times what this clock hour usually carries for this market', usual: 'usual = the same question answered from the day\'s forecast, the range so far and the clock alone' } },
    notes: ['Size only: the odds say how big the hour after the touch is likely to be, never which way. The engine\'s which-way odds are not passed on (their calibration test is UNDERPOWERED).',
      'The lines are the engine\'s own (the board the Chart tab draws), not the forecast lines on the market cards.', `Evidence: ${EVIDENCE}.`] });
}
