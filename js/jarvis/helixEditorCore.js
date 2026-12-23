// js/jarvis/helixEditorCore.js: THE HELIX EDITOR (owner 2026-12-11: "build an agent for this page which will write the news letter and the text, like an agent
// version of Crown and the people he mentioned, but written for normal people to understand"). One model call per edition rewrites the Letter's words for READING:
// the programme's script was written to be spoken ("W T I", "Starting with the markets"), so the paper read like a transcript.
//
// Influences (style only; never their words): Dennis Gartman's daily letter (a short, numbered list of what matters, always following up yesterday), MacNeil Curry's
// bank notes (the level that matters, and what would change the picture), Matt Levine (finance explained to normal people, genuinely funny), Brent Donnelly's am/FX
// (an FX trader's plain talk, self-aware humour), John Authers (every argument hangs on one chart), The Daily Shot (one chart, one line). Crown's own brief
// (education/intake/informational/crown/2026-12-06-crown-macro-letter-origin.md): Gartman's format plus Curry's levels. Its trade setups are NOT taken: the Letter is
// public-safe (memory: no long/short in published media) and the desk's direction calls have not survived testing.
//
// ONE TRUE ANALYSIS: the Editor sees only the edition (the same numbers and words the programme used) and writes words, never new numbers. Pure-code guards:
//   - every number written must appear in the edition (a sentence with any other number is dropped),
//   - no trade words (buy, sell, go long, target, stop, entry ...): such a sentence is dropped,
//   - word budgets per field; a field that ends empty falls back to the edition's own text (the page reads e.editor field by field).
// Pure; tested in js/jarvis/helixEditorCore.test.mjs. The server half (one call, the switch, the store) is in js/jarvis/helixLetter.js.
import { missingContext } from './helixStoryCore.js';      // the story's context rules, reused (2026-12-19)
import { leadOf, moveGroups } from './helixLetterLead.js';
import { contradictions, factsPrompt, issueLine } from './helixConsistency.js';      // the one consistency check (2026-12-22)

export const EDITOR_VERSION = 6;      // 6: one lead, say it once, the level belongs to its item, follow-up on the last issue; a failed part is dropped, not the whole edit (2026-12-23)
//      // 5: quote the core (core_facts in the pack, the consistency guard; 2026-12-22). 4: the human-not-hype brief and guards (2026-12-12)
// earlier: 2: the evening story (no desk story) is written too; 3: previous issue by morning/evening order (v2 runs took the wrong one)
const fin = Number.isFinite;
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const words = s => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
const sentences = t => String(t ?? '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9"'‘“(£$€¥])/).map(s => s.trim()).filter(Boolean);

/** Trade instructions and calls: the published rule, wider than the Letter's own (an editor writes more freely than a template). Mechanisms ('dealers sell rallies') stay. */
export const TRADE_RX = /\b(buy(?:ing)?|sell(?:ing)?(?! rall)|go(?:ing)? long|go(?:ing)? short|get long|get short|(?:we|i) (?:are|am|would be) (?:long|short)|bullish|bearish|take profit|stop[- ]loss|price target|target(?:ing)? \d|entry (?:at|point|level)|position yourself|load up|time to (?:buy|sell)|trade idea|our call|desk (?:leans|call|is (?:long|short)))\b/i;
// 'sell' as a mechanism ('dealers sell rallies', 'selling pressure', 'a sell-off') stays: only the reader-directed forms are refused
const MECH_OK = /\b(dealers?|banks?|funds?|hedgers?|speculators?|traders?|investors?|the market|sellers|buyers|they)\b[^.]{0,40}\b(buy|sell|bought|sold|buying|selling)\b|\bsell-?off\b|\bselling pressure\b|\bbuyers?\b|\bsellers?\b/i;
export const tradeOk = s => !TRADE_RX.test(s) || (MECH_OK.test(s) && !/\b(you|your|readers?|we suggest|consider)\b[^.]{0,40}\b(buy|sell|long|short)\b/i.test(s) && !/\b(go(?:ing)? long|go(?:ing)? short|take profit|stop[- ]loss|price target|position yourself|load up|time to (?:buy|sell)|trade idea|our call|bullish|bearish)\b/i.test(s));

