// js/terminal/pricedVsDeskCore.js: "What's priced vs what the desk thinks", per G10 currency (Currencies tab, under the bias record line).
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in js/terminal/pricedVsDesk.test.mjs. Served by /api/priced-vs-desk (server.js), drawn by
// js/terminal/pricedVsDeskView.js.
//
// THREE COLUMNS PER CURRENCY, all read from what is already held; nothing is modelled and no model is called:
//   the market  the central bank's pricing at the next meeting and over about 12 months, from /api/cb-pricing (js/terminal/cbPricingCore.js: futures and
//               OIS, priced not forecast). The RBNZ has no pricing source held, and the row says so.
//   the desk    the Head's book currency bias (-2..+2) and its why: run.head.book.currencies, the same read as the terminal's D.ccy and
//               js/terminal/callOfRecord.js callOfCcy (single voice). Plus any central-bank view the desk run STATES: sentences that name the bank and its
//               path (hike, cut, hold, hawkish, dovish, priced, path ...) in the rates_cb analyst's report, the Currency Manager's ruling and the Head's
//               why, QUOTED with where they came from. Nothing is inferred: where no sentence names the bank, the row says "no stated desk view on the
//               <bank> path".
//   the gap     one template sentence. A currency trades the DIFFERENCE between banks, so the bank's 12-month pricing is set against the average of the other
//               priced banks and against the Fed, and the sign of that against the sign of the desk's bias (2026-12-25: it used the bank's own pricing, and
//               told a bearish euro it "leaned against" ECB hikes that were 36bp fewer than the Fed's, which is what a bearish euro fits).
// And the week: the 1-week change in the pricing (the middle one of the meetings inside 12 months, so one thin far contract cannot make it) next to whether the desk's bias moved against the desk run about a week earlier, so a
// repricing the desk has not reacted to stands out (flag 'unmoved' at |change| >= REPRICE_BP with the bias unchanged).

import { bpWhole } from './bpRound.js';
import { curveAge } from './boeCurveNote.js';

/** Pricing older than this says so on the row, and its week change is not flagged. */
export const OLD_H = 72;
export const LITTLE_BP = 10, REPRICE_BP = 10, CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };
/** The names a sentence may use for each bank (case-sensitive acronyms, so "fed-path" the feed name is not the Fed). */
export const ALIASES = {
  USD: /\bFed\b|\bFOMC\b|Federal Reserve/, EUR: /\bECB\b|European Central Bank/, GBP: /\bBoE\b|\bBOE\b|Bank of England|\bMPC\b/, JPY: /\bBoJ\b|\bBOJ\b|Bank of Japan/,
  CHF: /\bSNB\b|Swiss National Bank/, CAD: /\bBoC\b|\bBOC\b|Bank of Canada/, AUD: /\bRBA\b|Reserve Bank of Australia/, NZD: /\bRBNZ\b|Reserve Bank of New Zealand/,
};
/** A sentence about the bank's path: these words, and only these, make a sentence a stated central-bank view. */
export const PATH_WORDS = /\bhik(e|es|ed|ing)\b|\bcut(s|ting)?\b|\bhold(s|ing)?\b|on hold|\bheld\b|hawkish|dovish|\bpath\b|\bpriced\b|\btighten|\beas(e|es|ed|ing)\b|\bpause|\brais(e|ed|es|ing)\b|tone/i;

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = v => (v == null || v === '' ? NaN : Number(v));
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '');
/** A source's age in the site's words: a dated curve in trading days, a stamped laptop pull in hours or days. */
export const sourceAge = s => { const h = num(s?.ageH); if (!fin(h)) return ''; const at = Date.parse(s.asOf); if (!s.laptop && Number.isFinite(at)) return curveAge(s.asOf, at + h * 36e5).words; return h > 48 ? `${Math.round(h / 24)} days old` : `${Math.round(h)}h old`; };
// one stored −46.5 prints as −47bp wherever it is a whole number (halves away from zero), and there is no signed zero
const bpTxt = bpWhole;
const biasTxt = b => `${sgn(b)}${Math.abs(b)}`;
export const biasWord = b => (!fin(b) ? 'no bias' : b > 0 ? 'bullish' : b < 0 ? 'bearish' : 'flat');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMonth = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };

