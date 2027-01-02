// js/core/macroRegime.js: CORE BRAIN, layer 3 (derived engines). Dataset: MACRO REGIME, "what is the environment" for the multi-horizon outlook.
//
// WHY THIS FILE EXISTS (owner, 2026-12-07: "a multi-horizon, macro-driven market bias engine ... financial conditions, credit, rates and yields,
// financial plumbing (SOFR, RRP, reserves, TGA, repo), banking, macro fundamentals ... explain the macro environment"). This is the base of that engine:
// one read of seven pillars, each with a STATE (where it is against its own history), a TREND (which way it is moving) and the inputs behind it.
//
// CONTEXT, NOT DIRECTION. Every pillar carries the Evidence Book verdicts of the studies that tested it as a direction signal. None passed at a swing
// horizon (funding-stress, credit-leads-equities and regime-divergence-fx banked NULL but reopened by the 2026-10-31 code audit, net-liquidity-tailwind UNDERPOWERED, ...), so the pillars
// explain the environment and set risk (size, stops, what could break) but cast no direction vote. Direction votes live in swing-book (validated only).
//
// Scale: each conditions pillar scores -2..+2, + = easier / supportive of risk, - = tighter / stressed. State words: EASY >= +0.5, TIGHT <= -0.5, else
// NEUTRAL. Trend words: EASING / STEADY / TIGHTENING from each pillar's own change rule. Thresholds are frozen descriptive cut-offs (set 2026-12-07
// before any outcome was looked at); they are labels, not fitted parameters.
//
// THE TRANSMISSION NOTE (owner, 2026-12-14). The plumbing pillar also carries transmissionNote(): the net-liquidity identity split into the legs that
// moved it and a statement of what absorbs the next drain (the ON RRP while it has a balance, bank reserves once it does not). Accounting, not a finding.
//
// Reads (all in process, server.js _coreMacroRegimeStore): fci-board, credit-board, liquidity-board, funding-read, risk-flags (L3 wrapped engines), the
// growth/inflation regime (L3 /api/regime), bank-credit (BIS), credit-cycle (BIS, context only), and the core's cb-pricing, surprise-z and risk-state (L1). Pure: no fetch, no clock.
// Tested in js/core/macroRegime.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'macro-regime', VERSION = 'core-regime-1';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const clip = (v, a = -2, b = 2) => Math.max(a, Math.min(b, v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const sum = a => a.reduce((s, x) => s + x, 0);
const ord = n => (fin(n) ? `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}` : 'n/a');

export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const FCI_REGION = { USD: 'US', EUR: 'EA', GBP: 'UK', JPY: 'JP' };

/** The pillars, in the owner's order. kind: conditions (scored, in the composite) or descriptor (its own axis, not averaged in). */
export const PILLARS = [
  { id: 'fc', name: 'Financial conditions', kind: 'conditions', clock: 'daily', evidence: [['fci-board', 'held, not tested as a direction signal']] },
  { id: 'credit', name: 'Credit', kind: 'conditions', clock: 'daily', evidence: [['credit-leads-equities', 'null, reopened by a code audit 2026-10-31, not settled'], ['macro-confluence-baa-credit', 'null, reopened by a code audit 2026-10-31, not settled'], ['mv-creditstack-range', 'context']] },
  { id: 'rates', name: 'Rates, yields and rate expectations', kind: 'conditions', clock: 'daily', evidence: [['rates-follow-through-regimes', 'context'], ['rates-vol-gap-move', 'null, reopened by a code audit 2026-10-31, not settled'], ['macro-input-horizon-map-confirm', 'validated (2y-gap SHOCK for FX, 3-5 days: used in swing-book, not here)']] },
  { id: 'plumbing', name: 'Financial plumbing (SOFR, repo, RRP, reserves, TGA)', kind: 'conditions', clock: 'daily / weekly', evidence: [['funding-stress', 'underpowered (re-run 2026-12-27)'], ['net-liquidity-tailwind-spx', 'underpowered'], ['net-liquidity-tailwind-nq', 'underpowered']] },
  { id: 'banking', name: 'Banking and offshore dollars', kind: 'conditions', clock: 'weekly / quarterly', evidence: [['bank-credit-dollar-dxy', 'underpowered'], ['bank-credit-dollar-nasdaq', 'context'], ['bank-credit-panel-fx', 'null'], ['fx-dollar-funding-exposure-follow', 'null']] },
  { id: 'risk', name: 'Risk appetite (cross-asset)', kind: 'conditions', clock: 'daily', evidence: [['vix-inversion', 'validated (range, not direction)'], ['credit and VIX direction', 'worked 2020-22, then stopped (midnight-bias study)']] },
  { id: 'growth', name: 'Growth and inflation', kind: 'descriptor', clock: 'monthly / on releases', evidence: [['regime-divergence-fx', 'null, reopened by a code audit 2026-10-31, not settled'], ['surprise-size', 'underpowered']] },
];

