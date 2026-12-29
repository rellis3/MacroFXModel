/**
 * Credit & liquidity board (Desk Terminal, Macro tab): the pure shaping. No fetch, no DOM, no clock except `now` passed in.
 *
 *   buildCreditLiquidity({ components, csi, state, gate, pulse, now })   what /api/credit-liquidity serves
 *   describe(cl)                                                         the rule-built sentence (no model)
 *
 * What it holds that the Credit spreads / Fed liquidity boards beside it do not: the Credit Stress Index (the equal-weight 252-day z of the
 * Baa-Aaa quality slope, the Baa-10Y credit spread and the VIX), the long-history Baa-10Y spread with where it sits against 5 and 20 years,
 * global central-bank liquidity (Fed + ECB + BoJ + PBoC proxy), and the three z-scores the liquidity gate reads (net liquidity, curve, credit).
 * It does NOT carry the gate's long / short / blocked verdicts, the CSI's gated exposure tiers or any backtest: those are trade filters.
 *
 * Description, not a signal. The Evidence Book on the same ground: macro-confluence-baa-credit NULL (reopened by code audit), net-liquidity-tailwind-spx UNDERPOWERED,
 * funding-stress NULL (reopened by code audit, not settled); the TGA/RRP "liquidity pulse" next-day correlation is ~0 (stats below, shown as measured).
 */
import { pctile, changeBp } from './terminal/ratesBoardCore.js';
import { creditWords, dayMon } from './creditWords.js';

