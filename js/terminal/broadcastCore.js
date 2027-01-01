// js/terminal/broadcastCore.js: the pure half of Jarvis's MORNING BROADCAST, the morning review played as a TV-news package over the hologram views: a cold open, THE LEAD (the top three
// things that matter this morning, each on a full-screen card with its number), then numbered segments (Markets, The Chain, Rates, Currencies, Volatility, Positioning, The Day Ahead) and a sign-off.
// This file writes the words (templates over numbers, no model call), picks the lead, plans which scene plays in each segment (the first view that exists; a segment with nothing is skipped),
// numbers the segments, estimates durations, and formats the ticker crawl and the subtitles. The DOM overlay and the director are in jarvisModBroadcast.js.
// Voice: a sharp, slightly robotic news anchor. Short declarative sentences, the number first, rounded ("2.4 times its usual move"). Every segue carries a number from the data; the lead's opener
// rotates by date (deterministic, so a recording is reproducible); no sentence is said twice in one programme; the description-only line is said ONCE, in the sign-off (the corner bug carries it on
// screen). DESCRIPTION ONLY: nothing here is a forecast, a signal or a trade.
import { spokenName, marketName, capStarts } from './jarvisNames.js';
import { readSeconds } from './showCore.js';
import { holidayTag, londonParts } from './dayAheadCore.js';
import { overWords } from '../jarvis/chainMap.js';
import { tuneHeadline } from './broadcastHeadline.js';
import { inTheme } from './colourWords.js';
import { planWeek, marketsClosed, lastPricedLabel, closedDay, weekendWords, explainSay } from './weekProgrammeCore.js';
import { voice, moversSay } from './speech/phrasing.js';
import { isDisputed, dropSentences } from './helixFactCheckCore.js';
import { applyConfidence } from './helixConfidence.js';
import { storyHead, storyLead, storyLines } from '../jarvis/helixStoryCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ── dates and spoken numbers ──
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth',
  'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** A small whole number in words (up to twelve), else digits. */