/** Frozen descriptive cut-offs (2026-12-07). */
export const RULES = {
  stateBand: 0.5,                  // |pillar score| for EASY / TIGHT
  fci: { trend1m: 0.25 },          // FCI index change over a month (index units, + = tighter)
  credit: { widePct5y: 80, veryWidePct5y: 95, tightPct5y: 20, trend20dBp: 25, trend5dBp: 25 },
  rates: { hikeBp: 25, cutBp: -25, repriceBp: 10, movePct: 80, yieldZ: 1.5 },
  // rrpBufferBn: below this the ON RRP has nothing left to absorb a drain and it lands on reserves instead (it ran at $0.1bn in late 2026
  // against a 2022 peak near $2,550bn). residualBn: the gap between the legs and net worth naming aloud. Labels, not fitted parameters.
  plumbing: { netLiqBn: 100, flagsStress: 2, rrpBufferBn: 50, residualBn: 25 },
  banking: { swapPct: 90 },
  composite: { minPillars: 3 },
};

const word = s => (!fin(s) ? 'NO DATA' : s >= RULES.stateBand ? 'EASY' : s <= -RULES.stateBand ? 'TIGHT' : 'NEUTRAL');
const trendWord = t => (t > 0 ? 'EASING' : t < 0 ? 'TIGHTENING' : 'STEADY');
const inp = (label, value, unit, asOf, extra = {}) => ({ label, value: fin(value) ? r2(value) : value ?? null, unit, asOf: asOf ?? null, ...extra });

// ── each pillar: { score, trend (-1/0/+1, + = easing), inputs[], line, asOf, missing } ─────────────────────────────────────────────────────

export function fcPillar(fci) {
  const regions = (fci?.regions ?? []).filter(r => r.ok && fin(r.index));
  const us = regions.find(r => r.region === 'US');
  if (!us) return { score: null, trend: 0, inputs: [], line: 'financial conditions not held', missing: true };
  const t = fin(us.chg1m) ? (us.chg1m >= RULES.fci.trend1m ? -1 : us.chg1m <= -RULES.fci.trend1m ? 1 : 0) : 0;
  const inputs = regions.map(r => inp(`${r.name ?? r.region} FCI (z, + = tighter)`, r.index, 'z', r.asOf, { chg1w: r2(r.chg1w), chg1m: r2(r.chg1m), coverage: r.coverage }));
  const tightest = (us.parts ?? []).filter(p => p.inIndex && fin(p.contribution)).sort((a, b) => b.contribution - a.contribution).slice(0, 2).map(p => p.label.toLowerCase());
  return { score: r2(clip(-us.index)), trend: t, inputs, asOf: us.asOf,
    line: `US conditions ${us.index >= 0 ? 'tighter' : 'easier'} than usual (FCI ${us.index >= 0 ? '+' : ''}${r2(us.index)}), ${trendWord(t).toLowerCase()} over the month${tightest.length ? `; tightest parts: ${tightest.join(', ')}` : ''}` };
}

/** The BIS credit cycle for one currency: context beside the pillar, never scored. */
const cycleFor = (cycle, ccy) => (cycle?.rows ?? []).find(r => r.ccy === ccy) ?? null;
function cycleInputs(cycle) {
  const us = cycleFor(cycle, 'USD'), out = [];
  if (us?.gap) out.push(inp('US private credit gap to trend (BIS, quarterly, not scored)', us.gap.value, 'pp of GDP', cycle.asOf, { chg1y: us.gap.chg1y, band: us.band }));
  if (us?.dsr) out.push(inp('US private debt service ratio (BIS, quarterly, not scored)', us.dsr.value, '% of income', cycle.asOf, { chg1y: us.dsr.chg1y, pctile: us.dsr.pctile }));
  return out;
}