/** Every number in a text, as written ("1.07767", "2.6", "25,853", "-0.15"), commas removed. Years and clock times are kept too (they must also be in the edition). */
export function numbersIn(text) {
  return [...String(text ?? '').matchAll(/(?<![\w.])[-−+]?\d[\d,]*(?:\.\d+)?/g)].map(m => m[0].replace(/[,+]/g, '').replace('−', '-')).filter(x => x !== '-');
}
/** The allowed numbers: every number anywhere in the pack, kept as values with their decimals, plus the small counts a writer needs (one to ten, the ranks 1-3). */
export function allowedNumbers(pack) {
  const vals = numbersIn(JSON.stringify(pack)).map(Number).filter(fin);
  // a unit said two ways is the same number: 365 basis points = 3.65 percentage points, 0.5 points = 50 basis points
  const abs = vals.map(v => Math.abs(v));
  return { vals: [...new Set([...abs, ...abs.map(v => v / 100), ...abs.map(v => v * 100)])], small: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 20, 24, 30, 50, 60, 100]) };
}
/** A written number is allowed when some pack number rounds to it at the precision it was written with (2.59 may be written 2.6 or 2.59), or it is a small count. */
export function numberOk(tok, allowed) {
  const v = Math.abs(Number(tok)); if (!fin(v)) return true;
  if (Number.isInteger(v) && allowed.small.has(v)) return true;
  const dp = (String(tok).split('.')[1] ?? '').length, tol = 0.5 * 10 ** -dp + 1e-9;
  return allowed.vals.some(a => Math.abs(a - v) <= tol || (dp === 0 && v >= 10 && Math.abs(a - v) <= 0.5 + 1e-9));
}

/** HUMAN, NOT HYPE (owner 2026-12-12: "don't have to use explode, but humanise"): the warmth comes from people, stakes and mechanism, not big verbs; and a move is never said
 *  to have been CAUSED by the news (timing is not proof: "came straight after" and "the market took it as" are the honest forms). */
export const HYPE_RX = /\b(explod\w*|skyrocket\w*|rocket(?:ed|ing|s)?|plummet\w*|crash(?:ed|es|ing)?|collaps\w*|carnage|bloodbath|meltdown|mayhem|frenzy|soar(?:ed|ing|s)?|tank(?:ed|ing)|went (?:wild|crazy|ballistic))\b/i;
export const CAUSE_RX = /\b(caus(?:e|ed|es|ing)|trigger(?:ed|ing|s)?|spark(?:ed|ing|s)?)\b/i;
/** One text through the guards: sentences with an unknown number, a trade word, a hype verb or a cause claim are dropped. Returns { text, dropped: [{ s, why }] }. */
export function guardText(text, allowed) {
  const kept = [], dropped = [];
  for (const s of sentences(text)) {
    const bad = numbersIn(s).filter(t => !numberOk(t, allowed));
    if (bad.length) { dropped.push({ s: clip(s, 160), why: `number not in the edition: ${bad.slice(0, 3).join(', ')}` }); continue; }
    if (!tradeOk(s)) { dropped.push({ s: clip(s, 160), why: 'trade wording' }); continue; }
    if (HYPE_RX.test(s)) { dropped.push({ s: clip(s, 160), why: 'hype word' }); continue; }
    if (CAUSE_RX.test(s)) { dropped.push({ s: clip(s, 160), why: 'cause claim (timing is not proof)' }); continue; }
    kept.push(s);
  }
  return { text: kept.join(' '), dropped };
}

/**
 * The pack the Editor reads: the edition's own numbers and words, trimmed to what a writer needs (about 6-9k tokens). prev = the previous edition's index entry
 * (for the follow-up on its open question), or null.
 */
