// js/core/macroOutlook.js: CORE BRAIN, layer 4 (decision rules). Dataset: MACRO OUTLOOK, the multi-horizon directional outlook at London midnight.
//
// WHY THIS FILE EXISTS (owner, 2026-12-07): "a multi-horizon, macro-driven market bias engine that produces a 20-day, 5-day and 1-day directional
// outlook ... explain (1) the macro environment, (2) whether short and long horizons agree or conflict, (3) what events could change the outlook,
// (4) what is priced in versus what could surprise, (5) positioning, liquidity and structure risks, (6) a probabilistic directional bias."
//
// HOW IT IS BUILT (one true analysis: every number comes from a core layer, none is re-derived here):
//   environment      macro-regime (L3): seven pillars, context only
//   catalysts        catalysts (L3): releases this week, central-bank meetings over 20 sessions, what is priced, what would surprise
//   direction        swing-book (L4): only VALIDATED inputs set a direction, each at the horizon it was tested at
//   probability      the out-of-sample hit rate of the rule that fired (from its banked study), never a fitted or guessed number
//   range            vol-forecast (L1): median high-low range for 1, 5 and 20 sessions (validated as a range forecast)
//   positioning      cot (L1): the speculative crowd's percentile; an extreme crowd is a size and squeeze risk, not a direction
//
// THE HONEST RULES (frozen 2026-12-07 from the Evidence Book; change only with a banked study):
//   20 days  a direction only when a 20-day validated rule fires (dollar -> metals, US 2y 3-month change -> energy); the FX slow layers (macro, value,
//            carry, policy gap: unproven) show as a LEAN at 50%.
//   5 days   a direction only when the FX 2y yield-gap shock fires (validated at a 3-day hold); a swing-book LOW call shows as a LEAN at 50%.
//   1 day    the 1-day bias engine (js/core/dayBias.js): a direction for every market from price, dollar and rates & risk inputs at midnight;
//            its probability is the replay's out-of-sample hit rate for the class and strength (scripts/day-bias-replay). Graded every day.
//   Blending horizons or inputs into one learned score made results worse every time (overconfident), so the horizons are shown side by side.
//
// v2 (core-outlook-2, owner 2026-12-12): commodity-rules-heldout was reopened (DESIGN), so its two rules (dollar 20d -> metals, US 2y 3-month ->
// energy) quote no probability and set no direction: a fired one shows on the 20-day horizon as shadow information (NEUTRAL, evidence null).
// The FX 2y-gap shock (macro-input-horizon-map-confirm) is the only validated rule left. v1 stays reproducible: coreStore(..., { version:
// 'core-outlook-1' }) gives v1's numbers exactly (macroOutlook.test.mjs pins it). It reads any swing-book version (v2/v3 V+firing, v4 shadowFiring).
//
// 2026-12-22 (swing book core-swingbook-5, the stale gate): "a validated rule fired" is read from the swing book's own answer (evidence V and
// firing), never re-derived here, so a vote the book did not cast on old yield data sets no direction and quotes no probability. Where the book
// marks an input suppressed, the horizon it speaks for says so (basis, and a `suppressed` list), and the swing book's stale flag is carried on
// this envelope. No rule, probability or number changed, so the version stays core-outlook-2; books before v5 carry no suppressed input.
//
// SHADOW: written once at London midnight (server.js) and graded forward by gradeRecord(). Not a trade signal until that record supports it.
// Pure: no fetch, no clock (now and today are passed in). Tested in js/core/macroOutlook.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { dayLinesOf } from './rangeLine.js';   // which daily range line the forecast was made with (switch OFF since it was built, 2026-12-23)
import { auditStatus, auditDate } from '../evidenceAudit.js';

export const DATASET = 'macro-outlook', VERSION = 'core-outlook-2';
export const VERSIONS = ['core-outlook-1', 'core-outlook-2'];
const V1 = 'core-outlook-1';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const ord = n => (fin(n) ? `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}` : 'n/a');
const pct = p => (fin(p) ? `${Math.round(p * 1000) / 10}%` : 'n/a');

export const HORIZONS = [{ id: 'h20', label: '20-day', n: 20 }, { id: 'h5', label: '5-day', n: 5 }, { id: 'h1', label: '1-day', n: 1 }];

