// js/core/riskState.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: RISK STATE (one market risk state, not per currency).
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal reads "is the market risk-on or risk-off" in six or seven different ways, and different products read different ones:
//   A  /api/risk-flags          six one-sided stress alarms (VIX >= 25, VIX/VIX3M >= 1, HY +25bp in 5 prints, USD/JPY -1.5% in 5, FX IV pctile, SPY/TLT corr)
//                               -> CALM / CAUTION / RISK_OFF by count (server.js computeRiskFlags)                                -> THE CORE'S ALARM TIER
//   B  /api/world-stress        green/amber/red tiles: A + credit board + funding + basis + EM carry + Fed liquidity + term premium + rate cycle
//                               -> calm / watch / stress (js/marketBoards.js worldStress)
//   C  /api/regime-board        the playbook's "Risk-on / risk-off" frame: 7 barometers (SPX, HY, VIX, AUDUSD, USDJPY, copper, gold) vote on their
//                               20-day direction, >= 70% on = risk-on, <= 30% = risk-off (js/statePlaybook.js riskBarometer via js/regimeBoardCore.js).
//                               Its risk.level panel is A again (the market state document's global.risk, js/stateLayers.js summariseGlobal).
//   D  /api/global-read         the "risk" axis, -1..+1: cross-asset risk-on share, VIX term, HY 20d, stock-bond corr; > +0.25 risk-on, < -0.25 risk-off
//                               (js/globalReadCore.js)
//   E  /api/bias-engine         riskScore R, -2..+2: VIX 1y percentile, VIX/VIX3M, HY OAS 20-day change, S&P 500 20-day return, 25% each (js/biasEngine.js
//                               riskScore). Issued once a weekday 05:30-06:00 London and stored.                               -> THE CORE (this file wraps it)
//   F  /api/bias-engine-v2      V2's R (the same riskScore on V2's snapshot; variant v1r is V1 on that snapshot; F4 swaps in a risk factor when its gate passes)
//   G  Through the day          /api/bias-engine-v2/intraday: hourly re-runs (07:00-21:00) of v1r and v2; R shows in each market's "Risk role x R" driver
//   H  HMM regimes              /api/hmm/regimes, /api/hmm-daily-history: per-pair quiet/active (RANGE/TREND) states. VARIANCE, NOT DIRECTION (Evidence Book:
//                               hmm-variance-not-direction), so it is carried as context, never compared as a risk direction.
// WHY E IS THE CORE: it is the only signed read built from the components every product asks for (VIX level, VIX curve, credit, equities), with documented
// weights and thresholds, a coverage measure, per-driver as-of dates, and it is already the one that MAKES CALLS (every currency and market in the bias
// engine has a "Risk role x R" driver; Through the day re-runs it hourly). A is the most-read, but it is a one-sided alarm: CALM cannot say risk-on, so it
// is kept beside R as the alarm tier, unchanged. No maths is changed or added: the direction word is the bias engine's own labelOf() on R.
// SHADOW ONLY. Nothing reads this file's output to make a call yet.
//
// THE ONE SHAPE: direction (risk-on | neutral | risk-off), score R (-2..+2), strength, coverage, the four components (d, contribution, the numbers behind
// them, as-of), the issue it came from, and the alarm tier (A: level, flags on of available, each flag, MOVE).
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/riskState.test.mjs.

import { envelope } from './registry.js';
import { labelOf } from '../biasEngine.js';
import * as Q from './quality.js';

/** The quant check on every driver behind R and on R itself (js/core/quality.js). A fail withholds the direction and score (null, reason in quality):
 *  R is the bias engine's own number (frozen), so the core does not recompute it, it refuses to pass on one it cannot trust. */
export const QUALITY = [
  { id: 'schedule', what: 'each driver\'s close is as recent as a daily market series (business days)', warn: '2-30 sessions behind', fail: 'over 30 (discontinued)' },
  { id: 'future', what: 'no driver is dated after now', fail: 'dated in the future' },
  { id: 'range', what: 'each reading inside what it can be: VIX 5-150 (usual 9-45), VIX/VIX3M 0.4-2 (0.75-1.15), HY OAS 1-25% (2.5-9%), its 20-day change +-1500bp (+-150), S&P 20-day +-60% (+-12%), percentile 0-100', warn: 'outside the usual range', fail: 'outside what is possible' },
  { id: 'cross-vix', what: 'the VIX behind R agrees with the risk flags\' VIX on the same date', warn: 'more than 0.3 apart' },
  { id: 'score', what: 'R is inside -2..+2 and equals the sum of its drivers\' contributions', fail: 'it does not' },
];