export function editorPack(e, prev = null, facts = null) {
  const md = e.markets ?? [];
  return {
    edition: { date: e.date, part: e.part },
    // THE CORE FACTS (owner 2026-12-22): the site's own risk word, credit sentence, forecast ranges, rates and evidence grades; the Editor quotes them (rule 8)
    ...(facts ? { core_facts: factsPrompt(facts, { published: true }) } : {}),
    programmeHeadline: e.story?.headline || e.standfirst?.[1] || e.standfirst?.[0] || null,
    story: e.story ? { headline: e.story.headline, say: e.story.say, against: e.story.against, question: e.story.question, stories: e.story.stories } : null,
    lead: e.lead ?? [],
    // the programme's own count (up / down / barely moving), so the Editor and the spoken text agree (run 0 read two tallies as a contradiction); the sign split only as a fallback
    board: e.board?.n ? { markets: e.board.n, up: e.board.up, down: e.board.dn, barely_moving: e.board.quiet, over_twice_a_usual_day: md.filter(m => Math.abs(m.x) > 2).length }
      : { markets: md.length, up: md.filter(m => m.x > 0).length, down: md.filter(m => m.x < 0).length, over_twice_a_usual_day: md.filter(m => Math.abs(m.x) > 2).length },
    // ONE LEAD, ONE MOVE TOLD ONCE (2026-12-23, helixLetterLead.js): markets moving together as one entry, biggest first; the first is the day's lead move
    lead_move: leadOf(md)?.line ?? null, moves_grouped: moveGroups(md).map(g => ({ what: g.who, direction: g.up ? 'up' : 'down', one_move_across: g.markets.map(m => ({ market: m.name, pct_today: m.oc, x_usual_day: m.x })) })),
    how_unusual: (e.unusual ?? []).map(u => ({ market: u.name, says: u.text })), last_issue: e.since ?? null,
    movers: md.slice(0, 12).map(m => ({ market: m.name, pct_today: m.oc, x_usual_day: m.x, usual_day_pct: m.usual })),
    quietest: md.slice().sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).slice(0, 3).map(m => ({ market: m.name, pct_today: m.oc, x_usual_day: m.x })),
    chapters: (e.sections ?? []).map(s => ({ id: s.id, name: s.name, scenes: s.items.map(i => ({ title: i.title, spoken_text: i.text, figure: i.figure })) })),
    chain: e.chain ?? null,
    scorecard: (e.scorecard ?? []).map(o => ({ release: `${o.country} ${o.event}`, printed: o.actual, consensus: o.consensus, chance_of_a_print_this_far_out: o.tail?.p ?? null })),
    odds_ahead: (e.odds ?? []).map(o => ({ release: `${o.country} ${o.event}`, middle: o.middle, range80: o.range80, consensus: o.consensus })),
    calendar: (e.calendar ?? []).slice(0, 15).map(c => ({ time: c.time, where: c.country, release: c.event, impact: c.impact, expected: c.forecast, previous: c.previous, actual: c.actual })),
    expiries: e.expiries ? { when: e.expiries.when, biggest: (e.expiries.list ?? []).slice(0, 5).map(x => ({ pair: x.pair, strike: x.k, size: x.n, pips_from_price: x.pips, side: x.side })) } : null,
    range_book: e.ranges ? { day: e.ranges.date, widest: e.ranges.rows.slice(0, 5).map(x => ({ market: x.name, range_pct: x.range, x_median: x.x, rank_of_60: x.rank, run: x.streak })), narrowest: e.ranges.rows.slice(-3).map(x => ({ market: x.name, range_pct: x.range, x_median: x.x, rank_of_60: x.rank })) } : null,
    awards: (e.awards ?? []).map(a => ({ award: a.award, who: a.who, fact: a.fact })),
    rates: (e.rates?.rows ?? []).map(x => ({ ccy: x.ccy, y2: x.y2, y2_chg20bp: x.c2, y10: x.y10, curve_bp: x.curve, gap_to_us_2y_bp: x.gap2 })),
    stress: (e.stress ?? []).map(x => ({ id: x.id, last: x.last, chg_pct: x.chgPct })),
    plumbing: (e.plumbing?.items ?? []).map(x => ({ gauge: x.label, value: x.value, unit: x.unit, change: x.chg, over_days: x.over, higher_than_pct_of_year: x.pct })),
    // the five-step plumbing read (2026-12-19): read the gauges through it; a stock number (the reverse repo near zero) is never written up without the flow steps beside it
    plumbing_read: e.plumbing?.read ? { as_of: e.plumbing.read.asOf, compared_with: e.plumbing.read.comparedWith, evidence: e.plumbing.read.evidence, steps: e.plumbing.read.steps.map(x => ({ step: x.n, question: x.question, state: x.state, a_week_earlier: x.prev, changed: x.changed, says: x.text })) } : null,
    previous_question: prev?.question ? { asked: `${prev.date} ${prev.part}`, question: prev.question } : null,
    // the professional pages (js/jarvis/helixLetterData.js): levels (the typical high/low are the tested forecast; the options levels are positioning, not turning points)
    levels: (e.levels?.markets ?? []).map(m => ({ market: m.key, name: m.name, price: m.price, open: m.open, today_high: m.hi, today_low: m.lo, typical_high: m.reachUp, typical_low: m.reachDn,
      yesterday_high: m.pdh, yesterday_low: m.pdl, gamma_flip: m.flip, call_wall: m.callWall, put_wall: m.putWall, where: m.where, vs_gamma_flip: m.flipSide })),
    positioning: e.positioning ? { report: e.positioning.reportDate, rows: e.positioning.rows.slice(0, 8).map(x => ({ market: x.name, percentile_of_3y: x.pct, net_share_of_oi_pct: x.net, week_change_pp: x.week, extreme: x.extreme })) } : null,
    options: (e.options?.rows ?? []).map(x => ({ market: x.name, implied_vol: x.iv, realised_vol_20d: x.rv, ratio: x.ratio, reads: x.label })),
    charts: e.charts ? Object.values(e.charts.series).map(c => (c.core ? { key: c.key, name: c.name, say: c.core.line, low_of_window: c.min, high_of_window: c.max, window: c.window ?? `the last ${c.points.length} readings`, from: c.points[0]?.[0] } : { key: c.key, name: c.name, last: c.last, window: c.window ?? `the last ${c.points.length} readings`, low_of_window: c.min, high_of_window: c.max, rank_in_window_pct: c.rank, change_20_obs: c.chg20, from: c.points[0]?.[0] })) : [],
    last_watch: Array.isArray(e.graded) && e.graded.length ? e.graded.map(g => ({ market: g.name, level: g.price, side: g.side, now: g.now, reached: g.met })) : null,
  };
}