export const numWord = n => (Number.isInteger(n) && n >= 0 && n < NUMW.length ? NUMW[n] : String(n));
/** A count that heads "of": "none" for zero ("none of the 51"), never "no of" (Helix evening 27 Nov 2026). */
export const countWord = n => (n === 0 ? 'none' : numWord(n));
const parts = d => { const o = {}; for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d)) o[p.type] = p.value; return o; };
/** The date three ways (London time): card "FRIDAY 20 NOVEMBER", spoken "Friday the twentieth of November", short "FRI 20 NOV", plus the London hour. */
export function dateWords(now = new Date()) {
  const d = now instanceof Date && !Number.isNaN(+now) ? now : new Date(), p = parts(d), day = +p.day;
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).split('-').map(Number);
  const doy = Math.round((Date.UTC(ymd[0], ymd[1] - 1, ymd[2]) - Date.UTC(ymd[0], 0, 1)) / 86_400_000) + 1;
  return { card: `${p.weekday} ${day} ${p.month}`.toUpperCase(), spoken: `${p.weekday} the ${ORD[day] ?? day} of ${p.month}`, short: `${p.weekday.slice(0, 3)} ${day} ${p.month.slice(0, 3)}`.toUpperCase(), hour: +p.hour % 24, hm: `${p.hour}:${p.minute}`, weekday: p.weekday, doy };
}
/** 'morning' before noon, 'afternoon' before six, else 'evening' (London hour): the programme's title and the cards follow the clock. */
export const partOfDay = h => (h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening');
const greeting = h => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
/** A percent move for the voice: "2.1 percent", "0.42 percent", "12 percent". */
export const pctWords = v => { const a = Math.abs(v); return `${a >= 10 ? Math.round(a) : a >= 1 ? a.toFixed(1) : String(+a.toFixed(2))} percent`; };
/** A multiple of the usual move for the voice: "twice", "1.8 times", "about", "half". Rounded to one decimal; ten and over to whole numbers. */
export function timesWords(r) {
  const a = Math.abs(r), t = a >= 10 ? String(Math.round(a)) : a.toFixed(1);
  if (t === '1.0') return 'about'; if (t === '2.0') return 'twice'; if (t === '3.0') return 'three times'; if (t === '0.5') return 'half';
  return `${t} times`;
}
/** A multiple on screen: "1.8×", "12×". */
export const timesFig = r => `${Math.abs(r) >= 10 ? Math.round(Math.abs(r)) : Math.abs(r).toFixed(1)}×`;
/** A percent move on screen, signed: "+0.42%", "−2.1%". */
export function pctFig(v) { if (!fin(v)) return '–'; const a = Math.abs(v), s = a >= 10 ? Math.round(a) : a >= 1 ? a.toFixed(1) : a.toFixed(2); return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}%`; }

/** Text made speakable and quiet: arrows to "to", dashes to commas, no symbols the voice would trip on. */
export const clean = t => String(t ?? '').replace(/\s*[→⇒]\s*/g, ' to ').replace(/\s*[—–]\s*/g, ', ').replace(/\s*&\s*/g, ' and ').replace(/(\d)\s*%/g, '$1 percent')
  .replace(/\bm\/m\b/gi, 'month on month').replace(/\by\/y\b/gi, 'year on year').replace(/\bq\/q\b/gi, 'quarter on quarter').replace(/\s+/g, ' ').trim();
/**
 * Whole sentences up to about maxWords (always at least one). For the QUICK broadcast: a leading sentence that only names the picture ("Rate paths: what futures price...", a colon and
 * no number) is dropped when more follows, and if the cut kept no number at all, the first sentence that has one is added, so the short line still carries its fact.
 */
export function trimWords(text, maxWords) {
  const s = String(text ?? '').trim(); if (!maxWords || !s) return s;
  let sents = s.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/);
  const words = x => x.split(/\s+/).filter(Boolean).length, hasNum = x => /\d/.test(x);
  while (sents.length > 1 && /:/.test(sents[0]) && !hasNum(sents[0]) && sents.slice(1).some(hasNum)) sents = sents.slice(1);
  const out = []; let n = 0;
  for (const x of sents) { const w = words(x); if (out.length && n + w > maxWords) break; out.push(x); n += w; }
  if (!out.some(hasNum)) { const k = sents.find(x => hasNum(x) && !out.includes(x)); if (k) out.push(k); }
  return out.join(' ');
}

const CCY_WORD = { USD: 'US', EUR: 'Euro area', GBP: 'UK', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Swiss', CNY: 'China', CNH: 'China' };
const BIG = /\b(cpi|inflation|payroll|nfp|non-?farm|employment|jobs|unemployment|fomc|rate decision|interest rate|monetary policy|press conference|gdp|retail sales|ecb|boe|boj|fed\b|powell|lagarde|bailey)/i;
/** One calendar event normalised: { time 'HH:MM', ccy, event, where 'US', big } or null. Accepts the morning digest's { time, ccy, event } or a plain string. */
export function normEvent(e) {
  if (!e) return null;
  if (typeof e === 'string') { const m = e.match(/^\s*(\d{1,2}:\d{2})\s+(.*)$/); const ev = clean(m ? m[2] : e); return ev ? { time: m ? m[1].padStart(5, '0') : '', ccy: '', event: ev, where: '', big: BIG.test(ev) } : null; }
  const ev = clean(e.event ?? e.title ?? e.name ?? ''); if (!ev) return null;
  const ccy = String(e.ccy ?? '').toUpperCase(), time = String(e.time ?? '').match(/^\d{1,2}:\d{2}$/) ? String(e.time).padStart(5, '0') : '';
  return { time, ccy, event: ev, where: CCY_WORD[ccy] ?? ccy, big: BIG.test(ev) };
}
const evName = e => (e.where && !e.event.toLowerCase().startsWith(e.where.toLowerCase()) ? `${e.where} ${e.event}` : e.event);

// ── the move so far against the usual move BY THIS HOUR (Helix review wave 1.1) ──
/**
 * The share of a day's variance done between the vol forecaster's anchor (00:00 UTC, where the day's `oc` starts) and now, from the hourly range profile (dayAheadCore.hourProfile:
 * mean = % of the day's range traded in each London hour). Range in an hour goes with its sigma, so variance per hour goes with mean^2. 0..1, or null without a profile.
 * A full-day ratio divided by sqrt(share) is the move against the usual move by this hour (first-hour-fraction, Evidence Book: by 08:00 UK an FX pair has done about a fifth of its day).
 */
export function todShare(prof, nowMs, anchorMs = null) {
  const m = prof?.mean; if (!m || m.length !== 24) return null;
  const a = anchorMs ?? Math.floor(nowMs / 864e5) * 864e5, tot = Array.from(m).reduce((s, v) => s + (Number.isFinite(v) ? v * v : 0), 0); if (!(tot > 0) || !(nowMs > a)) return null;
  let done = 0; for (let t = a; t < nowMs; t += 15 * 60e3) { const h = Math.floor(londonParts(t).mins / 60), v = m[h]; if (Number.isFinite(v)) done += v * v * Math.min(15 * 60e3, nowMs - t) / 3600e3; }
  return Math.max(0, Math.min(1, done / tot));
}
/** The full-day ratio scaled to the hour: ratio / sqrt(share). null when the share is missing or the day is nearly done (>= 0.85: the full-day yardstick is already right). */
export const ratioByHour = (ratio, share) => (fin(ratio) && fin(share) && share > 0.02 && share < 0.85 ? ratio / Math.sqrt(share) : null);

// ── THE LEAD ──
/**
 * The top things that matter this morning, best first. inp = { movers: candle rows biggest first, board: boardSummary, chain: st.sum, events: [{time, ccy, event}] }.
 * Each item: { kind 'mover'|'chain'|'event'|'quiet', score, figure (the big number), figLabel, headline, sub, tone 'up'|'dn'|'gold'|'tx', text (spoken), key? }.
 * At most two movers, one chain item and one event, so the lead is never three versions of the same story.
 */
/** The markets the owner trades (25 Nov 2026: "Nasdaq, gold, FX majors really, unless anything insane has happened on an asset"): only these lead, unless another moves INSANE x its usual. */
export const LEAD_CORE = new Set(['NQ', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD']), LEAD_INSANE = 4;
/** The day's most important event (the evening's lead): a rate decision over everything, then the currency's weight, then the later time. null for an empty list. */
const DECISION_RE = /federal funds|fomc|rate decision|interest rate|cash rate|policy rate|bank rate|overnight rate|refinancing|deposit facility/i, FOLLOWER_RE = /statement|press conference|minutes|projections|summary|votes|speaks?/i;
const DAY_WEIGHT = { USD: 4, EUR: 3, GBP: 3, JPY: 3 };
export function dayTop(ev) {
  const sc = e => (DECISION_RE.test(e.event) && !FOLLOWER_RE.test(e.event) ? 10 : 0) + (DAY_WEIGHT[e.ccy] ?? (/(fed|fomc|federal)/i.test(e.event) ? 4 : 1)) + (e.big ? 1 : 0);
  return [...(ev ?? [])].sort((a, b) => sc(b) - sc(a) || String(b.time).localeCompare(String(a.time)))[0] ?? null;
}
export function pickLead(inp = {}, n = 3) {
  const cand = [], mv = (inp.movers ?? []).filter(m => m && fin(m.ratio) && fin(m.oc) && m.tone !== 'quiet'), ch = inp.chain, ev = (inp.events ?? []).map(normEvent).filter(Boolean);
  let nm = 0;
  const told = new Set(inp.headKeys ?? []), v = voice(dayKey(inp), 'lead'), tense = inp.pod === 'evening' ? 'past' : 'perfect';          // markets THE HEADLINE already named: the lead does not repeat them
  for (const m of mv) {
    const a = Math.abs(m.ratio); if (a < 1.2 || told.has(m.key)) continue;
    // an obscure cross or a soft commodity leads only on an extraordinary day
    if (!inp.leadAll && !LEAD_CORE.has(m.key) && a < LEAD_INSANE) continue;
    const up = m.ratio > 0, tw = timesWords(m.ratio), k = nm++;
    // two phrasings, so two movers in one lead never share a sentence; beside the full-day ratio, the same move against the usual move by this hour (when the day is young)
    const rh = ratioByHour(m.ratio, inp.todShare), byHour = rh != null && Math.abs(rh) >= Math.abs(m.ratio) * 1.15 ? ` By this hour of the day, that is ${timesWords(rh) === 'about' ? 'about the usual' : `${timesWords(rh)} the usual`} so far.` : '';
    // HELIX MEMORY: at most one day-on-day line (helixDeltas.js, against the last stored day), said with the market it is about
    const dd = inp.dayDelta && inp.dayDelta.key === m.key && inp.dayDelta.text ? ` ${inp.dayDelta.text}` : '';
    // owner, 28 Nov 2026: a person's words, not a table's: the verb follows the size, the exact multiple is said once in the lead, the next mover's size in words
    const say = (k === 0 ? `${spokenName(m.key)} ${v.move(up ? 'up' : 'down', m.ratio, pctWords(m.oc), { tense })}, ${v.size(m.ratio, 'day', tw === 'about' ? 'about its usual move' : `${tw} its usual move`)}.${byHour}`
      : `${spokenName(m.key)} ${v.move(up ? 'up' : 'down', m.ratio, pctWords(m.oc), { tense })}: ${v.size(m.ratio, 'day', tw === 'about' ? 'a normal-sized day' : `${tw} a normal day's travel`)}.${byHour}`) + dd;
    // the claim the evening scorer checks (helixScoreCore.js mover_big): a description of the day so far, checked against the close; never a forecast
    cand.push({ kind: 'mover', key: m.key, claim: { kind: 'mover_big', key: m.key, ratio: m.ratio, oc: m.oc, hl: m.hl, range: m.range }, delta: !!dd, score: Math.min(a, 6), figure: timesFig(m.ratio), figLabel: 'its usual move', headline: `${marketName(m.key)} ${up ? 'up' : 'down'} ${pctFig(m.oc).replace(/^[+−]/, '')}`, sub: `${up ? '▲ Up' : '▼ Down'} ${pctFig(m.oc).replace(/^[+−]/, '')} so far today, against its own usual move`, tone: up ? 'up' : 'dn', say });
  }
  // the textbook-links count no longer competes for the lead (owner, 24 Nov 2026: it led both programmes, and the desk's tests give those macro links little weight); it stays a
  // one-line segment. inp.chainLead = true brings it back.
  if (inp.chainLead && ch && fin(ch.broken) && ch.broken > 0) {
    const judged = fin(ch.judged) && ch.judged >= ch.broken ? ch.judged : ch.broken + (fin(ch.holding) ? ch.holding : 0), names = (ch.brokenShort ?? []).map(clean).filter(Boolean);
    cand.push({ kind: 'chain', score: Math.min(4, 1.6 + 0.5 * ch.broken), figure: `${ch.broken} of ${judged}`, figLabel: 'textbook links broken', headline: ch.broken === 1 ? 'A textbook link has broken' : 'Textbook links are breaking', sub: names.slice(0, 2).join('  ·  ') || 'in the macro chain', tone: 'gold',
      say: `in the chain, ${numWord(ch.broken)} of ${numWord(judged)} textbook links ${ch.broken === 1 ? 'is' : 'are'} broken${names.length ? `, ${ch.broken === 1 ? '' : 'led by '}${names[0]}` : ''}.` });
  }
  // a speech never leads over a data release, and is never called a release (7 Dec 2026: "ECB President-Designate…" was "the one big release")
  const speech = e => /\bspeaks?\b|\bspeech|testif|\bremarks\b|\bhearing\b/i.test(e.event);
  const big = ev.filter(e => e.big), word0 = e => (e && speech(e) ? 'event' : 'release');
  // THE EVENING looks back, so its event is the day's most important one, not the first on the clock (9 Dec 2026: the evening brief led on the 01:00 RBNZ statement on a
  // Fed day and never read the Fed): a rate decision first, the bigger currency next (DAY_WEIGHT), the latest on a tie; statements and press conferences follow their decision
  const first = inp.evening ? dayTop(ev.filter(e => !speech(e))) ?? dayTop(ev) : big.find(e => !speech(e)) ?? ev.find(e => !speech(e)) ?? big[0] ?? ev[0], word = word0(first);
  if (first) {
    const say = inp.evening
      ? `${first.time ? `at ${first.time} UK time, ` : 'today, '}${evName(first)}${ev.length > 1 ? `, the biggest of ${numWord(ev.length)} high-impact ${word}s today.` : `, the one big ${word} today.`}`
      : `${first.time ? `at ${first.time} UK time, ` : 'today, '}${evName(first)}. ${ev.length > 1 ? `It heads a list of ${numWord(ev.length)}.` : `The one big ${word} today.`}`;
    cand.push({ kind: 'event', score: big.length ? 1.9 : 1.25, figure: first.time || `${ev.length}`, figLabel: first.time ? 'UK time' : 'releases today', headline: evName(first), sub: `${ev.length === 1 ? 'The one' : `One of ${ev.length}`} high-impact ${word}${ev.length === 1 ? '' : 's'} today`, tone: 'tx', say });
  }
  cand.sort((a, b) => b.score - a.score);
  const out = [], cnt = { mover: 0, chain: 0, event: 0 }, lim = { mover: 2, chain: 1, event: 1 };
  for (const c of cand) { if (out.length >= n) break; if (cnt[c.kind] >= lim[c.kind]) continue; cnt[c.kind]++; out.push(c); }
  for (const c of cand) { if (out.length >= n) break; if (!out.includes(c)) out.push(c); }       // a thin morning may lean on a third mover
  const bd = inp.board;
  // a holiday or half day is said with the quiet start, so a thin board is read as the calendar (Helix review wave 1.10)
  let hol = ''; try { const h = holidayTag(+(inp.now ?? Date.now())); const c = h?.today.find(x => x.market === 'US stock market'); if (c) hol = ` Today is ${c.name.replace(/^Day after/, 'the day after')}, ${/early/.test(c.kind) ? 'a US half day' : 'a US holiday'}, so a thin board is the calendar, not a calm market.`; } catch (e) { hol = ''; }
  if (!out.length && bd && bd.n && inp.pod === 'evening') out.push(eveningDay(inp, bd, hol));
  if (!out.length && bd && bd.n) out.push({ kind: 'quiet', score: 0, figure: `${bd.quiet} of ${bd.n}`, figLabel: 'markets barely moving', headline: 'A quiet start', sub: hol ? 'A US holiday session' : 'No market is far outside its usual move', tone: 'tx', claim: { kind: 'quiet_start', quiet: bd.quiet, n: bd.n, todShare: inp.todShare }, say: `a quiet start. ${cap1(numWord(bd.quiet))} of the ${bd.n} markets are barely moving against their usual size.${fin(inp.todShare) && inp.todShare < 0.5 ? ` By this hour a usual day has done only about ${Math.round(inp.todShare * 100)} percent of its moving, so part of the quiet is the clock.` : ''}${hol}` });
  for (const x of out) x.text = cap1(x.say);
  return out;
}
/**
 * The EVENING lead when no market the owner trades leads: the day described, never "a quiet start". Busy (three or more markets at 1.5 times their usual move, or half the
 * board past its typical range) or quiet. "Little changed" (the close against the open) never contradicts "ran past its range" (high to low): both can be true of one market.
 */
function eveningDay(inp, bd, hol) {
  const rows = (inp.rows ?? inp.movers ?? []).filter(r => r && fin(r.ratio)), n = bd.n;
  const big = rows.filter(r => Math.abs(r.ratio) >= 1.5).length, sized = rows.filter(r => fin(r.range) && r.range > 0 && fin(r.hl)), over = sized.filter(r => r.hl > r.range).length;
  const halfDay = /half day/.test(hol), holTxt = hol.replace(' Today is ', ' Today was ').replace(/, so a thin board is the calendar, not a calm market\.$/, '');
  if (big >= 3 || (sized.length >= 4 && over / sized.length >= 0.5)) {
    const t = ['a busy day beyond the headline.'];
    if (big) t.push(`${cap1(numWord(big))} of the ${n} markets moved at least one and a half times their usual size${over ? `, and ${numWord(over)} of ${sized.length} travelled further than their typical range` : ''}.`);
    else t.push(`${cap1(countWord(over))} of ${sized.length} markets travelled further than their typical range.`);
    if (hol) t.push(`${holTxt.trim()}${halfDay ? ', and the board still moved' : ''}.`);
    return { kind: 'quiet', score: 0, figure: big ? `${big} of ${n}` : `${over} of ${sized.length}`, figLabel: big ? 'markets past 1.5× usual' : 'markets past their typical range', headline: 'A busy day', sub: hol ? 'On a US holiday session' : 'Big moves beyond the headline', tone: 'tx', say: t.join(' ') };
  }
  return { kind: 'quiet', score: 0, figure: `${bd.quiet} of ${n}`, figLabel: 'markets little changed', headline: 'A quiet day', sub: hol ? 'A US holiday session' : 'No market far outside its usual move', tone: 'tx',
    say: `a quiet day. ${cap1(countWord(bd.quiet))} of the ${n} markets finished little changed against their usual size.${hol ? hol.replace(' Today is ', ' Today was ').replace('so a thin board is the calendar', 'so the thin board was the calendar') : ''}` };
}
/** The lead's openers, rotated by the day of the year (form = doy % 3): the same date always gets the same words. */
export const LEAD_OPENERS = [
  (n, when) => (n === 1 ? `One story leads ${when}.` : `${cap1(numWord(n))} stories lead ${when}.`),
  (n, when) => `Here is what matters ${when}.`,
  (n, when) => (n === 1 ? `One thing to know ${when}.` : `${cap1(numWord(n))} things to know ${when}.`),
];
/** The lead's spoken lines: "<opener> First, gold is up..." then "Second, ..." and "And third, ...". The only "First" in the programme (the segues never count). */
export function leadLines(lead, when = 'this morning', form = 0) {
  const n = lead.length, open = LEAD_OPENERS[((form % 3) + 3) % 3](n, when);
  return lead.map((x, i) => {
    const intro = i === 0 ? `${open} ` : '';
    if (n === 1) return intro + cap1(x.say);
    const ord = i === n - 1 ? (n === 2 ? 'And second' : n === 3 ? 'And third' : 'And finally') : ['First', 'Second', 'Third'][i];
    return `${intro}${ord}, ${x.say}`;
  });
}

// ── built-in scenes (the HUD's own views: candles, skyline, globe) ──
/** Markets the RANGES scene names, in order of preference (the first four present with a forecast median day range). */
export const RANGE_KEYS = ['NQ', 'SPX500', 'GOLD', 'EURUSD', 'USDJPY', 'GBPUSD', 'BRENT', 'WTI', 'BTCUSD', 'DE30'];
/**
 * THE BOARD'S RANGES FROM THE CORE (owner 2026-12-22, one true analysis). rows = the board rows; core = rangeFacts(/api/core/vol-forecast) from
 * js/jarvis/helixConsistency.js: { date, rows: { KEY: { p50, p75 } } }. Each row's range and range75 become the core's hl_p50 and hl_p75; a market the core holds no
 * ladder figure for loses its range (it is then left out of the ranges scenes: never filled from another forecast). No core answer: the rows as they came.
 */
export function withCoreRanges(rows, core) {
  if (!core?.rows || !Object.keys(core.rows).length) return rows ?? [];
  return (rows ?? []).map(r => { const c = core.rows[r?.key]; return c ? { ...r, range: c.p50, range75: c.p75 ?? null, rangeSrc: 'hl_p50' } : { ...r, range: null, range75: null, rangeSrc: null }; });
}
/**
 * RANGE USED FROM THE CORE (2026-12-23). core = /api/core/range-used (js/core/rangeUsed.js, the site's one definition: today's high minus low since 00:00 London over the
 * forecast's median day for that same date). Each row's high-to-low and the median it is divided by become the core's pair, so the morning's "has already used", the
 * evening's "morning range vs the day" and the day's count all say what the terminal's cards say. A market the core withholds loses its high-to-low (it is then not
 * counted). No core answer: no market has one, and the scenes that need it are left out.
 */
export function withCoreUsed(rows, core) {
  const M = core?.ok !== false ? core?.data?.markets ?? null : null;
  return (rows ?? []).map(r => { const c = M?.[r?.key]; return c && fin(c.used) && fin(c.rangePct) && fin(c.medianPct) ? { ...r, hl: c.rangePct, range: c.medianPct, usedCore: c.used } : { ...r, hl: null }; });
}
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fcDay = iso => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${+m[2]} ${MONTH[+m[1] - 1]}` : ''; };
export const BUILTIN = {
  // the vol model's typical high-to-low range for today (its median day), per headline market, and how much of it the day has already used. Sizes, never direction.
  ranges(inp) {
    // the figure is the forecast median day range (hl_p50) and nothing else: a row still on the older band (rangeSrc 'hl_median') is not named
    const rows = (inp.rows ?? []).filter(r => r && fin(r.range) && r.range > 0 && r.rangeSrc !== 'hl_median'), pick = RANGE_KEYS.map(k => rows.find(r => r.key === k)).filter(Boolean).slice(0, 4);
    if (pick.length < 2) return null;
    const when = fcDay(inp.rangeDate);
    const t = [`The forecast median day range${when ? `, from the vol forecast for ${when}` : ''}, high to low: ${list(pick.map(r => `${spokenName(r.key)} about ${pctWords(r.range)}`))}.`];
    const used = pick.filter(r => fin(r.hl) && r.hl > 0).map(r => ({ r, u: r.hl / r.range })).sort((a, b) => b.u - a.u)[0];
    const claims = used && used.u >= 0.25 ? [{ kind: 'range_used', key: used.r.key, used: used.u, hl: used.r.hl, range: used.r.range, cue: 'has already used' }] : [];
    if (used && used.u >= 0.25) t.push(`${cap1(spokenName(used.r.key))} has already used ${used.u >= 1 ? 'all' : `${Math.round(used.u * 100)} percent`} of its${used.u >= 1 ? ' forecast median range, and more' : ''}.`.replace(/of its\.$/, 'of it.'));
    // it is the MEDIAN day, so half of all days run bigger (Helix review 0.3); "one day in four" belongs to the 75th percentile figure (hl_p75), said with it
    const p75 = pick.find(r => fin(r.range75) && r.range75 > r.range);
    if (p75) t.push(`Half of all days run bigger than the median; one day in four runs past ${pctWords(p75.range75)} on ${spokenName(p75.key)}. Those are sizes, not direction.`);
    else t.push('Half of all days run bigger than the median. Those are sizes, not direction.');
    return { title: "Today's ranges", view: 'vol', cam: null, text: t.join(' '), claims, figure: { value: `${pick[0].range >= 1 ? pick[0].range.toFixed(1) : String(+pick[0].range.toFixed(2))}%`, label: `${marketName(pick[0].key, { short: true })} forecast median day range` } };
  },
  // EVENING: how much of its typical high-to-low range each headline market actually used today (the morning's ranges scene, told looking back). Sizes, never direction.
  rangeused(inp) {
    const rows = (inp.rows ?? []).filter(r => r && fin(r.range) && r.range > 0 && r.rangeSrc !== 'hl_median' && fin(r.hl) && r.hl > 0), pick = RANGE_KEYS.map(k => rows.find(r => r.key === k)).filter(Boolean).slice(0, 6);
    if (pick.length < 2) return null;
    const u = pick.map(r => ({ r, u: r.hl / r.range })).sort((a, b) => b.u - a.u), top = u.slice(0, 2), over = rows.filter(r => r.hl > r.range).length;
    // the morning's number checked against the day (owner, 24 Nov 2026): what the vol model's typical range said this morning, and what the market travelled
    const pc = v => pctWords(v);
    const t = [`This morning's forecast median day ranges, against the day.`, ...top.map(x => `${cap1(spokenName(x.r.key))}: ${pc(x.r.range)} forecast, ${pc(x.r.hl)} travelled.`)];
    const v = voice(dayKey(inp), 'rangeused');
    t.push(over ? `${cap1(numWord(over))} of ${rows.length} markets ${v.range(true, over !== 1)}.` : `None of the ${rows.length} markets went past its typical range.`);
    // the base rate (Helix 27 Nov 2026): the typical range is the median day, so on an ordinary day about half the board runs past it
    const share = over / rows.length;
    t.push(`The forecast figure is the median day, so on an ordinary day about half of them would${share >= 0.65 ? '; today was a wide one' : share <= 0.35 ? '; today was a narrow one' : ''}.`);
    return { title: 'Morning range vs the day', view: 'vol', cam: null, text: t.join(' '), figure: { value: `${Math.round(top[0].u * 100)}%`, label: `${marketName(top[0].r.key, { short: true })} of the morning's range` } };
  },
  // the board's counts are in the Markets segue; the body names the movers, skipping any the lead has already covered (inp.leadKeys)
  candles(inp) {
    const bd = inp.board, mv = (inp.movers ?? []).filter(m => m && fin(m.ratio) && fin(m.oc)); if (!bd || !bd.n) return null;
    // owner, 28 Nov 2026 ("x ran, y ran, z ran"): the movers said as speech, a family moving together in one sentence, the exact multiple once
    const said = new Set(inp.leadKeys ?? []), fresh = mv.filter(m => !said.has(m.key)), v = voice(dayKey(inp), 'candles'), tense = inp.pod === 'evening' ? 'past' : 'perfect';
    const item = (m, exact = null) => ({ key: m.key, name: spokenName(m.key), dir: m.ratio, p: pctWords(m.oc), x: m.ratio, exact });
    const top = mv[0], t = [];
    if (top && !said.has(top.key)) {
      t.push(...moversSay([item(top, timesWords(top.ratio) === 'about' ? 'about its usual size' : `${timesWords(top.ratio)} its usual size`), ...fresh.filter(m => m !== top).slice(0, 2).map(m => item(m))], v, { tense, first: 'The biggest move on the board: ', sizes: false }));
    } else if (fresh.length) t.push(`Beyond the lead, ${v.join(fresh.slice(0, 3).map(m => `${spokenName(m.key)} ${v.move(m.ratio > 0 ? 'up' : 'down', m.ratio, pctWords(m.oc), { tense })}`))}.`);
    else t.push(`Every candle is scaled to its own market's usual day.`);
    const dd = inp.dayDelta; if (dd?.text && !inp.guide && inp.leadKeys && !inp.leadKeys.includes(dd.key)) t.push(dd.text);      // HELIX MEMORY: the day-on-day line, once, when the lead did not say it
    return { title: 'Today as candles', view: 'candles', cam: { fly: true }, text: t.join(' '), figure: top ? { value: timesFig(top.ratio), label: `${marketName(top.key, { short: true })} vs usual` } : { value: `${bd.up} / ${bd.dn}`, label: 'up / down' } };
  },
  // THE SCORECARD (owner 2026-12-07, after Gartman's letter, which kept score in public): how many of the last briefing's checkable descriptions still held at the close
  // (the evening scorer, helixScoreCore.js), and the rolling rate. inp.scorecard = the rolling summary (helix/scores/_summary.json). Calibration of descriptions, never a P&L.
  record(inp) {
    const sc = inp.scorecard, days = sc?.days ?? {}, today = dayKey(inp), last = Object.keys(days).filter(d => d < today).sort().pop();
    if (!last) return null;
    const c = Object.values(days[last] ?? {}).filter(Array.isArray).reduce((a, x) => [a[0] + (x[0] ?? 0), a[1] + (x[1] ?? 0)], [0, 0]), all = sc.all ?? {};
    if (!(c[1] > 0)) return null;
    const wd = new Date(`${last}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), gap = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${last}T12:00:00Z`)) / 864e5);
    const when = gap === 1 ? 'Yesterday' : `On ${wd}`;
    const t = [`The scorecard. ${when}, Helix said ${numWord(c[1])} thing${c[1] === 1 ? '' : 's'} about the day that the close could check; ${countWord(c[0])} still held at the close.`];
    if (fin(all.n) && all.n >= 10 && fin(all.rate)) t.push(`Over the last ${sc.nDays ?? 'few'} days, ${Math.round(all.rate * 100)} percent of ${all.n} held.`);
    return { title: 'The scorecard', view: 'globe', cam: { region: 'world' }, text: t.join(' '), figure: { value: `${c[0]} of ${c[1]}`, label: `held at the close, ${wd}` } };
  },
  chain(inp) {
    const ch = inp.chain; if (!ch) return null;
    const head = ch.headline ? clean(ch.headline).replace(/first-order reads are enough today/i, 'the first-order reads are enough') : `${ch.holding ?? 0} links are holding and ${ch.broken ?? 0} are broken.`;
    return { title: 'The macro chain', view: 'skyline', cam: { drift: true }, text: head, figure: fin(ch.broken) ? { value: `${ch.broken}`, label: 'links broken' } : null };
  },
  ahead(inp) {
    const ev = (inp.events ?? []).map(normEvent).filter(Boolean); if (!ev.length) return null;
    const lines = ev.slice(0, 4).map(e => (e.time ? `at ${e.time}, ${evName(e)}` : evName(e)));
    return { title: 'The calendar', view: 'globe', cam: { region: 'world' }, text: `${cap1(list(lines))}.`, figure: { value: String(ev.length), label: `high-impact release${ev.length === 1 ? '' : 's'}` } };
  },
};
const isAre = n => (n === 1 ? 'is' : 'are');
/** The day a voice is seeded by (UTC date of the programme's clock), so a day's script is the same every time it is built. */
const dayKey = inp => { const t = +(inp?.now ?? 0); return Number.isFinite(t) && t > 0 ? new Date(t).toISOString().slice(0, 10) : 'day'; };
const CORE_VIEWS = new Set(['globe', 'candles', 'skyline', 'bubbles', 'orbit']);