export const DATASET = 'risk-state', VERSION = 'core-risk-2';
/** Owner 2026-12-03: the neutral band is |R| < 0.3, the level at which R starts to move a risk-role currency in the bias engine (TH.roleR), so the word matches
 *  the action. core-risk-1 used labelOf's 0.5 (strength <= 2). Coverage and the opposed-drivers rule still come from labelOf. */
export const NEUTRAL_R = 0.3;
export const STALE_ISSUE_H = 74;   // the bias engine issues once a weekday 05:30 London: Friday's issue is 72h old at Monday's; older than this = an issue missed
export const STALE_DATA_H = 96;    // the market closes behind R and the alarms are US daily closes: a Monday read is ~3 days old by construction (Desk Pack allows 4 days)
export const TOL_SCORE = 0.1;      // R is on -2..+2 in steps of 0.25 (one driver moving one notch): 0.1 means "the same notch"
export const TOL_VIX = 0.5, TOL_RATIO = 0.02, TOL_HY_BP = 3;
export const DIR_WORD = { BULLISH: 'risk-on', BEARISH: 'risk-off', NEUTRAL: 'neutral' };

const fin = Number.isFinite, H = 3600000;
const num = v => (v == null || v === '' ? NaN : Number(String(v).replace(/−/g, '-')));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const ms = v => { const t = Date.parse(String(v ?? '')); return fin(t) ? t : NaN; };
const isoOrNull = t => (fin(t) ? new Date(t).toISOString() : null);
const ageH = (t, now) => (fin(t) ? r1((now - t) / H) : null);
const m1 = (s, re) => { const m = String(s ?? '').replace(/−/g, '-').match(re); return m ? m.slice(1).map(Number) : null; };

/** The numbers behind each driver, read from the bias engine's own reading strings (the record keeps d and the reading, not the raw inputs). */
export function parseComponent(key, reading) {
  if (!reading) return {};
  if (key === 'vixLevel') { const m = m1(reading, /VIX\s+([\d.]+),\s*(\d+)\w*\s+percentile/); return m ? { level: m[0], pct1y: m[1] } : {}; }
  if (key === 'vixTerm') { const m = m1(reading, /^\s*([\d.]+)/); return m ? { ratio: m[0] } : {}; }
  if (key === 'credit') { const m = m1(reading, /HY OAS\s+([\d.]+)%\s*([+-]?[\d.]+)bp/); return m ? { hyOasPct: m[0], chg20bp: m[1] } : {}; }
  if (key === 'spxTrend') { const m = m1(reading, /([+-]?[\d.]+)%/); return m ? { ret20Pct: m[0] } : {}; }
  return {};
}

/** R's direction word: neutral when |R| < NEUTRAL_R (0.3), or by the bias engine's own rule when coverage < 0.5 or the two largest drivers pull opposite ways. */
export function directionOf(risk) {
  if (!risk || !fin(num(risk.score))) return { direction: null, strength: null, neutralWhy: 'no risk score' };
  const R = num(risk.score), lab = labelOf(R, num(risk.coverage ?? 0), (risk.drivers ?? []).map(d => num(d.contrib)));
  const why = /coverage|opposite/.test(lab.neutral ?? '') ? lab.neutral : Math.abs(R) < NEUTRAL_R ? `|R| ${Math.abs(R).toFixed(2)} < ${NEUTRAL_R}` : null;
  return { direction: why ? 'neutral' : R > 0 ? 'risk-on' : 'risk-off', strength: lab.strength, neutralWhy: why };
}

/**
 * inputs: { bias: the /api/bias-engine body (stored issue, or the live read), flags: the /api/risk-flags body } -> the core store.
 */