/** The Editor's brief (system prompt). */
export const EDITOR_SYSTEM = `You are the Helix Editor. You write The Helix Letter, a free daily markets letter read by a small group of friends who are NOT traders. You turn a trading desk's data into something a curious normal person enjoys reading and understands.

YOUR CRAFT (style influences, never copy their words):
- Dennis Gartman: open with a short numbered list of what matters today, ranked; always follow up on what you asked last time.
- MacNeil Curry: name the level or number that matters, and say what would change the picture.
- Matt Levine: explain finance to normal people, with real wit. Dry, warm, never smug, never forced.
- Brent Donnelly: a trader's plain talk; admit when the picture is muddled.
- John Authers / The Daily Shot: every point hangs on one number the reader can see in the paper.

MAKE IT HUMAN (the owner's rule): warmth comes from people, stakes and how markets work, never from big verbs.
- People: name who was on which side when the data says so (speculators crowded into a bet, bond investors asking more to lend, dealers hedging).
- Expected against what happened: what people thought beforehand (forecasts, what was priced, the odds) and where they were wrong. That gap is the story.
- Stakes: one plain line on why a normal person might care, only where true (petrol, mortgages, pensions, holiday money).
- Mechanism: say how a market works when it explains a move ("when everyone is on one side, even mildly good news for the other side forces them out").
- Shape: a set-up, what happened, and the twist that did not fit.
- Calm words for sizes: a move is as big as its multiple of usual says. No hype verbs (exploded, soared, plunged, crashed).
- Never say news CAUSED a move; timing is not proof. "Came straight after" or "the market took it as" are honest.

HARD RULES (a pure-code checker deletes any sentence that breaks them):
1. NUMBERS: use only numbers that appear in the data you are given. You may round them (2.59 -> 2.6). Never compute new numbers, never invent one. Spell out small counts as words when natural.
2. NO TRADING ADVICE: never tell anyone to buy, sell, go long or short; no targets, stops, entries or trade ideas; no "bullish"/"bearish". Describe what happened, why it may matter, and what would change the picture. Mechanisms are fine ("dealers buy dips to stay hedged").
3. NO FORECASTS of direction. "Has tended to" only when the data says a test found it; otherwise describe.
4. PLAIN ENGLISH: short sentences. Explain any term a non-trader would not know the first time it appears, in a few words (e.g. "basis point (a hundredth of a percentage point)"). Write tickers the way people say them: WTI crude, the S&P 500, euro-dollar (EUR/USD).
5. HONEST: if the market picture is muddled, say so in a line. Do not oversell. But never comment on the data itself (what the desk did not say, missing lists, tallies that differ, its notes): if something is missing, leave it out.
6. British spelling. No exclamation marks. No emojis.
8. QUOTE THE CORE: core_facts holds the site's own words and figures. The risk word is the core's and no other (never call the mood risk-on or risk-off unless core_facts does; today's moves are "today so far", not a risk word). Credit is either left out or carried by the core credit sentence word for word, with no description of your own. A day's expected range is the forecast median day range from core_facts, with its date. A policy rate or 2-year figure is the one in core_facts. Never write "high-conviction", "a clear edge" or the like about a market that is not graded validated rule, and never state the call on a market. Never write that a market moved ON or AFTER a piece of news ("oil rose on a tanker attack"): say what moved, and what printed in the same window.
7. A NUMBER NEVER TRAVELS ALONE: never write a stock number (a cushion near zero, reserves at a low) without what is flowing beside it. For the money markets, read the gauges through plumbing_read: say whether the Fed is adding and whether the cash is getting through, and say a step changed only when it says changed. A level above the floor on a month-end or mid-month date is the calendar, not a warning.

9. ONE LEAD: the headline and the first of the three come from lead_move or from the day's biggest release, whichever mattered more; when a release came in as expected and moved little, the lead is lead_move. The headline, dek, first item and story all lead with the same thing.
10. ONE MOVE, ONE STORY: moves_grouped lists markets that moved together. Tell each as one move ("the New Zealand dollar fell against four currencies"), never as separate stories.
11. SAY IT ONCE: a figure is given in full in one place. The three carry the main figures; the dek hints without repeating them; the story explains how the pieces fit and adds what the three left out; a chapter does not retell a move already told, it adds its own part.
12. HOW UNUSUAL: when how_unusual has a line for a market you write about, use it: it tells a reader more than the percentage does.
13. A LEVEL IS SOMETHING TO WATCH, NOT A FORECAST: say a level was "reached" or "not reached". Never "missed", "failed", "not met" or "asked for".
14. THE LEVEL BELONGS TO ITS ITEM: a watch line and its level are about the market that item is about. If that market has no level in the data, give the release, time or figure that would change the picture and set level to null.

OUTPUT: JSON only, no prose around it, exactly this shape:
{
 "headline": "the front-page headline, at most 12 words",
 "dek": "two or three sentences under the headline, at most 55 words",
 "three": [ { "title": "at most 10 words", "text": "at most 60 words: what happened, why it matters, in plain English", "watch": "one sentence: the number or level that would change the picture", "level": { "market": "a market key from levels", "price": a price from the data, "side": "above" or "below" } or null } ],   // exactly 3, ranked by importance; give "level" whenever the watch line is a price in one of the levels markets (the next issue checks it)
 "followUp": { "question": "the previous question, shortened", "answer": "at most 60 words: what today's data says about it, or that it is still open" } or null when there is no previous question,
 "since": [ { "said": "at most 25 words: what the last issue said to watch", "happened": "at most 35 words: what this issue's data shows about it, or that it is still to come" } ],   // one per last_issue item you can answer from the data, at most 3; [] when last_issue is null
 "word": { "term": "one term from today's paper", "text": "at most 50 words: what it means, with today's real number" },
 "story": { "title": "at most 10 words", "text": "at most 180 words: the day's main thread for a reader, rewritten from the desk's story; when story is null (the evening), the day's thread told from the movers, chain, chapters and calendar", "cards": [ { "title": "at most 8 words", "text": "at most 70 words" } ] },   // always written. cards: one per story.stories item, same order, rewritten for a non-trader; [] when story is null
 "chapters": [ { "id": "the chapter id given", "title": "at most 10 words", "text": "at most 130 words: the chapter rewritten for reading" } ],   // one per chapter given, same ids
 "chart": { "key": "one key from charts", "title": "at most 10 words", "caption": "at most 40 words: what the line shows and why it matters today" },   // the Chart of the Day: the series that best supports today's main point
 "signoff": "one short dry closing line, no numbers"
}
When last_watch is given, the page prints it; do not repeat it in the three. The levels map's options levels (gamma flip, walls) describe where options sit; never call them support or resistance.`;

