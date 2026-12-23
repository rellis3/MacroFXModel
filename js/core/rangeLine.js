// js/core/rangeLine.js: CORE BRAIN, shared (the forecast layer). WHICH DAILY RANGE LINE THE SITE IS ON, in one place. BUILT 2026-12-23, OFF.
//
// WHY THIS FILE EXISTS. Two daily range lines are live side by side. The EXPORT line (ladder_flat: hl_p50 and the rest, js/forecastLadder.js) is what range
// used, the Letter, the daily brief and the day card print. The CHOSEN line (persistence + implied vol, js/forecastLadderPersist.js) won the site's own
// pre-registered comparison (Evidence Book forecast-pick and forecast-persistence-fix, forge/FORECAST_PICK_PREREG.md) and is on the Daily Plan, the desk
// cards' price lines and the Global Read. On 2026-12-23 they differed a lot (S&P 1.91% against 1.28%). The owner approved moving EVERY range to the chosen
// line only if a one-time test on unseen sessions passed; he withdrew that test, unopened, the same day (forge/STABILITY_AND_HOLDOUT_PREREG.md, Amendment H2).
// The switch stays OFF unless he says otherwise.
//
// THE SWITCH is the service flag `chosenRangeLine` (js/serviceFlags.js; env SVC_CHOSEN_RANGE_LINE=1 turns it on, unset or 0 is off).
//
// HOW IT WORKS: THE FORECAST CARRIES ITS OWN LINE. With the switch on, the session's forecast is STAMPED when it is made: each market gains
// `range_line` ({ id: 'chosen', form, madeAt, ladder } or { id: 'export', why }). ladder_flat, hl_median and every other field stay exactly as they were.
//   - a READER that follows the switch reads through viewInstrument() / viewForecast(): stamped = the chosen line, not stamped = the very same object back;
//   - a PINNED consumer (forward-scored or pre-registered on the export line) keeps reading ladder_flat / hl_median and never sees the switch;
//   - HISTORY IS NOT RESTATED: a stored forecast keeps the line it was made with, on or off, because the line is on the forecast and not in the reader;
//   - OFF is byte-identical to a site without this file: nothing is ever stamped, so every view returns its input unchanged.
// A session's line is fixed at 06:00 London (FREEZE_HOUR): implied vol for the last US close lands overnight, so a stamp may be remade until then and never
// after. The switch therefore takes effect, both ways, from the next session whose line is not yet fixed; it never changes a day already under way.
//
// OIL: the chosen line has no parameters for WTI or Brent, so they stay on the export line and say so. The validated oil layer (js/ovxRangeLayer.js) was
// tested on the ladder-v2 sigma only, never on this line or on the export line, so it is NOT applied here (an owner choice, see oilNote).
//
// Pure: no fetch, no clock (now passed in). Browser-safe (words only). Tested in js/core/rangeLine.test.mjs.

export const FLAG = 'chosenRangeLine', FREEZE_HOUR = 6, VERSION = 'core-rl-1';
export const LINE_WORDS = { chosen: 'the chosen line: persistence and implied vol', export: 'the older export line' };
export const NOT_COVERED = 'the chosen line does not cover this market';
export const oilNote = 'WTI and Brent stay on the export line: the chosen line has no fit for them, and the validated oil layer was tested on the ladder-v2 sigma only';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const QS = ['hl', 'oc', 'oh', 'ol'], RS = ['p50', 'p75', 'p90'];
/** The ladder's lines as flat keys (hl_p50, oh_p75 ...), the shape ladder_flat has. */
export function flatOf(ladder) {
  const out = {};
  for (const q of QS) for (const r of RS) if (ladder?.[q]?.[r] != null) out[`${q}_${r}`] = ladder[q][r];
  return out;
}
const usable = l => fin(l?.hl?.p50) && l.hl.p50 > 0 && fin(l?.hl?.p75) && l.hl.p75 >= l.hl.p50;