/** A key number in words for the voice: "65 bp" -> "65 basis points", "2.4×" -> "2.4 times usual", "15%" -> "15 percent"; a label is added after a comma when it says what the number is. */
export function speakFig(fig) {
  if (!fig || fig.value == null || fig.value === '') return null;
  let v = String(fig.value).trim().replace(/\s*bp$/i, ' basis points').replace(/%$/, ' percent').replace(/^[−-]\s*(?=\d)/, 'minus ');
  const x = /×$/.test(v); if (x) v = `${v.replace(/×$/, '')} times usual`;
  const lb = String(fig.label ?? '').trim(), skip = !lb || x || /^(key number|vs usual|uk time)$/i.test(lb);
  return skip ? v : `${v}, ${/^the /i.test(lb) ? '' : 'the '}${lb.toLowerCase()}`;
}
const FX = new Set(['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']);
const isFx = k => /^[A-Z]{6}$/.test(k) && FX.has(k.slice(0, 3)) && FX.has(k.slice(3));
/**
 * The programme. tiers: the first tier with anything available plays; in the FULL broadcast every available scene of that tier plays, in QUICK only the first.
 * say(c) writes the anchor's hand-off into the segment and carries a number from the data (c = { inp, scene, fig (the scene's key number, spoken), leadKeys, leadKinds }); null -> the static `segue`.
 * Each has its own shape, so no two segues share a phrase; none of them counts ("First" belongs to the lead).
 */
