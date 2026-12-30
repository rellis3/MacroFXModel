/**
 * Phases 6 and 15: the economist's release briefs and the "if hot / if cold" scenario playbooks
 * (plans/DESK_ANALYST_PIPELINE.md §9q).
 *
 * The history is the release study's own record (analysis/output/release_layer1/summary.json): about 150 releases since
 * 2024-04 (NFP, CPI, FOMC, ECB, BoE, BoJ, retail sales, PCE, refunding, UK fiscal), each with the actual, the
 * consensus, the surprise and how ~20 markets moved 1 to 240 minutes after it (% for prices, bp for rates).
 *
 * For each high-impact release coming up, this file works out from that history:
 *   - how big the move usually is (median absolute move at 30 minutes and 4 hours, per market),
 *   - how fast it happens (median minutes to the peak, how much of the peak is kept),
 *   - and, where the surprise is recorded, the median signed move after a hot print against a cold one.
 * It is history, labelled with its count: never a forecast of which way the next surprise goes.
 *
 * Pure. Tested in js/releasePlaybook.test.mjs.
 */

/** Release family by event name and country (the release study's families). */
const FAMILIES = [
  ['NFP', /non-?farm|payrolls/i, 'US'], ['CPI', /\bCPI\b|consumer price/i, 'US'], ['PCE', /\bPCE\b/i, 'US'], ['RETAIL', /retail sales/i, 'US'],
  ['FOMC', /FOMC|federal funds|fed interest rate|fed rate decision/i, 'US'], ['REFUNDING', /refunding/i, 'US'],
  ['ECB', /\bECB\b|main refinancing|deposit facility/i, 'EU'], ['BOE', /\bBoE\b|bank rate|official bank rate|MPC/i, 'GB'],
  ['BOJ', /\bBoJ\b|BOJ policy rate|bank of japan/i, 'JP'], ['UKFISCAL', /\bbudget\b/i, 'GB'],
  // the jobs reports (2026-12-05): ONE headline row per report, the part where higher = a stronger labour market (the live reader's z keeps the raw sign),
  // so the study's surprise (the jobs read's score, + = stronger) and a live print point the same way. The 2025 Nasdaq names are listed with ForexFactory's.
  ['GBJOBS', /^average earnings (index 3m\/y|index \+bonus)$/i, 'GB'], ['CAJOBS', /^employment change$/i, 'CA'], ['AUJOBS', /^employment change$/i, 'AU'],
  ['NZJOBS', /^employment change( q\/q)?$/i, 'NZ'],
];
const CC = { 'United States': 'US', USD: 'US', US: 'US', 'Euro Zone': 'EU', EUR: 'EU', EU: 'EU', EZ: 'EU', 'United Kingdom': 'GB', GBP: 'GB', GB: 'GB', UK: 'GB', Japan: 'JP', JPY: 'JP', JP: 'JP',
  Canada: 'CA', CAD: 'CA', CA: 'CA', Australia: 'AU', AUD: 'AU', AU: 'AU', 'New Zealand': 'NZ', NZD: 'NZ', NZ: 'NZ' };
export function familyOf(event, country) {
  const c = CC[country] ?? country;
  // minutes and accounts are not a decision (2026-12-30: "FOMC Meeting Minutes" was given the decision days' history, about twice the size)
  if (/\bminutes\b|\baccounts\b/i.test(event ?? '')) return null;
  return FAMILIES.find(([, re, cc]) => re.test(event ?? '') && cc === c)?.[0] ?? null;
}

export const MARKET_LABEL = { dx: 'Dollar index', eurusd: 'EUR/USD', gbpusd: 'GBP/USD', usdjpy: 'USD/JPY', gold: 'Gold', nq: 'Nasdaq', es: 'S&P 500', dax: 'DAX', ftse: 'FTSE 100', nikkei: 'Nikkei',
  zt: 'US 2y future', zn: 'US 10y future', sofr: 'SOFR (bp)', eur: 'Euribor (bp)', spr: 'Spread (bp)', gilt: 'Gilt future', bund: 'Bund future', vix: 'VIX', vxn: 'VXN',
  audusd: 'AUD/USD', usdcad: 'USD/CAD', nzdusd: 'NZD/USD' };