/** The validated rules: the swing-book input key, the horizon it speaks for, its out-of-sample hit rate and the study that gave it. */
export const RULE_EVIDENCE_V1 = Object.freeze({
  gapShock5: { horizon: 'h5', hold: 3, hit: 0.531, study: 'macro-input-horizon-map-confirm', sample: 'FX 2005-15, 5,235 calls, net +0.085 sigma per trade' },
  dxy20: { horizon: 'h20', hold: 20, hit: 0.552, study: 'commodity-rules-heldout', sample: 'platinum 2005-19 (fitted on gold and silver), net +0.24 sigma' },
  us2y63: { horizon: 'h20', hold: 20, hit: 0.563, study: 'commodity-rules-heldout', sample: 'Brent and natgas 2005-19 (fitted on WTI and copper), net +0.22 sigma' },
});
/** v2: the rules that may set a direction and quote a probability. */
export const RULE_EVIDENCE = { gapShock5: RULE_EVIDENCE_V1.gapShock5 };
/** v2: rules shown as shadow information only (no direction, no probability), and why. */
export const SHADOW_RULES = {
  dxy20: { horizon: 'h20', study: 'commodity-rules-heldout', why: 'reopened 2026-12-12 (DESIGN); in-sample on gold and silver' },
  us2y63: { horizon: 'h20', study: 'commodity-rules-heldout', why: 'reopened 2026-12-12 (DESIGN); in-sample on WTI and copper' },
};
export const RULES = { leanSlow: 0.2, crowd: [10, 90], neutralP: 0.5 };