/** The prompt: the pack, and the shape reminder. */
export function editorPrompt(pack, refused = null) {
  return `Today's data for The Helix Letter (${pack.edition.part} edition, ${pack.edition.date}). Write the Letter's words from this and nothing else.\n\n${JSON.stringify(pack)}\n\n${refused ? `A first version was refused by the checks (${refused}). Write it again without that.\n\n` : ''}Return the JSON object only.`;
}

const BUDGET = { headline: 14, dek: 65, title: 12, three: 72, watch: 35, follow: 70, word: 60, story: 200, card: 80, chapter: 150, said: 32, happened: 45, signoff: 25, caption: 48 };
const fit = (s, n) => { const w = String(s ?? '').trim().split(/\s+/); return w.length <= n ? w.join(' ') : w.slice(0, n).join(' ').replace(/[,;:]$/, '') + '…'; };

/**
 * The Editor's reply through the guards. out = the parsed JSON. Returns { v, fields, dropped, ok }: fields holds only what survived (a missing field = the page
 * keeps the edition's own text); ok = the core of the edit survived (a headline and at least two of the three).
 */
export function applyEditor(out, pack, { rules = [], facts = null } = {}) {
  const allowed = allowedNumbers(pack), dropped = [], g = (t, n, where) => { const r = guardText(t, allowed); r.dropped.forEach(d => dropped.push({ ...d, where })); return r.text ? fit(r.text, n) : ''; };
  const f = {};
  const head = g(out?.headline, BUDGET.headline, 'headline'); if (head) f.headline = head.replace(/[.]$/, '');
  const dek = g(out?.dek, BUDGET.dek, 'dek'); if (dek) f.dek = dek;
  // each item's watch level: a levels market, a price from the edition, a side (the next issue grades them in code)
  const mk = new Set((pack.levels ?? []).map(m => m.market));
  const levelOf = (l, i) => {
    if (!l) return null;
    if (mk.has(l.market) && (l.side === 'above' || l.side === 'below') && fin(+l.price) && numberOk(String(+l.price), allowed)) return { market: l.market, price: +l.price, side: l.side };
    dropped.push({ s: clip(JSON.stringify(l), 160), why: 'watch level not in the levels map or the data', where: `three${i}.level` }); return null;
  };
  const three = (Array.isArray(out?.three) ? out.three : []).slice(0, 3).map((x, i) => ({ title: g(x?.title, BUDGET.title, `three${i}.title`), text: g(x?.text, BUDGET.three, `three${i}.text`), watch: g(x?.watch, BUDGET.watch, `three${i}.watch`), level: levelOf(x?.level, i) })).filter(x => x.title && x.text).map((x, i) => {
    if (!x.level || aboutMarket(x.level.market, `${x.title} ${x.text}`)) return x;      // the kiwi item of 23 December told readers to watch the euro
    dropped.push({ s: clip(x.watch, 160), why: `the level is for ${x.level.market}, which the item is not about`, where: `three${i}.level` }); return { ...x, level: null, watch: aboutMarket(x.level.market, x.watch) ? '' : x.watch };
  });
  if (three.length) f.three = three;
  if (out?.followUp && pack.previous_question) { const a = g(out.followUp.answer, BUDGET.follow, 'followUp'); if (a) f.followUp = { question: clip(pack.previous_question.question, 220), asked: pack.previous_question.asked, answer: a }; }
  if (pack.last_issue) { const s = (Array.isArray(out?.since) ? out.since : []).slice(0, 3).map((x, i) => ({ said: g(x?.said, BUDGET.said, `since${i}`), happened: g(x?.happened, BUDGET.happened, `since${i}`) })).filter(x => x.said && x.happened); if (s.length) f.since = { said: pack.last_issue.said, items: s }; }
  if (out?.word?.term) { const t = g(out.word.text, BUDGET.word, 'word'); if (t) f.word = { term: clip(out.word.term, 40), text: t }; }
  if (out?.story) {      // with no desk story (the evening) the Editor tells the day's thread from the rest of the pack, no cards
    const t = g(out.story.text, BUDGET.story, 'story');
    const n = pack.story?.stories?.length ?? 0, cards = (Array.isArray(out.story.cards) ? out.story.cards : []).slice(0, n).map((c, i) => ({ title: g(c?.title, BUDGET.title, `story.card${i}.title`), text: g(c?.text, BUDGET.card, `story.card${i}`) }));
    if (t) f.story = { title: g(out.story.title, BUDGET.title, 'story.title') || null, text: t, cards: cards.length === n ? cards : [] };      // the cards only as a full set, matched by order
  }
  const ids = new Set((pack.chapters ?? []).map(c => c.id));
  const ch = (Array.isArray(out?.chapters) ? out.chapters : []).filter(c => ids.has(c?.id)).map(c => ({ id: c.id, title: g(c.title, BUDGET.title, `ch:${c.id}.title`), text: g(c.text, BUDGET.chapter, `ch:${c.id}`) })).filter(c => c.text);
  if (ch.length) f.chapters = Object.fromEntries(ch.map(c => [c.id, { title: c.title || null, text: c.text }]));
  if (out?.chart && (pack.charts ?? []).some(c => c.key === out.chart.key)) { const cap = g(out.chart.caption, BUDGET.caption, 'chart.caption'); f.chart = { key: out.chart.key, title: g(out.chart.title, BUDGET.title, 'chart.title') || null, caption: cap || null }; }
  const so = g(out?.signoff, BUDGET.signoff, 'signoff'); if (so && !numbersIn(so).length) f.signoff = so;
  contextGuard(f, rules, dropped);
  consistencyGuard(f, facts, dropped);
  headlineFallback(f, dropped);
  return { v: EDITOR_VERSION, fields: f, dropped: dropped.slice(0, 40), ok: !!(f.headline && (f.three?.length ?? 0) >= 2) };
}

