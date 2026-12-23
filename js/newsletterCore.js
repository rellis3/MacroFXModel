/**
 * THE CORE'S ANSWERS FOR THE ATLAS NEWSLETTERS (owner, 2026-12-23: "finish the single analysis across desk and helix"). The daily, weekly, desk, terminal and pictograph
 * issues are composed in the page from many feeds; before this each worked out its own risk word, currency league, credit and range figures. Here the core's answers
 * replace them before an issue is built, and the finished page is checked against the same facts before it is saved (js/jarvis/helixConsistency.js).
 *
 *   applyCore(base, { facts, cbPricing, rangeUsed })   the builders' input with the core's risk word, credit, currency strength, US yields, ranges, range used and Fed pricing in it
 *   fedWindows(cbPricing)                              the Fed's meetings as the core prices them, in the shape the Fed charts draw
 *   strengthFeed(env)                                  the core currency board in the shape the terminal edition draws; a leader is named only past the noise floor
 *   guardIssue(out, facts)                             { subject, html, text } corrected from the core, with the record (never blocked)
 *
 * facts = GET /api/helix/core-facts .facts. A missing answer leaves the figure out: nothing is filled from another feed. Pure: no DOM, no fetch. Tested in js/newsletterCore.test.mjs.
 */
import { correctHtml, correctText, correctParts, consistencyRecord, yieldsLine } from './jarvis/helixConsistency.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
/** The risk word as an issue prints it: "Core risk state: neutral", or that it is not available. */
export const riskWord = facts => (facts?.risk?.word ? `Core risk state: ${facts.risk.word}` : 'Core risk state not available');

/** The core's meetings for one bank as [{ ref (date), hike, cut (the chance in % of a 25bp move priced AT that meeting), stepBp, cumBp, asOf }]; [] when it is not priced. */
export function fedWindows(cbPricing, ccy = 'USD', n = 4) {
  const b = cbPricing?.ok !== false ? cbPricing?.data?.banks?.[ccy] : null; if (b?.status !== 'priced') return [];
  return (b.meetings ?? []).filter(m => m?.date && fin(m.stepBp)).slice(0, n).map(m => { const p = Math.round(100 * (fin(m.prob) ? Math.min(1, Math.abs(m.prob)) : Math.min(1, Math.abs(m.stepBp) / 25)));
    return { ref: String(m.date).slice(0, 10), hike: m.stepBp > 0 ? p : 0, cut: m.stepBp < 0 ? p : 0, stepBp: m.stepBp, cumBp: m.cumBp ?? null, asOf: String(b.source?.asOf ?? '').slice(0, 10) || null }; });
}

const HZ = { h1: '1H', h4: '4H', d1: '1D', w1: '1W' };
/** /api/core/ccy-strength as { ok, asOf, horizons: { '1H': { available, from, to, scores, leader, laggard } } }: the scores as held, the ends named only past the core's noise floor. */
export function strengthFeed(env) {
  if (!env?.ok || !env.data?.windows) return null;
  const horizons = Object.fromEntries(Object.entries(HZ).map(([k, key]) => { const w = env.data.windows[k]; if (!w?.available) return [key, { available: false }];
    const scores = Object.values(env.data.ccys ?? {}).filter(c => fin(c?.[k]?.score)).map(c => ({ ccy: c.ccy, score: c[k].score, rank: c[k].rank })).sort((a, b) => b.score - a.score);
    return [key, { available: scores.length > 0, from: w.from, to: w.to, unitPct: w.unitPct, sinceClose: !!w.sinceClose, scores, leader: w.lead?.leader ?? null, laggard: w.lead?.laggard ?? null }]; }));
  return { ok: true, asOf: env.asOf ?? null, closed: !!env.data.closed, horizons };
}