const RATE_BP = new Set(['sofr', 'eur', 'spr']);
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r = (x, d = 2) => (Number.isFinite(x) ? +x.toFixed(d) : null);

/** The playbook for one family from the history rows. */
export function playbook(rows, family, { minN = 4 } = {}) {
  const past = (rows ?? []).filter(x => x.family === family && x.M);
  if (!past.length) return null;
  const known = past.filter(x => Number.isFinite(x.surprise) && x.surprise !== 0);
  const hot = known.filter(x => x.surprise > 0), cold = known.filter(x => x.surprise < 0);
  const markets = {};
  for (const m of Object.keys(MARKET_LABEL)) {
    const xs = past.map(x => x.M?.[m]).filter(v => v && Number.isFinite(v.m30));
    if (xs.length < minN) continue;
    const side = set => { const v = set.map(x => x.M?.[m]).filter(y => y && Number.isFinite(y.m30)); return v.length >= Math.ceil(minN / 2) ? { n: v.length, m30: r(med(v.map(y => y.m30))), m240: r(med(v.map(y => y.m240))) } : null; };
    markets[m] = { label: MARKET_LABEL[m], unit: RATE_BP.has(m) ? 'bp' : '%', n: xs.length, abs30: r(med(xs.map(v => Math.abs(v.m30)))), abs240: r(med(xs.map(v => Math.abs(v.m240)))),
      peakMin: r(med(xs.map(v => v.t_peak)), 0), kept: r(med(xs.map(v => v.retain))), hot: side(hot), cold: side(cold) };
  }
  const ranked = Object.entries(markets).sort((a, b) => (b[1].abs30 ?? 0) / (b[1].unit === 'bp' ? 10 : 1) - (a[1].abs30 ?? 0) / (a[1].unit === 'bp' ? 10 : 1));
  return { family, n: past.length, from: past[0].t?.slice(0, 10), to: past.at(-1).t?.slice(0, 10), surprises: { known: known.length, hot: hot.length, cold: cold.length }, markets: Object.fromEntries(ranked) };
}

/** Upcoming high-impact releases with a family and a history, merged from the calendar feeds, next `hours`. */
export function upcoming(events, rows, now, { hours = 36 } = {}) {
  const seen = new Set(), out = [];
  for (const e of events ?? []) {
    const ms = Number(e.ms ?? Date.parse(e.time)); if (!(ms > now && ms <= now + hours * 3600e3)) continue;
    if (!/high/i.test(String(e.impact ?? ''))) continue;
    const fam = familyOf(e.event, e.country); if (!fam) continue;
    const key = `${fam}|${Math.round(ms / 60e3)}`; if (seen.has(key)) continue; seen.add(key);
    const pb = playbook(rows, fam); if (!pb) continue;
    out.push({ family: fam, event: e.event, country: e.country, at: new Date(ms).toISOString(), estimate: e.estimate ?? null, prev: e.prev ?? null, playbook: pb });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 6);
}

/** Compact text of a playbook for a model prompt: the six biggest movers, with hot/cold where known. */
export function playbookText(p) {
  const m = Object.entries(p.markets).slice(0, 6).map(([, v]) => `${v.label}: typical move ${v.abs30}${v.unit} at 30 min, ${v.abs240}${v.unit} at 4 h; peak after ~${v.peakMin} min, ${Math.round((v.kept ?? 0) * 100)}% kept${v.hot && v.cold ? `; after hot prints (n ${v.hot.n}) ${v.hot.m30 > 0 ? '+' : ''}${v.hot.m30}${v.unit} at 30 min, after cold (n ${v.cold.n}) ${v.cold.m30 > 0 ? '+' : ''}${v.cold.m30}${v.unit}` : ''}`);
  return `${p.family}: ${p.n} releases ${p.from} to ${p.to}; surprise recorded for ${p.surprises.known} (${p.surprises.hot} hot, ${p.surprises.cold} cold).\n${m.join('\n')}`;
}

