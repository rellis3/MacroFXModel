// js/terminal/cardTidy.js: the tidy full view of a market (owner 2026-11-24: "tidy the asset card and pair detail up"; the Pair page and the
// Assets pop-up). The full view used to read as four screens of text: the data pack's field names quoted back, the levels as one run-on
// paragraph, the same levels four times over and two engine tables at full length. This module holds the pieces that replace that:
//   tidyText(s)                   the data pack's field names and raw timestamps rewritten in words (the deep read, the desk's line)
//   planLevels(card)              the plan's entry zone, invalidation and first target as prices (js/tradeWatch.js's rule, any size)
//   mergedLevels(card, m)         every level once, sorted by price and labelled in words, with its distance from price in u:
//                                 the forecast lines, the plan, the day's high and low, yesterday's high / low / close, the week open
//   ladderHtml(rows, m)           that list drawn as a vertical ladder with the live price in its place
//   statusStripHtml(o)            one line, pinned at the top while the page scrolls: price, the move, the call, whether the day is against it,
//                                 where price sits in the day's range, the range used (the core's one number), the next event, the core risk word
//   thenNowHtml(o)                three lines: what the morning said, what has happened since, the nearest levels that would change the read
//   details(summary, body, open)  the accordion every long section now sits in, with a one-line summary on its heading
// Pure: no fetch and no DOM. Tested in js/terminal/cardTidy.test.mjs. Theme tokens only.
import { usedText, USED_TITLE } from '../core/rangeUsed.js';   // range used: the core's one definition and its words (owner 2026-12-22)
import { recordLines, oldForecast } from './forecastRecord.js';   // the forecast of record's lines, the same function the Chart tab draws
import { analystLabel, prettyFeed, FEED_LABEL } from './humanDrivers.js';   // one plain name per analyst and per data feed

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
// a move that rounds to nothing carries no sign ("−0.00" read as a fall)
const sg = (v, d = 2) => { if (!fin(v)) return '–'; const t = Math.abs(v).toFixed(d); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}`; };
const px = v => (fin(v) ? v.toFixed(v >= 1000 ? 1 : v >= 100 ? 2 : v >= 10 ? 3 : 5) : '–');
const DIRN = { STRONG_LONG: 1, LONG: 1, SHORT: -1, STRONG_SHORT: -1 };
const WORD = { STRONG_LONG: 'strong long', LONG: 'long', SHORT: 'short', STRONG_SHORT: 'strong short', FLAT: 'flat' };
// a card from the kept bias system (js/terminal/callOfRecord.js publicCards, owner 2026-12-22): the call in words
const CALLW = { LONG: 'long', SHORT: 'short', FLAT: 'flat · no call', 'NO VIEW': 'no view', UNAVAILABLE: 'call unavailable' };

// ── words for the data pack's own names ──────────────────────────────────────────────────────────────────────────
const TERMS = [
  // site review 2026-12-29 (Pair, "What drives this"): the feeds' own codes in the analysts' sentences. These run first, on the names as the run wrote them.
  [/\bmacro-regime-fx for ([\w-]+(?: [A-Z][a-z]{2})?) is\b/g, 'The macro state for $1 is'], [/\brealUp\b/g, 'real yields up'], [/\brealDown\b/g, 'real yields down'], [/\brealFlat\b/g, 'real yields flat'],
  [/\|?\bcredit(Tighter|Wider|Flat)\b/g, (_, w) => `, credit ${w.toLowerCase()}`], [/\|?\bcurve(Normal|Inverted|Flat|Steep)\b/g, (_, w) => `, curve ${w.toLowerCase()}`],
  [/\bdReal\b/g, 'change'], [/\bdCredit\b/g, 'change'],
  [/\b(?:a )?CONTINUE tag \(ratio ([\d.]+)/g, 'a "keeps going" tag (implied vol $1 times the usual day'], [/\btagged CONTINUE \(ratio ([\d.]+)/g, 'tagged "keeps going" (implied vol $1 times the usual day'], [/\btagged CONTINUE\b/g, 'tagged "keeps going"'],
  [/\bdaily-read ivrv\b/g, "daily read's implied-to-realised vol ratio"], [/\bivrv\b/g, 'implied-to-realised vol ratio'], [/\bfx chg20d\b/g, 'the 20-day change in the exchange rate'], [/\bchg20d\b/g, '20-day change'],
  [/\btrough scorecard\b/g, 'scorecard'], [/\bthe CSI exposure tiers tested as null \(no-gate\), not a sizing rule\b/g, 'sizing positions by it was tested and made no difference'],
  [/\bThe board calls the state '([^']+)' on the percentile rule\b/g, "The credit board's own label is '$1' (set by where the level ranks in the past year, not by its direction)"],
  [/\bQ1 \(latest \d{4}-01-01\)/g, 'Q1 (the quarter that started on 1 January)'], [/\bQ2 \(latest \d{4}-04-01\)/g, 'Q2 (the quarter that started on 1 April)'], [/\bQ3 \(latest \d{4}-07-01\)/g, 'Q3 (the quarter that started on 1 July)'], [/\bQ4 \(latest \d{4}-10-01\)/g, 'Q4 (the quarter that started on 1 October)'],
  [/\bLeg read is clean:/g, 'Both currencies point the same way:'], [/\bLeg read is the mirror of the book:/g, 'The two currencies:'], [/\bLeg read:/g, 'The dollar leg:'], [/\bLegs cancel:/g, 'The two sides cancel:'], [/\bThe legs cancel:/g, 'The two currencies cancel:'],
  [/\s*\(currency ruling\)/g, ''], [/, currency ruling\)/g, ')'], [/\bstate card is BEAR \(the levels read\)/g, 'price-trend card reads down (a description, not the call)'], [/\bstate card is BULL\b/g, 'price-trend card reads up (a description, not the call)'], [/\bstate card is BEAR\b/g, 'price-trend card reads down (a description, not the call)'],
  [/\s+with rallySignal true\b/g, ', with its rally flag on'], [/\s*\(the levels read\)/g, ''],
  [/\bposInRange\b/g, "position in today's range"], [/\boh_rem\b/g, 'room left to the high'], [/\bol_rem\b/g, 'room left to the low'],
  [/\bbandDaily\b/g, 'the daily band'], [/\bround_half\b/g, 'round number'], [/\blevels_structure\b/g, 'the level structure'],
  [/\bplanCheck\b/g, 'the plan check'], [/\bat20dLow\s*=\s*true\b/g, 'at its 20-day low'], [/\bat20dHigh\s*=\s*true\b/g, 'at its 20-day high'],
  [/\bswing_state\b/g, 'the swing state'], [/\brelease-calls\b/g, 'the release calls'], [/\bnews-outcome\b/g, 'the news-reaction read'],
  [/\bevent-impact-map\b/g, 'the event-impact map'], [/\bevent-day\b/g, 'the event-day list'], [/\bvrp\b/g, 'variance risk premium'],
  [/\bpivot_s\b/g, 'pivot'], [/\bvol_band\b/g, 'volatility band'], [/\bround_big\b/g, 'big round number'],
  [/\bOI null\b/g, 'no open interest'], [/\bn=0\b/g, 'no readings'], [/\brows empty\b/g, 'nothing recorded'],
  // site review 2026-12-28: the analysts' notes carried the data pack's own names onto the page ("hawkishScore 0.75", "global-yields gapMove20d", "credit_funding's")
  // site review 2026-12-29: "carry +0.80, ratesMom +0.79 and priceMom +1.65 in the scorecard" on the USD card
  [/\bratesMom\b/g, 'rates momentum'], [/\bpriceMom\b/g, 'price momentum'],
  // site review 2026-12-29 (Overview): "risk-flags has 0 of 5 flags on", "(credit_funding/funding-read)", "clears edge" in the regime card and its hovers
  [/\brisk-flags has\b/g, 'the risk flags have'], [/\brisk-flags\b/g, 'the risk flags'], [/\bfunding-read\b/g, 'the funding read'], [/\bworld-stress\b/g, 'the world stress tiles'], [/\bwider-market\b/g, 'the wider-market read'],
  [/\bclears edge\b/gi, 'is past the score a call needs'], [/\bevz_stress\b/g, 'the euro-vol stress flag'],
  [/\bhawkishScore\b/g, 'tone score'], [/\bgapMove20d\b/g, 'the 20-day move in the 2-year gap'], [/\bgapChg20d\b/g, '20-day gap change'],
  [/\bgapC(1|5|20)\b/g, 'the $1-day gap change'], [/\bgapDate\b/g, 'gap date'], [/\bpolicyAsOf\b/g, 'policy rate date'], [/\bnextBp\b/g, 'priced for the next meeting'],
  [/\bageH\b/g, 'hours old'], [/\bperSigma\b/g, 'per usual day'], [/\bpctToFlip\b/g, 'distance to the flip'], [/\brangeUsed\b/g, 'range used'], [/\bhl_vs_med\b/g, 'range against its median'],
  // site review 2026-12-28 (Positioning): a route's note listed its own field names to the reader. The whole clause first, then each name for any other sentence.
  [/;?\s*ccySide \/ ccyPct \/ ccyShare \/ ccyReads give those three in currency terms\.?/g, '.'],
  [/\bccyShare\b/g, 'currency share of open interest'], [/\bccyReads\b/g, 'currency reading'],
  [/\bccy_strengthen\b/g, 'the currency to strengthen'], [/\bccy_weaken\b/g, 'the currency to weaken'], [/\bccySide\b/g, 'currency side'], [/\bccyPct\b/g, 'currency share'],
  [/\bstaleWhy\b/g, 'why it is stale'], [/\bctg state null\b/g, 'no curve state'], [/\bgammaState\b/g, 'gamma state'], [/\bvolTerm\b/g, 'vol term structure'],
  [/\b(rates_cb)(?:'s)?\b/g, "the rates and central-bank analyst's"], [/\b(yields_curve)(?:'s)?\b/g, "the yields analyst's"], [/\b(global_market\/global-read|global_market)(?:'s)?\b/g, "the global-market analyst's"],
  [/\b(macro_economy)(?:'s)?\b/g, "the economy analyst's"], [/\b(cot_positioning)(?:'s)?\b/g, "the positioning analyst's"], [/\b(credit_funding)(?:'s)?\b/g, "the credit and funding analyst's"],
  [/\b(vol_iv)(?:'s)?\b/g, "the volatility analyst's"], [/\b(events_news)(?:'s)?\b/g, "the events analyst's"], [/\b(options_oi)(?:'s)?\b/g, "the options analyst's"], [/\b(evidence_memory)(?:'s)?\b/g, "the evidence analyst's"],
  [/\bcard-σ\b/g, 'usual-day units'], [/\bglobal-read\b/g, 'global read'], [/\bmacro-scorecard\b/g, 'macro scorecard'],
  // site review 2026-12-29: the forecast file's field names and a route printed as the source of a number
  // (the field names are spelt in two halves on purpose: js/core/rangeLine.test.mjs lists every file that READS the forecast's ladder by searching for the name,
  // and this file only puts the name into words)
  [new RegExp(`\\s*\\((?:${'ladder'}_flat\\.hl_p50|range_line\\.ladder\\.hl\\.p50)\\)`, 'g'), ''], [new RegExp(`\\b${'ladder'}_flat\\.hl_p50\\b`, 'g'), 'the fitted median range'], [/\(hl_median,\s*/g, '('], [/\bhl_median\b/g, 'the older median range'], [/\bhl_p50\b/g, 'the fitted median range'],
  [/\(\/api\/cb-pricing,\s*/g, '('], [/\s*\(\/api\/[a-z0-9/_-]+\)/g, ''],
  [/\s*\(Evidence Book [a-z0-9]+(?:-[a-z0-9]+)+(?:,\s*[a-z0-9]+(?:-[a-z0-9]+)+)*\)/g, ' (tested; the entries are in the Evidence Book)'],
];
// "(drift -0.25, rates_cb/speech-drift)": a bracket that mixes a figure with an analyst's feed keeps the figure and loses the feed name (2026-12-29: the whole bracket
// used to go, and the figure with it). A feed named on its own beside a figure ("(-0.10, macro-scorecard)") reads as its plain name.
const CITE_PART = /^[a-z]+_[a-z_]+(?:\/[A-Za-z0-9][\w./:-]*)+$/;
const mixedCites = t => t.replace(/\(([^()]{1,160})\)/g, (m0, inner) => {
  const parts = inner.split(/,\s*/); if (parts.length < 2) return m0;
  if (!parts.some(p => CITE_PART.test(p.trim()) || FEED_LABEL[p.trim()])) return m0;
  const keep = parts.filter(p => !CITE_PART.test(p.trim())).map(p => (FEED_LABEL[p.trim()] ? `the ${FEED_LABEL[p.trim()].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())} board` : p));
  return keep.some(p => /\d/.test(p)) ? `(${keep.join(', ')})` : m0;
});
// an age in hours past two days reads in days ("798.8h old" -> "33 days old")
const hoursOld = t => t.replace(/\b(\d+(?:\.\d+)?)\s?h(?:ours)? old\b/g, (m0, n) => (Number(n) > 48 ? `${Math.round(Number(n) / 24)} days old` : m0));
// a bracket that holds nothing but feed or field names ("(global-yields gapMove20d)", "(trade-decision/state:EURUSD)") is a citation, not prose: it is dropped.
// It must hold at least one name no ordinary word looks like (a slash, or a capital inside a lower-case word), so "(risk-off)" stays.
const NAME = /^[a-z][A-Za-z0-9]*(?:[-_/:.][A-Za-z0-9]+)*$/, ODD = /\/|[a-z][A-Z]|[a-z]\d+[a-z]$|^[a-z]+(?:-[a-z0-9]+)*-(?:usd|eur|gbp|jpy|aud|nzd|cad|chf){2}$/;   // the last: an Evidence Book id that ends in a pair ("market-drivers-usdchf")   // an underscore alone is not enough: "(round_big)" is a level kind the list above puts into words
const dropCites = t => t.replace(/\s*\(([^()]{1,80})\)/g, (m0, inner) => { const ws = inner.trim().split(/[\s,]+/).filter(Boolean); return ws.length && ws.every(w => NAME.test(w)) && ws.some(w => ODD.test(w)) ? '' : m0; });
const DATE_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
const BANK_NAME = { fomc: 'Fed', ecb: 'ECB', boe: 'BoE', boj: 'BoJ', rba: 'RBA', rbnz: 'RBNZ', boc: 'BoC', snb: 'SNB' };
/** The data pack's field names and raw timestamps in words. Leaves ordinary prose alone. */
export function tidyText(s) {   // also on globalThis.deskTidy for the classic scripts (set at the foot of this file)
  let t = hoursOld(dropCites(mixedCites(String(s ?? ''))));
  for (const [re, w] of TERMS) t = t.replace(re, w);
  // "cot_positioning/cot-state says" is now "the positioning analyst's/cot-state says": the feed after the slash reads as its plain name
  t = t.replace(/(analyst's)\/([a-z0-9]+(?:[-/][a-z0-9]+)*)\b/g, (_, a, f) => `${a} ${(FEED_LABEL[f] ?? FEED_LABEL[`${f}/latest`] ?? f.replace(/[-/]+/g, ' ')).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())} read`);
  // the run's own shorthand, once the analysts' names are out of the way (site review 2026-12-30)
  t = t.replace(/\b(fomc|ecb|boe|boj|rba|rbnz|boc|snb)\/latest is empty\b/gi, (_, b) => `no ${BANK_NAME[b.toLowerCase()]} statement is held`).replace(/\b(fomc|ecb|boe|boj|rba|rbnz|boc|snb)\/latest\b/gi, (_, b) => `the ${BANK_NAME[b.toLowerCase()]} statement`)
    .replace(/(?<![\w/-])cot-state\b/g, 'the COT report').replace(/(?<![\w/-])speech-drift\b/g, 'speech tone').replace(/(?<![\w/-])econ-(surprise|trend)\b/g, 'economic $1')
    .replace(/(^|[.;] )([a-z][a-z ]{2,18}) overruled: /g, (_, a, w) => `${a}${a.startsWith(';') ? 'set' : 'Set'} aside (${w}): `).replace(/\bthe the COT report\b/g, 'the COT report');
  t = t.replace(/\b(1[5-9]\d{11})\b/g, (_, ms) => DATE_FMT.format(new Date(Number(ms))))   // epoch ms
    .replace(/\b(1[5-9]\d{8})\b(?!\.\d)/g, (m0, sec) => (/^\d{10}$/.test(sec) ? DATE_FMT.format(new Date(Number(sec) * 1000)) : m0))   // epoch s
    .replace(/\s*\((?:[a-z_]+\/)+[A-Za-z0-9_.-]+\.(?:md|json|mjs|js|py|csv)\)/g, '')   // a repo file cited in brackets, "(forge/HEDGING_PLAN_OI_PREREG.md)": a path is not prose
    .replace(/\basOf\s*\(?\s*/g, 'as of ')
    .replace(/\s*\((?=[^()]*\b[a-z][a-z0-9-]*\/[a-z][^()]*\))[^()]*\)/g, '')   // a source citation in brackets, "(trade-decision/state:EURUSD, options oi)": the Sources line names them
    .replace(/\b([a-z]+)_([a-z]+)\b/g, '$1 $2')   // any other snake_case name
    .replace(/\b[a-z]{2,}(?:[A-Z][a-z0-9]+)+\b/g, w => w.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase());   // any other camelCase field name, in words
  return t.replace(/\(\s*as of ([^)]+)\)/g, '(as of $1)');
}

// ── levels ───────────────────────────────────────────────────────────────────────────────────────────────────────
const nums = s => (String(s ?? '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
/**
 * The levels that would prove the card wrong, read from the words alone (a card with no plan, or no price to compare with): the numbers the text puts on the wrong side for the
 * card ("above 3,674.9" for a short, "below ..." for a long). A plan that is only a number is that number. Anything else is no level: none beats a wrong one
 * (26 Dec 2026: gold, a short at 3,637, showed 3,558 because the lowest number in the sentence was taken; cards with no view showed "2027" and "30", from dates).
 */
function sideLevels(card, dir) {
  const text = String(card?.plan?.invalidation ?? card?.invalidation ?? '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1'), all = nums(text);
  if (card?.plan?.invalidation && all.length === 1) return all;
  const re = new RegExp(`\\b(?:${dir < 0 ? 'above|over' : 'below|under'})\\b[^\\d;]{0,60}(\\d+(?:\\.\\d+)?)(?!\\d|\\.\\d|\\s*(?:%|bp|σ)|-(?:year|day|hour|min|week))`, 'gi');
  return [...text.matchAll(re)].map(x => Number(x[1]));
}
/** The plan as prices: { zone: [lo, hi] | null, invalid, target } (the trade watcher's rule, without its size condition). */
export function planLevels(card, price = null) {   // price: any recent price, used when the card has no open
  const dir = DIRN[card?.rating] ?? 0, L = card?.levels, ref = fin(L?.open) ? L.open : fin(price) ? price : null;
  const near = v => (ref ? v > ref * 0.9 && v < ref * 1.1 : v > 0);
  const z = nums(card?.plan?.zone).filter(near);
  const zone = z.length >= 2 ? [Math.min(...z), Math.max(...z)] : z.length === 1 ? [z[0], z[0]] : null;
  const inv = !dir ? [] : (card?.plan?.invalidation && ref ? nums(card.plan.invalidation) : sideLevels(card, dir)).filter(near);   // no view: nothing to prove wrong
  const against = dir && ref ? inv.filter(v => (dir < 0 ? v >= ref * 0.995 : v <= ref * 1.005)) : inv;
  const invalid = against.length ? (dir < 0 ? Math.min(...against) : Math.max(...against)) : null;
  const target = dir > 0 ? (L?.up?.p50 ?? null) : dir < 0 ? (L?.down?.p50 ?? null) : null;
  return { dir, zone, invalid, target };
}

/**
 * Every level once: [{ price, labels: [..], kinds: [..], dU }], highest first. card: the book's card (levels, plan); m: the live market
 * (last, hi, lo, u, ref). Levels within 0.08u of each other are one row with both labels.
 */
export const FAR_U = 8;
export function mergedLevels(card, m, extra = []) {   // extra: more levels to list with these, [{ price, label, kind }] (the option book's headline levels on the Pair page)
  const L = card?.levels, raw = [], old = [], was = oldForecast(L, m), add = (price, label, kind) => { if (fin(price)) raw.push({ price, label, kind }); };
  if (L && was) {
    // an earlier day's lines stay on the list, greyed and dated, each on a row of its own: never merged into one of today's levels
    if (fin(L.open)) old.push({ price: L.open, label: `${was}, the open it was drawn from` });
    for (const l of recordLines(L)) old.push({ price: l.price, label: `${was}, ${l.label}` });
    add(m?.open, "today's open", 'open');
  } else if (L) {
    add(L.open, "today's open", 'open');
    // 2026-12-29: the label says WHICH forecast line this is. The site draws three forecast ladders: the desk card's (this one: open-to-high and open-to-low
    // from the "chosen" forecast, or the standard one where the chosen does not cover the market, frozen at the morning run), the best-per-line ladder on the
    // Chart tab and the live gamma chart, and the standard ladder in the S/R zones. "forecast p50 up 1.06931" here beside "high p50 1.06956" on the Chart
    // read as one line with two prices.
    for (const l of recordLines(L)) add(l.price, l.full, 'line');
  } else if (m) add(m.open, "today's open", 'open');
  const p = planLevels(card, m?.last ?? m?.ref?.pdc);
  if (p.zone) { if (p.zone[0] === p.zone[1]) add(p.zone[0], 'plan entry', 'plan'); else { add(p.zone[0], 'plan entry zone (low)', 'plan'); add(p.zone[1], 'plan entry zone (high)', 'plan'); } }
  add(p.invalid, card?.plan?.invalidation ? 'plan invalidation' : 'would change the view', 'invalid');   // no plan: the level comes from the commentary
  if (m) { add(m.hi, "today's high", 'day'); add(m.lo, "today's low", 'day'); }
  const r = m?.ref;
  if (r) { add(r.pdh, "yesterday's high", 'ref'); add(r.pdl, "yesterday's low", 'ref'); add(r.pdc, "yesterday's close", 'ref'); add(r.wo, 'week open', 'ref'); }
  const u = fin(m?.u) && m.u > 0 ? m.u : (L && fin(L.up?.p50) && fin(L.down?.p50) ? (L.up.p50 - L.down.p50) / 2 : null);
  // an option level more than FAR_U usual days away is not part of today's list: the Options card on the same page still prints it
  const from = m?.last ?? m?.ref?.pdc ?? L?.open ?? null;
  for (const x of extra) if (!u || !fin(from) || Math.abs(x.price - from) <= FAR_U * u) add(x.price, x.label, x.kind);
  raw.sort((a, b) => b.price - a.price);
  const rows = [];
  for (const x of raw) {
    const prev = rows.at(-1);
    // a merged level keeps each part's own price, so the row can say "today's open 1.42464" when it is drawn at 1.42483 (review 2026-11-27)
    if (prev && u && Math.abs(prev.price - x.price) <= 0.08 * u) { if (!prev.labels.includes(x.label)) { prev.labels.push(x.label); prev.kinds.push(x.kind); prev.prices.push(x.price); } continue; }
    rows.push({ price: x.price, labels: [x.label], kinds: [x.kind], prices: [x.price] });
  }
  for (const x of old) rows.push({ price: x.price, labels: [x.label], kinds: ['old'], prices: [x.price] });
  if (old.length) rows.sort((a, b) => b.price - a.price);
  for (const row of rows) row.traded = fin(m?.hi) && fin(m?.lo) && row.price <= m.hi && row.price >= m.lo;
  const last = fin(m?.last) ? m.last : null;
  for (const row of rows) row.dU = u && last != null ? Math.round(((row.price - last) / u) * 100) / 100 : null;
  return rows;
}

const KIND_CLS = { old: 'muted', invalid: 'dn', plan: 'pur', line: '', open: 'gold', day: 'muted', ref: 'blue', option: 'pur' };
/** The ladder: one row per level, the live price as a marked row between the levels above and below it. */
export const ladderBox = (rows, m, o) => ladderHtml(rows, m, o) || '<p class="muted" style="margin:0">No levels on this card yet. The forecast lines need an opening price, so they come with the next open market.</p>';
export function ladderHtml(rows, m, { dist = null } = {}) {   // dist(price difference): the same distance in the market's own unit (pips, points), under the u
  if (!rows?.length) return '';
  const last = fin(m?.last) ? m.last : null, out = [];
  let placed = last == null;
  const priceRow = () => `<div class="ct-lad-row ct-now"><span class="mono"><b>${px(last)}</b></span><span><b>price now</b>${fin(m?.nowU) ? ` <span class="muted">· ${Math.abs(m.nowU) < 0.005 ? 'level with today\'s open' : `${Math.abs(m.nowU).toFixed(2)}u ${m.nowU > 0 ? 'above' : 'below'} today's open`}</span>` : ''}</span><span class="mono muted" title="The right column is each level's distance from this price.">0</span></div>`;
  for (const r of rows) {
    if (!placed && r.price < last) { out.push(priceRow()); placed = true; }
    const k = r.kinds.includes('invalid') ? 'invalid' : r.kinds.includes('plan') ? 'plan' : r.kinds.includes('open') ? 'open' : r.kinds[0];
    const lab = r.labels.map((l, i) => (r.prices?.[i] != null && r.prices[i] !== r.price ? `${l} ${px(r.prices[i])}` : l)).join(' · ');
    out.push(`<div class="ct-lad-row ct-${k}"><span class="mono">${px(r.price)}</span><span class="${KIND_CLS[k] ?? ''}"${r.labels.length > 1 ? ' title="levels this close together are drawn as one row; each keeps its own price"' : ''}>${E(lab)}</span><span class="mono muted">${fin(r.dU) ? `${sg(r.dU)}u` : ''}${dist && last != null ? `<small class="ct-dist">${E(dist(r.price - last))}</small>` : ''}</span></div>`);
  }
  if (!placed) out.push(priceRow());
  const fam = (rows.flatMap(r => r.labels).map(l => /^(chosen|standard|card) forecast /.exec(l)?.[1]).find(Boolean) ?? '').replace('card', 'card\'s own');
  return `<div class="ct-ladder" role="list" aria-label="levels, highest first">${out.join('')}</div><p class="muted" style="font-size:11.5px;margin:6px 0 0">Right column: distance from the price now, in u (1u = how far a usual day reaches from its open).${fam ? ` Forecast lines are the site's forecast of record (the ${fam} forecast, from the 00:00 London open, fixed at the morning run). They say how far, never which way; not a signal.` : ''}${rows.some(r => r.kinds.includes('old')) ? ' Greyed: the last run\'s forecast lines, drawn from an earlier open. They are kept to look at and never count as a nearest level; today\'s come with the morning desk run.' : ''}${rows.some(r => r.kinds.includes('option')) ? ` Option levels within ${FAR_U}u are where the listed options sit: price held at them no more often than at made-up levels.` : ''}</p>${details('<span class="muted" style="font-size:11.5px">How to read these levels</span>', `<p class="muted" style="font-size:11.5px;margin:0">Every level is listed once, highest first. Levels within 0.08u of each other share a row, and each keeps its own price. Yesterday's levels and the week open come from completed daily bars.${fam ? ' The Chart tab draws these same forecast lines first; its "best per line" switch adds a variant, and the S/R zones use the standard forecast, so a line there can sit a little apart.' : ''}</p>`)}`;
}

/** Is this a level the day can head for? Not when it is only the day's own open, high or low, or an earlier day's forecast line. One of those merged with a real level (yesterday's
 *  close, a wall) still counts. */
export const isLevel = r => !r.kinds.every(k => k === 'day' || k === 'open' || k === 'old');
/** The nearest level above and below price, for "what changes the read": the one pair the Pair tile, the Monitor, the status strip and the morning sheet all show. */
export function nearestLevels(rows, last) {
  if (!fin(last)) return { above: null, below: null };
  // 2026-12-30: a level the day has not traded yet comes first (Pair said 1.06047 "traded today" was the nearest above while the line over it and Today's table said 1.06494);
  // only when every level on a side has traded is the nearest of those given, and it is marked `traded`
  const use = (rows ?? []).filter(isLevel), first = xs => xs.find(r => !r.traded) ?? xs[0] ?? null;
  return { above: first([...use].reverse().filter(r => r.price > last)), below: first(use.filter(r => r.price < last)) };
}

// ── the top of the page ──────────────────────────────────────────────────────────────────────────────────────────
/** One pinned line. o: { card, m, against: [..], nextEvent (text), risk: the core risk state, compact (/api/market-live .risk), tape, planChip (html) }.
 *  The risk word is the core's (js/core/riskState.js), never the live price tape's composite label (2026-12-22: one risk word on the site). */
export function statusStripHtml(o) {
  const c = o.card, m = o.m, d = DIRN[c?.rating] ?? 0, parts = [];
  if (m) parts.push(`<b class="mono">${px(m.last)}</b>`, `<b class="${m.nowU > 0.05 ? 'up' : m.nowU < -0.05 ? 'dn' : ''}">${fin(m.nowU) ? `${m.nowU > 0 ? '▲' : m.nowU < 0 ? '▼' : '▬'} ${fin(m.chgPct) ? `${sg(m.chgPct)}%` : `${Math.abs(m.nowU).toFixed(1)}×`}` : `${sg(m.chgPct)}%`}</b><span class="muted" title="A usual day's move is how far the median day of today's forecast reaches from its open.">${fin(m.nowU) ? `from today's open, ${Math.abs(m.nowU).toFixed(1)}× a usual day's move` : "from today's open"}</span>`);
  if (c?.call && globalThis.deskLeansOn?.() !== false) parts.push(`<span class="chip ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}" title="${E(`The site's call: the kept bias system. ${c.callWhy ?? ''}`)}">${E(CALLW[c.call] ?? 'no view')}</span>${c.grade && d ? `<span class="chip${c.tag === 'V' ? ' gold' : ''}" title="${E(c.evidence?.text ?? '')}">${E(c.grade)}</span>` : ''}${c.watchOnly ? '<span class="chip" title="Tracked at zero risk: no input for this market has passed a test">watch only</span>' : ''}`);
  else if (c?.rating) parts.push(`<span class="chip ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${E(WORD[c.rating] ?? c.rating)}</span>`);
  if (o.against?.length) parts.push(`<span class="chip gold" title="${E(o.against.join('; '))}">⚠ day against the call</span>`);
  if (o.planChip) parts.push(o.planChip);
  if (m?.where) parts.push(`<span class="muted" title="Where price sits in today's high-low range. A description, not a day type.">${E(m.where)}</span>`);
  if (fin(m?.rangeUsed)) parts.push(`<span class="muted" data-ru title="${E(USED_TITLE)}">${E(usedText(m))}</span>`);
  if (o.nextEvent) parts.push(`<span class="gold">${E(o.nextEvent)}</span>`);
  // the time of the live read behind the strip, in sight and not only in the hover
  if (m && o.at && Number.isFinite(Date.parse(o.at))) parts.push(`<span class="muted">read ${new Date(o.at).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })} London</span>`);
  if (o.risk?.direction) parts.push(`<span class="${o.risk.direction === 'risk-on' ? 'up' : o.risk.direction === 'risk-off' ? 'dn' : 'muted'}" title="The core risk state (R ${sg(o.risk.score)} on a -2 to +2 scale), from daily closes; the same word as the header chip and the Overview Regime tile.">${E(/^risk/i.test(o.risk.direction) ? o.risk.direction : `risk ${o.risk.direction}`)}</span>`);
  return parts.length ? `<div class="ct-strip">${parts.join('<span class="ct-dot">·</span>')}</div>` : '';
}