/** The macro-changes rows with the core's US yields and slope (level, date, and the changes over 1, 5 and 20 observations) and no credit row: credit is said only as the core's sentence. */
export function coreChanges(changes, facts) {
  const u = facts?.rates?.us, U = facts?.rates?.ccys?.USD, put = (row, last, date, c1, c5, c20) => ({ ...row, last, lastDate: date, d1: c1 ?? null, d5: c5 ?? null, d20: c20 ?? null, stale: false });
  return (changes ?? []).filter(r => r?.key !== 'hy').map(r => (r.key === 'us10y' && fin(u?.y10) ? put(r, u.y10, u.y10Date, u.y10C1, u.y10C5, u.y10C20) : r.key === 'us2s10s' && fin(u?.slope) ? put(r, u.slope, u.slopeDate, u.slopeC1, u.slopeC5, u.slopeC20) : r.key === 'us2y' && U?.y2 != null ? put(r, U.y2, U.y2Date, U.y2C1, U.y2C5, U.y2C20) : r));
}
/** The builders' input with the core's answers in place. Returns a new object; `core` = the facts (the builders print its sentences). Without facts the risk word, credit and league are left out. */
export function applyCore(base, { facts = null, cbPricing = null, rangeUsed = null } = {}) {
  const u = facts?.rates?.us, U = facts?.rates?.ccys?.USD, c = facts?.credit, R = facts?.ranges?.rows ?? {}, M = rangeUsed?.ok !== false ? rangeUsed?.data?.markets ?? {} : {};
  const changes = coreChanges(base.changes, facts);
  const creditSpreads = (base.creditSpreads ?? []).map(r => (/high-yield/i.test(r?.label ?? '') ? (c ? { ...r, bp: c.oas, d1: null, d20: c.chg, asOf: c.asOf, line: c.line } : null) : r)).filter(Boolean);
  // a market's median day and how much of it is used: the forecast median (hl_p50) and the core's range used
  const size = r => { const k = r?.key; if (!k) return r; const f = R[k], m = M[k]; return { ...r, hlMed: f?.p50 ?? null, used: fin(m?.used) ? m.used : null, ...('hl75Ratio' in r ? { hl75Ratio: f?.p75 && f?.p50 ? f.p75 / f.p50 : null } : {}) }; };
  const w = fedWindows(cbPricing)[0] ?? null;
  const fedPath = w ? { ...(base.fedPath ?? {}), asOf: w.asOf, ref: w.ref, hike: w.hike, cut: w.cut, meanBps: null, dist: [], mostLikely: null, hikeWeekAgo: null, stepBp: w.stepBp, source: 'the core central-bank pricing (30-day fed funds)' } : null;
  const tiles = (base.tiles ?? []).map(t => (/^High-yield/i.test(t?.name ?? '') ? (c ? { ...t, value: `${c.oas}bp`, sub: `20 sessions ${c.chg > 0 ? '+' : c.chg < 0 ? '−' : ''}${Math.abs(c.chg)}bp, as of ${c.asOf}`, tone: '' } : null) : /^US 2Y/.test(t?.name ?? '') && U?.y2 != null ? { ...t, value: `${U.y2.toFixed(2)}%`, sub: `20 sessions ${U.y2C20 > 0 ? '+' : U.y2C20 < 0 ? '−' : ''}${fin(U.y2C20) ? Math.abs(Math.round(U.y2C20)) : '?'}bp, as of ${U.y2Date}` } : t)).filter(Boolean);
  const stages = (base.stages ?? []).map(s => (s?.n === 'Credit' ? { ...s, rows: c ? [['HY spread', `${c.oas}bp`, '', ''], ['20 sessions', `${c.chg > 0 ? '+' : c.chg < 0 ? '−' : ''}${Math.abs(c.chg)}bp`, '', '']] : [] } : s?.n === 'Bonds' ? { ...s, rows: (s.rows ?? []).map(r => (r[0] === 'US 2Y' && U?.y2 != null ? ['US 2Y', `${U.y2.toFixed(2)}%`, '', ''] : r[0] === 'US 10Y' && fin(u?.y10) ? ['US 10Y', `${u.y10.toFixed(2)}%`, '', ''] : r)) } : s));
  return { ...base, core: facts, regimeWord: riskWord(facts), changes, creditSpreads, fedPath, tiles, stages, ranges: (base.ranges ?? []).map(size), assets: (base.assets ?? []).map(size),
    ...(base.week ? { week: { ...base.week, ranges: (base.week.ranges ?? []).map(size) } } : {}),
    strengths: (facts?.strength?.rows ?? []).filter(x => fin(x.pct)).map(x => ({ ccy: x.ccy, score: x.pct, n: 7 })), strengthLine: facts?.strength?.line ?? null, yieldsLine: facts?.rates ? yieldsLine(facts.rates) : '' };
}

/** The finished issue checked and corrected: the page (correctHtml), the plain text and the subject line. { subject, html, text, consistency } (the rest of `out` unchanged). */
export function guardIssue(out, facts, at = null) {
  if (!out || !facts) return out;
  const h = correctHtml(out.html, facts), st = { skip: ['cause'], riskSaid: true, creditQuoted: true, strengthSaid: true };
  const lines = correctParts(String(out.text ?? '').split('\n').map((t, i) => [`line ${i + 1}`, t]), facts, { skip: ['cause'], fill: false });
  const s = correctText(out.subject ?? '', facts, st, { short: true });
  const r = { found: h.found, corrected: [...h.corrected, ...s.corrected.map(x => ({ where: 'subject', ...x }))], removed: [...h.removed, ...s.removed.map(x => ({ where: 'subject', ...x }))], remaining: h.remaining };
  return { ...out, html: h.html, text: lines.texts.join('\n'), subject: s.text || riskWord(facts), consistency: consistencyRecord(r, at) };
}