// ── EVENT IMPACT FOR HELIX (owner 2026-12-22: "we have analysis on event impact"; it reached the desk run's events analyst but not the Ask agent or the story) ──
// The same study rows and the same playbook() as above, cut two ways: impactView answers "what has <release> done to <market>, and what is expected at the
// next one" for the Ask agent's release_impact tool; releasesAheadLines is the block the morning story and the Letter are given (the next 36 hours' tier-1
// releases with each market's typical move and the number of releases behind it). Description only: a size with its count, never a direction.
/** Below this many past releases a figure is not quoted: the reader is told the sample is under 10. */
export const IMPACT_MIN_N = 10;
const FAMILY_WORDS = [['NFP', /non-?farm|payrolls?|\bnfp\b|us jobs report|\bjobs report\b/i], ['CPI', /\bcpi\b|consumer prices?|inflation (?:print|report|data|release)/i], ['PCE', /\bpce\b/i], ['RETAIL', /retail sales/i],
  ['FOMC', /\bfomc\b|\bfed(?:eral reserve)?\b[^.?]{0,30}\b(?:meeting|decision|rate)|fed funds/i], ['ECB', /\becb\b|european central bank/i], ['BOE', /\bboe\b|bank of england/i], ['BOJ', /\bboj\b|bank of japan/i],
  ['GBJOBS', /\b(?:uk|british) (?:jobs|earnings|labour|wages)/i], ['CAJOBS', /canad\w+ (?:jobs|employment)/i], ['AUJOBS', /australi\w+ (?:jobs|employment)/i], ['NZJOBS', /new zealand (?:jobs|employment)/i],
  ['REFUNDING', /refunding/i], ['UKFISCAL', /\b(?:uk )?budget\b/i]];
export const FAMILY_NAME = { NFP: 'US non-farm payrolls', CPI: 'US CPI', PCE: 'US PCE', RETAIL: 'US retail sales', FOMC: 'the Fed decision', REFUNDING: 'the US Treasury refunding', ECB: 'the ECB decision', BOE: 'the Bank of England decision',
  BOJ: 'the Bank of Japan decision', UKFISCAL: 'the UK budget', GBJOBS: 'the UK jobs report', CAJOBS: 'the Canadian jobs report', AUJOBS: 'the Australian jobs report', NZJOBS: 'the New Zealand jobs report' };
/** The release family a question or a name points at ("what has NFP done to gold" -> 'NFP'), or null. A family key is taken as given. */
export function familyFromText(t) {
  const s = String(t ?? ''); if (FAMILY_NAME[s.trim().toUpperCase()]) return s.trim().toUpperCase();
  return FAMILY_WORDS.find(([, re]) => re.test(s))?.[0] ?? null;
}
const MARKET_WORDS = [['eurusd', /eur\s?\/?\s?usd|\beuro\b/i], ['gbpusd', /gbp\s?\/?\s?usd|sterling|\bpound\b|\bcable\b/i], ['usdjpy', /usd\s?\/?\s?jpy|\byen\b/i], ['audusd', /aud\s?\/?\s?usd|aussie|australian dollar/i], ['usdcad', /usd\s?\/?\s?cad|loonie|canadian dollar/i],
  ['nzdusd', /nzd\s?\/?\s?usd|kiwi|new zealand dollar/i], ['gold', /\bgold\b|xau/i], ['nq', /nasdaq|\bnq\b|nas100/i], ['es', /s&p|\bspx\w*|\bes\b|us stocks|equities|stocks/i], ['dax', /\bdax\b|de30/i], ['ftse', /ftse|uk100/i], ['nikkei', /nikkei|jp225/i],
  ['zt', /\b(?:us )?(?:2|two)[- ]?(?:y|year)\b|\bzt\b/i], ['zn', /\b(?:us )?(?:10|ten)[- ]?(?:y|year)\b|treasur\w+|\bzn\b/i], ['vix', /\bvix\b/i], ['gilt', /gilts?/i], ['bund', /bunds?/i], ['dx', /dollar index|\bdxy\b|\bthe dollar\b|\busd\b/i]];