export function coreStore({ bias = null, flags = null } = {}, now = Date.now()) {
  const R = bias?.risk ?? null, notes = [];
  const comps = {};
  for (const d of R?.drivers ?? []) comps[d.key] = { label: d.label ?? d.key, d: fin(num(d.d)) ? num(d.d) : null, contrib: fin(num(d.contrib)) ? num(d.contrib) : null,
    w: fin(num(d.w)) ? num(d.w) : null, asOf: d.asOf ?? null, source: d.source ?? null, reading: d.reading ?? null, ...parseComponent(d.key, d.reading) };
  for (const m of R?.missing ?? []) comps[m.key] = { label: m.label ?? m.key, d: null, contrib: null, w: fin(num(m.w)) ? num(m.w) : null, asOf: null, source: null, reading: null, missing: m.why ?? 'no data' };
  let dir = directionOf(R);
  const qItems = qualityItems(R, comps, flags, now);
  const qFail = Object.values(qItems).flatMap(x => x?.issues ?? []).filter(x => x.status === 'fail');
  if (qFail.length) dir = { direction: null, strength: null, neutralWhy: `withheld: ${qFail.map(x => x.why).join('; ')}` };
  const issueT = ms(bias?.issuedAt ?? bias?.asOf), dataT = Math.max(...Object.values(comps).map(c => ms(c.asOf)).filter(fin), -Infinity);

  const fl = flags && flags.ok !== false && Array.isArray(flags.flags) ? flags : null;
  const flagT = fl ? Math.max(...[...fl.flags.map(f => ms(f.asOf)), ms(fl.move?.asOf)].filter(fin), -Infinity) : -Infinity;
  const alarm = fl ? { level: fl.level ?? null, active: fin(num(fl.active)) ? num(fl.active) : null, available: fin(num(fl.available)) ? num(fl.available) : null,
    computedAt: fl.computed_at ?? null, note: fl.note ?? null,
    flags: fl.flags.map(f => ({ key: f.key, label: f.label, on: f.on ?? null, value: fin(num(f.value)) ? num(f.value) : null, asOf: f.asOf ?? null })),
    move: fl.move ? { level: r2(num(fl.move.level)), pct1y: fin(num(fl.move.pct1y)) ? num(fl.move.pct1y) : null, chg5: r1(num(fl.move.chg5)), chg20: r1(num(fl.move.chg20)), asOf: fl.move.asOf ?? null } : null } : null;

  const sources = [];
  if (bias) sources.push({ id: bias.date ? `bias_engine_${bias.date}` : '/api/bias-engine', label: `Bias engine risk score R (${bias.live ? 'live read, not stored' : 'stored issue'})`, asOf: isoOrNull(issueT), ageH: ageH(issueT, now) });
  if (fin(dataT)) sources.push({ id: 'bias-engine risk drivers', label: 'Newest market close behind R (VIX, VIX3M, HY OAS, S&P 500)', asOf: isoOrNull(dataT), ageH: ageH(dataT, now) });
  if (fl) sources.push({ id: '/api/risk-flags', label: 'Risk flags (stress alarms)', asOf: isoOrNull(fin(flagT) ? flagT : ms(fl.computed_at)), ageH: ageH(fin(flagT) ? flagT : ms(fl.computed_at), now) });

  const why = [];
  if (!R) why.push('no bias-engine risk score');
  if (fin(issueT) && now - issueT > STALE_ISSUE_H * H) why.push(`bias-engine issue ${Math.round((now - issueT) / H)}h old (max ${STALE_ISSUE_H}h)`);
  if (fin(dataT) && now - dataT > STALE_DATA_H * H) why.push(`newest close behind R ${Math.round((now - dataT) / H)}h old (max ${STALE_DATA_H}h)`);
  if (R && num(R.coverage) < 0.5) why.push(`R coverage ${R.coverage} < 0.5`);
  if (!fl) why.push('no risk flags');
  else if (fin(flagT) && now - flagT > STALE_DATA_H * H) why.push(`risk flags' newest close ${Math.round((now - flagT) / H)}h old (max ${STALE_DATA_H}h)`);
  if (bias?.live) notes.push('The bias engine had no stored issue for today: this is its live read (computed now, not stored).');
  notes.push('Built on the bias engine risk score R (js/biasEngine.js riskScore): VIX 1y percentile, VIX/VIX3M, HY OAS 20-day change, S&P 500 20-day return, 25% each. A DESCRIPTION OF RISK APPETITE, NOT A FORECAST.');
  notes.push('Direction: neutral when |R| < 0.3 (owner 2026-12-03), the level at which R starts to move a full risk-role currency (AUD, NZD, JPY, CHF; TH.roleR); coverage and opposed-drivers rules from labelOf. core-risk-1 (to 2026-12-02) used labelOf’s 0.5.');
  notes.push('The alarm tier is /api/risk-flags unchanged: one-sided, so CALM means no alarm, not risk-on.');

  const asOfT = Math.max(fin(dataT) ? dataT : -Infinity, fin(flagT) ? flagT : -Infinity);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!R, version: VERSION, builtAt: new Date(now).toISOString(), asOf: isoOrNull(asOfT), stale: why.length > 0, staleWhy: why.length ? why.join('; ') : null,
    sources, notes,
    data: {
      direction: dir.direction, score: qFail.length ? null : fin(num(R?.score)) ? num(R.score) : null, ...(qFail.length ? { withheld: dir.neutralWhy } : {}), scale: '-2..+2 (bias engine R; + = risk-on)', strength: dir.strength, neutralWhy: dir.neutralWhy,
      coverage: fin(num(R?.coverage)) ? num(R.coverage) : null,
      issue: bias ? { date: bias.date ?? null, issuedAt: bias.issuedAt ?? bias.asOf ?? null, live: !!bias.live, version: bias.version ?? null } : null,
      components: comps, alarm,
    } });
}