/** Is this text about that levels market? */
const ABOUT = { NQ: /nasdaq/i, SPX500: /S&P/i, GOLD: /\bgold\b/i, EURUSD: /\beuro\b(?!pe)|EUR/i, GBPUSD: /sterling|\bpound\b|GBP/i, USDJPY: /\byen\b|JPY/i };
export const aboutMarket = (key, text) => (ABOUT[key] ?? new RegExp(String(key).replace(/[^\w]/g, ''), 'i')).test(String(text ?? ''));
/** One refused front line must not cost the reader the whole edit (the evening of 23 December went out unedited): the first of the three, already checked, becomes the headline. */
export function headlineFallback(f, dropped = []) { if (!f.headline && (f.three?.length ?? 0) >= 2) { f.headline = f.three[0].title.replace(/[.]$/, ''); dropped.push({ s: clip(f.headline, 160), why: 'the headline was refused: the first of the three stands in', where: 'headline' }); } }
/** The claims check's high findings taken out part by part. Returns false when a finding cannot be placed (then nothing is published, as before) or too little is left. */
export function dropClaimed(f, high, dropped = []) {
  const norm = t => String(t ?? '').toLowerCase().replace(/[^a-z0-9%.]+/g, ' ').trim(), has = (t, q) => { const a = norm(t), b = norm(q); return b.length >= 12 && (a.includes(b) || a.includes(b.slice(0, 60))); };
  for (const x of high ?? []) {
    let hit = false; const why = `claims check: ${x.problem}`, out = (where, s) => { hit = true; dropped.push({ s: clip(s, 160), why, where }); };
    if (has(f.headline, x.quote)) { out('headline', f.headline); delete f.headline; } if (has(f.dek, x.quote)) { out('dek', f.dek); delete f.dek; } if (has([f.headline, f.dek].join('. '), x.quote)) { out('headline', f.headline); delete f.headline; delete f.dek; }
    if (f.three) f.three = f.three.filter((t, i) => { const bad = has(`${t.title}. ${t.text} ${t.watch ?? ''}`, x.quote); if (bad) out(`three${i}`, t.text); return !bad; });
    if (f.story && has([f.story.title, f.story.text, ...(f.story.cards ?? []).map(c => `${c.title}: ${c.text}`)].join(' '), x.quote)) { out('story', f.story.text); delete f.story; }
    for (const [id, c] of Object.entries(f.chapters ?? {})) if (has(`${c.title ?? ''}. ${c.text}`, x.quote)) { out(`ch:${id}`, c.text); delete f.chapters[id]; }
    if (has(f.followUp?.answer, x.quote)) { out('followUp', f.followUp.answer); delete f.followUp; } if (has(f.word?.text, x.quote)) { out('word', f.word.text); delete f.word; }
    if (f.since) { f.since.items = f.since.items.filter(s => { const bad = has(`${s.said} ${s.happened}`, x.quote); if (bad) out('since', s.happened); return !bad; }); if (!f.since.items.length) delete f.since; }
    if (!hit) return false;
  }
  headlineFallback(f, dropped); return !!(f.headline && (f.three?.length ?? 0) >= 2);
}