/** The study market a question names ("gold" -> 'gold', "the euro" -> 'eurusd'), or null. A study id is taken as given. */
export function marketFromText(t) {
  const s = String(t ?? ''); if (MARKET_LABEL[s.trim().toLowerCase()]) return s.trim().toLowerCase();
  return MARKET_WORDS.find(([, re]) => re.test(s))?.[0] ?? null;
}
const sideOf = (x, unit, minN) => (!x ? null : x.n < minN ? { n: x.n, note: `sample under ${minN} (n ${x.n}): no figure` } : { n: x.n, m30: x.m30, m240: x.m240, unit });
/** One market's row for a reader: the typical size with its count, or (under minN) the count and no figure. */
function impactRow(id, m, minN) {
  if (m.n < minN) return { id, label: m.label, n: m.n, note: `sample under ${minN} (n ${m.n}): no figure quoted` };
  return { id, label: m.label, unit: m.unit, n: m.n, typical30: m.abs30, typical240: m.abs240, peakAfterMin: m.peakMin, shareKept: m.kept, afterHot: sideOf(m.hot, m.unit, minN), afterCold: sideOf(m.cold, m.unit, minN) };
}
/**
 * WHAT HAS <RELEASE> DONE TO <MARKET>, AND WHAT IS EXPECTED AT THE NEXT ONE. rows = the release study's rows (server _rlRows), family = a family key,
 * market = a study market id or null (null: the six markets that moved most), summary = js/releaseReaction.js summarise() rows (how often the move was as
 * the family's history said, how often a clear surprise was priced in), next = the next release of the family from upcoming() or null.
 * Returns { ok, family, name, releases, from, to, asOf, surprises, markets: [impactRow], record, next, expected, caveats } or { ok: false, error }.
 */