export const SEGMENTS = [
  // FIVE LENSES (owner, 28 Nov 2026: each programme its own analysis and pictures): am = the MORNING's tiers (what is set up for the day), ev = the EVENING's (what happened and why);
  // null = the segment is not in that programme. The specials and the two week programmes have their own scene lists (SPECIAL_SEGMENTS below, weekProgrammeCore.js).
  { id: 'markets', name: 'Markets', segue: 'Starting with the markets.', tiers: [['candles', 'wx']], am: [['candles']], ev: [['wx'], ['candles']],
    say: ({ inp }) => { const b = inp.board; return b?.n ? `Starting with the markets. Of ${b.n} on the board, ${b.up} ${isAre(b.up)} up, ${b.dn} down, ${b.quiet} ${inp.pod === 'evening' ? 'little changed' : 'barely moving'}.` : null; } },
  { id: 'chain', name: 'The Chain', segue: 'The chain.', bodyless: true, tiers: [['reactor'], ['chainfly'], ['chain']],      // one line (owner, 24 Nov 2026): the counts, no body
    say: ({ inp, leadKinds }) => {
      const c = inp.chain; if (!c || !fin(c.holding) || !fin(c.broken)) return null;
      const over = overWords(c.win), ov = over ? ` over ${over}` : '';      // the window it was judged on: a five-session count is not today's
      if (!c.broken) return `The chain is intact${ov}: all ${c.holding} judged links hold.`;
      return `The chain${ov}: ${c.holding} links holding, ${c.broken} broken.`;
    } },
  { id: 'macro', name: 'The Macro', segue: 'The bigger picture.', tiers: [['moneyglobe', 'surprise', 'cycle']], am: [['moneyglobe', 'cycle']], ev: null },      // the figure stays on screen; a bare figure is not a sentence (Helix 27 Nov 2026)
  { id: 'rates', name: 'Rates', segue: 'Rates.', tiers: [['cbpaths', 'yields']], ev: null },
  { id: 'ccy', name: 'Currencies', segue: 'Currencies.', tiers: [['fxgrid'], ['ccy']], am: null,
    say: ({ inp }) => {       // a count, not a name: the scene names the pairs itself
      const fx = (inp.rows ?? []).filter(r => r && isFx(r.key) && fin(r.ratio)); if (!fx.length) return null;
      const moving = fx.filter(r => r.tone !== 'quiet').length;
      return !moving ? `Currencies. All ${fx.length} pairs are quiet.` : moving === fx.length ? `Currencies. All ${fx.length} pairs are on the move.` : `Currencies. ${cap1(numWord(moving))} of ${fx.length} pairs are on the move.`;
    } },
  { id: 'vol', name: 'Volatility', segue: 'Volatility.', words: 70, tiers: [['vol'], ['ivsurf']], ev: null,
    say: ({ inp, fig }) => {
      const rows = (inp.rows ?? []).filter(r => r && fin(r.ratio)), big = rows.filter(r => Math.abs(r.ratio) >= 2).length;
      return big ? `Over to volatility. ${cap1(numWord(big))} of ${rows.length} markets are moving at least twice their usual size.` : null;
    } },
  { id: 'pos', name: 'Positioning', segue: 'Positioning, and where the options sit.', words: 70, tiers: [['gpillar', 'gterrain', 'cot'], ['gamma']], ev: null },
  // THE WIDE programme's market-wide sections (25 Nov 2026; not in the phone Short): the tone and the news first, the bias after the outlook (morning) or the releases (evening)
  { id: 'tone', name: 'Market Tone', wide: true, keep: 2, segue: '', tiers: [['tone', 'wire'], ['wire']] },
  // PRIVATE (owner, 4 Dec 2026, after C.OG's "cross check it with some basic rules like financial advice"): the desk's long/short readings stay on the dashboard and are
  // never in a published programme (YouTube, podcast). Measured analysis (currency strength, ranges, moves against usual) stays in. The scenes still exist for the terminal.
  { id: 'deskview', name: "The Desk's View", wide: true, morning: true, private: true, segue: '', tiers: [['deskview']] },
  { id: 'bias', name: "The Desk's Reading", wide: true, morning: true, private: true, segue: '', tiers: [['biasboard']] },
  // THE SCORECARD: the morning only (the evening's own 'The Day' checks the morning's ranges against the day)
  { id: 'record', name: 'The Scorecard', morning: true, segue: '', bodyless: false, tiers: [['record']] },
  { id: 'curve', name: 'The Curve', wide: true, segue: '', tiers: [['curve']], ev: null },
  { id: 'stress', name: 'Stress & Positioning', wide: true, keep: 2, segue: '', tiers: [['stress', 'skew'], ['skew']], am: null },
  { id: 'cross', name: 'Cross-Asset', wide: true, words: 75, segue: '', tiers: [['net']], am: null },
  // THE EVENING programme (after 18:00 London) opens on THE DAY and THE RELEASES and closes on TOMORROW, and drops THE OUTLOOK. evening: true = only in the evening.
  { id: 'day', name: 'The Day', evening: true, keep: 2, segue: 'The day, looking back.', tiers: [['daymove', 'rangeused'], ['rangeused']], say: () => 'The day, looking back.' },
  // owner 2026-12-10: the evening also ranks the day's standout release against its history, and shows the odds going in (who moved first stays the special's own: the third-shared rule)
  { id: 'releases', name: 'The Releases', evening: true, keep: 3, words: 150, segue: '', tiers: [['shocktoday', 'dayreview'], ['dayreview']], ev: [['dayreview', 'shockrel', 'odds'], ['dayreview']] },      // the scene opens with its own words
  { id: 'next', name: 'Tomorrow', evening: true, words: 45, segue: '', tiers: [['tomorrow']] },
  // THE OUTLOOK: what today holds: the calendar with its expectations and typical reaction, then today's typical ranges. keep: 2 = both scenes play even in the quick and short cuts. First in the morning.
  // words: 110 so the quick cut never drops a release from the schedule (9 Dec 2026: the default budget cut the line after the BoC and the FOMC was never read)
  { id: 'ahead', name: 'The Outlook', segue: 'The outlook for today.', keep: 4, words: 190, tiers: [['dayahead', 'ranges', 'shockwave'], ['ahead', 'ranges'], ['ranges']], am: [['dayahead', 'oddsahead', 'expiries', 'ranges'], ['ahead', 'oddsahead', 'expiries', 'ranges'], ['oddsahead', 'expiries', 'ranges'], ['ranges']],
    say: ({ inp }) => { const n = (inp.events ?? []).map(normEvent).filter(Boolean).length; return n ? `The outlook for today: ${numWord(n)} high-impact release${n === 1 ? '' : 's'} on the clock.` : null; } },
];
/** THE RELEASE SPECIAL's own scenes (the release itself: the reaction this time against every past one, the release's history, the surprise map), never the evening's. */
export const SPECIAL_SEGMENTS = [
  // THE REACTION (owner 4 Dec 2026): the snapshot taken when the special is made (jarvisViewSession.js relsnap1-3, /api/helix/release-snapshot): the print, then the three most unusual moves on their 5-minute charts
  { id: 'sprint', name: 'The Reaction', keep: 3, words: 110, segue: '', tiers: [['relsnap1', 'relsnap2', 'relsnap3'], ['shocktoday'], ['dayreview']] },
  // THE ODDS (owner 2026-12-10): what the prediction markets priced in the 15 minutes before, the print marked (jarvisViewOdds.js); liquid markets only, so often absent
  { id: 'spodds', name: 'The Odds', keep: 1, words: 70, segue: '', tiers: [['odds']] },
  // AGAINST HISTORY (owner 2026-12-10): this release's first half hour ranked against every earlier one of its family, then who moved first (jarvisViewShockwave.js shockrel / shockfan)
  { id: 'sphist', name: 'Against History', keep: 2, words: 130, segue: '', tiers: [['shockrel', 'shockfan'], ['shockrel'], ['shockwave']] },
  { id: 'spsurp', name: 'The Surprise Map', keep: 1, words: 60, segue: '', tiers: [['surprise']] },
];
/** Every hook scene id the programme may use (so the director only prepares those). */
export const wantedSceneIds = () => [...new Set([...SEGMENTS, ...SPECIAL_SEGMENTS].flatMap(s => s.tiers.flat()))].filter(id => !BUILTIN[id]);
/** In the QUICK broadcast a scene's line is cut to whole sentences of about this many words (eight segments, a little over two minutes). */
// ───────── THE VISUAL GUIDE (owner, 26 Nov 2026): one reference video that explains every picture, so the briefs can be all analysis ─────────
/** What each picture shows and how to read it, spoken in the guide video (a scene's own guide text, when it has one, is used instead). */
export const GUIDE_TEXT = {
  tone: "Market tone opens each brief: the desk's core risk state, with the date of the closes it was built from, then today so far in typical moves, the risk flags and the geopolitical risk index, and the currencies ranked strongest to weakest.",
  wire: "Headlines in the window: what the news wire carried around the session's largest moves, with the time it printed and what the market did in the half hour after. It is a record of timing, never a cause.",
  deskview: "The desk's view: the headline from the morning desk run, where eleven analysts and a head of desk read the data, with its view on each currency from strongly against to strongly for, and the risks it is watching. It is untested and scored every night.",
  biasboard: "The desk's board: the desk run's reading this morning, market by market, positive or negative, grouped by asset class, with the main reason behind each. It is the desk's own reading, untested.",
  candles: "The market board: every desk market's candle for the session so far, standing on a trading floor. Height is the move against that market's usual day, so a tall candle is a big day for that market, whatever its price.",
  wx: 'Market weather: one glass panel per asset class and per currency, each with a little weather scene driven by its move today. Calm skies are a quiet day; storms are big moves.',
  reactor: 'The chain reactor: the macro chain as a glowing ring, cut into themes like energy, rates and currencies. Each link is a relationship we expect to hold, say higher yields and a stronger dollar; it glows when it is holding today and breaks when it is not.',
  chainfly: 'The chain fly-through: the same macro links as a tunnel, cause to effect, flown through one by one.',
  moneyglobe: 'The money globe: a hologram Earth with policy rates, cross-border bank credit and the rate gaps between economies drawn on it, so you can see where the pressure is building.',
  surprise: 'Data surprises: an eight by eight block of towers, the eight currencies against the families of economic data. A tall tower is data beating forecasts; a sunken one is data missing.',
  cycle: "The world cycle: the business-cycle clock, expansion, slowdown, contraction and recovery, from the OECD's leading indicators, with each economy's last two years climbing as a trail.",
  cbpaths: 'Rate paths: each central bank as a lane running away from you, today at your feet and about a year out at the far end. The lane rises where the market prices hikes and falls where it prices cuts.',
  yields: 'The yield terrain: the US Treasury curve, three months to thirty years, as a landscape through time, the last hundred and twenty sessions flowing toward you.',
  curve: 'The curve panel: Treasury yields now, a week ago and a month ago, and the main slopes, two to ten and two to thirty years, ranked against their own past year.',
  fxgrid: "The currency matrix: the eight majors, strongest first along both edges. Each green column is how far the row currency has out-run the column currency, in units of a usual move; the red mirror below is the same gap seen from the other side.",
  ccy: "Currencies as an orrery: each major is a sphere on its own ring, and the pairs that moved most today are gold tubes strung between them.",
  stress: "Stress and positioning: what companies pay to borrow over the government, the dollar liquidity in the system, from the Fed's balance sheet to bank reserves, and where speculators sit in the futures market, crowded or stretched.",
  skew: 'Options skew: the twenty-five delta risk reversal for each futures market, which side, calls or puts, traders are paying more for. Negative in stocks means paying up for downside protection.',
  get net() { return inTheme('The correlation network: each market is a node, and markets that have moved together over the last sixty trading days are pulled close, those that moved opposite pushed apart. Green links moved together, red moved opposite, and node size is the day’s move against its usual. In the briefs it is used to show which markets are really one trade, and which usual partners split.'); },   // the colour words are the theme's own (colourWords.js): the recorder's page decides, as it decides the colours
  vol: "The volatility landscape: each ridge is how stretched a day's range was against that market's own normal, over the last sixty sessions, newest at the front. Indices, majors, crosses, metals and energy are grouped left to right. One is a normal day; three or more is capped.",
  ivsurf: 'The volatility surface: implied volatility by strike and expiry, from the options market, the price of protection across the curve.',
  gpillar: 'The gamma pillar: one market’s option book as a glass column, strikes rising like a price chart. Call open interest glows to the right, puts to the left. The gold ring is the gamma flip: above it dealers are modelled long gamma, below it short gamma. On equity indices long gamma has come with quieter days, partly because markets were rising; in currencies the desk found no effect. The white plane is spot.',
  gterrain: 'The gamma terrain: dealer gamma by strike over the last weeks as a landscape, so a wall that stays put is a ridge running front to back, and spot snakes across it.',
  cot: 'The positioning terrain: three years of speculator positioning from the CFTC for every market we follow, week by week, showing who is stretched against their own history.',
  gamma: 'The gamma floor: one market’s strike ladder you fly along, call open interest on the right and puts on the left.',
  dayahead: "The day ahead: today's releases on a twenty-four hour clock in London time, with the Asia, London and New York sessions marked and each release's impact.",
  ranges: "Today's ranges: the expected range for the markets we trade, from the desk's calibrated range forecast, so you know what a normal day looks like before it starts.",
  shockwave: 'The release shockwave: how markets reacted, minute by minute, to every past release of one kind, stacked like the pages of a book, so you can see the usual size and shape of the reaction.',
  daymove: "The day's move: the market of the day on its hourly candles, the session from open to close.",
  rangeused: "Range used: how much of each market's usual day it has already covered, so you can see which moves are stretched.",
  shocktoday: "Today's releases against their own history: the reaction this time laid over every past one.",
  odds: 'The odds going in: the chance the prediction markets gave each outcome in the 15 minutes before the release, with the consensus and the actual print marked.',
  expiries: 'Option expiries today: FX options expiring today near the price, from trades reported to the US data repository, one column per market. Where they sit, not which way the market goes.',
  oddsahead: 'The odds today: for releases still to come, the chance the prediction markets give each outcome now, with the consensus marked. Context, not a forecast.',
  shockrel: 'This release against its own history: every earlier one of its kind stacked like the pages of a book, today\'s lit up, and where its first half hour ranks.',
  shockfan: 'Who moved first: every market fanned around the release minute, in the order each covered half of its move, to the minute.',
  dayreview: "The day's releases: each number, its surprise against forecast, and what the markets did next.",
  tomorrow: "Tomorrow's calendar: the releases due, on the same clock as the morning's day ahead.",
};
export const GUIDE_OPEN = "This is the Helix visual guide: each picture you will see in the briefings, what it shows and how to read it. The briefings themselves skip the explanations and go straight to the analysis, so keep this one for reference.";
export const GUIDE_CLOSE = 'That is every picture in the briefings. Everything here is description, not a forecast and not advice. The briefings go out at seven in the morning and nine at night.';
// THE VOICE GUIDES THE EYE (owner 2026-12-12, after Grok's review: the picture carried the meaning and the voice never said what to look at). One short line, the first time a picture
// plays, saying how to read it (added after the word cut, so no analysis is trimmed for it; a Short, under 3 minutes, says only the first). The Visual Guide video keeps the long explanations (GUIDE_TEXT).
export const LOOK_TEXT = {
  candles: "On the board, each candle's height is its move against that market's usual day.",
  wx: "Each panel's weather is its move today: calm skies are quiet, storms are big moves.",
  moneyglobe: 'On the globe, the pillars are policy rates and the lines are bank credit and rate gaps between economies.',
  surprise: 'Tall towers are data beating forecasts; sunken ones are data missing.',
  cycle: "On the clock, each economy's trail shows where it sits in the business cycle.",
  cbpaths: 'Each lane is a central bank: it rises where markets price hikes and falls where they price cuts.',
  yields: 'The landscape is the Treasury curve through time, the newest days nearest you.',
  fxgrid: 'Strongest currency first along both edges; the taller the column, the bigger the gap between the two.',
  ccy: 'The gold tubes join the pairs that moved most today.',
  vol: "Each ridge is how stretched a day's range was against that market's own normal.",
  gpillar: 'Calls glow to the right and puts to the left; the gold ring is the gamma flip.',
  cot: 'Each row is how stretched speculators are against their own history.',
  dayahead: "On the clock, each mark is one of today's releases, in London time.",
  ranges: "Each band is today's forecast median day range, from the vol forecast.",
  rangeused: 'Each bar is how much of its usual day a market has already covered.',
  curve: "Today's Treasury curve, against a week and a month ago.",
  skew: 'Below zero in stocks means traders are paying more for protection against falls.',
  get net() { return inTheme('Markets that travel together sit close; green links went the same way, red links the opposite way.'); },
  shocktoday: "Today's reaction is the bright line, laid over every past one.",
  odds: 'The bars are the odds the prediction markets gave each outcome before the release, with the print marked.',
  oddsahead: 'The bars are the odds the prediction markets give each outcome now, with the consensus marked.',
  expiries: 'Each column is a market; the blocks are options expiring today near the price.',
  shockrel: "Every earlier release of this kind is stacked like the pages of a book, and today's is lit up.",
  shockfan: 'The markets are fanned around the release minute, in the order each one got going.',
  relsnap1: "On the chart, this market's five-minute candles around the release.",
  stress: 'On the stress panel: what companies pay to borrow, then the dollar cash in the system, then where speculators sit.',
  gterrain: 'A wall that stays put is a ridge running front to back, and spot snakes across it.',
};
// TO WATCH TODAY (owner 2026-12-12, Grok on the morning briefing: "a clearer 'watch these two things today'"): before the morning sign-off, the day's biggest releases with their
// London times and the test of the morning's story (its own "what would show this is wrong"). What is on the clock and what would test the story, never which way.
const lcFirst = t => (t ? t[0].toLowerCase() + t.slice(1) : t);
export function watchLine(inp, story = null) {
  const ev0 = (inp?.events ?? []).map(normEvent).filter(e => e?.time), hm = inp?.now ? londonParts(+new Date(inp.now)).hm : '', ev = hm >= '12:00' ? ev0.filter(e => e.time > hm) : ev0, big = ev.filter(e => e.big || /\brate (statement|decision)\b|policy rate|cash rate|funds rate|bank rate|\bfomc\b/i.test(e.event));
  const names = [...new Set((big.length ? big : ev).sort((a, b) => a.time.localeCompare(b.time)).map(e => `${releaseSay(e.event, e.ccy)} at ${e.time}`))].slice(0, 2);
  const t = [];
  if (names.length) t.push(`To watch today: ${names.length === 2 ? `${names[0]} and ${names[1]}` : names[0]} London time.`);
  const ag = String(story?.against ?? '').trim();
  if (ag) t.push(`${names.length ? 'And the' : 'To watch today: the'} test of this morning's story: ${lcFirst(ag).replace(/[.]?$/, '.')}`);
  return t.join(' ');
}
// THE SPECIAL'S "SO WHAT" (owner 2026-12-12): what the release is and why a normal person might care, said once after the opening. What it measures (explainSay), then the stakes.
const SPECIAL_STAKES = [
  [/\bcpi\b|consumer price|\bhicp\b|\bpce\b|\bppi\b|producer price/i, 'For households, this is the cost of living, and it shapes what banks charge on mortgages and pay on savings.'],
  [/non-?farm|payroll|employment change|unemployment|jobless|claimant/i, 'For households, this is about jobs and pay.'],
  [/\bgdp\b/i, 'For households, growth is what feeds jobs and pay.'],
  [/retail sales/i, "For households, it is everyone's spending, added up."],
  [/rate decision|funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|refinancing rate|monetary policy|\bfomc\b/i, 'A rate decision sets the cost of borrowing, from mortgages to business loans, and what savers earn.'],
];
export function specialWhy(name, ccy, { short = false } = {}) {
  const n = String(name ?? ''), ex = explainSay(n, ccy), first = ex ? (ex.match(/^[^.]+\./) ?? [''])[0] : '', st = SPECIAL_STAKES.find(([re]) => re.test(n))?.[1] ?? '';
  return [!short && first && `Why it matters: ${first[0].toLowerCase()}${first.slice(1)}`, st].filter(Boolean).join(' ');
}
export const QUICK_WORDS = 34;
/** The SHORT broadcast (mode 'short', for a YouTube Short, which must stay under 3 minutes): shorter lines, a two-item lead, and if the estimate still runs long the
 *  least essential segments go first, in this order. Markets, The Chain and The Day Ahead always stay. The budget is an ESTIMATE: a real run took about 1.2x it (transitions, the voice's own pace), so 120 s lands near 2.5 minutes.
 *  The laptop's FRAME-BY-FRAME recording has no waits between lines, so it asks for more (budgetSec 125, about 2 min 45 s; 145 ran to 3 min 14 s on 24 Nov). */