/** The line a forecast instrument carries: { id: 'chosen' | 'export', form, why, stamped }. No stamp = the export line, the switch was off when it was made. */
export function lineOf(fc) {
  const r = fc?.range_line;
  if (!r) return { id: 'export', form: null, why: null, stamped: false };
  return r.id === 'chosen' && usable(r.ladder) ? { id: 'chosen', form: r.form ?? null, why: null, stamped: true } : { id: 'export', form: null, why: r.why ?? NOT_COVERED, stamped: true };
}

/** One forecast instrument as a reader that follows the switch sees it. Not stamped: THE SAME OBJECT back (so OFF cannot change a byte). Stamped: one line in
 *  every field a reader may print, the chosen one, or the export ladder where the chosen line does not cover the market (then hl_median, the forecaster's older
 *  band, gives way to the export ladder's own median, so a market has one figure whichever field a page reads). */
export function viewInstrument(fc) {
  const l = lineOf(fc); if (!l.stamped) return fc;
  const f = l.id === 'chosen' ? flatOf(fc.range_line.ladder) : fc.ladder_flat; if (!(fin(f?.hl_p50) && f.hl_p50 > 0)) return fc;
  return { ...fc, ladder_flat: f, hl_median: f.hl_p50, hl_75: f.hl_p75, oc_median: f.oc_p50 ?? fc.oc_median, oc_75: f.oc_p75 ?? fc.oc_75,
    oh_median: f.oh_p50 ?? fc.oh_median, oh_75: f.oh_p75 ?? fc.oh_75, ol_median: f.ol_p50 ?? fc.ol_median, ol_75: f.ol_p75 ?? fc.ol_75 };
}
/** A whole forecast ({ instruments }) the same way; the same object back when nothing in it is stamped. */
export function viewForecast(fc, { ladder = false } = {}) {   // ladder: also swap the rungs of the nested ladder (its sigma and event fields stay): for /api/vol-forecast?line=site
  const ins = fc?.instruments; if (!ins || !Object.values(ins).some(f => lineOf(f).stamped)) return fc;
  const rungs = f => (ladder && f?.ladder && lineOf(f).id === 'chosen' ? { ladder: { ...f.ladder, ...Object.fromEntries(QS.filter(q => f.range_line.ladder[q]).map(q => [q, f.range_line.ladder[q]])) } } : {});
  return { ...fc, instruments: Object.fromEntries(Object.entries(ins).map(([k, f]) => [k, viewInstrument(f) === f ? f : { ...viewInstrument(f), ...rungs(f) }])) };
}
/** The stamped chosen ladders by market ({ NAME: ladder }), or null when this forecast carries none: what /api/vol-forecast/persist-ladder/json?line=site serves. */
export function stampedLadders(fc) {
  const e = Object.entries(fc?.instruments ?? {}).filter(([, f]) => lineOf(f).id === 'chosen').map(([k, f]) => [k, f.range_line.ladder]);
  return e.length ? Object.fromEntries(e) : null;
}

/**
 * Stamp a forecast with the chosen line. built: js/forecastLadderPersist.js buildPersistInstruments() on this forecast ({ instruments, adjusted, skipped }).
 * A market whose implied vol was held on the earlier stamp and is missing now (a feed that timed out) keeps the earlier line: a remake may improve a line, never strip it.
 * Returns a NEW forecast; every existing field of every market is untouched. A market carried over stale from an earlier session is left on the export line.
 */