const RANGES = {
  level: { soft: [9, 45], hard: [5, 150], unit: '' }, pct1y: { hard: [0, 100] }, ratio: { soft: [0.75, 1.15], hard: [0.4, 2] },
  hyOasPct: { soft: [2.5, 9], hard: [1, 25], unit: '%' }, chg20bp: { soft: [-150, 150], hard: [-1500, 1500], unit: 'bp' }, ret20Pct: { soft: [-12, 12], hard: [-60, 60], unit: '%' },
};
/** The checks per driver and on R (rules: QUALITY). */
export function qualityItems(R, comps, flags, now) {
  const items = {};
  for (const [key, c] of Object.entries(comps ?? {})) {
    if (c.missing) continue;
    const list = [Q.onSchedule('schedule', { last: c.asOf, cadenceDays: 1, market: true, label: c.label }, now), Q.notFuture('future', c.asOf, now)];
    for (const [f, r] of Object.entries(RANGES)) if (fin(c[f])) list.push(Q.inRange('range', c[f], r));
    if (key === 'vixLevel' && fin(c.level)) {
      const fv = (flags?.flags ?? []).find(x => x.key === 'vix_level');
      if (fv && fin(num(fv.value)) && String(fv.asOf ?? '').slice(0, 10) === String(c.asOf ?? '').slice(0, 10)) list.push(Q.agree('cross-vix', c.level, num(fv.value), { tol: 0.3, what: 'the risk flags' }));
    }
    items[key] = Q.item(list);
  }
  if (R && fin(num(R.score))) {
    const sum = (R.drivers ?? []).reduce((s, d) => s + (fin(num(d.contrib)) ? num(d.contrib) : 0), 0);
    items.R = Q.item([Q.inRange('score', num(R.score), { hard: [-2, 2] }), Q.arithmetic('score', num(R.score), sum, { tol: 0.002, what: 'R against the sum of its contributions' })]);
  }
  return items;
}