export const SHORT_WORDS = 24, SHORT_BUDGET_SEC = 120, SHORT_DROP = ['chain', 'macro', 'ccy', 'rates', 'pos', 'vol'];
// The drop order follows what is USEFUL for the day (24 Nov 2026): the slow-moving macro picture goes first, then currencies (the board and volatility already say which
// markets are moving), then rates; positioning (where the options sit: the gamma range read has evidence behind it) and volatility (implied and expected ranges, the
// desk's best-calibrated forecast) stay longest.
/** The evening's order of drops: the snapshots go before the look-back (The Day, The Releases and Tomorrow always stay; Markets repeats The Day, so it goes last). */
export const SHORT_DROP_EVENING = ['chain', 'vol', 'pos', 'ccy', 'macro', 'rates', 'markets'];
/** The one spoken disclaimer of the programme. */
export const SIGNOFF_TEXT = 'That is the briefing. Description, not advice. Until tomorrow.';
/** The programmes beyond the daily briefing (the laptop records them as their own videos): the Friday weekly recap and the release-day special. */
export const PROGRAMMES = { briefing: 'briefing', weekly: 'week in review', weekahead: 'week ahead', special: 'release special' };
/** The hook ahead of the greeting when the headline carries a number, rotated by the day of the year (deterministic, so a recording is reproducible). */
export const HOOKS = [
  (fig, when) => `${cap1(fig)}. That is the number ${when}.`,
  (fig, when) => `${cap1(fig)}: the number that leads ${when}.`,
  fig => `${cap1(fig)}. Hold that number.`,
];
/**
 * The headline's number as a spoken phrase for the opening hook: "gold, up 2.4 percent" when the headline names a market, else the number alone ("13 basis points").
 * Never the figure's label glued on ("2.4 percent, the gold": Helix evening 27 Nov 2026).
 */