export function stampForecast(fc, built, { now = Date.now(), prev = null } = {}) {   // prev: this session's earlier stamp, when the line is being remade
  if (!fc?.instruments || !built) return fc;
  const at = new Date(now).toISOString(), on = new Set((built.adjusted ?? []).map(a => a.name)), why = Object.fromEntries((built.skipped ?? []).map(s => [s.name, s.reason])), instruments = {};
  let n = 0;
  const held = prev?.session_date === fc.session_date ? prev?.instruments ?? {} : {};
  for (const [k, f] of Object.entries(fc.instruments)) {
    const was = held[k]?.range_line, lost = was?.id === 'chosen' && was.form === 'persist+iv' && built.instruments?.[k]?.ladder?.form !== 'persist+iv' && !f?.stale;
    if (lost) { n++; instruments[k] = { ...f, range_line: was }; continue; }
    const lad = on.has(k) && !f?.stale ? built.instruments?.[k]?.ladder : null;
    if (usable(lad)) { n++; instruments[k] = { ...f, range_line: { id: 'chosen', form: lad.form ?? null, madeAt: at, ladder: lad } }; }
    else instruments[k] = { ...f, range_line: { id: 'export', why: f?.stale ? 'carried over from an earlier session' : /no persistence params/.test(why[k] ?? '') || !why[k] ? NOT_COVERED : `the chosen line could not be built (${why[k]})`, madeAt: at } };
  }
  if (!n) return fc;   // nothing could be built (no bars yet): do not stamp a day as "all export", the next try may succeed
  return { ...fc, instruments, range_line: { version: VERSION, id: 'chosen', madeAt: at, chosen: n, export: Object.keys(instruments).length - n } };
}
export const isStamped = fc => !!fc?.range_line;

/** May a session's line still be made (or remade)? Until 06:00 London of the session's own date. freezeMs: that moment in ms. */
export const mayStamp = (now, freezeMs) => Number.isFinite(freezeMs) && now < freezeMs;

/**
 * The one decision, for a forecast just made (or on a later tick): what to do about its line.
 *   'stamp'  the switch is on and the session's line is not fixed yet
 *   'carry'  the session was already stamped and its line is fixed: a rebuild of the same session keeps that line (never restated)
 *   'none'   leave it alone
 */
export function stampAction({ on, forecast, prev = null, now, freezeMs }) {
  const same = prev?.session_date != null && prev.session_date === forecast?.session_date;
  if (on && mayStamp(now, freezeMs)) return 'stamp';
  if (same && isStamped(prev) && !isStamped(forecast) && !mayStamp(now, freezeMs)) return 'carry';
  return 'none';
}
/** The same session rebuilt after its line was fixed: the earlier stamp moves onto the new object unchanged. */
export function carryStamp(fc, prev) {
  if (!isStamped(prev) || !fc?.instruments) return fc;
  return { ...fc, range_line: prev.range_line, instruments: Object.fromEntries(Object.entries(fc.instruments).map(([k, f]) => [k, prev.instruments?.[k]?.range_line ? { ...f, range_line: prev.instruments[k].range_line } : f])) };
}

/** What a small payload carries about the line (no ladder): null when the forecast was made with the switch off, so nothing is added to it. */
export function lineTag(fc) {
  const l = lineOf(fc); if (!l.stamped) return null;
  return { id: l.id, words: l.form === 'persist' ? 'the chosen line: persistence, no implied vol' : LINE_WORDS[l.id], ...(l.form ? { form: l.form } : {}), ...(l.why ? { why: l.why } : {}) };
}
/** One market of the CORE vol-forecast dataset (js/core/volForecast.js instrumentOf): the day's lines a screen should print. On the chosen line they come from its
 *  own fit; otherwise the fields that market always printed (hl_median, oh_median ...), unchanged. A stamped market the chosen line does not cover: the export ladder's own figures. */
export function dayLinesOf(i) {
  const f = i?.range_line?.flat ?? null;
  return f ? { hl50: f.hl_p50 ?? null, hl75: f.hl_p75 ?? null, oh50: f.oh_p50 ?? null, oh75: f.oh_p75 ?? null, ol50: f.ol_p50 ?? null, ol75: f.ol_p75 ?? null }
    : { hl50: i?.hl_median, hl75: i?.hl_75, oh50: i?.oh_median, oh75: i?.oh_75, ol50: i?.ol_median, ol75: i?.ol_75 };
}

/** The words beside a figure: "" with the switch off (nothing on the screen changes), else which line it is and, on the older line, why. */
export function tagWords(tag, { short = false } = {}) {
  if (!tag) return '';
  if (short) return tag.id === 'chosen' ? 'chosen line' : 'older line';
  return tag.id === 'chosen' ? `on ${tag.words ?? LINE_WORDS.chosen}` : `on ${LINE_WORDS.export}: ${tag.why ?? NOT_COVERED}`;
}