/** swing-book asset -> vol-forecast key, and the currencies whose catalysts matter. */
const VF_KEY = { XAUUSD: 'GOLD', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM', US500: 'SPX500', NAS100: 'NQ', DE40: 'DE30', JP225: null };
const COT_KEY = { XAUUSD: 'GOLD', NAS100: 'NQ', US500: 'ES', US30: 'YM', US2000: 'RTY' };
export function ccysOf(a) {
  if (a.cls === 'FX') return [a.asset.slice(0, 3), a.asset.slice(3)];
  if (a.asset === 'DE40') return ['EUR', 'USD'];
  if (a.asset === 'UK100') return ['GBP', 'USD'];
  if (a.asset === 'JP225') return ['JPY', 'USD'];
  return ['USD'];
}
const side = s => (s > 0 ? 'LONG' : s < 0 ? 'SHORT' : 'NEUTRAL');

// A study the code audit reopened or could not verify (js/evidenceAudit.js) is named as such: its hit rate is quoted, never as settled.
const auditNote = id => { const s = auditStatus(id); return s === 'reopened' ? `; ${id} was reopened by a code audit ${auditDate(id)}, not settled` : s === 'unverified' ? `; ${id} is unverified by the code audit` : ''; };

/** One asset's three horizons from its swing-book record. */
export function horizonsOf(a, day = null, { version = VERSION } = {}) {
  const RE = version === V1 ? RULE_EVIDENCE_V1 : RULE_EVIDENCE;
  const inputs = a.inputs ?? [], fired = inputs.filter(i => i.evidence === 'V' && i.firing && RE[i.key]);
  const shadow = version === V1 ? [] : inputs.filter(i => SHADOW_RULES[i.key] && ((i.evidence === 'V' && i.firing) || i.shadowFiring));
  const out = {};
  for (const h of ['h20', 'h5']) {
    const v = fired.find(i => RE[i.key].horizon === h);
    if (v && a.call !== 'FLAT') {
      const ev = RE[v.key];
      out[h] = { view: a.call, prob: ev.hit, evidence: 'V', confidence: a.confidence, basis: `${v.label} fired (z ${r2(v.z)}); ${ev.study}: hit ${pct(ev.hit)} out of sample (${ev.sample}); tested hold ${ev.hold} sessions${version === V1 ? '' : auditNote(ev.study)}`, hold: ev.hold };
      continue;
    }
    if (h === 'h20' && a.cls === 'FX') {
      const s = inputs.find(i => i.key === 'slow');
      if (fin(s?.slowScore) && Math.abs(s.slowScore) >= RULES.leanSlow) { out[h] = { view: `LEAN ${side(s.slowScore)}`, prob: RULES.neutralP, evidence: 'U', confidence: null, basis: `macro, value, carry and policy-gap layers lean ${s.slowScore > 0 ? 'to the base' : 'to the quote'} (score ${r2(s.slowScore)}); unproven at 20 days (carry NULL at 10-20 days), so 50%` }; continue; }
    }
    if (h === 'h5' && a.call !== 'FLAT' && a.confidence === 'LOW') {
      out[h] = { view: `LEAN ${a.call}`, prob: RULES.neutralP, evidence: 'U', confidence: 'LOW', basis: `small votes from unproven inputs add up (${a.why}); no validated rule fires, so 50%` }; continue;
    }
    const sh = shadow.filter(i => SHADOW_RULES[i.key].horizon === h);
    out[h] = { view: 'NEUTRAL', prob: RULES.neutralP, evidence: null, confidence: null, basis: (h === 'h20' ? 'no validated 20-day input fires' : 'no validated 5-day input fires')
      + (sh.length ? `; shadow only, no direction or probability: ${sh.map(i => `${i.label} past its tested threshold (z ${r2(i.z)}; ${SHADOW_RULES[i.key].study} ${SHADOW_RULES[i.key].why})`).join('; ')}` : '') };
    if (sh.length) out[h].shadow = sh.map(i => ({ key: i.key, label: i.label, z: r2(i.z), study: SHADOW_RULES[i.key].study, why: SHADOW_RULES[i.key].why }));
  }
  // a validated rule the swing book did not cast (v5 stale gate): said on the horizon it speaks for; it sets nothing
  const supp = version === V1 ? [] : inputs.filter(i => i.suppressed && RE[i.key]);
  for (const h of ['h20', 'h5']) { const s = supp.filter(i => RE[i.key].horizon === h); if (!s.length) continue;
    out[h].suppressed = s.map(i => ({ key: i.key, label: i.label, z: r2(i.z), asOf: i.asOf ?? null, staleDays: i.staleDays ?? null }));
    out[h].basis += `; validated rule not cast: ${s.map(i => `${i.label} past its tested threshold (z ${r2(i.z)}) on data ${i.staleDays == null ? 'with no date' : `${i.staleDays} business days old`} (${RE[i.key].study} was tested on same-day yields)`).join('; ')}`; }
  const live = ['h20', 'h5'].map(h => out[h]).find(x => x.evidence === 'V'), inside = live ? `; today sits inside the ${live.view} call (${live.hold}-session hold)` : '';
  if (day && /LONG|SHORT/.test(day.view)) {
    const r = day.replay;
    out.h1 = { view: day.view, prob: day.prob, evidence: 'R', confidence: day.strength.toUpperCase(), hold: 1, score: day.score,
      basis: `1-day bias engine: ${day.strength} ${day.view} (score ${day.score}; ${day.weights} weights). Replayed 2022 to today on its class at this strength: right ${pct(r?.hit)} of ${r?.calls ?? 'n/a'} calls, ${r?.netSigma ?? 'n/a'} sigma a call after cost${inside}` };
  } else out.h1 = { view: 'NO DATA', prob: RULES.neutralP, evidence: null, confidence: null, basis: `1-day bias engine had too few inputs (${(day?.missing ?? ['not run']).join(', ')})${inside}` };
  return out;
}

export function alignment(h) {
  const dir = x => (/LONG/.test(x.view) ? 1 : /SHORT/.test(x.view) ? -1 : 0), a = dir(h.h20), b = dir(h.h5);
  if (!a && !b) return { state: 'NO VIEW', line: 'no horizon has a view' };
  if (a && b && a !== b) return { state: 'CONFLICT', line: `20-day ${h.h20.view} against 5-day ${h.h5.view}: the shorter call runs against the slower backdrop (size down; the 5-day rule was validated on its own, regardless of the backdrop)` };
  if (a && b) return { state: 'ALIGNED', line: `20-day and 5-day both ${a > 0 ? 'LONG' : 'SHORT'}${dayNote(h, a)}` };
  return { state: 'ONE HORIZON', line: `only the ${a ? '20-day' : '5-day'} horizon has a view${dayNote(h, a || b)}` };
}
const dayNote = (h, d) => { const x = /LONG/.test(h.h1?.view ?? '') ? 1 : /SHORT/.test(h.h1?.view ?? '') ? -1 : 0; return x ? `; the 1-day bias ${x === d ? 'agrees' : 'runs against it'} (${h.h1.view})` : ''; };

function positioning(a, cot, call) {
  const m = cot?.data?.markets ?? {}, [lo, hi] = RULES.crowd, notes = [];
  const leg = (k, role) => { const x = m[k]; if (!x || !fin(x.pct)) return null; const ext = x.pct <= lo ? 'short' : x.pct >= hi ? 'long' : null; return { key: k, role, pct: x.pct, netPctOI: x.netPctOI, extreme: ext }; };
  const legs = a.cls === 'FX' ? [leg(a.asset.slice(0, 3), 'base'), leg(a.asset.slice(3), 'quote')].filter(Boolean) : [leg(COT_KEY[a.asset], 'own')].filter(Boolean);
  const dir = /LONG/.test(call) ? 1 : /SHORT/.test(call) ? -1 : 0;
  for (const l of legs.filter(l => l.extreme)) {
    const crowdOnAsset = (l.extreme === 'long' ? 1 : -1) * (l.role === 'quote' ? -1 : 1);
    notes.push(`${l.key} specs at the ${ord(l.pct)} percentile (crowded ${l.extreme})${dir ? `: the crowd sits ${crowdOnAsset === dir ? 'WITH the call (size down: shocks against an extreme crowd run larger)' : 'AGAINST the call (squeeze risk in the call’s favour)'}` : ': squeeze risk if it unwinds'}`);
  }
  return { legs, line: notes.length ? notes.join('; ') : legs.length ? `no extreme crowd (${legs.map(l => `${l.key} ${ord(l.pct)} pct`).join(', ')})` : 'no COT market for this asset' };
}

function catalystsFor(ccys, cat) {
  const ev = cat?.data?.events ?? [], mt = cat?.data?.meetings ?? [], pick = w => (x => (w === 'h1' ? x.window === 'd1' : w === 'h5' ? x.window !== 'd20' : true));
  const out = {};
  for (const h of ['h1', 'h5', 'h20']) {
    const m = mt.filter(x => ccys.includes(x.ccy)).filter(pick(h));
    const mDays = new Set(m.map(x => `${x.date}|${x.bank}`)), bankOf = Object.fromEntries(mt.map(x => [x.ccy, x.bank]));
    const e = ev.filter(x => ccys.includes(x.ccy) && x.impact === 'high' && x.kind !== 'cb-decision' && !(x.kind === 'cb-talk' && mDays.has(`${x.date}|${bankOf[x.ccy]}`))).filter(pick(h));
    out[h] = { meetings: m.map(x => ({ bank: x.bank, date: x.date, priced: x.priced, surprise: x.surprise })), events: e.slice(0, 6).map(x => ({ date: x.date, ccy: x.ccy, event: x.event, read: x.read })) };
  }
  return out;
}

// oh/ol (open-to-high and open-to-low from the London-midnight open, median and 75th, % of price) added 2026-12-08 for the day card (js/core/dayCard.js);
// the existing fields are unchanged
const rangeOf = (vf, key) => { const x = key ? vf?.data?.instruments?.[key] : null; return x ? { h1: r2(dayLinesOf(x).hl50), h5: r2(x.hl_5d), h20: r2(x.hl_20d), volPct: x.vol_pct ?? null, eventTag: x.ladder?.event_tag ?? null,
  oh: r3(x.oh_median), oh75: r3(x.oh_75), ol: r3(x.ol_median), ol75: r3(x.ol_75), hl75: r3(dayLinesOf(x).hl75),
  // the chosen line's own reach, only when the forecast was made with it (js/core/rangeLine.js, switch off since it was built): the day card SHOWS this map and
  // keeps its forward-graded plan and map check on oh / ol above
  ...(x.range_line ? { line: { id: x.range_line.id, words: x.range_line.words, ...(x.range_line.flat ? { oh: r3(dayLinesOf(x).oh50), oh75: r3(dayLinesOf(x).oh75), ol: r3(dayLinesOf(x).ol50), ol75: r3(dayLinesOf(x).ol75) } : {}), ...(x.range_line.why ? { why: x.range_line.why } : {}) } } : {}) } : null; };

/** The bias-o-meter breakdown: every input behind each layer, so the page can show how each gauge was decided.
 *  layers (FX): the swing-bias slow layers (Structural, Monetary, Policy gap, News) with each input's contribution to the pair score.
 *  inputs: the swing-book inputs on every clock (z, push, evidence, threshold, firing). positioning and eventRisk: -2..+2 and 0..3 scales. */
export function breakdownOf(a, ctx, pos, cats) {
  const sb = ctx.swingBias?.data, pair = a.cls === 'FX' ? sb?.pairs?.[a.asset] : null, meta = Object.fromEntries((sb?.inputs ?? []).map(i => [i.key, i]));
  const layers = pair ? (sb.layers ?? []).filter(l => l.w > 0).map(l => {
    const items = Object.entries(pair.contribs ?? {}).filter(([k]) => meta[k]?.layer === l.id).map(([k, v]) => ({ key: k, label: meta[k]?.label ?? k, evidence: meta[k]?.evidence ?? null, contrib: r3(v), what: meta[k]?.what ?? null }));
    return { id: l.id, name: l.name, clock: l.clock, role: l.role, weight: l.w, score: r3(items.reduce((s, x) => s + (x.contrib ?? 0), 0)), items };
  }) : [];
  const inputs = (a.inputs ?? []).map(i => ({ key: i.key, label: i.label, clock: i.clock ?? null, evidence: i.evidence, z: r2(i.z), push: r3(i.push), firing: !!i.firing, threshold: i.threshold ?? null, hold: i.hold ?? null, side: i.side ?? null, note: i.note ?? null, slowScore: r3(i.slowScore) }));
  const legs = pos?.legs ?? [], lean = l => (l.pct - 50) / 25 * (l.role === 'quote' ? -1 : 1);
  const posScore = legs.length ? r2(Math.max(-2, Math.min(2, legs.reduce((s, l) => s + lean(l), 0) ))) : null;
  const h5 = cats?.h5 ?? { meetings: [], events: [] }, d1 = cats?.h1 ?? { meetings: [], events: [] };
  const ev = Math.min(3, 2 * d1.meetings.length + d1.events.length + 0.75 * h5.meetings.length + 0.25 * h5.events.length);
  return { pairScore: r3(pair?.score), pairRead: pair?.read ?? null, layers, inputs, positioning: { score: posScore, legs },
    eventRisk: { score: r2(ev), level: ev >= 2 ? 'HIGH' : ev >= 1 ? 'MEDIUM' : 'LOW', rule: '2 per meeting today + 1 per high-impact release today + 0.75 per meeting in 5 sessions + 0.25 per release in 5 sessions, capped at 3' } };
}

export function assetOutlook(a, ctx) {
  const day = ctx.dayBias?.calls?.[a.asset] ?? null, h = horizonsOf(a, day, { version: ctx.version ?? VERSION }), al = alignment(h), ccys = ccysOf(a), cats = catalystsFor(ccys, ctx.catalysts);
  const call = h.h5.evidence === 'V' ? h.h5.view : h.h20.evidence === 'V' ? h.h20.view : h.h20.view !== 'NEUTRAL' ? h.h20.view : h.h5.view;
  const pos = positioning(a, ctx.cot, call), range = rangeOf(ctx.vol, VF_KEY[a.asset] === undefined ? a.asset : VF_KEY[a.asset]);
  const ctxC = ccys.map(c => ({ ccy: c, ...(ctx.regime?.data?.byCcy?.[c] ?? {}) }));
  const mStr = m => `${m.bank} ${m.date.slice(5)} (${m.priced}; ${m.surprise})`;
  const changers = [...new Set([...cats.h20.meetings.map(mStr), ...cats.h5.events.map(e => `${e.ccy} ${e.event} ${e.date.slice(5)}`)])].slice(0, 4);
  const summary = [
    `20-day ${h.h20.view}${h.h20.evidence === 'V' ? ` (${pct(h.h20.prob)})` : ''}`,
    `5-day ${h.h5.view}${h.h5.evidence === 'V' ? ` (${pct(h.h5.prob)})` : ''}`,
    `1-day ${h.h1.view}${h.h1.evidence === 'R' ? ` (${h.h1.confidence?.toLowerCase()}, replay ${pct(h.h1.prob)})` : ''}${range?.h1 != null ? `, range about ${range.h1}%` : ''}`,
  ].join('; ') + `. ${al.state === 'CONFLICT' ? 'Horizons CONFLICT. ' : ''}${changers.length ? `Could change it: ${changers.slice(0, 3).join('; ')}.` : 'No scheduled catalyst for its currencies in 20 sessions.'}`;
  return { asset: a.asset, label: a.label, cls: a.cls, ccys, horizons: h, alignment: al, summary, catalysts: cats, positioning: pos, range, context: ctxC,
    risk: { stopPct: a.stopPct ?? null, sigmaDailyPct: a.sigmaDailyPct ?? null, lifecycle: a.lifecycle ?? null }, lastClose: a.lastClose ?? null, lastDate: a.lastDate ?? null,
    breakdown: { ...breakdownOf(a, ctx, pos, cats), day: day?.layers ? { layers: day.layers, score: day.score, strength: day.strength, weights: day.weights, replay: day.replay, sigmaPct: day.sigmaPct ?? null } : null },
    score: r3(a.score), why: a.why ?? null };
}

function dayLine(assets, db) {
  const xs = Object.values(assets).filter(x => x.horizons.h1.evidence === 'R'), st = xs.filter(x => x.horizons.h1.confidence === 'STRONG');
  if (!xs.length) return 'engine not run';
  const o = db?.overall ?? {}, top = st.sort((p, q) => Math.abs(q.horizons.h1.score) - Math.abs(p.horizons.h1.score)).slice(0, 4).map(x => `${x.asset} ${x.horizons.h1.view}`);
  return `${xs.length} calls, ${st.length} strong${top.length ? ` (${top.join(', ')})` : ''}; replay 2022 to today right ${pct(o.strong?.hit)} on strong, ${pct(o.weak?.hit)} on weak`;
}

export const QUALITY = [
  { id: 'direction', what: 'the swing book (the direction layer) is held', fail: 'missing: no outlook' },
  { id: 'layers', what: 'the regime, catalysts, COT and vol layers are held', warn: 'one is missing (that part of the outlook reads n/a)' },
  { id: 'bars', what: 'the asset has a recent daily bar in the swing book', warn: 'no bar: its horizons read NEUTRAL on thin data' },
];

export function coreStore(inputs = {}, { now = Date.now(), today, version = VERSION } = {}) {
  if (!VERSIONS.includes(version)) throw new Error(`macro outlook: unknown version ${version} (have ${VERSIONS.join(', ')})`);
  const sb = inputs.swingBook?.data, ctx = { version, regime: inputs.regime, catalysts: inputs.catalysts, cot: inputs.cot, vol: inputs.vol, swingBias: inputs.swingBias, dayBias: inputs.dayBias };
  const qItems = {
    direction: Q.item([Q.rule('direction', !!sb?.assets, 'fail', 'swing book not held')]),
    layers: Q.item(['regime', 'catalysts', 'cot', 'vol'].map(k => Q.rule('layers', !!ctx[k]?.data, 'warn', `${k} not held`))),
  };
  const assets = {};
  for (const a of Object.values(sb?.assets ?? {})) {
    assets[a.asset] = assetOutlook(a, ctx);
    qItems[`asset:${a.asset}`] = Q.item([Q.rule('bars', !!a.lastDate, 'warn', 'no recent daily bar')]);
  }
  const views = Object.values(assets).filter(x => ['h20', 'h5'].some(h => x.horizons[h].view !== 'NEUTRAL'));
  const rank = x => (x.horizons.h20.evidence === 'V' || x.horizons.h5.evidence === 'V' ? 2 : 1);
  views.sort((x, y) => rank(y) - rank(x) || Math.max(y.horizons.h20.prob, y.horizons.h5.prob) - Math.max(x.horizons.h20.prob, x.horizons.h5.prob));
  const env = inputs.regime?.data, cat = inputs.catalysts?.data;
  const nV = views.filter(x => rank(x) === 2).length, conflicts = views.filter(x => x.alignment.state === 'CONFLICT').map(x => x.asset);
  const headline = `${env?.headline ?? 'Environment n/a.'} ${cat?.headline ?? ''} Direction: ${nV} asset${nV === 1 ? '' : 's'} with a validated call${conflicts.length ? `; horizons conflict on ${conflicts.join(', ')}` : ''}; ${views.length - nV} unproven leans (50%). 1-day: ${dayLine(assets, inputs.dayBias)}.`.replace(/\s+/g, ' ').trim();
  const sources = [['swing-book', 'Direction (core swing book)', inputs.swingBook?.asOf], ['macro-regime', 'Environment (core macro regime)', inputs.regime?.asOf], ['catalysts', 'Catalysts (core)', inputs.catalysts?.asOf], ['cot', 'COT (core)', inputs.cot?.asOf], ['vol-forecast', 'Ranges (core vol forecast)', inputs.vol?.asOf]]
    .map(([id, label, at]) => ({ id, label, asOf: at ?? null, ageH: at ? Math.round((now - Date.parse(at)) / 36e5) : null }));
  const missing = sources.filter(s => !s.asOf).map(s => s.label);
  const sbStale = version !== V1 && !!inputs.swingBook?.stale;   // the direction layer's own stale flag (v5: a validated vote not cast on old yields)
  return envelope(DATASET, {
    ok: !!sb?.assets, version, builtAt: new Date(now).toISOString(), asOf: sources.map(s => s.asOf).filter(Boolean).sort().at(-1) ?? null,
    stale: missing.length > 0 || sbStale, staleWhy: [missing.length ? `not held: ${missing.join(', ')}` : null, sbStale ? `swing book: ${inputs.swingBook.staleWhy ?? 'stale'}` : null].filter(Boolean).join('; ') || null,
    sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW: a forward record from the first midnight snapshot. Not a trade signal until that record supports it.',
      version === V1 ? 'Probabilities are the out-of-sample hit rates of the validated rule that fired (RULE_EVIDENCE), never fitted or guessed. Unproven leans read 50%.'
        : 'Probabilities are the out-of-sample hit rate of the validated rule that fired (the FX 2y-gap shock, RULE_EVIDENCE), never fitted or guessed. Unproven leans read 50%. The commodity rules (dollar 20d -> metals, US 2y 3-month -> energy) are shadow only since 2026-12-12 (commodity-rules-heldout reopened): shown, no direction, no probability.',
      '1-day: the day-bias engine (price, dollar, rates & risk at midnight), probability = its 2022-to-today replay hit rate for the class and strength; graded every day from the stamped midnight price.',
      'Environment, catalysts and positioning explain and size; they cast no direction vote (their own verdicts are on macro-regime and catalysts).',
    ],
    data: { today: today ?? sb?.today ?? null, headline, environment: env ? { headline: env.headline, composite: env.composite, pillars: env.pillars.map(p => ({ id: p.id, name: p.name, state: p.state, trend: p.trend, line: p.line, ...(p.transmission ? { transmission: p.transmission.line } : {}) })) } : null,
      catalysts: cat ? { headline: cat.headline, meetings: cat.meetings, calendarTo: cat.calendarTo } : null,
      views: views.map(x => ({ asset: x.asset, label: x.label, cls: x.cls, h20: x.horizons.h20.view, p20: x.horizons.h20.prob, h5: x.horizons.h5.view, p5: x.horizons.h5.prob, alignment: x.alignment.state, summary: x.summary })),
      assets, rules: RULES, evidence: version === V1 ? RULE_EVIDENCE_V1 : RULE_EVIDENCE, ...(version === V1 ? {} : { shadowRules: SHADOW_RULES, version }) },
  });
}