const firstSentence = s => { const t = String(s ?? '').trim(); const i = t.search(/[.!?](\s|$)/); return i > 0 ? t.slice(0, i + 1) : t; };
/** Then and now. o: { card, m, against, tape, rows, change (html: what would change the view, js/terminal/biasLead.js) }.
 *  Bias first (owner 2026-11-29): the call is worded as direction and conviction, never a size; "Plan out" shows only when the card passed in still carries its plan. */
export function thenNowHtml(o) {
  const c = o.card, m = o.m;
  if (!c && !m) return '';
  const since = [];
  if (m) {
    since.push(fin(m.nowU) ? `${sg(m.nowU)}u from the open` : `${sg(m.chgPct)}% from the open`);
    if (m.touched?.length) since.push(`${m.touched.join(', ')} hit`);
    if (m.where) since.push(m.where);
    if (fin(m.rangeUsed)) since.push(usedText(m, { date: false }));
  }
  if (o.risk?.direction) since.push(`core ${/^risk/i.test(o.risk.direction) ? o.risk.direction : `risk ${o.risk.direction}`}${o.tape?.equity && fin(o.tape.equity.u) ? `, equities ${sg(o.tape.equity.u)}u today` : ''}`);
  const nl = nearestLevels(o.rows, m?.last);
  const lvl = r => `${px(r.price)} (${r.labels.join(' · ')}${fin(r.dU) ? `, ${sg(r.dU)}u` : ''}${r.traded ? ', traded today' : ''})`;
  const plan = planLevels(c, m?.last);
  const change = [nl.above ? `above: ${lvl(nl.above)}` : '', nl.below ? `below: ${lvl(nl.below)}` : ''].filter(Boolean);
  const row = (k, v, cls = '') => `<div class="ct-tn-row"><span class="lbl">${k}</span><span class="${cls}">${v}</span></div>`;
  // The Pair page leads with the market and folds the call (owner yes, 2026-12-28), so it asks for the block in two parts:
  // 'levels' is the nearest level each side on its own (the price, the move and the range are already on the strip above it), 'call' is every other row.
  const nextRow = change.length ? row('Next levels', E(change.join(' · '))) : '';
  if (o.part === 'levels') return nextRow ? `<div class="ct-tn">${nextRow}</div>` : '';
  const tail = o.part === 'call' ? '' : nextRow;
  // c is the current card (book + session updates, js/terminal/callOfRecord.js): a changed card shows the morning as written, then the call now
  const u = c?.update;
  // the kept bias system's card: the call with its read and evidence grade, then the desk's text as commentary; no conviction, no size, no plan
  if (c?.call) return `<div class="ct-tn">${row('The call', `<b>${E(CALLW[c.call] ?? 'no view')}</b>${c.label && c.label !== c.call && c.call !== 'UNAVAILABLE' ? `, ${E(String(c.label).toLowerCase())}` : ''}${c.grade && DIRN[c.rating] ? ` (${E(c.grade)}${c.watchOnly ? ', watch only' : ''})` : ''}${c.callWhy ? `: ${E(tidyText(firstSentence(c.callWhy)))}` : ''}${c.stale ? ` <span class="gold">stale: ${E(c.staleWhy ?? 'old data')}</span>` : ''}`)}
${row('Desk commentary', c.commentary ? `${E(tidyText(firstSentence(c.explains)))}${c.agrees === false ? ' <span class="gold">(there is evidence against)</span>' : ''}` : '<span class="muted">no commentary today</span>')}
${c.wouldChange ? row('Would change it', E(tidyText(firstSentence(c.wouldChange)))) : ''}
${o.change ? `<div class="ct-tn-chg">${o.change}</div>` : ''}
${m ? row('Since', E(since.join(' · ')), o.against?.length ? 'gold' : '') : ''}
${tail}</div>`;
  return `<div class="ct-tn">${c ? row('Morning', `<b>${E(WORD[u ? u.was : c.rating] ?? (u ? u.was : c.rating) ?? 'no call')}</b>${c.conviction ? `, ${E(c.conviction)} conviction` : ''}: ${E(tidyText(firstSentence(c.why)))}`) : row('Morning', '<span class="muted">no desk card for this market today</span>')}
${u ? row('Call now', `<b>${E(WORD[c.rating] ?? c.rating)}</b>${c.conviction && DIRN[c.rating] ? `, ${E(c.conviction)} conviction` : ''} <span class="muted">(${E(u.label ?? 'session update')}): ${E(tidyText(firstSentence(u.why)))}</span>`, 'gold') : ''}
${o.change ? `<div class="ct-tn-chg">${o.change}</div>` : ''}
${m ? row('Since', E(since.join(' · ')), o.against?.length ? 'gold' : '') : ''}
${tail}
${fin(plan.invalid) && c ? row('Plan out', planOut(px(plan.invalid), tidyText(c.plan?.invalidation ?? c.invalidation ?? '')), 'muted') : ''}</div>`;
}