/** Split prose into sentences without breaking decimals ("4.00%") or initials. */
export function sentences(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim(); if (!s) return [];
  // "voter Michelle W. Bowman": a full stop after one capital letter is an initial, not the end of a sentence (review 2026-12-29: the quote ended at "Michelle W.")
  return s.split(/(?<=[.!?])(?<!\b[A-Z]\.)\s+(?=[A-Z(“"'])/).map(x => x.trim()).filter(Boolean);
}
/** Banks outside the eight that a sentence may really be about. */
const OTHER_BANKS = /Norges Bank|Riksbank|Bank of Korea|PBoC|People's Bank|Banxico/;
const NAMES = { USD: /\b[Dd]ollar\b(?<!(Canadian|Australian|New Zealand) dollar)/, EUR: /\bEUR\b|\b[Ee]uro\b/, GBP: /\bGBP\b|\b[Ss]terling\b/, JPY: /\bJPY\b|\b[Yy]en\b/, CHF: /\bCHF\b|\b[Ff]ranc\b/, CAD: /\bCAD\b/, AUD: /\bAUD\b/, NZD: /\bNZD\b/ };
const CUT_AT = 480;   // a stored claim is cut at 500 characters: one that long with no full stop is half a sentence, and is not quoted
/** Is the sentence ABOUT this bank? Its name must be the first bank named and no other currency before it (a line on the Riksbank that lists the
 *  Bank of England is not a BoE view, nor one on sterling's gap to the Fed a Fed view), and the sentence whole. */
function isSubject(s, ccy) {
  const at = rx => { const i = s.search(rx); return i < 0 ? Infinity : i; }, mine = at(ALIASES[ccy]);
  if (s.length >= CUT_AT && !/[.!?)"'”’]$/.test(s)) return false;
  if (/\b(vs|versus|below|above|to|against|than|over)\s+(the\s+)?$/i.test(s.slice(0, mine))) return false;   // "the differential vs the Fed" is about the other side
  return Object.entries(ALIASES).every(([c, rx]) => c === ccy || at(rx) > mine) && at(OTHER_BANKS) > mine
    && Object.entries(NAMES).every(([c, rx]) => c === ccy || at(rx) > mine);
}
/**
 * Every sentence in the desk run that names the currency's bank and its path, with its source, best source first:
 * the rates_cb analyst's points (claim + its evidence), the Currency Manager's ruling (its why; not its 'what would flip it', which is conditional, not a view),
 * the Head's why, the rates_cb headline, then the gaps the rates_cb analyst listed. -> [{ text, source }]. No hawkish / dovish label is put on a quote: the
 * words "hawkishScore 0.55" or "cannot earn a hawkish repricing" are not a desk read, so the quote is shown as written and the reader reads it.
 */
export function deskCbViews(run, ccy, { max = 2 } = {}) {
  const re = ALIASES[ccy]; if (!re || !run) return [];
  const out = [], seen = new Set();
  const take = (text, source) => {
    const all = sentences(text);
    // a claim stored at its 500-character limit ends in the middle of a word: its last sentence is half a sentence and is not quoted
    if (String(text ?? '').trim().length >= CUT_AT && all.length && !/[.!?)"'”’]$/.test(all.at(-1))) all.pop();
    for (const s of all) {
      if (!re.test(s) || !PATH_WORDS.test(s) || !isSubject(s, ccy)) continue;
      // the run's own line of figures, printed where a reason failed its check, is not a stated view
      if (/^\S+ policy rate -?\d+(?:\.\d+)?%;/.test(s.trim())) continue;
      const k = s.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
      out.push({ text: s, source });   // the whole sentence: a cut quote can lose the bank's name or turn the claim
    }
  };
  const rc = run.analysts?.rates_cb?.report ?? null;
  (rc?.points ?? []).forEach((p, i) => take(p?.claim, `rates_cb analyst, point ${i + 1}${p?.evidence ? ` (evidence: ${p.evidence})` : ''}`));
  const cm = run.debate?.currency?.view?.currencies?.[ccy];
  if (cm) take(cm.why, `Currency Manager's ruling, ${ccy}`);
  take(run.head?.book?.currencies?.[ccy]?.why, `Head's book, ${ccy}`);
  take(rc?.headline, 'rates_cb analyst, headline');
  (rc?.gaps ?? []).forEach(g => take(g, 'rates_cb analyst, data gaps'));
  return out.slice(0, max);
}

/** The Head's book bias on a currency (the terminal's D.ccy read; the Currency Manager's bias only where the book has none). */
export function deskBias(run, ccy) {
  const hb = run?.head?.book?.currencies?.[ccy], cm = run?.debate?.currency?.view?.currencies?.[ccy];
  const b = num(hb?.bias), m = num(cm?.bias);
  if (fin(b)) return { bias: b, why: hb.why ?? cm?.why ?? '', source: "Head's book", ...(hb.held ? { held: hb.held } : {}) };
  if (fin(m)) return { bias: m, why: cm.why ?? '', source: "Currency Manager's ruling (the book has no bias)" };
  return null;
}

/** The market column for one bank from the /api/cb-pricing payload. */
export function marketOf(pricing, ccy) {
  const b = (pricing?.banks ?? []).find(x => x.ccy === ccy);
  if (!b) return { status: 'missing', note: 'no pricing payload' };
  if (b.status !== 'priced' || !b.meetings?.length) return { status: 'none', bank: b.bank, note: (b.notes ?? [])[0] ?? 'no market pricing source', nextMeeting: b.calendar?.[0]?.date ?? null };
  const n = b.meetings[0], m12 = b.m12 ? b.meetings.find(m => m.date === b.m12.date) : null;
  return { status: 'priced', bank: b.bank, policy: b.policy ?? null,
    next: { date: n.date, prob: n.prob, cumBp: n.cumBp, w1Bp: n.w1Bp ?? null, text: b.headline ?? null },
    weekBp: b.m12 ? b.meetings.filter(m => m.date <= b.m12.date).map(m => m.w1Bp ?? null) : [],
    m12: b.m12 ? { bp: b.m12.bp, date: b.m12.date, w1Bp: m12?.w1Bp ?? null, w1AsOf: String(b.history?.w1?.asOf ?? b.w1AsOf ?? '').slice(0, 10) || null } : null,
    source: b.source ? { label: b.source.label, asOf: b.source.asOf ?? null, ageH: b.source.ageH ?? null, laptop: !!b.source.laptop } : null };
}

const more = (v, than) => Math.round(Math.abs(v)) === 0 ? `the same as ${than}` : `${Math.round(Math.abs(v))}bp ${v > 0 ? 'more' : 'less'} than ${than}`;
/** The gap in one sentence (template text). rel: { basket, fed } = this bank's 12-month pricing less the average of the other priced banks, and less the Fed's (bp; null where not held). */
export function gapText({ ccy, bank, market, desk, views, rel = {} }) {
  const B = bank ?? BANK[ccy], bias = desk ? desk.bias : null;
  const deskPart = fin(bias) ? `the desk is ${ccy} ${biasTxt(bias)} (${biasWord(bias)})` : `the desk has no bias on ${ccy}`;
  const tail = views?.length ? '' : `; no stated desk view on the ${B} path`;
  const bp = num(market?.m12?.bp);
  if (market?.status !== 'priced' || !fin(bp)) return { kind: 'no-pricing', text: `no market pricing for the ${B} (${market?.status === 'priced' ? 'nothing priced within 12 months' : 'no rate futures or OIS feed held'}); ${deskPart}${tail}` };
  const { basket = null, fed = null } = rel;
  const own = `market prices ${bpTxt(bp)} for the ${B} over 12m`;
  if (!fin(basket)) return { kind: 'no-peers', text: `${own}, with no other bank's pricing held to set it against; ${deskPart}${tail}` };
  const cmp = `${own}, ${[more(basket, 'the average of the other banks'), fin(fed) ? more(fed, 'the Fed') : ''].filter(Boolean).join(' and ')}`;
  const signs = [...new Set([basket, fed].filter(v => fin(v) && Math.abs(v) >= LITTLE_BP).map(Math.sign))];
  const out = (kind, text) => ({ kind, text: `${cmp}; ${deskPart}${text}${tail}` });
  if (!fin(bias)) return out('no-desk', '');
  if (!signs.length) return out('little', bias !== 0 ? ': the bias does not come from a gap in what is priced' : '');
  if (signs.length > 1) return out('mixed', ': the two comparisons point different ways, so the pricing does not settle it');
  if (bias === 0) return out('flat', ': the desk takes no side on that gap');
  return Math.sign(bias) === signs[0] ? out('with', ': that fits the gap in pricing') : out('against', ': that goes against the gap in pricing');
}

/** The week: the middle 1-week change of the meetings inside 12 months, against whether the desk's bias moved since the run about a week earlier, and which way. */
export function weekOf(market, desk, prev, { prevDate = null } = {}) {
  const each = (market?.weekBp ?? []).filter(fin).sort((a, b) => a - b), mid = each.length >= 3 ? Math.round((each[(each.length - 1) >> 1] + each[each.length >> 1]) * 5) / 10 : null;
  const w = num(market?.m12?.w1Bp), wn = num(market?.next?.w1Bp), chg = fin(mid) ? mid : fin(w) ? w : fin(wn) ? wn : null, on = fin(mid) ? `middle of ${each.length} meetings` : fin(w) ? '12m' : fin(wn) ? 'next meeting' : null;
  const now = desk ? desk.bias : null, was = prev ? prev.bias : null;
  const moved = fin(now) && fin(was) ? now !== was : null;
  const pTxt = chg == null ? 'no week-old pricing held' : `pricing ${bpTxt(chg)} in a week (${on})`;
  const since = prevDate ? ` since ${dayMonth(prevDate)}` : '';
  const dTxt = moved == null ? (fin(now) ? 'no desk run a week back held' : 'no desk bias') : moved ? `desk bias moved ${biasTxt(was)} → ${biasTxt(now)}${since}` : `desk bias unchanged at ${biasTxt(now)}${since}`;
  const big = chg != null && Math.abs(chg) >= REPRICE_BP, opposite = big && moved && Math.sign(now - was) !== Math.sign(chg);
  const old = fin(market?.source?.ageH) && market.source.ageH > OLD_H;
  const flag = old ? null : big && moved === false ? 'unmoved' : opposite ? 'opposite' : big && moved ? 'moved' : null;
  return { pricingW1Bp: chg, on, deskWas: fin(was) ? was : null, deskMoved: moved, flag, text: `${pTxt}; ${dTxt}${opposite ? ', the other way from the pricing' : ''}` };
}

/**
 * The board. inputs: { pricing (/api/cb-pricing), run (the latest desk run), prev (the desk run about a week before it, or null), now }.
 * -> { ok, builtAt, deskDate, prevDate, pricingAsOf, rows: [{ ccy, bank, market, desk, views, gap, week, line }], method }
 */
export function buildPricedVsDesk({ pricing = null, run = null, prev = null, now = Date.now() } = {}) {
  const runOk = !!(run && run.head?.ok !== false && run.head?.book);
  const mk = Object.fromEntries(CCYS.map(c => [c, marketOf(pricing, c)])), bp12 = c => num(mk[c].status === 'priced' ? mk[c].m12?.bp : null), r1 = v => Math.round(v * 10) / 10;
  // against the average of the other priced banks, and against the Fed (null for the Fed itself and where either is missing)
  const relOf = ccy => { const v = bp12(ccy), o = CCYS.filter(c => c !== ccy).map(bp12).filter(fin); return { basket: fin(v) && o.length >= 3 ? r1(v - o.reduce((a, b) => a + b, 0) / o.length) : null, fed: ccy !== 'USD' && fin(v) && fin(bp12('USD')) ? r1(v - bp12('USD')) : null }; };
  const rows = CCYS.map(ccy => {
    const market = mk[ccy], rel = relOf(ccy), desk = runOk ? deskBias(run, ccy) : null, views = runOk ? deskCbViews(run, ccy) : [];
    const bank = market.bank ?? BANK[ccy], gap = gapText({ ccy, bank, market, desk, views, rel });
    const week = weekOf(market, desk, prev ? deskBias(prev, ccy) : null, { prevDate: prev?.date ?? null });
    return { ccy, bank, market, desk, views, gap, week, relUsdBp: rel.fed, relBasketBp: rel.basket, line: lineText({ ccy, bank, market, desk, week, gap }) };
  });
  return { ok: !!(pricing?.ok || runOk), builtAt: new Date(now).toISOString(), deskDate: run?.date ?? null, prevDate: prev?.date ?? null,
    pricingAsOf: pricing?.futuresAsOf ?? null, pricingOk: !!pricing?.ok, deskOk: runOk, rows,
    method: `Market: the bp priced over about 12 months and the next meeting's chance of a 25bp move (futures and OIS, priced not forecast). Desk: the Head's book currency bias and its why; a central-bank view only where a sentence in the desk run names the bank and its path, quoted with its source. Gap: this bank's 12-month pricing less the average of the other priced banks, and less the Fed's, against the sign of the desk's bias (a gap under ${LITTLE_BP}bp reads as none). Week: the middle 1-week change across the meetings inside 12 months, beside the desk's bias against the run about a week earlier; a change of ${REPRICE_BP}bp or more with the bias unchanged is flagged.` };
}

/** The one-line version for a currency card: "BoE +64bp/12m, +12 against the other banks · desk −1: against the gap · 1w +12bp, desk unmoved". */
export function lineText({ ccy, bank, market, desk, week, gap = null }) {
  const bp = num(market?.m12?.bp), b = desk ? desk.bias : null, age = market?.source?.ageH;
  const mk = market?.status === 'priced' && fin(bp) ? `${bank} ${bpTxt(bp)}/12m${fin(age) && age > OLD_H ? ` (${sourceAge(market.source)})` : ''}` : `${bank}: no pricing`;
  const dk = fin(b) ? `desk ${biasTxt(b)}` : 'desk: no bias';
  const rel = { with: ' (fits the gap to other banks)', against: ' (against the gap to other banks)', mixed: ' (pricing does not settle it)', little: ' (little gap to other banks)', flat: ' (no side)' }[gap?.kind] ?? '';
  const wk = week?.pricingW1Bp == null || (fin(age) && age > OLD_H) ? '' : ` · 1w ${bpTxt(week.pricingW1Bp)}${week.flag === 'unmoved' ? ', desk unmoved' : week.flag === 'opposite' ? ', desk moved the other way' : week.deskMoved ? ', desk moved' : ''}`;
  return `${mk} · ${dk}${rel}${wk}`;
}