/**
 * A NUMBER NEVER TRAVELS ALONE (2026-12-19, the story's rules: js/jarvis/helixStoryCore.js storyContext): a field that raises a ruled topic (funding, credit,
 * positioning, currencies) without its context is dropped whole; the headline and dek are judged together, so a headline that loses its context drops the
 * edit (ok needs a headline) and the edition keeps the programme's own words. Mutates f; pushes to dropped.
 */
export function contextGuard(f, rules, dropped) {
  if (!rules?.length) return;
  const miss = t => missingContext(t, rules), why = m => `missing context: ${m.map(x => `${x.topic} needs ${x.missing.join(', ')}`).join('; ')}`;
  const note = (where, t, m) => dropped.push({ s: clip(t, 160), why: why(m), where });
  { const t = [f.headline, f.dek].filter(Boolean).join('. '), m = miss(t); if (m.length) { note('headline', t, m); delete f.dek; if (f.headline && miss(f.headline).length) delete f.headline; } }
  if (f.three) f.three = f.three.filter((x, i) => { const t = [x.title, x.text, x.watch].filter(Boolean).join('. '), m = miss(t); if (m.length) note(`three${i}`, t, m); return !m.length; });
  if (f.story) { const t = [f.story.title, f.story.text, ...(f.story.cards ?? []).map(c => `${c.title}. ${c.text}`)].filter(Boolean).join(' '), m = miss(t); if (m.length) { note('story', t, m); delete f.story; } }
  if (f.chapters) for (const [id, c] of Object.entries(f.chapters)) { const t = `${c.title ?? ''}. ${c.text}`, m = miss(t); if (m.length) { note(`ch:${id}`, t, m); delete f.chapters[id]; } }
  for (const k of ['followUp', 'word', 'chart']) { const t = f[k]?.answer ?? f[k]?.text ?? f[k]?.caption ?? '', m = t ? miss(t) : []; if (m.length) { note(k, t, m); delete f[k]; } }
  if (f.since) { f.since.items = f.since.items.filter(x => { const t = `${x.said} ${x.happened}`, m = miss(t); if (m.length) note('since', t, m); return !m.length; }); if (!f.since.items.length) delete f.since; }
}

/**
 * QUOTE THE CORE (2026-12-22, js/jarvis/helixConsistency.js): a field that contradicts the day's core facts (a risk word that is not the core's, credit without
 * the core sentence, a range or rate figure that is not the core's, conviction words on a market not graded validated rule, a move said to happen ON or AFTER
 * an event) is dropped whole, like a field that loses its context: the page then prints the programme's own words for it. Mutates f; pushes to dropped.
 */