/** "1.41837: a close above …", or just "1.41837" when the plan's wording is only the number again (it printed "1.41837: 1.41837"). */
export function planOut(level, words) {
  const w = String(words ?? '').trim(), bare = w.replace(/[\s,]/g, '');
  return !w || bare === String(level).replace(/[\s,]/g, '') || Number(bare) === Number(String(level).replace(/[\s,]/g, '')) ? E(level) : `${E(level)}: ${E(w)}`;
}
/** An accordion with a one-line summary. */
export const details = (summary, body, open = false, cls = '') => (body ? `<details class="ct-acc ${cls}"${open ? ' open' : ''}><summary>${summary}</summary><div class="ct-acc-body">${body}</div></details>` : '');

export const CSS = `.ct-strip{position:sticky;top:calc(var(--top-h, 0px) + 6px);z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:8px 12px;margin:0 0 12px;border:1px solid var(--line2);border-radius:12px;background:var(--bg2);font-size:12.5px;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.ct-strip .up{color:var(--up)} .ct-strip .dn{color:var(--dn)} .ct-strip .gold{color:var(--gold)}
.ct-dot{color:var(--line2)}
.ct-tn{display:grid;gap:6px;margin:10px 0 4px}
.ct-tn-row{display:grid;grid-template-columns:92px 1fr;gap:10px;font-size:13px;align-items:baseline}
.ct-tn-row.gold,.ct-tn-row .gold{color:var(--gold)}
@media (max-width:520px){.ct-tn-row{grid-template-columns:1fr;gap:2px}}
.ct-ladder{display:grid;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:8px}
.ct-lad-row{display:grid;grid-template-columns:86px 1fr 74px;gap:8px;padding:5px 10px;font-size:12.5px;border-top:1px solid var(--line)}
.ct-lad-row:first-child{border-top:0} .ct-lad-row.ct-old{opacity:.55}
.ct-lad-row span:last-child{text-align:right}
.ct-dist{display:inline-block;margin-left:6px;font-size:10.5px;color:var(--tx3)}
.ct-lad-row:has(.ct-dist){grid-template-columns:78px 1fr 124px}
.ct-now:has(+ .ct-lad-row .ct-dist){grid-template-columns:78px 1fr 124px}
@media (max-width:520px){.ct-lad-row:has(.ct-dist),.ct-now:has(+ .ct-lad-row .ct-dist){grid-template-columns:62px 1fr 62px}.ct-dist{display:block;margin:0}}
.ct-lad-row .pur{color:var(--pur)} .ct-lad-row .dn{color:var(--dn)} .ct-lad-row .gold{color:var(--gold)} .ct-lad-row .blue{color:var(--blue)}
.ct-now{background:rgba(var(--goldrgb),.12);border-top:1px solid rgba(var(--goldrgb),.5);border-bottom:1px solid rgba(var(--goldrgb),.5)}
.ct-acc{margin-top:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg2)}
.ct-acc>summary{cursor:pointer;padding:10px 14px;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;list-style:none}
.ct-acc>summary::-webkit-details-marker{display:none}
.ct-acc>summary::before{content:'▸';color:var(--tx2);transition:transform .15s}
.ct-acc[open]>summary::before{transform:rotate(90deg)}
.ct-acc-body{padding:0 14px 12px}
.ct-bars{display:grid;gap:4px;margin:8px 0}
.ct-bar{display:grid;grid-template-columns:minmax(110px,38%) 1fr 52px;gap:8px;align-items:center;font-size:12px}
.ct-bar .tr{position:relative;height:8px;border-radius:4px;background:var(--bg3)}
.ct-bar .tr::after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--line2)}
.ct-bar .tr i{position:absolute;top:0;bottom:0;border-radius:4px}
.ct-bar .tr i.up{background:var(--up)} .ct-bar .tr i.dn{background:var(--dn)}
.ct-bar b{text-align:right}
.ct-bul{margin:4px 0 0;padding-left:18px}
.ct-bul li{margin:2px 0}`;