const fin = v => v != null && Number.isFinite(+v);
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const DAY = 864e5, ts = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
const toDV = a => (a ?? []).filter(p => p && fin(p.v)).map(p => ({ date: p.d, value: p.v }));
// Moody's Baa/Aaa spreads are stamped point-in-time two days after the print (js/creditStressEngine.js lagDays 2): show the observation date
const LAG_DAYS = 2, shiftDay = (d, n) => new Date(Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/**
 * The /api/credit-quality record (KV credit_quality_v1) from the CSI's last row. The CSI rows are stamped point-in-time (the Moody's print + 2 days),
 * and that stamp was stored as latestDate, which state.html / today.html show as the as-of: two days after the observation (validation 2026-12-12).
 * latestDate is now the observation date; pitDate keeps the point-in-time stamp under a name the release poller does not read as an observation.
 */
export function creditQualityRecord(quality, pitDate, now = Date.now()) {
  return { quality: fin(quality) ? quality : null, latestDate: pitDate ? shiftDay(pitDate, -LAG_DAYS) : null, pitStamp: pitDate ?? null, lagDays: LAG_DAYS, generatedAt: new Date(now).toISOString() };
}
/** Staleness of a stored record at read time: the observation's age in days; stale past maxDays (a daily series: a weekend plus a holiday is 4). */
export function creditQualityFreshness(rec, now = Date.now(), { maxDays = 4 } = {}) {
  const ageDays = rec?.latestDate ? Math.floor((now - ts(rec.latestDate)) / DAY) : null;
  return { ageDays, stale: ageDays == null || ageDays > maxDays, ...(ageDays != null && ageDays > maxDays ? { staleWhy: `observation ${rec.latestDate} is ${ageDays} days old` } : {}) };
}
const every = (a, k) => { const out = a.filter((_, i) => (a.length - 1 - i) % k === 0); return out; };

/** The CSI's reading in words, on its own scale (1-year rolling z of an equal-weight composite; 0 = a normal year). */
export function csiWord(v) {
  if (!fin(v)) return null;
  return v <= -1 ? 'much easier than the past year' : v < -0.35 ? 'easier than the past year' : v <= 0.35 ? 'about normal for the past year' : v < 1 ? 'tighter than the past year' : v < 2 ? 'stressed against the past year' : 'sharply stressed against the past year';
}
const TIER_TONE = v => (v <= -1 ? 'up' : v < 1 ? 'flat' : v < 2 ? 'gold' : 'dn');
export const csiTone = TIER_TONE;

export function buildCreditLiquidity({ components, csi, state, gate = null, pulse = null, now = Date.now() } = {}) {
  const sCsi = csi?.series ?? [];
  const last = sCsi[sCsi.length - 1];
  if (!last) return { ok: false, error: 'the Credit Stress Index has no data yet' };
  const credit = toDV(components?.credit), quality = toDV(components?.quality);
  const pc = a => ({ p5: pctile(a, 5, 250), p20: pctile(a, 20, 500) });
  const bpOf = a => (a.length ? Math.round(a[a.length - 1].value * 100) : null);
  const credP = pc(credit), qualP = pc(quality);
  const from3y = new Date(ts(last.d) - 3 * 365.25 * DAY).toISOString().slice(0, 10);
  const series = every(sCsi.filter(p => p.d >= from3y), 5).map(p => ({ d: p.d, v: r2(p.v) }));      // about weekly over three years
  const cz = csi.componentZ ?? {};
  const g4 = state?.layers?.liquidity?.g4 ?? null, net = state?.layers?.liquidity?.net ?? null;
  const inst = gate?.instruments ? (gate.instruments.NAS100_USD ?? Object.values(gate.instruments)[0]) : null;
  return {
    ok: true, builtAt: new Date(now).toISOString(),
    csi: { value: r2(last.v), asOf: last.d, moodysAsOf: shiftDay(last.d, -LAG_DAYS), word: csiWord(last.v), tone: TIER_TONE(last.v), components: { quality: r2(cz.quality), credit: r2(cz.credit), vix: r2(cz.vix) }, series },
    spread: credit.length ? {
      asOf: shiftDay(credit[credit.length - 1].date, -LAG_DAYS), bp: bpOf(credit), chg20d: changeBp(credit, 28) != null ? Math.round(changeBp(credit, 28)) : null, chg5d: changeBp(credit, 7) != null ? Math.round(changeBp(credit, 7)) : null,
      pct5y: credP.p5.pct, pct20y: credP.p20.pct, spark: every(credit.slice(-260), 4).map(p => Math.round(p.value * 100)),
      quality: quality.length ? { bp: bpOf(quality), pct5y: qualP.p5.pct, pct20y: qualP.p20.pct, chg20d: changeBp(quality, 28) != null ? Math.round(changeBp(quality, 28)) : null } : null,
    } : null,
    g4: g4 ? { asOf: String(g4.asOf) > new Date(now).toISOString().slice(0, 10) ? new Date(now).toISOString().slice(0, 10) : g4.asOf, level: r2(g4.level), impulse: r2(g4.impulse), cycle: r2(g4.cycle), phase: g4.phase ?? null, regime: g4.regime ?? null, perCcy: g4.perCcy ?? null, perCcyImplied: g4.perCcyImplied ?? [],
      history: every((g4.history ?? []).slice(-156), 2).map(p => ({ d: p.date, v: r2(p.value) })) } : null,
    net: net ? { last: net.last, asOf: net.asOf, chg4w: net.chg4w, chg13w: net.chg13w, chg52w: net.chg52w, pct: net.pctAll, pctSince: net.since ?? null, impulse: net.impulse ?? null, tga: net.today?.tga ?? null, tgaAsOf: net.today?.tgaAsOf ?? null, rrp: net.today?.rrp ?? null } : null,
    gateZ: inst ? { asOf: inst.asOf, netliq: r2(inst.netliqZ), curve: r2(inst.curveZ), credit: r2(inst.creditZ) } : null,
    pulse: pulse?.stats ? { n: pulse.stats.n, corrSameDay: r2(pulse.stats.corrSameDay), corrNextDay: r2(pulse.stats.corrNextDay), hitRateNextDay: r2(pulse.stats.hitRateNextDay), hitRateSettlement: r2(pulse.stats.hitRateSettlement), hitRateNonSettlement: r2(pulse.stats.hitRateNonSettlement) } : null,
  };
}

/** Do the ICE spreads (/api/credit-board) say wide while the index's two Moody's legs say easy? { n, of, lo, hi } or null. Wide = above the 75th percentile, the credit board's own line. */
export function creditClash(cl, ice) {
  const k = cl?.csi?.components ?? {}, p = (ice?.rows ?? []).map(r => r.pctile1y).filter(fin).map(Number), w = p.filter(v => v > 75).sort((a, b) => a - b);
  if (!fin(k.quality) || !fin(k.credit) || (k.quality + k.credit) / 2 >= 0 || p.length < 3 || w.length * 2 <= p.length) return null;
  return { n: w.length, of: p.length, lo: w[0], hi: w.at(-1) };
}
const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '');
/** One rule-built paragraph: stress, the Baa spread, global liquidity. States "priced/measured", never a forecast. */
export function describe(cl, ice = null) {
  if (!cl?.ok) return null;
  const parts = [];
  // the ICE spreads are what the market charges today; when they and the Moody's legs disagree, that comes first (2026-12-25: "credit conditions are easier"
  // over six ICE spreads at the 90th to 97th percentile of their year)
  const clash = creditClash(cl, ice);
  const cw = creditWords(ice), mDate = cl.csi?.moodysAsOf ?? (cl.csi?.asOf ? shiftDay(cl.csi.asOf, -LAG_DAYS) : null);
  const lead = clash ? `The credit measures disagree: ${clash.n} of ${clash.of} ICE spreads are in the widest quarter of their past year (${clash.lo === clash.hi ? `${clash.lo}` : `${clash.lo} to ${clash.hi}`} on a 0 to 100 scale), while the Moody's Baa measures${mDate ? ` (yields of ${dayMon(mDate)})` : ''} are below their one-year average. The ICE spreads are market prices from investment grade to high yield, and are the credit read used on this page${cw ? `: ${cw.word}${cw.asOf ? `, close of ${dayMon(cw.asOf)}` : ''}` : ''}. ` : '';
  if (fin(cl.csi?.value)) {
    // the index has a VIX leg: say so when the VIX carries it and the two credit legs point the other way (2026-11-27: +0.61 "tighter" on a VIX z of +2.8
    // with both credit legs below a normal year)
    const k = cl.csi.components ?? {}, cr = fin(k.quality) && fin(k.credit) ? (k.quality + k.credit) / 2 : null;
    const vixLed = cr != null && fin(k.vix) && cl.csi.value > 0.35 && cr < 0 && k.vix > 1;
    parts.push(`The Credit Stress Index (credit spreads plus the VIX) is ${sg(cl.csi.value)}${Math.abs(cl.csi.value).toFixed(2)}: ${vixLed ? `the reading is ${cl.csi.word}, driven by the VIX leg; the credit legs alone are ${sg(cr)}${Math.abs(cr).toFixed(2)}` : `${clash ? 'that index alone reads' : 'credit conditions are'} ${cl.csi.word}`}`);
  }
  if (cl.spread?.bp != null) parts.push(`Baa over the 10-year Treasury is ${cl.spread.bp}bp${cl.spread.pct5y != null ? `, the ${cl.spread.pct5y}th percentile of five years` : ''}${cl.spread.chg20d != null ? `, ${sg(cl.spread.chg20d)}${Math.abs(cl.spread.chg20d)}bp in 20 days` : ''}`);
  if (cl.g4 && fin(cl.g4.impulse)) parts.push(`global central-bank liquidity is ${cl.g4.phase ? cl.g4.phase.toLowerCase() : (cl.g4.impulse >= 0 ? 'rising' : 'falling')} (impulse ${sg(cl.g4.impulse)}${Math.abs(cl.g4.impulse).toFixed(2)}, level ${sg(cl.g4.level)}${Math.abs(cl.g4.level).toFixed(2)}${cl.g4.asOf ? `, week of ${dayMon(cl.g4.asOf)}` : ''})`);
  return parts.length ? `${lead}${parts.join('; ')}.` : null;
}