// ── the comparison: every other way the terminal reads the same state, against the core ─────────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'risk-flags': { label: 'Risk flags: six stress alarms, CALM / CAUTION / RISK_OFF (/api/risk-flags)', file: 'server.js computeRiskFlags',
    readers: ['Desk Pack feed risk-flags (js/deskPack.js) and desk snapshot "risk" (js/deskSnapshot.js)', 'market state document global.risk (js/stateLayers.js) -> regime board risk panel',
      'world-stress "Risk flags" tile', 'Desk terminal flags panel and flag strip (js/terminal/flagsView.js, flagStrip.js)', 'live layer top-bar risk tape (js/terminal/liveLayer.js)',
      'Helix broadcast MARKET TONE panel (js/terminal/broadcastPanels.js)', 'desk app (js/deskApp.js)', 'today.html', 'atlas.html'] },
  'world-stress': { label: 'World stress strip: calm / watch / stress over eight boards (/api/world-stress)', file: 'js/marketBoards.js worldStress',
    readers: ['Desk Pack feed world-stress', 'desk snapshot "stress"', 'Desk terminal world-stress strip and What changed (js/terminal/terminalTabs.js, whatChanged.js, /api/terminal/stress-snap)',
      'Desk terminal glance (js/terminal/flowView.js)', 'newsletters (js/newsletterTerminal.js, newsletterTermV2.js, newsletterPicto.js)', 'paper boards (js/paperBoardsRoutes.js)', 'release reaction (js/releaseReaction.js)', 'atlas.html'] },
  'regime-barometer': { label: 'Regime board "Risk-on / risk-off" frame: 7 barometers vote (/api/regime-board frames.risk)', file: 'js/statePlaybook.js riskBarometer',
    readers: [], switched: '2026-12-03: the frame state is the core direction (js/statePlaybook.js riskBarometer ctx.coreRisk); the seven votes stay as context' },
  'global-read': { label: 'Global Read risk axis, -1..+1 (/api/global-read axes.risk)', file: 'js/globalReadCore.js',
    readers: [], switched: '2026-12-03: axes.risk is the core (js/globalReadCore.js coreRiskAxis: score R / 2, the four core drivers, direction); envLabel uses the core word' },
  'bev2': { label: 'Bias engine V2 risk score (/api/bias-engine-v2 variants v2 and v1r)', file: 'js/biasEngineV2.js buildVariant',
    readers: ['Bias engine V2 shadow record and compare page (owner only)'] },
  'through-day': { label: 'Through the day: hourly v1r re-run, R from the "Risk role x R" driver (/api/bias-engine-v2/intraday)', file: 'js/biasIntraday.js (server.js _bevIntradayTick)',
    readers: ['Through the day timeline (js/terminal/biasEngineV2View.js)'] },
  'hmm': { label: 'HMM quiet/active regimes (/api/hmm/regimes, /api/hmm-daily-history): variance, not direction; context only', file: 'server.js state.hmmRegimes',
    readers: ['Desk Pack feed hmm/regimes', 'regime board hmm + strips', 'index.html, today.html, atlas.html', 'js/stateStrip.js'] },
};
/** Readers of the core itself (E): every bias-engine call carries R through its "Risk role x R" driver. */
export const CORE_READERS = ['Bias engine V1 issue: every currency and market (Risk role x R)', 'Bias engine V2 (variants)', 'Through the day hourly re-runs',
  'Helix broadcast bias panels (js/terminal/broadcastPanels.js reads /api/bias-engine)', 'Desk terminal bias pages',
  // switched 2026-12-03 (read /api/core/risk-state in process: server.js _coreRiskStore)
  'Regime board risk-on / risk-off frame (js/statePlaybook.js riskBarometer): Desk terminal Macro > Markets regime board, desk snapshot "regime", newsletter V2 REG, market state document playbook',
  'Global Read risk axis + envLabel (js/globalReadCore.js coreRiskAxis): Desk Pack feed global-read, Desk terminal Global Read cards, market state document global, trade plan, direction score, atlas position',
  'Morning brief / newsletter column prompt risk line (server.js _buildMorningBrief: core direction + flags as the alarm tier)',
  'Per-pair AI prompt CROSS-ASSET RISK FLAGS block (server.js _injectServerContext s.riskFlags.core)'];