export function creditPillar(credit, flags, cycle) {
  const rows = credit?.rows ?? [], hy = rows.find(r => r.id === 'BAMLH0A0HYM2'), ig = rows.find(r => r.id === 'BAMLC0A0CM');
  if (!hy || !fin(hy.oas)) return { score: null, trend: 0, inputs: [], line: 'credit spreads not held', missing: true };
  const C = RULES.credit, p = hy.pctile5y;
  const score = !fin(p) ? 0 : p >= C.veryWidePct5y ? -2 : p >= C.widePct5y ? -1 : p <= C.tightPct5y ? 1 : 0;
  const hy5 = (flags?.flags ?? []).find(f => f.key === 'hy_speed')?.value;
  const t = fin(hy5) && Math.abs(hy5) >= C.trend5dBp ? -Math.sign(hy5) : fin(hy.chg20d) && Math.abs(hy.chg20d) >= C.trend20dBp ? -Math.sign(hy.chg20d) : 0;
  const inputs = rows.filter(r => fin(r.oas)).map(r => inp(`${r.label} OAS`, r.oas, 'bp', r.asOf, { chg20d: r.chg20d, pctile1y: r.pctile1y, pctile5y: r.pctile5y }));
  if (fin(hy5)) inputs.push(inp('US high yield, change over the last 5 prints', hy5, 'bp', null));
  inputs.push(...cycleInputs(cycle));
  return { score, trend: t, inputs, asOf: hy.asOf,
    line: `HY ${hy.oas}bp, ${ord(p)} percentile of ${fin(hy.pctile5yWindow?.years) && hy.pctile5yWindow.years < 4.9 ? `${hy.pctile5yWindow.years} years (all FRED serves)` : '5 years'} (${score <= -1 ? 'wide' : score >= 1 ? 'tight' : 'middling'})${ig ? `, IG ${ig.oas}bp` : ''}; ${fin(hy5) && Math.abs(hy5) >= C.trend5dBp ? `${hy5 > 0 ? 'widened' : 'narrowed'} ${Math.abs(hy5)}bp in 5 prints` : `${hy.chg20d >= 0 ? '+' : ''}${hy.chg20d}bp in 20 days`}` };
}

/** Rates: what the Fed path prices (cb-pricing core), its 1-week repricing, yields against their history (FCI parts), MOVE, and the global cycle. */
export function ratesPillar(cbPricing, fci, flags) {
  const banks = cbPricing?.data?.banks ?? cbPricing?.banks ?? {}, usd = banks.USD, R = RULES.rates;
  const us = (fci?.regions ?? []).find(r => r.region === 'US'), part = k => (us?.parts ?? []).find(p => p.key === k && p.held);
  const y2 = part('y2'), y10 = part('y10'), move = flags?.move;
  if (!usd?.m12 && !y2) return { score: null, trend: 0, inputs: [], line: 'rates not held', missing: true };
  // the score reads the pricing base its record began on (scoredBp); the line prints the site's figure
  const m12 = usd?.m12?.bp, m12S = usd?.m12?.scoredBp ?? m12, w1 = usd?.m12?.w1Bp, w1S = usd?.m12?.scoredW1Bp ?? w1;
  let s = 0;
  if (fin(m12S)) s += m12S >= R.hikeBp ? -1 : m12S <= R.cutBp ? 1 : 0;
  if (fin(y2?.z)) s += y2.z >= R.yieldZ ? -0.5 : y2.z <= -R.yieldZ ? 0.5 : 0;
  if (fin(move?.pct1y) && move.pct1y >= R.movePct) s -= 0.5;
  const t = fin(w1S) ? (w1S >= R.repriceBp ? -1 : w1S <= -R.repriceBp ? 1 : 0) : 0;
  const cyc = Object.values(banks).filter(b => fin(b?.m12?.bp)), hiking = cyc.filter(b => b.m12.bp >= R.hikeBp).length, cutting = cyc.filter(b => b.m12.bp <= R.cutBp).length;
  const inputs = [];
  if (usd) inputs.push(inp('Fed: priced over 12 months', m12, 'bp', usd.source?.asOf, { policy: usd.policy, next: usd.next ?? null, w1Bp: w1 }));
  if (y2) inputs.push(inp('US 2y yield', y2.value, '%', y2.asOf, { z: y2.z }));
  if (y10) inputs.push(inp('US 10y yield', y10.value, '%', y10.asOf, { z: y10.z }));
  if (move) inputs.push(inp('MOVE (bond vol)', move.level, 'index', move.asOf, { pct1y: move.pct1y, chg20: move.chg20 }));
  inputs.push(inp('G10 banks priced to hike / cut over 12 months', `${hiking} / ${cutting} of ${cyc.length}`, '', null));
  const path = !fin(m12) ? 'Fed path not held' : m12 >= R.hikeBp ? `Fed priced to HIKE ${Math.round(m12)}bp in 12 months` : m12 <= R.cutBp ? `Fed priced to CUT ${Math.round(-m12)}bp in 12 months` : 'Fed priced roughly on hold';
  return { score: r2(clip(s)), trend: t, inputs, asOf: usd?.source?.asOf ?? y2?.asOf ?? null,
    line: `${path}${fin(w1) && w1 !== 0 ? ` (${w1 > 0 ? '+' : ''}${w1}bp this week)` : ''}${y2 ? `; 2y ${y2.value}% (z ${y2.z})` : ''}${move ? `; MOVE ${move.level} (${ord(move.pct1y)} pct)` : ''}; ${hiking} of ${cyc.length} G10 banks priced to hike, ${cutting} to cut` };
}