export function impactView({ rows, family, market = null, summary = null, next = null, minN = IMPACT_MIN_N } = {}) {
  if (!family || !FAMILY_NAME[family]) return { ok: false, error: `no release family given; the study covers ${Object.keys(FAMILY_NAME).join(', ')}` };
  const pb = playbook(rows, family); if (!pb) return { ok: false, error: `the release study holds no ${family} releases` };
  const all = Object.entries(pb.markets);
  const picked = market ? all.filter(([id]) => id === market) : all.slice(0, 6);
  const markets = picked.map(([id, m]) => impactRow(id, m, minN));
  const missing = market && !markets.length ? `the study has fewer than 4 ${family} releases with a ${MARKET_LABEL[market] ?? market} move measured: sample under ${minN}, no figure` : !markets.length ? `the study holds ${pb.n} ${family} release${pb.n === 1 ? '' : 's'}: sample under ${minN}, no figure` : null;
  const s = (summary ?? []).find(r => r.family === family && r.regime === 'all'), pct = v => (Number.isFinite(v) ? Math.round(v * 100) : null);
  const record = s ? { releases: s.n, at30min: s.m30 ? { movedAsHistorySaid: pct(s.m30.expected), ofJudged: s.m30.n ?? null, clearSurprisesPricedIn: pct(s.m30.pricedIn), ofClear: s.m30.nClear ?? null } : null,
    at4h: s.m240 ? { movedAsHistorySaid: pct(s.m240.expected), clearSurprisesPricedIn: pct(s.m240.pricedIn) } : null, note: 'percent of releases; "as history said" = the move had the size and side earlier releases of the family showed for a surprise of that sign and size' } : null;
  const quoted = markets.filter(m => !m.note);
  const expected = next
    ? `The next one is ${next.event} at ${next.at}${next.estimate != null ? `, consensus ${next.estimate}` : ''}${next.prev != null ? `, previous ${next.prev}` : ''}. ${quoted.length ? `History gives a size: ${quoted.slice(0, 3).map(m => `${m.label} has typically moved ${m.typical30}${m.unit} in the first 30 minutes (n ${m.n})`).join('; ')}.` : 'The sample is too small to quote a typical size.'} Which way depends on the surprise, which is not known; this is not a forecast.`
    : `No ${family} release is on the calendar in the window checked. ${quoted.length ? `For the next one, history gives a size only: ${quoted.slice(0, 3).map(m => `${m.label} ${m.typical30}${m.unit} in the first 30 minutes (n ${m.n})`).join('; ')}.` : ''}`.trim();
  return { ok: true, family, name: FAMILY_NAME[family], releases: pb.n, from: pb.from, to: pb.to, asOf: pb.to, surprises: pb.surprises, markets, ...(missing ? { missing } : {}), record,
    next: next ? { event: next.event, country: next.country, at: next.at, consensus: next.estimate ?? null, previous: next.prev ?? null } : null, expected,
    caveats: [`History of ${pb.n} releases from ${pb.from} to ${pb.to}, each figure with its own count; under ${minN} cases no figure is quoted.`, 'typical30 / typical240 = the median absolute move 30 minutes and 4 hours after the release (% of price; bp for rate futures spreads). A size, not a direction.',
      'afterHot / afterCold = the median signed move after prints above / below consensus where the surprise is recorded: what happened, not what the next print will do.', 'Not a forecast and not advice.'] };
}
const londonWhen = iso => { const d = new Date(iso); if (Number.isNaN(+d)) return String(iso ?? ''); const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value])); return `${p.weekday} ${p.day} ${p.month} at ${p.hour}:${p.minute} London`; };
/**
 * THE RELEASES AHEAD, FOR A WRITER (the morning story, the Letter): one line per upcoming tier-1 release (upcoming() above, 36 hours by default) with the
 * study's typical first-30-minute move per market and the number of releases behind each. A market with under minN releases is named with its count and no
 * figure. [] when nothing is due. Each line is also a fact the story's number check accepts.
 */
export function releasesAheadLines(ahead, { minN = IMPACT_MIN_N, top = 4 } = {}) {
  return (ahead ?? []).map(r => {
    const ms = Object.values(r.playbook?.markets ?? {}).slice(0, top);
    const moves = ms.map(m => (m.n < minN ? `${m.label}: sample under ${minN} (${m.n} releases), no figure` : `${m.label} ${m.abs30}${m.unit === 'bp' ? ' basis points' : ' percent'} (${m.n} releases)`));
    const head = `${r.event} (${r.country}), due ${londonWhen(r.at)}${r.estimate != null ? `, consensus ${r.estimate}` : ''}${r.prev != null ? `, previous ${r.prev}` : ''}`, n = r.playbook?.n ?? 0;
    if (n < minN || !moves.length) return `${head}: the release study holds ${n} past ${r.family} release${n === 1 ? '' : 's'}, a sample under ${minN}, so no typical move is quoted.`;
    return `${head}: over ${n} past ${r.family} releases (${r.playbook?.from ?? '?'} to ${r.playbook?.to ?? '?'}) the typical move in the first 30 minutes was ${moves.join('; ')}. A size from history with its count, not a direction and not a forecast.`;
  });
}
/** The same as a prompt block ('' when nothing is due). */
export function releasesAheadPrompt(ahead, opts) {
  const L = releasesAheadLines(ahead, opts);
  return L.length ? `TIER-1 RELEASES IN THE NEXT 36 HOURS, with what the release reaction study measured (description only: you may say the typical size with its count, never which way; where it says the sample is under 10, say that and give no figure):\n${L.map(l => `- ${l}`).join('\n')}` : '';
}