export function heroFig(head) {
  const f = head?.figure; if (!f?.value) return null;
  const v = speakFig({ value: f.value }); if (!v) return null;
  if (!head.key) return v;
  const dir = head.tone === 'up' ? 'up ' : head.tone === 'dn' ? 'down ' : '';
  return `${spokenName(head.key)}, ${dir}${dir ? v.replace(/^minus /, '') : v}`;
}
/**
 * A release as a person says it (owner 2026-12-10: "natural"): the 10 Dec special opened "a release special on US Core CPI m/m and Core CPI y/y and
 * CPI m/m and CPI y/y". Families by name: inflation, jobs, growth, retail sales, a bank's rate decision; else the first release, its m/m spoken.
 */
const SPECIAL_BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'Bank of England', JPY: 'Bank of Japan', CHF: 'Swiss National Bank', CAD: 'Bank of Canada', AUD: 'Reserve Bank of Australia', NZD: 'Reserve Bank of New Zealand' };
export function releaseSay(name, ccy) {
  const n = String(name ?? '').trim(); if (!n) return 'the big release';
  const who = CCY_WORD[ccy] ? `${CCY_WORD[ccy]} ` : '';
  if (/\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|main refinancing rate|rate decision|monetary policy|rate statement)\b|\bfomc\b/i.test(n) && SPECIAL_BANK[ccy]) return `the ${SPECIAL_BANK[ccy]} rate decision`;
  if (/\bcpi\b|consumer price|\bhicp\b/i.test(n)) return `the ${who}inflation figures`;
  if (/non-?farm|payroll/i.test(n)) return `the ${who}jobs report`;
  if (/employment change|unemployment rate|claimant/i.test(n)) return `the ${who}jobs figures`;
  if (/\bgdp\b/i.test(n)) return `the ${who}growth figures`;
  if (/retail sales/i.test(n)) return `${who}retail sales`;
  if (/\bpce\b/i.test(n)) return `the ${who}PCE inflation figures`;
  const first = n.split(/\s+and\s+/i)[0].replace(/\bm\/m\b/i, 'on the month').replace(/\by\/y\b/i, 'on the year').replace(/\bq\/q\b/i, 'on the quarter');
  return `${who}${first}`;
}
/**
 * The opening line. Briefing: "Good morning. This is Helix, with the morning briefing for Friday the twentieth of November." The weekly recap and the release special say what they are.
 * With a headline figure, the line opens on it (HOOKS, by date). release = { name, ccy, hm } for the special.
 */
export function openerLine({ date, part, programme = 'briefing', head = null, release = null, when = 'today' }) {
  const g = greeting(date.hour), fig = heroFig(head);
  const hook = fig && programme !== 'special' ? `${HOOKS[((date.doy ?? 0) % HOOKS.length + HOOKS.length) % HOOKS.length](fig, when)} ` : '';
  if (programme === 'weekly') return `${hook}${g}. This is Helix, with the weekly recap for the week to ${date.spoken}.`;
  if (programme === 'special') {
    const what = releaseSay(release?.name, release?.ccy);
    return `${g}. This is Helix, with a release special on ${what}${release?.hm ? `, out at ${release.hm} London time` : ''}.`;
  }
  return `${hook}${g}. This is Helix, with the ${part} briefing for ${date.spoken}.`;
}
/** The sign-off: the one disclaimer, and a farewell that knows the day (Friday night says the weekend). */
export function signoffLine({ date, part, programme = 'briefing' }) {
  const friday = date.weekday === 'Friday';
  if (programme === 'weekly') return 'That is the week. Description, not advice. Have a good weekend.';
  if (programme === 'special') return `That is the special. Description, not advice. ${part === 'evening' ? 'Until tomorrow.' : 'The evening briefing has the rest of the day.'}`;
  if (friday && part === 'evening') return 'That is the briefing. Description, not advice. Until Monday, and have a good weekend.';
  return SIGNOFF_TEXT;
}
/** A sentence that is only a disclaimer or a cliché: dropped from scene bodies (the sign-off says it once for the whole programme). */
const DISCLAIM = /\b(?:description(?: only)?\b[^.!?]*\bnot\b|not a (?:forecast|call|signal|trade|prediction)|not advice|nothing here is a|that is where the story is)/i;
const sentences = t => String(t ?? '').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
const norm = t => t.toLowerCase().replace(/[^a-z0-9.%]+/g, ' ').trim();
/** A scene body with disclaimer sentences and any sentence already said in this programme (said: Set of normalised sentences, updated) removed. */
export function dedupeBody(text, said) {
  const out = [];
  for (const x of sentences(text)) { const k = norm(x); if (DISCLAIM.test(x) || said.has(k)) continue; said.add(k); out.push(x); }
  return out.join(' ');
}

/**
 * The key number of a spoken line, for the lower-third: { value, label } or null. Takes the EARLIEST of: "1.8 times" -> 1.8×, "3 of 9" -> 3 of 9, "2.1 percent" -> 2.1%,
 * "12 basis points" -> 12 bp, a clock time; else the first plain number. Years (19xx/20xx) are not key numbers.
 */
