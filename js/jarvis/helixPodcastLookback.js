// js/jarvis/helixPodcastLookback.js: the H.E.L.I.X. weekly podcast's "LAST WEEK WE SAID…" segment (owner-approved 2026-11-28, after The Macro Trading Floor's "views moved
// since last episode"). Pure: no fetch, no clock, no Intl of its own (London words come from helixPodcastCore's one formatter; dates from helixWeekCore's DST rule).
//
//   forwardItems(pack)      the episode's FORWARD ITEMS, read from the fact pack's machine-readable `data` (never from model prose): what was scheduled and priced, the usual
//                           first-half-hour move, central-bank meetings with their priced path, the usual weekly range, the chain link described, the trader pattern (untested)
//   forwardFromLegacy(pack) the same items from a pack built before facts carried `data` (Episode 1, 2026-11-28-podcast-weekly, from its fact sentences, which the template wrote)
//   checkItems(items, ctx)  each item against what happened: held / did not hold / not yet (the event has not happened) / could not check (data missing). Never a guess.
//   lookbackFacts(...)      4-6 spoken sentences for the segment, most informative first, misses said as plainly as hits; the running record once a kind has n >= 8
//   tallyRecord(rec, ...)   the rolling tally per item kind (R2 helix/podcast/forward/_record.json), each settled item counted once, with a Wilson interval
//   weeklyRanges(raw, ms)   each chain market's usual weekly high-to-low range (median of the previous 26 complete weeks, point-in-time) for the weekly fact pack
//
// DESCRIPTION ONLY: an outcome describes what happened against what was said or priced. No calls, no P&L, no "we were right to...".
import { london, earNum, rateNum, SAY_LABEL, cbFromCore } from './helixPodcastCore.js';
import { weekMoves, londonIso, londonMs, comingWeek, lastWeek } from './helixWeekCore.js';