export function plumbingPillar(liquidity, funding) {
  const items = liquidity?.items ?? [], get = l => items.find(i => i.label === l);
  const net = get('Net liquidity'), res = get('Bank reserves'), rrp = get('Reverse repo'), walcl = get('Fed balance sheet'), tga = items.find(i => /^Treasury cash \(TGA/.test(i.label));   // the board names which TGA (H.4.1 week average)
  const fit = funding?.items ?? [], f = id => fit.find(i => i.id === id), flags = funding?.flags ?? [];
  if (!net && !fit.length) return { score: null, trend: 0, inputs: [], line: 'plumbing not held', missing: true };
  const P = RULES.plumbing;
  let s = flags.length >= P.flagsStress ? -1.5 : flags.length === 1 ? -0.5 : 0;
  if (fin(net?.chg4w)) s += net.chg4w <= -P.netLiqBn ? -0.5 : net.chg4w >= P.netLiqBn ? 0.5 : 0;
  const t = fin(net?.chg4w) ? (net.chg4w <= -P.netLiqBn ? -1 : net.chg4w >= P.netLiqBn ? 1 : 0) : 0;
  const inputs = [];
  for (const [x, l] of [[net, 'Net liquidity (Fed balance sheet - TGA - RRP)'], [res, 'Bank reserves'], [tga, 'Treasury cash (TGA)'], [rrp, 'Reverse repo (RRP)']]) if (x) inputs.push(inp(l, x.value, '$bn', x.asOf, { chg4w: x.chg4w, chg13w: x.chg13w, pctile: x.pctile }));
  for (const id of ['sofrIorb', 'sofrVol']) { const x = f(id); if (x) inputs.push(inp(x.label, x.stat?.value, x.unit, x.stat?.date, { pctile: x.stat?.pctile, state: x.state })); }
  const flagWords = flags.map(id => f(id)?.label ?? id);
  return { score: r2(clip(s)), trend: t, inputs, asOf: net?.asOf ?? null, flags, transmission: transmissionNote({ net, walcl, tga, rrp, res }),
    line: `${flags.length ? `${flags.length} plumbing flag${flags.length > 1 ? 's' : ''} on (${flagWords.join(', ')})` : 'no funding flag on'}; net liquidity ${fin(net?.chg4w) ? `${net.chg4w >= 0 ? '+' : ''}${Math.round(net.chg4w)}bn in 4 weeks` : 'not held'}${rrp && fin(rrp.value) ? `; RRP $${rrp.value}bn (${fin(rrp.pctile) ? `${ord(rrp.pctile)} pct: ${rrp.pctile <= 10 ? 'buffer gone' : 'buffer left'}` : 'its place in history not held'})` : ''}${res && fin(res.value) ? `; reserves $${(res.value / 1000).toFixed(2)}tn` : ''}` };
}

/** The legs of the identity, with the sign each carries in it. A RISE in the balance sheet ADDS liquidity; a rise in the TGA or
 *  the RRP TAKES it out, so those two enter with the opposite sign. Words are the mechanism, not a judgement. */
export const LEGS = [
  { id: 'walcl', label: 'Fed balance sheet', prose: 'the Fed balance sheet', sign: 1, up: 'expanding (adds)', down: 'contracting under QT (drains)' },
  { id: 'tga', label: 'Treasury cash (TGA)', prose: 'Treasury cash (the TGA)', sign: -1, up: 'rebuilding (drains)', down: 'drawing down (adds)' },
  { id: 'rrp', label: 'Reverse repo (RRP)', prose: 'the reverse repo facility (the RRP)', sign: -1, up: 'building (drains)', down: 'draining (adds)' },
];

/**
 * THE TRANSMISSION NOTE (owner, 2026-12-14: the board should say "where liquidity is going and what absorbs it next", not
 * print five levels and stop). Net liquidity = Fed assets - TGA - RRP, so each leg's 4-week change IS its contribution to the
 * change in net liquidity, with the sign the identity gives it. Reserves are what the private system is left holding.
 *
 * THIS IS ACCOUNTING, NOT A FINDING. Nothing here is a tested claim and nothing casts a direction vote: it is the same identity
 * js/netLiquidity.js already computes, written out so a reader can see which leg did the work and what takes the next drain.
 * Until now the only place in the repo that stated the chain in words was the switched-off C.OG gates (js/cogLiquidityGate.js).
 *
 * WHO ABSORBS THE NEXT DRAIN. When the Treasury rebuilds its account, money funds can fund the bill purchases out of the ON RRP
 * instead of out of bank deposits, and reserves are spared. With the facility empty there is nothing in between, so the drain
 * lands on reserves directly. RULES.plumbing.rrpBufferBn is the line between those two readings.
 *
 * SPANS, honestly: the balance sheet, the TGA and reserves are the weekly H.4.1, the RRP is daily over 20 business days. The legs
 * therefore cover about the same four weeks, not the same days, and `residual` reports the gap rather than hiding it.
 */
export function transmissionNote({ net, walcl, tga, rrp, res } = {}) {
  const src = { walcl, tga, rrp };
  const legs = LEGS.map(L => {
    const x = src[L.id];
    if (!x || !fin(x.chg4w)) return null;
    return { id: L.id, label: L.label, prose: L.prose, change: r2(x.chg4w), contribution: r2(L.sign * x.chg4w), moving: x.chg4w >= 0 ? L.up : L.down };
  }).filter(Boolean);
  if (!legs.length) return null;
  const n4 = fin(net?.chg4w) ? r2(net.chg4w) : null;
  const driver = legs.reduce((a, b) => (Math.abs(b.contribution) > Math.abs(a.contribution) ? b : a));
  const residual = fin(n4) ? r2(n4 - sum(legs.map(l => l.contribution))) : null;
  const buffer = fin(rrp?.value) ? r2(rrp.value) : null;
  const absorber = buffer == null ? null : buffer >= RULES.plumbing.rrpBufferBn ? 'rrp' : 'reserves';
  const reservesBn = fin(res?.value) ? r2(res.value) : null;

  const bn = v => `${v >= 0 ? '+' : '-'}$${Math.abs(Math.round(v))}bn`;
  const tn = v => `$${(v / 1000).toFixed(2)}tn`;
  const where = `${fin(n4) ? `Net liquidity ${bn(n4)} over 4 weeks` : 'The 4-week change in net liquidity is not held'}; the largest leg is ${driver.prose}, ${driver.moving}, ${bn(driver.contribution)} of it.`;
  const next = absorber === 'reserves'
    ? `The ON RRP is down to $${buffer}bn${rrp?.asOf ? ` (${String(rrp.asOf).slice(0, 10)})` : ''}, so nothing sits between a Treasury rebuild and bank reserves any more: the next drain lands on reserves${reservesBn == null ? '' : ` (${tn(reservesBn)})`} rather than on the facility.`
    : absorber === 'rrp'
      ? `The ON RRP still holds $${Math.round(buffer)}bn, which a Treasury rebuild can draw on before the drain reaches bank reserves${reservesBn == null ? '' : ` (${tn(reservesBn)})`}.`
      : 'The RRP balance is not held, so what absorbs the next drain cannot be said.';
  const gap = fin(residual) && Math.abs(residual) >= RULES.plumbing.residualBn
    ? ` Legs and net differ by ${bn(residual)}: the balance sheet, TGA and reserves are the weekly H.4.1 while the RRP is daily, so the legs cover about the same four weeks, not the same days.` : '';
  const watch = absorber === 'reserves'
    ? ' Reserve scarcity would show in the corridor first, in SOFR against IORB and the SOFR 99th percentile. Reading those as stress is not shown: our test was too small to tell (funding-stress, re-run 2026-12-27), so watch them as the place it would appear, not as an alarm.' : '';
  return { net4w: n4, legs, driver: driver.id, absorber, bufferBn: buffer, reservesBn, residual, line: `${where} ${next}${gap}${watch}` };
}

export function bankingPillar(funding, bankCredit) {
  const fit = funding?.items ?? [], f = id => fit.find(i => i.id === id), swap = f('swaplines'), due = f('netDueForeign'), basis = f('basisTrade'), cust = f('custodyUst');
  const h = bankCredit?.headline ?? null;
  if (!swap && !h) return { score: null, trend: 0, inputs: [], line: 'banking not held', missing: true };
  let s = 0;
  if (fin(swap?.stat?.pctile) && swap.stat.pctile >= RULES.banking.swapPct) s -= 1;
  const t = fin(swap?.stat?.change) && swap.stat.pctile >= RULES.banking.swapPct ? (swap.stat.change > 0 ? -1 : 1) : 0;
  const inputs = [];
  for (const x of [swap, due, basis, cust]) if (x) inputs.push(inp(x.label, x.stat?.value, x.unit, x.stat?.date, { change: r2(x.stat?.change), changeDays: x.stat?.changeDays, pctile: x.stat?.pctile, state: x.state }));
  if (h) inputs.push(inp('Cross-border bank credit in dollars, growth y/y (BIS)', h.usdG, '%', bankCredit.latest, { prev: h.usdGPrev, regime: h.regime }));
  return { score: r2(clip(s)), trend: t, inputs, asOf: swap?.stat?.date ?? null,
    line: `${swap ? `swap lines $${r2(swap.stat?.value)}bn (${swap.state})` : 'swap lines n/a'}${basis ? `; leveraged funds' net Treasury futures ${basis.stat?.value < 0 ? 'short' : 'long'} $${Math.round(Math.abs(basis.stat?.value))}bn face (${basis.state})` : ''}${h ? `; offshore dollar bank credit +${h.usdG}% y/y to ${bankCredit.latest} (${h.regime})` : ''}` };
}

export function riskPillar(riskState, flags) {
  const d = riskState?.data ?? null;
  if (!d || !fin(d.score)) return { score: null, trend: 0, inputs: [], line: 'risk state not held', missing: true };
  const inputs = Object.values(d.components ?? {}).map(c => inp(c.label, c.reading, '', c.asOf, { push: c.d }));
  const on = (flags?.flags ?? []).filter(x => x.on);
  if (flags?.flags) inputs.push(inp('Risk alarms on', `${on.length} of ${flags.available ?? flags.flags.length}`, '', null, { on: on.map(x => x.label) }));
  return { score: r2(clip(d.score)), trend: 0, inputs, asOf: riskState.asOf,
    line: `${String(d.direction ?? '').toUpperCase() || 'NEUTRAL'} (R ${d.score >= 0 ? '+' : ''}${d.score} on -2..+2)${on.length ? `; alarms: ${on.map(x => x.label).join(', ')}` : '; no alarms on'}` };
}

/** Growth and inflation: the quadrant (US and per currency) and the data-surprise trend. A descriptor: not averaged into conditions. */
export function growthPillar(regime, surprise) {
  const now = regime?.now, ccys = surprise?.data?.ccys ?? {};
  if (!now && !Object.keys(ccys).length) return { score: null, trend: 0, inputs: [], line: 'growth and inflation not held', missing: true };
  const usS = ccys.USD?.score;
  const inputs = [];
  if (now) inputs.push(inp('US quadrant', now.label, '', now.since, { months: now.months, growth: r2(now.scores?.growth), inflation: r2(now.scores?.inflation), previous: now.previous?.regime ?? null, watchFor: now.watchFor ?? null }));
  for (const c of CCYS) if (fin(ccys[c]?.score)) inputs.push(inp(`${c} data surprises (recency-weighted z)`, ccys[c].score, 'z', ccys[c].lastPrint, { nRecent: ccys[c].nRecent }));
  return { score: null, trend: 0, inputs, asOf: now?.since ?? null, quadrant: now?.regime ?? null,
    line: `${now ? `US in ${now.label.toUpperCase()} (${now.what}) for ${now.months} month${now.months === 1 ? '' : 's'}${now.watchFor ? `; watch for ${now.watchFor.to}: ${now.watchFor.tells}` : ''}` : 'quadrant n/a'}${fin(usS) ? `; US data ${usS >= 0.2 ? 'beating' : usS <= -0.2 ? 'missing' : 'in line with'} consensus (z ${usS})` : ''}` };
}

/** Per currency: the context an FX read needs (conditions region, quadrant, surprises, priced path). */
export function byCurrency({ fci, regime, surprise, cbPricing, creditCycle }) {
  const regions = Object.fromEntries((fci?.regions ?? []).filter(r => r.ok).map(r => [r.region, r]));
  const banks = cbPricing?.data?.banks ?? {}, sc = surprise?.data?.ccys ?? {}, rc = regime?.currencies ?? {};
  return Object.fromEntries(CCYS.map(c => {
    const f = regions[FCI_REGION[c]], b = banks[c], cy = cycleFor(creditCycle, c);
    return [c, {
      fci: f ? { index: r2(f.index), chg1m: r2(f.chg1m), asOf: f.asOf } : null,
      quadrant: rc[c]?.now?.regime ?? null, quadrantMonths: rc[c]?.now?.months ?? null,
      surprise: fin(sc[c]?.score) ? r2(sc[c].score) : null,
      priced12mBp: fin(b?.m12?.bp) ? r2(b.m12.bp) : null, repriced1wBp: fin(b?.m12?.w1Bp) ? r2(b.m12.w1Bp) : null,
      creditCycle: cy ? { gapPp: cy.gap?.value ?? null, band: cy.band, dsrPct: cy.dsr?.value ?? null, dsrChg1y: cy.dsr?.chg1y ?? null, period: creditCycle.period } : null,
      nextMeeting: b?.next ? { date: b.next.date, stepBp: r2(b.next.stepBp), prob: r2(b.next.prob) } : null,
    }];
  }));
}

export const QUALITY = [
  { id: 'held', what: 'the pillar has its inputs', warn: 'not held (left out of the composite and named in staleWhy)' },
  { id: 'range', what: 'the pillar score is inside -2..+2', fail: 'outside (a broken input)' },
  { id: 'schedule', what: 'the pillar’s newest input is within its clock (daily 7 days, weekly 21, else 120)', warn: 'older' },
  { id: 'coverage', what: 'at least 3 conditions pillars are held', fail: 'fewer: no composite' },
];

export function coreStore(inputs = {}, now = Date.now()) {
  const P = {
    fc: fcPillar(inputs.fci), credit: creditPillar(inputs.credit, inputs.flags, inputs.creditCycle), rates: ratesPillar(inputs.cbPricing, inputs.fci, inputs.flags),
    plumbing: plumbingPillar(inputs.liquidity, inputs.funding), banking: bankingPillar(inputs.funding, inputs.bankCredit), risk: riskPillar(inputs.riskState, inputs.flags),
    growth: growthPillar(inputs.regime, inputs.surprise),
  };
  const maxAgeD = { daily: 7, 'daily / weekly': 21, 'weekly / quarterly': 120, 'monthly / on releases': 120 };
  const qItems = {}, pillars = PILLARS.map(def => {
    const p = P[def.id], age = p.asOf ? (now - Date.parse(String(p.asOf).length === 7 ? `${p.asOf}-01` : p.asOf)) / 864e5 : null;
    qItems[`pillar:${def.id}`] = Q.item([Q.rule('held', !p.missing, 'warn', p.line), p.score == null ? null : Q.rule('range', p.score >= -2 && p.score <= 2, 'fail', `score ${p.score}`),
      fin(age) ? Q.rule('schedule', age <= (maxAgeD[def.clock] ?? 30), 'warn', `newest input ${Math.round(age)} days old`) : null]);
    return { ...def, held: !p.missing, score: p.score, state: def.kind === 'descriptor' ? (p.quadrant ? String(p.quadrant).toUpperCase() : 'NO DATA') : word(p.score),
      trend: def.kind === 'descriptor' ? null : trendWord(p.trend), trendN: p.trend, line: p.line, asOf: p.asOf ?? null, inputs: p.inputs,
      ...(p.flags ? { flags: p.flags } : {}), ...(p.transmission ? { transmission: p.transmission } : {}) };
  });
  const cond = pillars.filter(p => p.kind === 'conditions' && p.held && fin(p.score));
  const ok = cond.length >= RULES.composite.minPillars;
  qItems.composite = Q.item([Q.rule('coverage', ok, 'fail', `only ${cond.length} conditions pillars held`)]);
  const score = ok ? r2(sum(cond.map(p => p.score)) / cond.length) : null, tsum = sum(cond.map(p => p.trendN));
  const trend = trendWord(tsum >= 2 ? 1 : tsum <= -2 ? -1 : 0);
  const tight = cond.filter(p => p.state === 'TIGHT').map(p => p.name.split(' (')[0].toLowerCase()), easy = cond.filter(p => p.state === 'EASY').map(p => p.name.split(' (')[0].toLowerCase());
  const worsening = cond.filter(p => p.trendN < 0).map(p => p.name.split(' (')[0].toLowerCase()), improving = cond.filter(p => p.trendN > 0).map(p => p.name.split(' (')[0].toLowerCase());
  const g = pillars.find(p => p.id === 'growth');
  const headline = !ok ? 'Not enough held to read the environment.'
    : `Conditions ${word(score)} (${score >= 0 ? '+' : ''}${score} on -2..+2) and ${trend.toLowerCase()}. ${tight.length ? `Tight: ${tight.join(', ')}. ` : ''}${easy.length ? `Easy: ${easy.join(', ')}. ` : ''}${worsening.length ? `Getting tighter: ${worsening.join(', ')}. ` : ''}${improving.length ? `Easing: ${improving.join(', ')}. ` : ''}${g?.held ? `Growth/inflation: ${g.state.toLowerCase()}.` : ''}`.trim();
  const missing = pillars.filter(p => !p.held).map(p => p.name);
  const srcs = [['fci-board', 'Financial conditions (US, EA, UK, JP)', P.fc.asOf], ['credit-board', 'Credit spreads (ICE BofA via FRED)', P.credit.asOf], ['cb-pricing', 'Central-bank pricing (core)', P.rates.asOf],
    ['liquidity-board', 'Fed liquidity (H.4.1, TGA, RRP)', P.plumbing.asOf], ['funding-read', 'Funding and offshore dollars', P.banking.asOf], ['risk-state', 'Risk state (core)', P.risk.asOf], ['regime', 'Growth/inflation regime', P.growth.asOf]];
  const iso = a => { const t = Date.parse(String(a).length === 7 ? `${a}-01` : a); return fin(t) ? new Date(t).toISOString() : null; };
  const sources = srcs.map(([id, label, at]) => ({ id, label, asOf: at ? iso(at) : null, ageH: at && iso(at) ? Math.round((now - Date.parse(iso(at))) / 36e5) : null }));
  const times = sources.map(s => Date.parse(s.asOf)).filter(fin);
  return envelope(DATASET, {
    ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: missing.length > 0, staleWhy: missing.length ? `not held: ${missing.join(', ')}` : null, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'CONTEXT ONLY: no pillar casts a direction vote. Each was tested as a direction signal and none passed at a swing horizon (verdicts on each pillar). They set the environment, size and what could break.',
      'Scale: + = easier / supportive of risk, - = tighter / stressed. EASY >= +0.5, TIGHT <= -0.5. Cut-offs frozen 2026-12-07 as labels, not fitted.',
      'Growth and inflation is its own axis (the quadrant and the surprise trend), not averaged into conditions.',
      'The plumbing pillar carries a transmission note: the net-liquidity identity split into its legs (balance sheet, TGA, RRP) and what absorbs the next drain. That is accounting written out, not a tested claim.',
    ],
    data: { headline, composite: { score, state: word(score), trend, pillars: cond.length }, pillars, byCcy: byCurrency(inputs), rules: RULES },
  });
}