export function keyFigure(text) {
  const s = String(text ?? ''), pats = [
    [/(\d+(?:\.\d+)?)\s*(?:times|×|x\b)/i, m => ({ value: `${m[1]}×`, label: 'vs usual' })], [/\btwice\b/i, () => ({ value: '2×', label: 'vs usual' })],
    [/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+of\s+(?:the\s+)?(\d+)\b/i, m => ({ value: `${NUMW.indexOf(m[1].toLowerCase()) > 0 ? NUMW.indexOf(m[1].toLowerCase()) : m[1]} of ${m[2]}`, label: '' })], [/(-?\d+(?:\.\d+)?)\s*(?:percent|%)/i, m => ({ value: `${m[1]}%`, label: '' })],
    [/(-?\d+(?:\.\d+)?)\s*(?:basis points?|bps?\b)/i, m => ({ value: `${m[1]} bp`, label: '' })], [/\b(\d{1,2}:\d{2})\b/, m => ({ value: m[1], label: 'UK time' })]];
  let best = null;
  for (const [re, f] of pats) { const m = s.match(re); if (m && (best == null || m.index < best.at)) best = { at: m.index, fig: f(m) }; }
  if (best) return best.fig;
  const m = s.match(/\b(?!(?:19|20)\d\d\b)\d+(?:\.\d+)?\b/); return m ? { value: m[0], label: '' } : null;
}

/**
 * The whole programme. inp = the SHOW's input ({ now, movers, board, chain, events, extra: { hookId: prepared data } , mode }). opts = { hooks: SHOW_HOOKS, have: Set of view ids or null, mode: 'quick'|'full' }.
 * Returns { date, lead, segments: [{ id, name, num, total, scenes }], items, ticker, totalSec }. items is the play list the director walks:
 *   { kind: 'open'|'lead'|'bumper'|'scene'|'close', text, view, cam, title, hold (seconds the card holds with no voice), ...kind fields }.
 * Never throws because of a hook. A segment with no available scene is skipped and the numbering closes up.
 */
/** The programme with its sentence starts capitalised after a plain spoken name (jarvisNames capStarts): every item's and scene's words. */
export function planBroadcast(inp, opts) {
  const P = planBroadcastRaw(inp, opts); if (!P || typeof P !== 'object') return P;
  for (const it of P.items ?? []) if (it && typeof it.text === 'string') it.text = capStarts(it.text);
  for (const sg of P.segments ?? []) for (const sc of sg?.scenes ?? []) if (sc && typeof sc.text === 'string') sc.text = capStarts(sc.text);
  return P;
}
function planBroadcastRaw(inp = {}, { hooks = [], have = null, mode = 'quick', rate = 1, budgetSec = SHORT_BUDGET_SEC, programme = 'briefing', pod: podAs = null, release = null } = {}) {
  if (!PROGRAMMES[programme]) programme = 'briefing';
  // THE WEEK PROGRAMMES: their own planner over the server's week blocks (never the day's live feeds)
  if (programme === 'weekly' || programme === 'weekahead') {
    const d = dateWords(inp.now ?? new Date());
    return planWeek(programme, programme === 'weekly' ? inp.week : inp.weekAhead, { have: v => !have || have.has(v) || CORE_VIEWS.has(v), hour: d.hour, short: mode === 'short', date: d });
  }
  // WEEKEND MODE: a briefing played while the markets are shut reads every figure as last priced, at Friday's close
  const closedAt = programme === 'briefing' && mode !== 'guide' && (inp.closed ?? marketsClosed(+(inp.now ?? Date.now())));
  if (closedAt) { const P = planBroadcast({ ...inp, closed: false }, { hooks, have, mode, rate, budgetSec, programme, pod: podAs, release }); return weekendPlan(P, +(inp.now ?? Date.now())); }
  const guide = mode === 'guide'; if (guide) { inp = { ...inp, guide: true }; mode = 'full'; }
  const quick = mode !== 'full', short = mode === 'short', words = short ? SHORT_WORDS : QUICK_WORDS, date = dateWords(inp.now ?? new Date()), viewOk = v => !have || have.has(v) || CORE_VIEWS.has(v);
  // OPTIONAL INPUTS (both side by side, description only): inp.factcheck = { disputed } from /api/helix/factcheck/pre; inp.confidence = confidenceMap() of the rolling scorecard
  const disputed = Array.isArray(inp.factcheck?.disputed) ? inp.factcheck.disputed : [], conf = inp.confidence && typeof inp.confidence === 'object' ? inp.confidence : null, confState = { plainSaid: false };
  const built = {}, sceneFor = id => {
    if (id in built) return built[id];
    let x = null; const h = hooks.find(k => k.id === id);
    try {
      if (h) { const r = h.build(inp, inp.extra?.[id] ?? null); if (r && r.text) x = { id, title: r.title ?? id, view: r.view ?? 'globe', cam: r.cam ?? null, text: clean(guide ? (GUIDE_TEXT[id] ?? r.guide ?? r.text) : r.text), enter: r.enter, motion: r.motion, sync: !!r.sync, figure: r.figure ?? r.key ?? null, panel: r.panel ?? null, claims: Array.isArray(r.claims) ? r.claims.map(c => (c?.cue ? { ...c, cue: clean(c.cue) } : c)) : null, facts: Array.isArray(r.facts) ? r.facts.map(f => (f?.cue ? { ...f, cue: clean(f.cue) } : f)) : null }; }
      else if (BUILTIN[id]) { const r = BUILTIN[id](inp); if (r) x = { id, ...r }; }
    } catch (e) { x = null; }
    if (x && !viewOk(x.view)) x = null;
    // FACT CHECK (pre-air, helixFactCheckCore.js): a number its second source disputes is not spoken; its sentence goes, and a scene left with nothing goes too
    if (x && disputed.length && x.facts?.length) {
      const bad = x.facts.filter(f => f && isDisputed(disputed, f.kind, f.key));
      if (bad.length) { const t = bad.every(f => f.cue) ? dropSentences(x.text, bad.map(f => f.cue)) : ''; x = t ? { ...x, text: t, facts: x.facts.filter(f => !bad.includes(f)) } : null; }
    }
    return (built[id] = x);
  };
  const segs = [];
  const pod = podAs === 'morning' || podAs === 'evening' ? podAs : programme === 'briefing' ? partOfDay(date.hour) : 'evening', seg = id => SEGMENTS.find(s => s.id === id), day = SEGMENTS.filter(s => !s.evening && !s.wide && s.id !== 'ahead' && s.id !== 'record'), w = id => (short ? null : seg(id));
  day.splice(day.findIndex(s => s.id === 'rates') + 1, 0, ...[w('curve')].filter(Boolean));      // wide: the Treasury curve straight after rates
  day.splice(day.findIndex(s => s.id === 'vol'), 0, ...[w('cross'), w('stress')].filter(Boolean));      // wide: cross-asset before volatility
  // morning: the outlook first; afternoon: the outlook last; evening: the day and its releases first, tomorrow last, no outlook (the day is done)
  const lens = s => { const t = pod === 'morning' || pod === 'afternoon' ? s.am : pod === 'evening' ? s.ev : undefined; return t === undefined ? s : t === null ? null : { ...s, tiers: t }; };
  const lensed = programme === 'special' ? SPECIAL_SEGMENTS : null;
  const order0 = guide ? [seg('tone'), seg('deskview'), seg('bias'), seg('ahead'), ...day, seg('day'), seg('releases'), seg('next')].filter(Boolean) : (pod === 'morning' ? [seg('record'), w('tone'), seg('ahead'), w('deskview'), w('bias'), ...day] : pod === 'evening' ? [w('tone'), seg('day'), seg('releases'), ...day, seg('next')] : [w('tone'), ...day, seg('ahead')]).filter(Boolean);
  const order = (lensed ?? (guide ? order0 : order0.map(lens).filter(Boolean))).filter(s => !s.private);      // the desk's long/short readings are never published
  for (const s of order) {
    let scenes = [];
    for (const tier of s.tiers) { scenes = tier.map(sceneFor).filter(Boolean); if (scenes.length) break; }
    if (!scenes.length) continue;
    if (quick) scenes = scenes.slice(0, s.keep ?? 1);
    segs.push({ id: s.id, name: s.name, segue: s.segue, scenes });
  }
  const part = partOfDay(date.hour), when = part === 'morning' ? 'this morning' : part === 'afternoon' ? 'this afternoon' : 'tonight';
  // THE STORY (owner 2026-12-07, js/jarvis/helixStoryCore.js): a morning briefing with the desk run's story opens on its thesis (THE HEADLINE) and tells its three stories as THE LEAD
  const story = !guide && programme === 'briefing' && pod === 'morning' && inp.story?.thesis?.headline && inp.story.stories?.length >= 2 ? inp.story : null;
  const head0 = story ? storyHead(story) : !guide && programme !== 'special' && inp.headline?.headline ? tuneHeadline(inp.headline, { rows: inp.rows ?? inp.movers ?? [] }) : null;
  const head = head0 && disputed.length && (head0.facts ?? []).some(f => isDisputed(disputed, f.kind, f.key)) ? null : head0;      // a disputed headline number: the headline is left out
  const leadMovers = disputed.length ? (inp.movers ?? []).filter(m => !isDisputed(disputed, 'mkt_move', m?.key)) : inp.movers;
  let lead = story ? storyLead(story) : guide || programme === 'special' ? [] : pickLead({ ...inp, movers: leadMovers, pod, evening: date.hour >= 16, headKeys: head?.keys ?? (head?.key ? [head.key] : []) }, short ? 2 : 3); if (!story && lead.length === 3 && lead[2].score < 1.5) lead = lead.slice(0, 2);       // a weak third item is left out: two strong stories beat three
  const lines = story ? storyLines(story, lead) : leadLines(lead, when, date.doy % 3), leadKeys = lead.map(x => x.key).filter(Boolean);
  const ctxInp = { ...inp, leadKeys, pod };
  const build = list => {
    const total = list.length + 1, items = [], said = new Set(), looked = new Set();          // + the sign-off
    for (const l of lines) for (const x of sentences(l)) said.add(norm(x));
    const headText = head ? [head.say, head.means].filter(Boolean).join(' ') : '';
    for (const x of sentences(headText)) said.add(norm(x));
    list.forEach((s, i) => { s.num = i + 1; s.total = total; });
    // THE SPECIAL'S HOOK (owner 2026-12-12): its first spoken fact, what printed against what was expected, goes before the greeting (and is not said again); then why it matters
    const spHook = !guide && programme === 'special' ? (sentences(list.find(s => s.id === 'sprint')?.scenes?.[0]?.text ?? '')[0] ?? '') : '';
    if (spHook) said.add(norm(spHook));
    const spWhy = !guide && programme === 'special' ? specialWhy(release?.name, release?.ccy, { short }) : '';      // a Short (under 3 minutes) keeps the stakes line only
    items.push({ kind: 'open', title: guide ? 'THE VISUAL GUIDE' : programme === 'briefing' ? `THE ${part.toUpperCase()} BRIEFING` : `THE ${PROGRAMMES[programme].toUpperCase()}`, view: 'globe', cam: { region: 'world' }, hold: short ? 3 : 4.2, text: guide ? GUIDE_OPEN : [spHook, openerLine({ date, part, programme, head, release, when }), spWhy].filter(Boolean).join(' ') });
    // THE HEADLINE (the newsletter's one-line story), straight after the title: the market it names on its hourly chart behind the card (the daily feed runs a day behind, so yesterday's big day would be missing)
    if (head) items.push({ kind: 'headline', head, title: 'The Headline', view: head.key ? 'session' : 'globe', cam: head.key ? { chart: head.key, tf: '1h', back: head.day && pod !== 'evening' ? 1 : 0 } : { region: 'world' }, hold: 0.9, text: headText });
    confState.plainSaid = false;      // SCORE FEEDBACK (helixConfidence.js): at most one record phrase per programme; soft kinds are softened
    lead.forEach((x, i) => items.push({ kind: 'lead', idx: i, n: lead.length, lead: x, title: 'The Lead', view: 'globe', cam: x.key ? { focus: x.key } : { region: 'world' }, hold: 0.6, text: guide ? lines[i] : applyConfidence(lines[i], x.claim ? [x.claim] : [], conf, confState) }));
    for (const s of list) {
      const seg = { id: s.id, name: s.name, num: s.num, total }, def = SEGMENTS.find(x => x.id === s.id) ?? SPECIAL_SEGMENTS.find(x => x.id === s.id);
      items.push({ kind: 'bumper', seg, title: s.name, view: s.scenes[0].view, cam: null, hold: short ? 1.2 : 1.9, text: '' });
      s.scenes.forEach((sc, j) => {
        const src = sc.id === 'candles' ? (BUILTIN.candles(ctxInp)?.text ?? sc.text) : sc.text;          // the board's body knows what the lead already said
        const w = def?.words ?? words;      // a segment may carry a longer line (the evening's releases: several numbers each with its reaction)
        let body = dedupeBody(quick ? trimWords(src, w + 8) : src, said); if (quick) body = trimWords(body, w);
        if (def?.bodyless && j === 0 && !guide) body = '';
        if (body && !guide && LOOK_TEXT[sc.id] && !looked.has(sc.id) && (!short || !looked.size)) { looked.add(sc.id); const bs = sentences(body), k = Math.max(0, bs.findIndex(x => /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(x))); body = [...bs.slice(0, k + 1), LOOK_TEXT[sc.id], ...bs.slice(k + 1)].join(' '); }      // the voice says what is on screen, once per picture, after the scene's first number
        const figure = sc.figure && sc.figure.value ? sc.figure : keyFigure(body);
        let segue = '';
        const unitFig = figure && (String(figure.label ?? '').trim() || /[×%:]|bp|\bof\b/.test(String(figure.value))) ? speakFig(figure) : null;      // a bare number ("60" sessions) is not a headline
        if (guide) segue = '';
        else if (j === 0) { try { segue = def?.say?.({ inp: ctxInp, scene: sc, fig: unitFig, leadKeys, leadKinds: lead.map(x => x.kind) }) || s.segue; } catch (e) { segue = s.segue; } }
        const text = guide ? [segue, body].filter(Boolean).join(' ') : applyConfidence([segue, body].filter(Boolean).join(' '), sc.claims, conf, confState);
        if (text) items.push({ kind: 'scene', seg, scene: sc, title: sc.title, view: sc.view, cam: sc.cam, hold: 0.65, text, figure });
      });
    }
    const watch = !guide && programme === 'briefing' && pod === 'morning' ? watchLine(inp, story ?? inp.story ?? null) : '';
    items.push({ kind: 'close', seg: { id: 'signoff', name: 'Sign-off', num: total, total }, title: 'Sign-off', view: 'globe', cam: { region: 'world' }, hold: 2.5, text: guide ? GUIDE_CLOSE : [watch, signoffLine({ date, part, programme })].filter(Boolean).join(' '), date });
    return { items, total, totalSec: Math.round(items.reduce((a, x) => a + (x.text ? readSeconds(x.text) : 0) + (x.hold ?? 0), 0)) };
  };
  let segsUsed = segs, P = build(segsUsed.map(x => ({ ...x })));
  const budget = Math.max(60, Math.min(170, +budgetSec || SHORT_BUDGET_SEC)) * Math.max(0.75, Math.min(1.5, +rate || 1));      // the budget is in seconds at normal speed: a faster voice fits more of the programme in the same 2.5 minutes
  if (short) for (const id of (pod === 'evening' ? SHORT_DROP_EVENING : SHORT_DROP)) { if (P.totalSec <= budget) break; if (segsUsed.some(x => x.id === id)) { segsUsed = segsUsed.filter(x => x.id !== id); P = build(segsUsed.map(x => ({ ...x }))); } }
  const { items, total, totalSec } = P;
  return { guide, programme, date, lead, segments: segsUsed.map((s, i) => ({ id: s.id, name: s.name, num: i + 1, total, scenes: s.scenes.map(x => x.id) })), items, ticker: tickerItems(inp.rows ?? inp.movers ?? []), totalSec };
}