export function consistencyGuard(f, facts, dropped) {
  if (!facts) return;
  const bad = t => contradictions([['field', t]], facts), note = (where, t, xs) => dropped.push({ s: clip(t, 160), why: `contradicts the core: ${xs.slice(0, 2).map(x => issueLine({ ...x, where })).join(' | ').slice(0, 300)}`, where });
  { const t = [f.headline, f.dek].filter(Boolean).join('. '), xs = t ? bad(t) : []; if (xs.length) { note('headline', t, xs); delete f.dek; if (f.headline && bad(f.headline).length) delete f.headline; } }
  if (f.three) f.three = f.three.filter((x, i) => { const t = [x.title, x.text, x.watch].filter(Boolean).join('. '), xs = bad(t); if (xs.length) note(`three${i}`, t, xs); return !xs.length; });
  if (f.story) { const t = [f.story.title, f.story.text, ...(f.story.cards ?? []).map(c => `${c.title}. ${c.text}`)].filter(Boolean).join(' '), xs = bad(t); if (xs.length) { note('story', t, xs); delete f.story; } }
  if (f.chapters) for (const [id, c] of Object.entries(f.chapters)) { const t = `${c.title ?? ''}. ${c.text}`, xs = bad(t); if (xs.length) { note(`ch:${id}`, t, xs); delete f.chapters[id]; } }
  for (const k of ['followUp', 'word', 'chart']) { const t = f[k]?.answer ?? f[k]?.text ?? f[k]?.caption ?? '', xs = t ? bad(t) : []; if (xs.length) { note(k, t, xs); delete f[k]; } }
  if (f.since) { f.since.items = f.since.items.filter(x => { const t = `${x.said} ${x.happened}`, xs = bad(t); if (xs.length) note('since', t, xs); return !xs.length; }); if (!f.since.items.length) delete f.since; }
}

/** Quick reading stats for the compare view: words, average sentence length. */
export function readingStats(fields) {
  const txt = [fields?.dek, ...(fields?.three ?? []).map(x => x.text), fields?.story?.text, ...Object.values(fields?.chapters ?? {}).map(c => c.text)].filter(Boolean).join(' ');
  const ss = sentences(txt), where = {}; for (const [k, t] of [['dek', fields?.dek], ['three', (fields?.three ?? []).map(x => x.text).join(' ')], ['story', fields?.story?.text], ['chapters', Object.values(fields?.chapters ?? {}).map(c => c.text).join(' ')]]) for (const x of new Set(numbersIn(t).filter(v => v.includes('.')))) (where[x] ??= []).push(k);
  return { words: words(txt), sentences: ss.length, avgSentence: ss.length ? Math.round(words(txt) / ss.length * 10) / 10 : null, repeated: Object.entries(where).filter(([, w]) => w.length >= 3).map(([n]) => n) };
}

/**
 * THE FREE PRINT CLEAN-UP (no model): the spoken quirks of the programme's script made readable. Used for every edition's texts whatever the Editor does.
 */
export function printClean(t) {
  let s = String(t ?? '');
  const R = [[/\bW T I\b/g, 'WTI'], [/\bS and P\b/g, 'S&P'], [/\bS and P 500\b/g, 'S&P 500'], [/\bN Z D\b/g, 'NZD'], [/\bU S D\b/g, 'USD'], [/\bB o J\b/gi, 'BoJ'], [/\bE C B\b/g, 'ECB'], [/\bB o E\b/gi, 'BoE'], [/\bR B N Z\b/g, 'RBNZ'], [/\bR B A\b/g, 'RBA'],
    [/\bC P I\b/g, 'CPI'], [/\bP P I\b/g, 'PPI'], [/\bG D P\b/g, 'GDP'], [/\bF O M C\b/g, 'FOMC'], [/\bV I X\b/g, 'VIX'], [/\bC O T\b/g, 'COT'], [/\bU S\b/g, 'US'], [/\bU K\b/g, 'UK'],
    [/\bEuro Dollar\b/g, 'euro-dollar'], [/\bDollar Loonie\b/g, 'dollar-Canada'], [/\bKiwi Dollar\b/g, 'kiwi-dollar'], [/\bEuro Pound\b/g, 'euro-sterling'], [/\bDollar Yen\b/g, 'dollar-yen'],
    [/\b(\d+(?:\.\d+)?) percent\b/g, '$1%'], [/\b(\d+(?:\.\d+)?) basis points\b/g, '$1bp'], [/\bten o'clock New York time\b/g, '10:00 New York']];
  for (const [a, b] of R) s = s.replace(a, b);
  // the spoken lead-ins that announce a chapter ("Starting with the markets.", "The bigger picture.", "What drove it, from the news wire.")
  s = s.replace(/^(Starting with [^.]{0,40}\.|The bigger picture\.|Volatility\.|Rates\.|Positioning, and where the options sit\.|Market tone[:.])\s*/i, '');
  s = s.replace(/^What drove it, from the news wire\.\s*/i, '').replace(/^Headlines in the window\.\s*/i, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