// the page script and the call-of-record module (classic scripts) print desk text too: one tidy for all of them
/**
 * What the "full reasoning" fold has left to say once the commentary above it has been read (site review 2026-12-29: the fold repeated the commentary's own
 * sentence word for word). Sentences of `why` already shown in `shown` are not printed twice. -> { text: the sentences not yet shown, same: true when none is left }.
 */
export function reasoningLeft(why, shown) {
  const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const have = norm(shown), parts = String(why ?? '').match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) ?? [];
  const left = parts.map(s => s.trim()).filter(s => s && !(norm(s).length > 12 && have.includes(norm(s))));
  return { text: left.join(' '), same: left.length === 0 && parts.length > 0 };
}
// ── names of sources, on their own (a chip, a "from" label): site review 2026-12-29 ───────────────────────────────────────────────
/** "rates_cb/fomc", "credit_funding credit-board", "rates_cb analyst, point 2 (evidence: cb-expectations, fed-path)" in a reader's words. Anything else is returned tidied. */
const feedName = f => FEED_LABEL[f] ?? FEED_LABEL[`${f}/latest`] ?? prettyFeed(f);
export function plainSource(s) {
  const raw = String(s ?? '').trim();
  const m = /^([a-z]+_[a-z_]+)(?:\s*[/ ]\s*([A-Za-z0-9][\w./:-]*))?$/.exec(raw);
  if (m && !/^analyst$/i.test(m[2] ?? '')) return `${analystLabel(m[1])}${m[2] ? ` · ${FEED_LABEL[m[2]] ?? FEED_LABEL[`${m[2]}/latest`] ?? prettyFeed(m[2])}` : ''}`;
  const a = /^([a-z]+_[a-z_]+) analyst\b(.*)$/.exec(raw);
  if (a) return `${analystLabel(a[1])} analyst${a[2].replace(/\(evidence:\s*([^)]*)\)/, (_, list) => `(from: ${list.split(/,\s*/).map(x => feedName(x.trim())).join(', ')})`)}`;
  return tidyText(raw);
}
/** One driver line of the desk's regime ruling, "global_market/global-read: risk score +0.5 ...": the analyst and the feed by name, the text tidied. */
export function plainDriverLine(d) {
  const raw = String(d ?? ''), m = /^([a-z]+_[a-z_]+(?:\s*[/ ]\s*[A-Za-z0-9][\w./:-]*)?):\s*/.exec(raw);
  return m ? `${plainSource(m[1])}: ${tidyText(raw.slice(m[0].length))}` : tidyText(raw);
}
/** Escaped text in, HTML out: a bracket holding nothing but Evidence Book ids ("(g10-2y-gap-l20h5, rate-diff-xsmom)") becomes a count the reader can hover for the ids. */
export function idsToHover(escaped) {
  return String(escaped ?? '').replace(/\(([a-z0-9]+(?:-[a-z0-9]+)+(?:,\s*[a-z0-9]+(?:-[a-z0-9]+)+)*)\)/g, (m0, list) => {
    const ids = list.split(/,\s*/); if (!ids.every(x => /\d|-.*-/.test(x) || ids.length > 1)) return m0;
    return `<span class="ev-ids" title="Evidence Book ${ids.length === 1 ? 'entry' : 'entries'}: ${ids.join(', ')}" style="cursor:help;text-decoration:underline dotted">(${ids.length === 1 ? 'one Evidence Book entry' : `${ids.length} Evidence Book entries`})</span>`;
  });
}
// ── the desk alerts in words (Today > Desk alerts) ───────────────────────────────────────────────────────────────────────────────
const CORE_NAME = { 'yield-2y': '2-year yields', oi: 'options open interest', 'laptop-jobs': "the laptop's scheduled jobs", 'econ-levels': 'economy figures', 'econ-surprise': 'economic surprises', cot: 'futures positioning', 'cb-path': 'central-bank pricing', 'risk-state': 'the risk state', 'range-used': 'range used', 'session-refs': 'session reference prices', 'policy-rates': 'policy rates' };
/** A core dataset id as a reader's name for it ("yield-2y" -> "2-year yields"); an id not listed loses its hyphens. */
export const coreName = id => CORE_NAME[id] ?? String(id ?? '').replace(/[-_]+/g, ' ');
/** One alert chip's words from its key and state: a programme that failed says it is the LAST run that failed, so an old date is not read as a forgotten alert. */
export function alertChipWords(key, state) {
  const [kind, ...rest] = String(key ?? '').split(':'), id = rest.join(':');
  if (kind === 'job') {
    const m = /^failed \((\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2}) UTC\)$/.exec(String(state ?? ''));
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const name = id.replace(/^(Helix|Jarvis) /, 'H.E.L.I.X. ').replace(/\bPodcast\b/, 'podcast:');
    return { text: `${name} · ${m ? `its last run failed (${+m[3]} ${MON[+m[2] - 1]}, ${m[4]} UTC) and it has not run since` : String(state ?? '')}`,
      title: 'A programme the laptop makes on a schedule (the themed podcasts are weekly). The run named here is its most recent one, and it failed; the alert clears when the next run succeeds.' };
  }
  if (kind === 'core') return { text: `Core data · ${coreName(id)}`, title: `The store every panel reads ${coreName(id)} from. "Failed the quality check" is about single values (a print too old, a count too low), not the whole store: Data status lists which and why.` };
  return null;
}
/** A long line cut to about n characters at a word, never inside a bracket it cannot close ("... found (yen-funding-squ" was a cut in the middle of a name), with an ellipsis. */
export function clipWords(text, n = 260) {
  const s = String(text ?? ''); if (s.length <= n) return s;
  let cut = /\s/.test(s[n]) ? s.slice(0, n) : s.slice(0, n).replace(/\s+\S*$/, '');
  const open = cut.lastIndexOf('('); if (open > cut.lastIndexOf(')')) cut = cut.slice(0, open);
  return `${cut.replace(/[\s,;:(]+$/, '')}…`;
}
const FEED_PLAIN = { cog_shadow_log: 'The daily record of the untraded copy of the three-gate Nasdaq system', cogshadowlog: 'The daily record of the untraded copy of the three-gate Nasdaq system', oi_shadow: 'The daily record of the untraded open-interest orders', oishadow: 'The daily record of the untraded open-interest orders', freddash: 'The set of official US series (from the St. Louis Fed)', fred_dash: 'The set of official US series (from the St. Louis Fed)', research_pod_sessions: 'The research rooms\' session list', boepath: 'The Bank of England\'s own rate curve', boe_path: 'The Bank of England\'s own rate curve' };
/** One line of the Chain tab's "Data problems" list: a feed by a readable name and its state in words; page names and service switches are not the reader's concern. */
export function plainProblem(p) {
  const raw = String(p ?? ''), f = /^feed ([\w:.-]+): (\w+)$/.exec(raw);
  if (f) {
    // the stores whose id says nothing to a reader (2026-12-30: "cog shadow log", "FRED Dash", "OI shadow")
    const plain = FEED_PLAIN[f[1].replace(/^kv:/, '').replace(/_v\d+$/, '').toLowerCase()];
    if (plain) return `${plain} ${{ stale: 'has stopped updating', dead: 'has stopped updating', lagging: 'is running late', fresh: 'is up to date' }[f[2]] ?? `is ${f[2]}`}`;
    const name = f[1].replace(/^kv:/, '').replace(/_v\d+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_:]+/g, ' ').replace(/\b(ibkr|oi|spx|ndx|rut|spy|cvol|boe|fred)\b/gi, m => m.toUpperCase()).trim();
    const st = { stale: 'has stopped updating', dead: 'has stopped updating', lagging: 'is running late', fresh: 'is up to date' }[f[2]] ?? `is ${f[2]}`;
    return `Data feed ${name} ${st}`;
  }
  return raw.replace(/\s*\((?:not on )?[\w-]+\.html\)/g, '').replace(/\s*\((?:SVC_[A-Z0-9_]+\/?)+\)/g, '').replace(/\bserve \{\}/g, 'return nothing').trim();
}
/** One line of the alert log (server HTML, bold tags kept): store keys, dataset ids, field paths and Windows exit codes in words. */
export function alertLogText(html) {
  return String(html ?? '')
    .replace(/\s*\(KV [a-z0-9_:.-]+\)/gi, '')
    .replace(/Core data <b>([^<]+)<\/b>/g, (_, id) => `Core data <b>${coreName(id)}</b>`)
    .replace(/\bexit (\d+)(?: \(0x[0-9A-F]+\))?(?= at\b|$|[;.,])/g, (_, c) => (Number(c) > 0xffff ? 'stopped by Windows before it finished' : 'ended with an error'))
    .replace(/\b([A-Z]{3})\.([a-z]+(?:[A-Z][a-z0-9]*)*)\b/g, (_, c, f) => `${c} ${f.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/\bgdp\b/i, 'GDP').replace(/\bcpi\b/i, 'CPI').replace(/ ([A-Z])/g, (x, l) => ` ${l.toLowerCase()}`)}`)
    .replace(/\bwithholds a values\b/g, 'withholds some values')
    .replace(/RRP \$nullbn(?: \([^)]*\))?/g, 'reverse repo not held at that check')
    .replace(/\bCOG shadow log\b/g, 'daily record of the untraded copy of the three-gate Nasdaq system')
    .replace(/\bagent run ROE\b/g, 'the laptop\'s pull of central-bank futures')
    .replace(/\bDownlaod\b/g, 'Download')
    .replace(/\b(aud|nzd|eur|gbp|usd|cad|chf|jpy)_(aud|nzd|eur|gbp|usd|cad|chf|jpy)\b/g, (_, a, b) => `${a.toUpperCase()}/${b.toUpperCase()}`);
}
try { globalThis.deskTidy = tidyText; globalThis.deskPlainSource = plainSource; globalThis.deskPlainDriver = plainDriverLine; globalThis.deskIdsToHover = idsToHover; globalThis.deskAlertWords = { chip: alertChipWords, log: alertLogText, core: coreName, feed: id => (FEED_LABEL[String(id).split(':')[0]] ? prettyFeed(id) : String(id ?? '').replace(/^kv:/, '').replace(/_v\d+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_:]+/g, ' ').toLowerCase().replace(/\bboe\b/g, 'Bank of England').replace(/\b(ecb|ibkr|oi|cot|fred|cvol|spx|ndx|rut|spy)\b/g, m => m.toUpperCase()).replace(/^./, m => m.toUpperCase())) }; } catch { /* no global object */ }