/** A briefing on a shut market: every line said as last priced (Friday's close, or the last session before 25 December or 1 January), the lead's cards too, and the header label "WEEK TO FRI 27 NOV · LAST PRICED" (never STALE). */
export function weekendPlan(P, nowMs) {
  const { day, holiday } = closedDay(nowMs), fix = t => (t == null ? t : weekendWords(t, day));
  const items = P.items.map(x => ({ ...x, title: fix(x.title), scene: x.scene ? { ...x.scene, title: fix(x.scene.title), panel: x.scene.panel ? { ...x.scene.panel, kicker: fix(x.scene.panel.kicker), title: fix(x.scene.panel.title) } : x.scene.panel } : x.scene, text: x.kind === 'open' ? `${x.text} ${holiday ? `It is ${holiday} and the markets are closed` : 'The markets are closed'}, so every price is ${day}'s close.` : fix(x.text),
    lead: x.lead ? { ...x.lead, headline: fix(x.lead.headline), sub: fix(x.lead.sub) } : x.lead, head: x.head ? { ...x.head, kicker: fix(x.head.kicker), headline: fix(x.head.headline), means: fix(x.head.means), say: fix(x.head.say) } : x.head }));
  return { ...P, items, lead: P.lead.map(l => ({ ...l, say: fix(l.say), text: fix(l.text), sub: fix(l.sub), headline: fix(l.headline) })), closed: true, weekLabel: lastPricedLabel(nowMs),
    totalSec: Math.round(items.reduce((a, x) => a + (x.text ? readSeconds(x.text) : 0) + (x.hold ?? 0), 0)) };
}

/** How long an item holds on screen with the voice off, at a speed: reading time plus its card hold. */
export const itemSeconds = (item, rate = 1) => ((item?.text ? readSeconds(item.text) : 0) + (item?.hold ?? 0)) / (rate > 0 ? rate : 1);

/** "2 min 10 s" / "45 s". */
export const durText = s => { const t = Math.max(0, Math.round(s)); return t >= 60 ? `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}` : `${t} s`; };

// ── the ticker crawl ──
/** The crawl: every desk market from the candle rows, biggest against its usual move first: { key, label, arrow, pct, x, tone, capped }. Rows with no number are dropped. */
export function tickerItems(rows, max = 40) {
  return (Array.isArray(rows) ? rows : []).filter(r => r && r.key && fin(r.oc) && fin(r.ratio)).sort((a, b) => Math.abs(b.ratio) - Math.abs(a.ratio)).slice(0, max)
    .map(r => ({ key: r.key, label: marketName(r.key, { short: true }), arrow: r.tone === 'quiet' ? '•' : r.ratio > 0 ? '▲' : '▼', pct: pctFig(r.oc), x: timesFig(r.ratio), tone: r.tone === 'quiet' ? 'quiet' : r.ratio > 0 ? 'up' : 'dn' }));
}
/** The crawl as one plain line (what a screen reader gets): "Gold ▲ +2.1% 2.4× usual  ·  ...". */
export const tickerText = items => items.map(i => `${i.label} ${i.arrow} ${i.pct} ${i.x} usual`).join('  ·  ');

// ── subtitles ──
/**
 * A spoken line cut into broadcast subtitles (one or two short lines on screen at a time): [{ text, from, to }] with from/to as fractions 0..1 of the line, by word count.
 * Sentences are kept whole when short; a long one is cut at a comma or semicolon near the middle, else every maxWords words.
 */
export function subtitleChunks(text, maxWords = 14) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim(); if (!s) return [];
  const out = [];
  const push = t => { const w = t.split(' ').filter(Boolean); if (!w.length) return; if (w.length <= maxWords) { out.push(t.trim()); return; }
    const mid = w.length / 2; let best = -1, bd = 1e9; w.forEach((x, i) => { if (/[,;:]$/.test(x) && i < w.length - 2 && Math.abs(i + 1 - mid) < bd) { bd = Math.abs(i + 1 - mid); best = i + 1; } });
    if (best > 2 && bd < w.length * 0.3) { push(w.slice(0, best).join(' ')); push(w.slice(best).join(' ')); return; }
    const k = Math.ceil(w.length / Math.ceil(w.length / maxWords)); for (let i = 0; i < w.length; i += k) out.push(w.slice(i, i + k).join(' ')); };
  for (const sen of s.split(/(?<=[.!?])\s+/)) push(sen);
  const n = out.map(t => t.split(' ').length), tot = n.reduce((a, b) => a + b, 0); let acc = 0;
  return out.map((t, i) => { const from = acc / tot; acc += n[i]; return { text: t, from, to: acc / tot }; });
}
/** The chunk on screen at fraction p of the line (the last one holds if the voice runs on). */
export const chunkAt = (chunks, p) => (chunks.length ? chunks.find(c => p < c.to) ?? chunks[chunks.length - 1] : null);