export const R2_FORWARD = 'helix/podcast/forward/';
export const RECORD_KEY = `${R2_FORWARD}_record.json`;
export const KINDS = ['release_priced', 'release_reaction_base', 'cb_meeting', 'weekly_range', 'chain_watch', 'pattern_watch'];
export const OUTCOME = { held: 'held', missed: 'did not hold', notYet: 'not yet', noData: 'could not check' };
export const RECORD_MIN_N = 8;
// "about the usual size": a weekly range within two thirds to one and a half times the usual one; a first half hour within half to double (30 minutes is noisier)
export const RANGE_BAND = [2 / 3, 1.5], REACTION_BAND = [0.5, 2];
export const MAX_ITEMS = 40, MAX_SEGMENT = 6;

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const r = (x, d = 2) => (fin(x) ? +(+x).toFixed(d) : null);
const pct = x => `${earNum(x)} percent`;
const bp = x => { const n = earNum(x); return `${n} basis point${n === '1' ? '' : 's'}`; };
const dayWords = ms => { const l = london(ms); return `${l.weekday} ${l.day} ${l.month}`; };
const isoWords = iso => (/^\d{4}-\d{2}-\d{2}/.test(String(iso)) ? dayWords(Date.parse(`${String(iso).slice(0, 10)}T12:00:00Z`)) : 'that day');
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', CHF: 'the Swiss National Bank', CAD: 'the Bank of Canada', AUD: 'the Reserve Bank of Australia', NZD: 'the Reserve Bank of New Zealand' };
const CCY_NAME = { USD: 'US', EUR: 'euro area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' };
const CTRY_CCY = { US: 'USD', EU: 'EUR', EZ: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CH: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR' };
// COT instrument keys -> the chain's daily-bar key (raw['ohlc:<key>']); markets without one cannot be checked
const COT_TO_CHAIN = { EURUSD: 'eurusd', GBPUSD: 'gbpusd', USDJPY: 'usdjpy', AUDUSD: 'audusd', USDCAD: 'usdcad', GOLD: 'gold', NQ: 'nq', SPX500: 'spx', WTI: 'oil', COPPER: 'copper', BTC: 'btc' };
const PAIR_SAY = { EURUSD: 'euro-dollar', GBPUSD: 'sterling', USDJPY: 'dollar-yen', AUDUSD: 'the Australian dollar', NZDUSD: 'the New Zealand dollar', USDCAD: 'dollar-Canada', USDCHF: 'dollar-Swiss franc', GOLD: 'gold', NQ: 'the Nasdaq', SPX500: 'the S&P 500', WTI: 'oil', COPPER: 'copper', BTC: 'bitcoin' };
// the markets the weekly range is quoted for (chain daily bars the podcast already reads)
export const RANGE_MARKETS = [['gold', 'gold'], ['nq', 'the Nasdaq'], ['eurusd', 'euro-dollar'], ['usdjpy', 'dollar-yen']];

/** "90K" / "0.3%" / "-4.7K" / "1.2M" -> a number in the release's own unit (K, M kept as thousands, millions), or null. */
export function parseFigure(s) {
  const m = /^\s*([+\-−]?)(\d+(?:\.\d+)?)\s*([KMB%]?)\s*$/i.exec(String(s ?? '').replace(/,/g, ''));
  if (!m) return fin(s) ? +s : null;
  return (m[1] === '-' || m[1] === '−' ? -1 : 1) * +m[2];
}
const unitOf = s => (/%\s*$/.test(String(s ?? '')) ? '%' : /K\s*$/i.test(String(s ?? '')) ? 'K' : /M\s*$/i.test(String(s ?? '')) ? 'M' : /B\s*$/i.test(String(s ?? '')) ? 'B' : '');
const sayFig = (v, unit) => { if (!fin(v)) return String(v ?? ''); const a = `${+v < 0 ? 'minus ' : ''}${String(+Math.abs(+v).toFixed(2))}`; return unit === '%' ? `${a} percent` : unit === 'K' ? `${a} thousand` : unit === 'M' ? `${a} million` : unit === 'B' ? `${a} billion` : a; };

// ── 1. FORWARD ITEMS ──
/** The forward items of a built fact pack: [{ id, kind, ... }] (at most MAX_ITEMS). Reads `fact.data` only; a pack without data goes through forwardFromLegacy. */
export function forwardItems(pack) {
  const facts = Array.isArray(pack?.facts) ? pack.facts : [];
  if (!facts.some(f => f?.data)) return forwardFromLegacy(pack);
  const out = [], builtMs = Date.parse(pack?.builtAt ?? '');
  const crowd = facts.find(f => f?.data?.kind === 'crowding')?.data?.markets ?? [];
  for (const f of facts) {
    const d = f?.data; if (!d) continue;
    if (d.kind === 'release_priced') {
      for (const row of d.rows ?? []) if (row?.forecast) out.push({ id: `rp:${d.country}|${norm(row.event)}|${d.ms}`, kind: 'release_priced', event: row.event, country: d.country, ccy: d.ccy ?? CTRY_CCY[d.country] ?? null, ms: d.ms, time: new Date(d.ms).toISOString(), family: d.family ?? null, forecast: row.forecast, prev: row.prev ?? null, priced: null });
    } else if (d.kind === 'release_reaction_base') {
      for (const m of d.markets ?? []) out.push({ id: `rr:${d.family}|${norm(m.market)}|${d.ms}`, kind: 'release_reaction_base', family: d.family, country: d.country ?? null, ms: d.ms ?? null, market: m.market, unit: m.unit ?? '%', usualMovePct: m.usualMove, n: m.n ?? null });
    } else if (d.kind === 'cb_meeting') {
      out.push({ id: `cb:${d.ccy}|${d.date}`, kind: 'cb_meeting', bank: BANK[d.ccy] ?? d.ccy, ccy: d.ccy, date: d.date, pricedBp: d.pricedBp ?? null, probMove: d.probMove ?? null, probHike: d.probHike ?? null, probCut: d.probCut ?? null, policy: d.policy ?? null });
    } else if (d.kind === 'weekly_range') {
      for (const m of d.markets ?? []) out.push({ id: `wr:${m.market}|${d.from}`, kind: 'weekly_range', market: m.market, say: m.say, from: d.from, to: d.to, typicalRangePct: m.typicalRangePct, weeks: m.weeks ?? null });
    } else if (d.kind === 'chain_watch') {
      out.push({ id: `cw:${d.link}|${dueFriday(builtMs)}`, kind: 'chain_watch', link: d.link, from: d.from, to: d.to, state: d.state, window: d.window ?? 5, due: dueFriday(builtMs) });
    } else if (d.kind === 'pattern_watch') {
      out.push({ id: `pw:${d.patternId}|${dueFriday(builtMs)}`, kind: 'pattern_watch', patternId: d.patternId, name: d.name, label: 'untested', due: dueFriday(builtMs), markets: d.patternId === 'W' ? crowd.slice(0, 4) : [] });
    }
  }
  return dedupe(out);
}
const dedupe = items => { const seen = new Set(); return items.filter(x => x && !seen.has(x.id) && seen.add(x.id)).slice(0, MAX_ITEMS); };
/** The Friday (London date) that closes the week an episode looks ahead to: a weekend episode looks at the coming Mon-Fri, a weekday one at its own week. */
export function dueFriday(builtMs) { if (!fin(builtMs)) return null; return comingWeek(londonIso(builtMs))[4] ?? null; }

const SAY_KEY = Object.fromEntries(Object.entries(SAY_LABEL).map(([k, v]) => [v, k]));
const PAIR_KEY = Object.fromEntries(Object.entries(PAIR_SAY).map(([k, v]) => [v, k]));
const BANK_CCY = Object.fromEntries(Object.entries(BANK).map(([k, v]) => [v, k]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "Thursday 17 December" -> ISO, the year taken as the first such date on or after `fromIso` (within a year). */
function isoFromWords(words, fromIso) {
  const m = /(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)/.exec(String(words)); if (!m) return null;
  const y0 = +String(fromIso).slice(0, 4);
  for (const y of [y0, y0 + 1]) { const iso = `${y}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (iso >= String(fromIso).slice(0, 10)) return iso; }
  return null;
}
/**
 * Forward items from a pack whose facts carry no `data` (built before 2026-11-28 evening): read from the TEMPLATE's own fact sentences, whose wording buildFactPack fixes.
 * Only for seeding Episode 1 (scripts/helix_podcast_forward_seed.mjs); every later episode stores items from `data`.
 */
export function forwardFromLegacy(pack) {
  const facts = Array.isArray(pack?.facts) ? pack.facts : [], out = [], builtMs = Date.parse(pack?.builtAt ?? ''), from = pack?.date ?? londonIso(builtMs);
  const byId = id => facts.find(f => f?.id === id);
  const policyOf = ccy => { const f = byId(`m12-${ccy}`); const m = /policy rate of ([\d.]+) percent/.exec(f?.say ?? ''); return m ? +m[1] : null; };
  for (const f of facts) {
    const s = String(f?.say ?? '');
    if (/^up-\d+$/.test(f.id)) {
      const ms = Date.parse(f.asOf ?? ''), m = /London time: (.+)\.$/.exec(s); if (!fin(ms) || !m) continue;
      const ctry = Object.entries(CCY_NAME).find(([, v]) => m[1].startsWith(`${v} `)); if (!ctry) continue;
      const country = Object.entries(CTRY_CCY).find(([, c]) => c === ctry[0])?.[0] ?? null;
      for (const part of m[1].slice(ctry[1].length + 1).split('; ')) {
        const ev = part.split(', ')[0], fc = /forecast ([^,]+)/.exec(part)?.[1] ?? null, pv = /last time ([^,]+)/.exec(part)?.[1] ?? null;
        if (fc) out.push({ id: `rp:${country}|${norm(ev)}|${ms}`, kind: 'release_priced', event: ev, country, ccy: ctry[0], ms, time: new Date(ms).toISOString(), family: null, forecast: fc, prev: pv, priced: null });
      }
    } else if (/^path-[A-Z]{3}$/.test(f.id)) {
      const ccy = f.id.slice(5), m = /meeting on ([^,]+), futures price about ([\d.]+) basis points? of (cutting|hiking), and put the chance of a move at roughly ([\d.]+) percent/.exec(s); if (!m) continue;
      const date = isoFromWords(m[1], from); if (!date) continue;
      out.push({ id: `cb:${ccy}|${date}`, kind: 'cb_meeting', bank: BANK[ccy] ?? ccy, ccy, date, pricedBp: (m[3] === 'cutting' ? -1 : 1) * +m[2], probMove: r(+m[4] / 100, 3), probHike: null, probCut: null, policy: policyOf(ccy) });
    } else if (f.id === 'fed-window') {
      const m = /about ([\d.]+) percent on the Fed's rate being higher by ([^,]+), and about ([\d.]+) percent on lower/.exec(s); if (!m) continue;
      const date = isoFromWords(m[2], from); if (!date) continue;
      out.push({ id: `cb:USD|${date}`, kind: 'cb_meeting', bank: 'the Fed', ccy: 'USD', date, pricedBp: null, probMove: null, probHike: +m[1], probCut: +m[3], policy: policyOf('USD') });
    } else if (/^usual-[A-Z]+$/.test(f.id)) {
      const fam = f.id.slice(6), up = facts.find(x => /^up-\d+$/.test(x.id) && facts.indexOf(x) < facts.indexOf(f) && x.seg === 'upcoming');
      for (const m of s.matchAll(/(?:moved |, and )(.+?) about ([\d.]+) (percent|basis points?), either way/g)) out.push({ id: `rr:${fam}|${norm(m[1])}|${Date.parse(up?.asOf ?? '')}`, kind: 'release_reaction_base', family: fam, country: null, ms: Date.parse(up?.asOf ?? '') || null, market: m[1], unit: m[3] === 'percent' ? '%' : 'bp', usualMovePct: +m[2], n: null });
    } else if (f.id === 'link') {
      const m = /^That link is (broken|holding): (.+?) (?:moved|followed)\b/.exec(s), chain = byId('chain');
      const steps = /: (.+)\.$/.exec(chain?.say ?? '')?.[1]?.split(', then ') ?? [];
      const key = t => { const lab = Object.keys(SAY_KEY).sort((a, b) => b.length - a.length).find(l => t.toLowerCase().startsWith(l.toLowerCase())); return lab ? SAY_KEY[lab] : null; };
      const a = key(steps[0] ?? ''), b = key(steps[1] ?? '');
      if (m && a && b) out.push({ id: `cw:${a}-${b}|${dueFriday(builtMs)}`, kind: 'chain_watch', link: `${a}-${b}`, from: a, to: b, state: m[1], window: pack?.kind === 'weekly' ? 5 : 1, due: dueFriday(builtMs) });
    } else if (f.id === 'concept-pattern' && pack?.concept?.pattern) {
      const p = pack.concept.pattern, crowd = byId('crowd');
      const markets = p.code === 'W' ? [...String(crowd?.say ?? '').matchAll(/(?:crowded in |; )([a-z][a-z\s&'-]+?), positioned for it to go (higher|lower)/gi)].map(m => ({ key: PAIR_KEY[m[1]] ?? null, crowd: m[2] === 'higher' ? 1 : -1 })).filter(x => x.key) : [];
      out.push({ id: `pw:${p.code}|${dueFriday(builtMs)}`, kind: 'pattern_watch', patternId: p.code, name: p.name, label: 'untested', due: dueFriday(builtMs), markets: markets.slice(0, 4) });
    }
  }
  return dedupe(out);
}

/** A stored forward file, cleaned (what the upload metadata and the seed route accept): { episodeId, builtAt, items } or null. */
export function cleanForward(j) {
  if (!j || typeof j !== 'object') return null;
  const episodeId = clip(j.episodeId, 64); if (!/^\d{4}-\d{2}-\d{2}-podcast-[a-z0-9-]+$/.test(episodeId)) return null;
  const items = (Array.isArray(j.items) ? j.items : []).filter(x => x && KINDS.includes(x.kind) && typeof x.id === 'string').slice(0, MAX_ITEMS)
    .map(x => JSON.parse(JSON.stringify(x, (k, v) => (typeof v === 'string' ? clip(v, 120) : v))));
  return { episodeId, builtAt: clip(j.builtAt, 40) || null, kind: 'weekly', items };
}

// ── 2. CHECKING ──
/**
 * The check context from the podcast's own inputs (helixPodcastData.gatherInputs().raw and traderReadFrom; cb = the core central-bank pricing store via
 * cbFromCore since 2026-12-03, the same numbers the episode's priced facts read) plus `history`: { 'US|Nonfarm Payrolls': [{ ms, actual }] } from
 * /api/release-history for past-due releases (the caller fetches at most a few).
 */
export function checkContext(raw = {}, tr = null, nowMs, history = {}) {
  const rr = raw.rr && raw.rr.ok !== false ? raw.rr : null;
  const evs = (Array.isArray(raw.events) ? raw.events : raw.events?.events ?? []).map(e => ({ ...e, ms: fin(e?.ms) ? +e.ms : Date.parse(String(e?.time ?? '').replace(' ', 'T') + 'Z') })).filter(e => fin(e.ms));
  const bars = {}; for (const [k, v] of Object.entries(raw)) if (k.startsWith('ohlc:')) { const vals = Array.isArray(v?.values) ? v.values : Array.isArray(v) ? v : null; if (vals) bars[k.slice(5)] = vals; }
  return { nowMs, reactions: [...(rr?.live ?? []), ...(rr?.recent ?? [])].filter(x => fin(x?.ms)), events: evs, printed: Array.isArray(raw.calendarFeed?.printed?.rows) ? raw.calendarFeed.printed.rows : [],
    cb: cbFromCore(raw.core), fed: raw.fed?.ok ? raw.fed : null, links: tr?.linkStates ?? {}, bars, history };
}
/** The releases that need a surprise-store look-up: past-due release_priced items, at most `cap`: [{ country, event }]. */
export function historyWanted(items, nowMs, cap = 12) {
  return (items ?? []).filter(x => x?.kind === 'release_priced' && fin(x.ms) && x.ms <= nowMs).slice(0, cap).map(x => ({ country: x.country, event: x.event }));
}

const res = (item, outcome, say, extra = {}) => ({ id: item.id, kind: item.kind, outcome, say: clip(say, 560), ...extra });
const sameRelease = (a, ev, country) => norm(a) === norm(ev) || (norm(a).length > 5 && (norm(a).includes(norm(ev)) || norm(ev).includes(norm(a))));
const ctryMatch = (x, country, ccy) => !country || x.country === country || CTRY_CCY[x.country] === ccy || x.ccy === ccy;

function checkRelease(it, c) {
  const head = `${CCY_NAME[it.ccy] ?? it.country ?? ''} ${it.event}`.trim(), when = dayWords(it.ms), fu = unitOf(it.forecast), fc = parseFigure(it.forecast);
  const said = `We said ${head} was due on ${when}, with a consensus of ${sayFig(fc, fu)}.`;
  if (!fin(it.ms) || !fin(fc)) return res(it, OUTCOME.noData, `${said} The desk could not read that forecast as a number, so it is not scored.`);
  if (it.ms > c.nowMs) return res(it, OUTCOME.notYet, `${said} It has not printed yet, so there is nothing to score.`);
  // the actual: the calendar row itself, the printed feed, the reaction log, then the surprise store
  let actual = null, src = null;
  const ev = c.events.find(e => Math.abs(e.ms - it.ms) <= 10 * 60e3 && ctryMatch(e, it.country, it.ccy) && sameRelease(e.event, it.event) && e.actual != null && e.actual !== '');
  if (ev) { actual = parseFigure(ev.actual); src = '/api/events'; }
  // actuals arrive as text in the release's own unit ("-6K", "6.4%"): read with parseFigure, the same way the forecast is (6 Dec 2026: a plain-number test left every jobs print unscored)
  if (!fin(actual)) { const p = c.printed.find(x => Math.abs(x.ms - it.ms) <= 10 * 60e3 && sameRelease(x.event, it.event) && fin(parseFigure(x.actual))); if (p) { actual = parseFigure(p.actual); src = '/api/calendar-feed'; } }
  if (!fin(actual)) { const x = c.reactions.find(x => Math.abs(x.ms - it.ms) <= 10 * 60e3 && ctryMatch(x, it.country, it.ccy) && sameRelease(x.event, it.event) && fin(parseFigure(x.surprise?.actual))); if (x) { actual = parseFigure(x.surprise.actual); src = '/api/release-reactions'; } }
  if (!fin(actual)) { const h = (c.history?.[`${it.country}|${it.event}`] ?? []).find(x => Math.abs(+x.ms - it.ms) <= 36 * 3600e3 && fin(parseFigure(x.actual))); if (h) { actual = parseFigure(h.actual); src = '/api/release-history'; } }
  if (!fin(actual)) return res(it, OUTCOME.noData, `${said} The desk has no actual for it in its data yet, so it is not scored: no guessing.`);
  const tol = Math.max(Math.abs(fc) * 1e-6, 1e-9);
  if (Math.abs(actual - fc) <= tol) return res(it, OUTCOME.held, `${said} It came in at ${sayFig(actual, fu)}, in line: the consensus held. Why it matters: markets move on the gap from consensus, so an in-line print usually leaves the story where it was.`, { actual, src });
  return res(it, OUTCOME.missed, `${said} It came in at ${sayFig(actual, fu)}, ${actual > fc ? 'above' : 'below'} the consensus: the consensus did not hold. Why it matters: that gap is the surprise the market has to reprice, and it is where release-day moves come from.`, { actual, src });
}

function checkReaction(it, c) {
  const u = it.unit === 'bp' ? bp : pct, fam = it.family;
  const said = `We said the first half hour after ${fam === 'NFP' ? 'the US jobs report' : fam === 'CPI' ? 'US inflation data' : `a ${fam} release`} has typically moved ${it.market} about ${u(it.usualMovePct)}, either way.`;
  if (!fin(it.usualMovePct) || !(it.usualMovePct > 0)) return res(it, OUTCOME.noData, `${said} There was no usable usual move to compare with.`);
  if (fin(it.ms) && it.ms > c.nowMs) return res(it, OUTCOME.notYet, `${said} The release has not happened yet.`);
  const x = c.reactions.filter(x => x.family === fam && (!fin(it.ms) || Math.abs(x.ms - it.ms) <= 10 * 60e3)).sort((a, b) => a.ms - b.ms)[0];
  const m = x?.markets?.find(m => norm(m.label) === norm(it.market));
  if (!m || !fin(m.m30)) return res(it, OUTCOME.noData, `${said} The desk has no measured half hour for that print, so it is not scored.`);
  const ratio = Math.abs(m.m30) / it.usualMovePct, four = fin(m.m240) ? ` Four hours after, it was ${m.m240 > 0 ? 'up' : m.m240 < 0 ? 'down' : 'flat'} ${u(Math.abs(m.m240))}.` : '';
  if (ratio >= REACTION_BAND[0] && ratio <= REACTION_BAND[1]) return res(it, OUTCOME.held, `${said} This time it moved ${u(Math.abs(m.m30))}, about the usual size: the base rate held.${four} Why it matters: a base rate is the honest starting point, and this print sat inside it.`, { m30: m.m30 });
  return res(it, OUTCOME.missed, `${said} This time it moved ${u(Math.abs(m.m30))}, ${ratio > 1 ? 'well over' : 'well under'} the usual: the base rate did not hold this time.${four} Why it matters: a base rate describes the typical print, and this one was not typical.`, { m30: m.m30 });
}

function checkMeeting(it, c) {
  const b = c.cb?.banks?.[it.ccy] ?? null, bank = BANK[it.ccy] ?? it.bank ?? it.ccy, when = isoWords(it.date);
  const pricedTxt = fin(it.pricedBp) ? `futures priced about ${bp(Math.abs(it.pricedBp))} of ${it.pricedBp < 0 ? 'cutting' : 'hiking'}${fin(it.probMove) ? `, putting the chance of a move at about ${earNum(it.probMove * 100)} percent,` : ''}`
    : fin(it.probHike) ? `options priced about ${earNum(it.probHike)} percent on a higher rate` : 'futures priced its path';
  const said = `We said ${pricedTxt} for ${bank}'s meeting on ${when}.`;
  const decidedBy = Date.parse(`${it.date}T12:00:00Z`) + 864e5;           // the day after the meeting (London noon), so a late-evening decision has printed
  if (c.nowMs < decidedBy) {
    const m0 = (b?.path?.meetings ?? []).find(m => String(m.date).slice(0, 10) === it.date);
    const fw = it.ccy === 'USD' ? (c.fed?.windows ?? []).find(w => String(w.ref).slice(0, 10) === it.date) : null;
    const same = (x, y) => earNum(x) === earNum(y);
    const now = fin(it.pricedBp) && m0 && fin(m0.stepBp) ? ` The meeting has not happened yet; futures ${same(Math.abs(m0.stepBp), Math.abs(it.pricedBp)) && (m0.direction === 'cut') === (it.pricedBp < 0) ? 'still' : 'now'} price ${Math.abs(m0.stepBp) < 2 ? 'almost no change' : `about ${bp(Math.abs(m0.stepBp))} of ${m0.stepBp < 0 ? 'cutting' : 'hiking'}`}.`   // the sign of the step, not the direction word: minus 0.7 is labelled a hold and read "0.7 of hiking" (27 Dec 2026)
      : fin(it.probHike) && fw && fin(fw.hike) ? ` The meeting has not happened yet; options ${same(fw.hike, it.probHike) ? 'still' : 'now'} put about ${earNum(fw.hike)} percent on a higher rate.` : ' The meeting has not happened yet.';
    return res(it, OUTCOME.notYet, `${said}${now} Why it matters: a shift in that pricing between episodes is the market changing its mind before the bank speaks.`);
  }
  const asOf = Date.parse(c.cb?.asOf ?? '');
  const ev = c.events.find(e => (e.country === Object.keys(CTRY_CCY).find(k => CTRY_CCY[k] === it.ccy) || CTRY_CCY[e.country] === it.ccy) && londonIso(e.ms) === it.date && /rate|policy|cash/i.test(e.event ?? '') && fin(parseFigure(e.actual)) && fin(parseFigure(e.prev)));
  let moveBp = null, level = null;
  if (ev) { moveBp = Math.round((parseFigure(ev.actual) - parseFigure(ev.prev)) * 100); level = parseFigure(ev.actual); }
  else if (fin(it.policy) && fin(b?.policy) && fin(asOf) && asOf >= decidedBy) { moveBp = Math.round((+b.policy - it.policy) * 100); level = +b.policy; }
  if (!fin(moveBp)) return res(it, OUTCOME.noData, `${said} The desk does not yet have the decision in its data, so it is not scored: no guessing.`);
  const pricedMove = fin(it.probMove) ? it.probMove >= 0.5 : fin(it.probHike) ? it.probHike >= 50 || (it.probCut ?? 0) >= 50 : null;
  const pricedDir = fin(it.pricedBp) ? Math.sign(it.pricedBp) : fin(it.probHike) ? ((it.probHike ?? 0) >= (it.probCut ?? 0) ? 1 : -1) : 0;
  const did = moveBp === 0 ? `${bank} left its rate at ${rateNum(level)} percent` : `${bank} ${moveBp > 0 ? 'raised' : 'cut'} by ${bp(Math.abs(moveBp))}, to ${rateNum(level)} percent`;
  if (pricedMove == null) return res(it, OUTCOME.noData, `${said} ${did}, but there was no clear priced call to compare it with.`);
  const held = pricedMove ? moveBp !== 0 && Math.sign(moveBp) === pricedDir : moveBp === 0;
  return res(it, held ? OUTCOME.held : OUTCOME.missed, `${said} ${did}: the pricing ${held ? 'held' : 'did not hold'}. Why it matters: ${held ? 'when a bank does what is priced, the decision itself moves little; the guidance does the work' : 'a decision the market did not price is the biggest kind of central-bank surprise, and it reprices the whole rates path'}.`, { moveBp });
}

/** The realised Mon-Fri week for a chain market: { hl, oc } from the bars, plus moveX (|change| over the median weekly |change| of the 26 weeks before, helixWeekCore.weekMoves) when it has the history. */
export function realisedWeek(bars, from, to) {
  const w = weekOnly(bars, from, to); if (!w) return null;
  const row = weekMoves({ x: bars }, from, to).rows[0];
  return { hl: r(w.hl, 3), oc: r(w.oc, 3), moveX: row?.moveX ?? null };
}
const weekClosed = (fri, nowMs) => fin(nowMs) && !!fri && nowMs >= londonMs(fri, 22, 0);

function checkRange(it, c) {
  const said = `We said an ordinary week's high-to-low range for ${it.say ?? it.market} has been about ${pct(it.typicalRangePct)}.`;
  if (!weekClosed(it.to, c.nowMs)) return res(it, OUTCOME.notYet, `${said} That week has not finished yet.`);
  const w = c.bars[it.market] ? realisedWeek(c.bars[it.market], it.from, it.to) : null;
  if (!w || !fin(w.hl)) return res(it, OUTCOME.noData, `${said} The desk is missing that week's daily bars, so it is not scored.`);
  const ratio = w.hl / it.typicalRangePct;
  if (ratio >= RANGE_BAND[0] && ratio <= RANGE_BAND[1]) return res(it, OUTCOME.held, `${said} This week it was ${pct(w.hl)}, about the usual size: that held. Why it matters: a usual range is a ruler for size, and an ordinary week stayed on it.`, { hl: w.hl });
  return res(it, OUTCOME.missed, `${said} This week it was ${pct(w.hl)}, ${ratio > 1 ? 'much wider' : 'much narrower'} than usual: that did not hold. Why it matters: a week ${ratio > 1 ? 'that big says something new arrived' : 'that quiet says the market was waiting'}, which the usual range alone cannot tell you.`, { hl: w.hl });
}

function checkChain(it, c) {
  const a = SAY_LABEL[it.from] ?? it.from, b = SAY_LABEL[it.to] ?? it.to;
  const said = `We said the link from ${a} to ${b} was ${it.state}.`;
  if (!weekClosed(it.due, c.nowMs)) return res(it, OUTCOME.notYet, `${said} The week it described has not finished yet, so it is not scored.`);
  const l = (c.links?.[it.window ?? 5] ?? c.links?.[String(it.window ?? 5)] ?? []).find(x => x.id === it.link);
  if (!l || !['holding', 'broken', 'quiet'].includes(l.verdict)) return res(it, OUTCOME.noData, `${said} The desk could not judge that link at the week's end, so it is not scored.`);
  if (l.verdict === it.state) return res(it, OUTCOME.held, `${said} At the week's end it was still ${it.state}: that picture held. Why it matters: ${it.state === 'broken' ? 'a break that lasts suggests the market really is trading a different story' : 'a link that keeps holding is the story still running'}.`, { now: l.verdict });
  const now = l.verdict === 'quiet' ? 'gone quiet, with one end back inside its noise band' : l.verdict === 'holding' ? 'repaired, the two moving the textbook way again' : 'broken, the two moving against the textbook';
  return res(it, OUTCOME.missed, `${said} By the week's end it had ${now}: that picture did not hold. Why it matters: a picture that changes in a week was a description of that week, not a lasting state.`, { now: l.verdict });
}

function checkPattern(it, c) {
  const said = `One anecdote, not a test: we described the traders' pattern "${it.name}", which is untested on this desk.`;
  if (!weekClosed(it.due, c.nowMs)) return res(it, OUTCOME.notYet, `${said} The week it was described for has not finished, so there is nothing to tell yet.`);
  if (it.patternId !== 'W' || !it.markets?.length) return res(it, OUTCOME.noData, `${said} There is no mechanical way to check that one, so it is not scored.`);
  const lines = [];
  let shown = 0, checked = 0;
  for (const m of it.markets) {
    const key = COT_TO_CHAIN[m.key], bars = key ? c.bars[key] : null; if (!bars) continue;
    const w = realisedWeek(bars, isoShift(it.due, -4), it.due); if (!w || !fin(w.oc) || !fin(w.moveX)) continue;
    checked++;
    const against = Math.sign(w.oc) === -m.crowd && w.moveX > 1;
    if (against) shown++;
    lines.push(`${PAIR_SAY[m.key] ?? m.key}, crowded for it to go ${m.crowd > 0 ? 'higher' : 'lower'}, moved ${w.oc > 0 ? 'up' : 'down'} ${pct(Math.abs(w.oc))} on the week`);
  }
  if (!checked) return res(it, OUTCOME.noData, `${said} The crowded markets have no daily bars on the desk, so it is not scored.`);
  return res(it, shown ? OUTCOME.held : OUTCOME.missed, `${said} ${lines.join('; ')}. ${shown ? 'So the picture it paints, a crowded market moving hard against the crowd, showed up this once' : 'So the picture it paints, a crowded market moving hard against the crowd, did not show up this time'}. One week proves nothing either way.`);
}

const CHECK = { release_priced: checkRelease, release_reaction_base: checkReaction, cb_meeting: checkMeeting, weekly_range: checkRange, chain_watch: checkChain, pattern_watch: checkPattern };
/** Every item against what happened: [{ id, kind, outcome, say }]. A check that throws is 'could not check', never a guess. */
export function checkItems(items, ctx) {
  const c = { reactions: [], events: [], printed: [], bars: {}, links: {}, history: {}, ...ctx };
  return (Array.isArray(items) ? items : []).filter(x => CHECK[x?.kind]).map(it => { try { return CHECK[it.kind](it, c); } catch (e) { return res(it, OUTCOME.noData, `The desk could not check one item (${clip(e?.message, 60)}), so it is not scored.`); } });
}

// ── 3. THE SEGMENT ──
const KIND_RANK = { cb_meeting: 0, release_priced: 1, release_reaction_base: 2, weekly_range: 3, chain_watch: 4, pattern_watch: 5 };
const OUT_RANK = { [OUTCOME.missed]: 0, [OUTCOME.held]: 0, [OUTCOME.notYet]: 1, [OUTCOME.noData]: 2 };
const BIG = /payroll|non-?farm|cpi|consumer price|pce|gdp|rate decision|employment change|unemployment/i;
/** The segment's order: settled outcomes first (hits and misses alike), then big releases and meetings before the rest; patterns last. At most MAX_SEGMENT. */
export function pickForSegment(results, items = [], max = MAX_SEGMENT) {
  const it = Object.fromEntries((items ?? []).map(x => [x.id, x]));
  const score = x => OUT_RANK[x.outcome] * 100 + KIND_RANK[x.kind] * 10 + (x.kind === 'release_priced' && !BIG.test(it[x.id]?.event ?? '') ? 5 : 0);
  const sorted = [...(results ?? [])].sort((a, b) => score(a) - score(b));
  // at most two central-bank meetings that have not happened yet (the same "not yet" four times is not informative), and one item per release family for reactions
  const out = []; let cbWait = 0;
  for (const x of sorted) {
    if (out.length >= max) break;
    if (x.kind === 'cb_meeting' && x.outcome === OUTCOME.notYet && ++cbWait > 2) continue;
    out.push(x);
  }
  return out;
}
export const KIND_SAY = { release_priced: 'the consensus figures we read out', release_reaction_base: 'the usual first-half-hour moves we quoted', cb_meeting: 'the central-bank pricing we read out',
  weekly_range: 'the usual weekly ranges we quoted', chain_watch: 'the chain links we described', pattern_watch: 'the trader patterns we described, one anecdote at a time' };
/**
 * The segment's facts: [{ id, say, src, asOf }] for buildFactPack's `lookback` input. prior = the stored forward file; results = checkItems(); record = tallyRecord() (or null).
 * Returns null when there is nothing from a previous episode.
 */
/**
 * The pending items by name, most informative first (big releases and meetings), at most `n`, as one phrase:
 * "Nonfarm Payrolls on Friday 4 December, and the ECB and Bank of England meetings on Thursday 17 December". Meetings on one date are joined.
 */
export function pendingNames(results, items = [], n = 2) {
  const it = Object.fromEntries((items ?? []).map(x => [x.id, x]));
  const nyet = results.filter(x => x.outcome === OUTCOME.notYet && x.kind !== 'pattern_watch'), first = pickForSegment(nyet, items, 99);
  const pend = [...first, ...nyet.filter(x => !first.includes(x))];
  const parts = [], meetings = new Map();
  for (const x of pend) {
    const i = it[x.id]; if (!i) continue;
    if (x.kind === 'cb_meeting') { const k = i.date; if (!meetings.has(k)) { meetings.set(k, []); parts.push({ cb: k, ms: Date.parse(`${k}T12:00:00Z`) }); } meetings.get(k).push(String(BANK[i.ccy] ?? i.ccy).replace(/^the /, '')); }
    else if (x.kind === 'release_priced') { if (!parts.some(p => p.name?.startsWith(i.event))) parts.push({ name: `${i.event} on ${dayWords(i.ms)}`, ms: i.ms }); }
    else if (x.kind === 'release_reaction_base') { if (!parts.some(p => p.name === 'the reaction to that release')) parts.push({ name: 'the reaction to that release' }); }
    else if (x.kind === 'weekly_range') { if (!parts.some(p => p.name === 'the weekly ranges')) parts.push({ name: 'the weekly ranges' }); }
    else if (x.kind === 'chain_watch') parts.push({ name: `the link from ${SAY_LABEL[i.from] ?? i.from} to ${SAY_LABEL[i.to] ?? i.to}` });
  }
  const named = parts.slice(0, n), times = named.map(p => p.ms).filter(fin);
  const say = named.sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity)).map(p => {
    if (!p.cb) return p.name;
    const b = meetings.get(p.cb), names = b.length > 1 ? `${b.slice(0, -1).join(', ')} and ${b.at(-1)}` : b[0];
    return `the ${names} meeting${b.length > 1 ? 's' : ''} on ${isoWords(p.cb)}`;
  });
  return { text: say.length > 1 ? `${say.slice(0, -1).join(', ')}, and ${say.at(-1)}` : say[0] ?? '', more: Math.max(0, parts.length - n), lastMs: times.length ? Math.max(...times) : null, firstMs: times.length ? Math.min(...times) : null };
}
/** The London Sunday (noon UTC ms) on or after `ms`. */
const sundayOnOrAfter = ms => { const d = Date.parse(`${londonIso(ms)}T12:00:00Z`); return d + ((7 - new Date(d).getUTCDay()) % 7) * 864e5; };
/**
 * When the pending items get scored, in words: "scored next week" only when the last one named happens before next Sunday's episode; otherwise the Sunday that scores it
 * ("scored on Sunday 20 December"). 6 Dec 2026: the weekly said the 17 and 18 December meetings would be scored "next week", two weeks early.
 * refMs = the episode being built (nowMs), else a week after the prior episode.
 */
export function scoredWhen(lastMs, refMs, firstMs = lastMs) {
  if (!fin(lastMs) || !fin(refMs)) return 'scored next week';
  const nextSun = sundayOnOrAfter(+refMs + 864e5), first = fin(firstMs) ? +firstMs : +lastMs;
  if (+lastMs < nextSun + 864e5 / 2) return 'scored next week';
  // named items on different Sundays: no single date is true for both
  return sundayOnOrAfter(first) === sundayOnOrAfter(+lastMs) ? `scored on ${dayWords(sundayOnOrAfter(+lastMs))}` : 'scored as each one happens';
}
const ago = (builtMs, nowMs) => { if (!fin(builtMs) || !fin(nowMs)) return null; const d = Math.round((Date.parse(`${londonIso(nowMs)}T12:00:00Z`) - Date.parse(`${londonIso(builtMs)}T12:00:00Z`)) / 864e5); return d === 1 ? 'only yesterday' : d > 1 && d < 7 ? `only ${['', '', 'two', 'three', 'four', 'five', 'six'][d]} days ago` : null; };

/**
 * The segment's facts: [{ id, say, src, asOf, speaker? }] for buildFactPack's `lookback` input. prior = the stored forward file; results = checkItems(); record = tallyRecord() (or null).
 * Nothing scorable yet: ONE short exchange (no item read out), naming at most two pending items. Some scorable: the intro, each scored item in full, then one sentence for what is
 * still to come (at most two by name). Returns null when there is nothing from a previous episode.
 */
export function lookbackFacts({ prior, results, record = null, max = MAX_SEGMENT, nowMs = null }) {
  if (!prior || !Array.isArray(results) || !results.length) return null;
  const builtMs = Date.parse(prior.builtAt ?? ''), when = fin(builtMs) ? dayWords(builtMs) : 'last time';
  const settled = results.filter(x => x.outcome === OUTCOME.held || x.outcome === OUTCOME.missed), hits = settled.filter(x => x.outcome === OUTCOME.held).length;
  const waiting = results.filter(x => x.outcome === OUTCOME.notYet), unchecked = results.filter(x => x.outcome === OUTCOME.noData);
  const src = `R2 ${R2_FORWARD}${prior.episodeId}.json (checked against the desk's data)`, asOf = prior.builtAt ?? null;
  const pn = pendingNames(results, prior.items, 2), more = '';
  const facts = [];
  if (!settled.length) {
    const when2 = ago(builtMs, nowMs), ep = /podcast-weekly$/.test(prior.episodeId ?? '') && prior.episodeId === '2026-11-28-podcast-weekly' ? 'Episode one' : 'The last episode';
    facts.push({ id: 'lb-normally', speaker: 'HOST', say: "Normally we start by checking last week's episode against what happened.", src, asOf });
    facts.push({ id: 'lb-pending', speaker: 'ANALYST', say: waiting.length
      ? `${ep} came out ${when2 ?? `on ${when}`}, so its week has not happened yet${pn.text ? `: ${pn.text}${more}` : ''}. We will score them as they happen, starting next Sunday, misses included.${unchecked.length ? ' The desk could not check the rest, so they are not scored.' : ''}`
      : `${ep}, on ${when}, flagged things the desk has no data to check, so none of them is scored: no guessing.`, src, asOf });
    return { facts, picks: [], short: true };
  }
  facts.push({ id: 'lb-intro', say: `Every week we look back at what the last episode, on ${when}, said about the week ahead, and say plainly whether it held, misses included. Of the ${results.length} things it flagged, ${settled.length} can be scored now: ${hits} held and ${settled.length - hits} did not.`, src, asOf });
  const picks = pickForSegment(results.filter(x => x.outcome !== OUTCOME.notYet), prior.items, max);
  picks.forEach((x, i) => facts.push({ id: `lb-${i}`, say: x.say, src, asOf }));
  if (waiting.length && pn.text) facts.push({ id: 'lb-still', say: `Still to come, and ${scoredWhen(pn.lastMs, fin(nowMs) ? nowMs : fin(builtMs) ? builtMs + 7 * 864e5 : null, pn.firstMs)}: ${pn.text}${more}.`, src, asOf });
  for (const k of KINDS) {
    const t = record?.kinds?.[k]; if (!t || !(t.n >= RECORD_MIN_N)) continue;
    const w = wilson(t.held, t.n);
    facts.push({ id: `lb-record-${k}`, say: `Across the episodes so far, on ${KIND_SAY[k]}, framing like this has held ${t.held} times in ${t.n}${w ? `, a plausible range of ${earNum(w.lo * 100)} to ${earNum(w.hi * 100)} percent` : ''}. That is calibration of descriptions, not a trading record.`, src: `R2 ${RECORD_KEY}`, asOf: record.updatedAt ?? null });
  }
  return { facts, picks: picks.map(x => x.id), short: false };
}

// ── 4. THE RUNNING RECORD ──
/** The Wilson score interval (95%) for k of n: { lo, hi } or null. */
export function wilson(k, n, z = 1.96) {
  if (!(n > 0) || !(k >= 0) || k > n) return null;
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return { lo: Math.max(0, (c - m) / d), hi: Math.min(1, (c + m) / d) };
}
/** The record with this week's SETTLED results added, each item id counted once ever (a meeting flagged in three episodes counts once). Pure: returns a new record. */
export function tallyRecord(record, results, episodeId = null, nowIso = null) {
  const rec = { kinds: {}, counted: [], episodes: [], ...(record && typeof record === 'object' ? record : {}) };
  const kinds = Object.fromEntries(KINDS.map(k => [k, { n: 0, held: 0, ...(rec.kinds?.[k] ?? {}) }]));
  const counted = new Set(Array.isArray(rec.counted) ? rec.counted : []);
  for (const x of results ?? []) {
    if (!KINDS.includes(x?.kind) || (x.outcome !== OUTCOME.held && x.outcome !== OUTCOME.missed) || counted.has(x.id)) continue;
    counted.add(x.id); kinds[x.kind].n++; if (x.outcome === OUTCOME.held) kinds[x.kind].held++;
  }
  for (const k of KINDS) { const w = wilson(kinds[k].held, kinds[k].n); kinds[k].rate = kinds[k].n ? r(kinds[k].held / kinds[k].n, 3) : null; kinds[k].lo = w ? r(w.lo, 3) : null; kinds[k].hi = w ? r(w.hi, 3) : null; }
  const episodes = [...new Set([...(Array.isArray(rec.episodes) ? rec.episodes : []), ...(episodeId ? [episodeId] : [])])].slice(-104);
  return { kinds, counted: [...counted].slice(-600), episodes, updatedAt: nowIso ?? rec.updatedAt ?? null };
}

// ── the usual weekly range for the fact pack ──
/** Each RANGE_MARKETS market's usual weekly high-to-low range ahead of the coming week (median of the previous 26 complete weeks): [{ key, say, typicalRangePct, weeks, from, to }]. */
export function weeklyRanges(raw = {}, nowMs) {
  const wk = comingWeek(londonIso(nowMs)), mon = wk[0], fri = wk[4]; if (!mon) return [];
  const last = lastWeek(londonIso(Date.parse(`${mon}T12:00:00Z`) - 2 * 864e5)), out = [];     // the last complete week before the coming one (point-in-time: never the week itself)
  for (const [key, say] of RANGE_MARKETS) {
    const v = raw[`ohlc:${key}`], bars = Array.isArray(v?.values) ? v.values : Array.isArray(v) ? v : null; if (!bars?.length) continue;
    const hls = [];
    for (let k = 0; k < 26; k++) { const m = isoShift(last[0], -7 * k), x = weekOnly(bars, m, isoShift(m, 4)); if (x) hls.push(x.hl); }
    if (hls.length < 12) continue;
    const s = hls.sort((a, b) => a - b), mid = s.length >> 1, med = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    out.push({ key, say, typicalRangePct: r(med, 2), weeks: hls.length, from: mon, to: fri });
  }
  return out;
}
const isoShift = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const barDay = b => String(b?.datetime ?? '').slice(0, 10);
/** One Mon-Fri week from daily bars (Sunday's Asia-open sliver counts as Monday's start, as helixWeekCore does): { hl %, oc % } or null with fewer than 3 weekdays. */
export function weekOnly(bars, mon, fri) {
  const sun = isoShift(mon, -1);
  const w = (bars ?? []).filter(b => barDay(b) >= sun && barDay(b) <= fri).sort((a, b) => (barDay(a) < barDay(b) ? -1 : 1));
  const days = new Set(w.map(barDay).filter(x => { const g = new Date(`${x}T12:00:00Z`).getUTCDay(); return g >= 1 && g <= 5; })).size;
  if (days < 3) return null;
  const o = +w[0].open, c = +w[w.length - 1].close, hi = Math.max(...w.map(b => +b.high)), lo = Math.min(...w.map(b => +b.low));
  return o > 0 && fin(hi) && fin(lo) && fin(c) ? { hl: ((hi - lo) / o) * 100, oc: (c / o - 1) * 100 } : null;
}

/** Everything the weekly build needs in one call: { ranges, results, record, lookback }. prior = cleanForward(stored file) or null; record = the stored _record.json or null. */
export function prepareWeekly({ raw = {}, tr = null, nowMs, prior = null, record = null, history = {}, episodeId = null }) {
  const ranges = weeklyRanges(raw, nowMs);
  const results = prior?.items?.length ? checkItems(prior.items, checkContext(raw, tr, nowMs, history)) : [];
  const rec = tallyRecord(record, results, prior?.episodeId ?? null, new Date(nowMs).toISOString());
  const lookback = prior ? lookbackFacts({ prior, results, record: rec, nowMs }) : null;
  return { ranges, results, record: rec, lookback, episodeId };
}