/**
 * The forward record, traced: each stored midnight snapshot's directional views followed day by day from the London-midnight price.
 * Entry = the price the snapshot stamped at 00:00 London (entry.px, first M1 bar of the London day); snapshots written before the stamp existed
 * fall back to the snapshot date's London-midnight daily open. Exit = the London-midnight open `hold` sessions later (the tested hold: 20 for h20,
 * the rule's hold for h5). While open, the call is marked each day at the daily close and now at `live[asset]` (the latest price), with its best
 * and worst point (from the daily highs and lows). Hit = the move went the called way at the exit. Leans are graded separately.
 * snapshots: [{ date, data: { assets } }]; bars: { SYM: [{ date, o, h, l, c }] } London-midnight daily bars (complete only), keyed by the
 * swing-book sym (symOf maps asset -> sym); live: { ASSET: { px, at } } optional.
 */
export function gradeRecord(snapshots = [], bars = {}, symOf = a => a, live = {}) {
  const rows = [], lr = (a, b) => (fin(a) && fin(b) && a > 0 && b > 0 ? Math.log(a / b) * 100 : null);
  for (const s of snapshots) for (const x of Object.values(s?.data?.assets ?? {})) for (const h of ['h20', 'h5', 'h1']) {
    const v = x.horizons?.[h]; if (!v || !/LONG|SHORT/.test(v.view)) continue;
    const b = bars[symOf(x.asset)] ?? [], i = b.findIndex(k => k.date === s.date), hold = v.hold ?? (h === 'h20' ? 20 : h === 'h1' ? 1 : 5);
    const dir = /LONG/.test(v.view) ? 1 : -1;
    const entryPx = fin(x.entry?.px) ? x.entry.px : i >= 0 && fin(b[i].o) ? b[i].o : null;
    const entrySrc = fin(x.entry?.px) ? 'stamped at London 00:00' : entryPx != null ? 'daily open (London 00:00)' : null;
    const path = [];
    let mfe = null, mae = null;
    if (entryPx != null && i >= 0) for (let k = i; k < Math.min(i + hold, b.length); k++) {
      const c = b[k], up = lr(c.h, entryPx), dn = lr(c.l, entryPx);
      const best = dir > 0 ? up : dn == null ? null : -dn, worst = dir > 0 ? dn : up == null ? null : -up;
      if (best != null) mfe = Math.max(mfe ?? -Infinity, best);
      if (worst != null) mae = Math.min(mae ?? Infinity, worst);
      const cr = lr(c.c, entryPx);
      path.push({ date: c.date, close: c.c, ret: cr == null ? null : r3(dir * cr) });
    }
    const j = i >= 0 ? i + hold : -1, exitPx = j >= 0 && j < b.length && fin(b[j].o) ? b[j].o : null;
    const ret = exitPx != null && entryPx != null ? dir * lr(exitPx, entryPx) : null;
    const lv = live[x.asset], markPx = ret != null ? exitPx : fin(lv?.px) ? lv.px : path.at(-1)?.close ?? null;
    const mr = entryPx != null && markPx != null ? lr(markPx, entryPx) : null, markRet = mr == null ? null : dir * mr;
    const status = ret != null ? 'graded' : entryPx == null ? 'pending' : 'open';
    rows.push({ date: s.date, asset: x.asset, label: x.label ?? x.asset, horizon: h, view: v.view, evidence: v.evidence, prob: v.prob, hold, confidence: v.confidence ?? null,
      entryPx, entrySrc, exitPx, exitDate: exitPx != null ? b[j].date : null,
      markPx, markAt: ret != null ? b[j].date : fin(lv?.px) ? lv.at ?? 'now' : path.at(-1)?.date ?? null,
      markRet: r3(markRet), sessions: path.length, mfe: r3(mfe), mae: r3(mae), path,
      ret: r3(ret), hit: ret == null ? null : ret > 0, rightNow: markRet == null ? null : markRet > 0, status });
  }
  const sumUp = list => {
    const g = list.filter(r => r.status === 'graded'), o = list.filter(r => r.status === 'open');
    return { calls: list.length, graded: g.length, hits: g.filter(r => r.hit).length, hitRate: g.length ? r3(g.filter(r => r.hit).length / g.length) : null,
      expected: g.length ? r3(g.reduce((s, r) => s + (r.prob ?? 0.5), 0) / g.length) : null, meanRetPct: g.length ? r3(g.reduce((s, r) => s + r.ret, 0) / g.length) : null,
      open: o.length, rightNow: o.filter(r => r.rightNow).length };
  };
  rows.sort((p, q) => (p.date !== q.date ? (p.date < q.date ? 1 : -1) : (p.evidence === 'V' ? 0 : 1) - (q.evidence === 'V' ? 0 : 1)));
  const day = rows.filter(r => r.horizon === 'h1'), multi = rows.filter(r => r.horizon !== 'h1');
  return { rows, byGroup: { validated: sumUp(multi.filter(r => r.evidence === 'V')), leans: sumUp(multi.filter(r => r.evidence !== 'V')), h20: sumUp(rows.filter(r => r.horizon === 'h20')), h5: sumUp(rows.filter(r => r.horizon === 'h5')),
    h1: sumUp(day), h1Strong: sumUp(day.filter(r => r.confidence === 'STRONG')) } };
}