/**
 * WHO READS WHAT. js/core/rangeLine.test.mjs fails when a file reads ladder_flat and is on neither list, so a new reader has to say which it is.
 * FOLLOWS: shows the line the forecast was made with. PINNED: forward-scored or pre-registered on the export line (or testing it), and stays there.
 */
export const FOLLOWS = {
  'js/core/volForecast.js': 'the core vol-forecast dataset (hl_p50 / p75 / p90): Helix facts, the Letter, the broadcast, state-vol, the agent desk, the macro outlook',
  'js/core/rangeUsed.js': 'range used: cards, Pair strip, the calls against the tape, Monitor, vol clock, live-layer board, Jarvis',
  'js/volForecastScheduler.js': 'the live session tracker (/api/vol-forecast/session and /live); the stored evening audit is pinned',
  'js/stateLayers.js': 'the State page\'s volatility layer',
  'server.js': 'the daily brief (today.html, atlas, the digest), the range-used build, the line stamp itself',
};
export const PINNED = {
  'js/dailyReadCore.js': 'Daily Read: tags scored each day against the lines they were set on',
  'js/drawdownShadowRoutes.js': 'drawdown shadow band: export line against its own widened copy, forward record',
  'js/stressShadowRoutes.js': 'stress shadow band: the same',
  'js/harShadowCore.js': 'HAR shadow ladder: the export line is the benchmark',
  'js/intradayProbShadowRoutes.js': 'intraday probability shadow (forge/VF3_SHADOW_P1_PREREG.md), write-once',
  'js/levelScenarioShadowRoutes.js': 'level-scenario shadow (forge/LEVEL_SCENARIO_SHADOW_PREREG.md), write-once',
  'level-scenarios.html': 'the page of the same registered shadow: the same lines',
  'js/tradePlanRoutes.js': 'trade plans graded forward on the export ladder',
  'js/hitRateBackfill.js': 'the hit-rate record of the export lines',
  'js/volStateRoutes.js': 'the vol state read\'s forecast-error history, built on the export line',
  'js/globalReadInputs.js': 'Global Read: already on the chosen line; the export line is its fallback; forward record',
  'js/forecastExport.js': 'the export text itself',
  'js/volForecast.js': 'the forecaster that makes the export line',
  'js/deskSlices.js': 'drops the field from the desk pack',
  'bot-config.html': 'documentation text',
};
/** Pinned readers that never name ladder_flat (they read hl_median, the nested ladder or a sigma). Listed so the record is complete. */
export const PINNED_OTHER = {
  '/api/vol-forecast (no ?line=site)': 'the stored record as made: the bots, scripts/data_integrity.mjs, the vol-forecast pages, level-scenarios',
  'desk pack feed vol-forecast (js/deskPack.js)': 'what the analysts read (forge/DESK_ANALYST_PIPELINE_PREREG.md); the cards\' price lines are already the chosen line (A17)',
  'thesis-reality and desk-volcheck (server.js _trVol, js/volCheck.js)': 'score hl_median day by day',
  'js/forecastScorecard.js': 'plain against IV-adjusted against persistence, forward',
  'js/paperRecordRoutes.js': 'rule A paper record: its own chosen-lines arm (forge/RULE_A_BOOK_FORWARD_PREREG.md)',
  'signal journal and hedging record (server.js)': 'their own frozen morning copy of the chosen line',
  'js/core/swingBias.js, js/core/swingBook.js': 'stops from sigma_daily_pct: forward book',
  'js/core/dayCard.js (the plan and the map check)': 'stop and targets graded forward on the export line; only the map that is SHOWN follows the switch',
  'js/volLineEngineRoutes.js': 'frozen vol line engine: inputs as fitted',
  'js/terminal/levelEngineCore.js, js/terminal/reachCore.js': 'the level engine\'s odds were tested on the export ladder and its rungs',
  'js/ghostWalkRoutes.js': 'research unit (hl_median)',
  'js/surfaceLabRoutes.js': 'the vol clock state written into the paper record (session forecast.hl_median, unchanged)',
  'weekly and 20-day ranges (hl_5d, hl_20d)': 'the chosen line was only ever fitted for one day',
};