/** One numeric check (same row shape as js/core/cbPricing.js check). */
export function check(ccy, measure, way, core, other, { tol = TOL_SCORE, note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r2(o - c) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol + 1e-9 ? 'agree' : 'differ';
  return { ccy, measure, way, core: r2(c), other: r2(o), diff, verdict, note };
}

/**
 * One direction check. `other` is a word from the old way; `fits` the core directions it is consistent with (a one-sided alarm saying "no alarm" fits
 * risk-on and neutral). diff is null (words); verdict agree | differ | old-missing | core-missing.
 */
export function dirCheck(measure, way, core, other, fits, note = null) {
  if (core == null && other == null) return null;
  const verdict = other == null ? 'old-missing' : core == null ? 'core-missing' : (fits ?? [other]).includes(core) ? 'agree' : 'differ';
  return { ccy: 'ALL', measure, way, core, other, diff: null, verdict, note };
}

/** Old-way words -> the core directions they are consistent with. */
export const FITS = {
  flags: { CALM: ['risk-on', 'neutral'], CAUTION: ['neutral', 'risk-off'], RISK_OFF: ['risk-off'] },
  stress: { calm: ['risk-on', 'neutral'], watch: ['neutral', 'risk-off'], stress: ['risk-off'] },
};
/** The regime board's barometer state -> a direction word. */
export const barometerDir = s => (s == null ? null : /^Risk-on/i.test(s) ? 'risk-on' : /^Risk-off/i.test(s) ? 'risk-off' : /^Mixed/i.test(s) ? 'neutral' : null);
/** The Global Read's risk-axis score -> its own words (js/globalReadCore.js: > +0.25 risk-on, < -0.25 risk-off, else mixed). */
export const globalReadDir = s => (!fin(num(s)) ? null : num(s) > 0.25 ? 'risk-on' : num(s) < -0.25 ? 'risk-off' : 'neutral');
/** R from a Through-the-day driver reading "role +1.00 x R -0.25 = -0.25". */
export const rFromRoleReading = s => { const m = m1(s, /R\s*([+-]?[\d.]+)/); return m ? m[0] : null; };

/**
 * Every check.
 *   core   coreStore(...)          flags  /api/risk-flags body    stress  /api/world-stress body    regime  /api/regime-board body
 *   gr     /api/global-read body   bev2   /api/bias-engine-v2 body (variants v2, v1r)
 *   intraday /api/bias-engine-v2/intraday?market=AUDUSD body (points[]; the last point with a v1r "AUD risk" driver is read)
 *   hmm    /api/hmm/regimes body (context only)
 * -> { rows: [check], byWay, ways, context, summary }
 */
export function compare({ core, flags = null, stress = null, regime = null, gr = null, bev2 = null, intraday = null, hmm = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  const k = core?.data ?? {}, cdir = k.direction ?? null, comp = k.components ?? {};
  const day = s => (s ? String(s).slice(0, 10) : '?');

  // A: the risk flags (also the market state document's global.risk and the regime board's risk panel)
  if (flags && flags.ok !== false && flags.level) {
    push(dirCheck('risk direction', 'risk-flags', cdir, flags.level, FITS.flags[flags.level] ?? [], `one-sided alarm: ${flags.active ?? '?'} of ${flags.available ?? '?'} flags on; CALM fits risk-on or neutral`));
    const f = key => (flags.flags ?? []).find(x => x.key === key);
    push(check('ALL', 'VIX level', 'risk-flags', comp.vixLevel?.level, f('vix_level')?.value, { tol: TOL_VIX, note: `core close ${day(comp.vixLevel?.asOf)}, flags close ${f('vix_level')?.asOf ?? '?'}` }));
    push(check('ALL', 'VIX / VIX3M', 'risk-flags', comp.vixTerm?.ratio, f('vix_term')?.value, { tol: TOL_RATIO, note: `flags read the last date both printed (${f('vix_term')?.asOf ?? '?'})` }));
  }
  // B: the world stress strip
  if (stress && stress.ok !== false && stress.overall) {
    const reds = (stress.tiles ?? []).filter(t => t.level !== 'ok').map(t => `${t.label} ${t.level}`).join(', ');
    push(dirCheck('risk direction', 'world-stress', cdir, stress.overall, FITS.stress[stress.overall] ?? [], `one-sided stress composite over ${(stress.tiles ?? []).length} boards${reds ? `; not ok: ${reds}` : ''}`));
    const cr = (stress.tiles ?? []).find(t => t.id === 'credit'), m = cr ? m1(cr.detail, /\(([+-]?\d+(?:\.\d+)?) in 20d\)/) : null;
    if (m) push(check('ALL', 'HY 20-day change, bp', 'world-stress', comp.credit?.chg20bp, m[0], { tol: TOL_HY_BP, note: `credit board tile; core credit as of ${day(comp.credit?.asOf)}` }));
  }
  // C: the regime board's barometer frame
  if (regime && regime.ok !== false) {
    const fr = (regime.frames ?? []).find(f => f.id === 'risk');
    if (fr) push(dirCheck('risk direction', 'regime-barometer', cdir, barometerDir(fr.state), null, `${fr.state}: ${fr.why ?? ''}`.trim()));
    if (regime.risk?.level && flags?.level && regime.risk.level !== flags.level) push(dirCheck('alarm level', 'regime-barometer', flags.level, regime.risk.level, [flags.level], 'the regime board\'s risk panel should be the risk flags again (state document copy)'));
  }
  // D: the Global Read risk axis
  const ax = gr?.axes?.risk;
  if (ax && gr.ok !== false) {
    push(dirCheck('risk direction', 'global-read', cdir, ax.direction ?? globalReadDir(ax.score), null, ax.direction ? `risk axis ${ax.score} on -1..+1: the core's own (switched 2026-12-03, ${ax.source ?? ''})` : `risk axis ${ax.score} on -1..+1 (${ax.agree ?? '?'} inputs agree); different inputs: cross-asset share and stock-bond corr, no VIX level or S&P trend`));
    const inp = id => (ax.inputs ?? []).find(x => x.id === id)?.text;
    const vt = m1(inp('VIX term'), /VIX\s+([\d.]+)\s+vs\s+VIX3M\s+([\d.]+)/);
    if (vt && vt[1] > 0) push(check('ALL', 'VIX / VIX3M', 'global-read', comp.vixTerm?.ratio, vt[0] / vt[1], { tol: TOL_RATIO, note: inp('VIX term') }));
    const hy = m1(inp('HY 20d'), /HY\s+([+-]?[\d.]+)bp/);
    if (hy) push(check('ALL', 'HY 20-day change, bp', 'global-read', comp.credit?.chg20bp, hy[0], { tol: TOL_HY_BP, note: `global read as of ${day(gr.meta?.asOf)}; core credit as of ${day(comp.credit?.asOf)}` }));
  }
  // F: bias engine V2 (same riskScore on V2's snapshot; F4 may swap in the risk factor)
  for (const v of ['v2', 'v1r']) {
    const r = bev2?.variants?.[v]?.risk; if (!r) continue;
    const note = `${v}${r.kind ? ` kind ${r.kind}` : ''}, V2 snapshot ${day(bev2.date)}${r.kind === 'F' ? ': the F4 risk factor, not R' : ''}`;
    push(check('ALL', 'risk score R', `bev2`, k.score, r.score, { note }));
    push(dirCheck('risk direction', 'bev2', cdir, directionOf(r).direction, null, note));
  }
  // G: Through the day, the latest hourly re-run
  const pts = (intraday?.points ?? []).filter(p => Array.isArray(p.v1r) && p.v1r.some(d => /risk$/.test(String(d[0]))));
  const last = pts.at(-1);
  if (last) {
    const rd = last.v1r.find(d => /risk$/.test(String(d[0])))?.[2], R = rFromRoleReading(rd);
    push(check('ALL', 'risk score R', 'through-day', k.score, R, { note: `latest re-run ${last.point} (${last.at ?? '?'}); the core is the morning issue` }));
  }
  // H: HMM, context only (variance, not direction)
  const hRows = hmm && typeof hmm === 'object' ? Object.values(hmm).filter(v => v && v.regime) : [];
  const context = { hmm: hRows.length ? { markets: hRows.length, active: hRows.filter(v => v.regime === 'TREND').length, quiet: hRows.filter(v => v.regime === 'RANGE').length,
    note: 'quiet/active describes the size of recent moves, not risk direction (Evidence Book: hmm-variance-not-direction); not compared' } : null };

  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tol: { score: TOL_SCORE, vix: TOL_VIX, ratio: TOL_RATIO, hyBp: TOL_HY_BP }, rows, byWay, ways: WAYS, coreReaders: CORE_READERS, context,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
