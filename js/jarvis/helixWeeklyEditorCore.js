// js/jarvis/helixWeeklyEditorCore.js: the pure half of the WEEKLY EDITOR (owner 2026-12-12: "should the weekly reports be a little more animated ... more human interest ...
// the analysis the same, but a more layered approach over the top of why things happened"; then "don't have to use the word explode, but humanise the analysis").
// One model call a week writes the words of the written weekly over the SAME week block the Saturday video reads (js/helixRoutes.js weekBlock -> helixWeekCore buildWeek)
// and the digest's own rows. The same guards as the Letter's Editor (helixEditorCore guardText): every number must be in the pack, no trade wording, no hype verbs,
// no cause claims. A field that does not survive is left out and the page shows the tables alone.
//
//   weeklyPack(week, digest, extra)  the numbers and words the Editor may use
//   WEEKLY_SYSTEM, weeklyPrompt      the brief and the prompt
//   applyWeekly(out, pack)           the reply through the guards: { v, fields, dropped, ok }
// DESCRIPTION ONLY: what was expected, what happened, how markets took it, the story told about it. Never a forecast, a direction or a trade.
import { allowedNumbers, guardText } from './helixEditorCore.js';
import { plainMarket } from '../terminal/jarvisNames.js';

export const WEEKLY_VERSION = 1;
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const r = (v, d = 2) => (fin(v) ? Math.round(+v * 10 ** d) / 10 ** d : null);
const nm = k => { try { return plainMarket(k) || k; } catch { return k; } };

/**
 * The pack: week = buildWeek() (the video's block) or null; digest = buildDigest() (the written page's rows); extra = { stories: [{ date, part, headline, text }] }
 * (the week's Letter stories, already through the Letter's guards). Trimmed to what a writer needs.
 */
export function weeklyPack(week, digest, extra = {}) {
  const w = week?.ok ? week : null, d = digest?.ok ? digest : null;
  return {
    week: { from: w?.from ?? d?.week?.from ?? null, to: w?.to ?? d?.week?.to ?? null, label: d?.week?.label ?? w?.label ?? null },
    scoreboard: (w?.moves ?? []).slice(0, 16).map(m => ({ market: nm(m.key), week_change_pct: r(m.oc, 2), vs_usual_week_change: r(m.moveX, 1), week_range_pct: r(m.hl, 2), vs_usual_week_range: r(m.rangeX, 1) })),
    breadth: w?.breadth ?? null,
    biggest_days: (d?.moves ?? []).slice(0, 8).map(m => ({ market: nm(m.key), day: m.date, day_change_pct: r(m.oc, 2), vs_usual_day: r(m.vsUsual, 1) })),
    days: (w?.days ?? []).map(x => ({ day: x.label ?? x.date, top_market: nm(x.key), change_pct: r(x.oc, 2), vs_usual: r(x.x, 1), programme_headline: x.headline ? clip(x.headline, 160) : null })),
    releases: (w?.releases ?? []).slice(0, 16).map(x => ({ day: x.date, time: x.time, ccy: x.ccy, release: x.event, actual: x.actual ?? null, forecast: x.forecast ?? null, previous: x.previous ?? null,
      surprise_sd: x.z ?? null, reaction: (x.react ?? x.reactions ?? []).slice?.(0, 2)?.map?.(q => ({ market: nm(q.key), half_hour_pct: r(q.m30, 2), to_close_pct: r(q.mClose, 2), vs_usual_half_hour: r(q.x30, 1) })) ?? null })),
    reactions_said: (d?.reactions ?? []).map(x => ({ day: x.date, text: clip(x.text, 500) })),
    central_banks: w?.cb ? { decisions: w.cb.decisions ?? [], priced_change: w.cb.priced ?? [], next: (w.cb.next ?? []).slice(0, 4) } : null,
    rates_credit: w?.rates ?? null,
    positioning: w?.cot ? { asOf: w.cot.asOf ?? null, rows: (w.cot.rows ?? []).slice(0, 8) } : null,
    chain: w?.chain ?? (d?.chain ? { broke: d.chain.broke, healed: d.chain.healed, stillBroken: d.chain.stillBroken, days: d.chain.days } : null),
    scorecard: w?.score ?? null,
    next_week: (w?.next ?? d?.next ?? []).slice(0, 5),
    daily_stories: (extra.stories ?? []).slice(0, 10).map(s => ({ day: s.date, part: s.part, headline: clip(s.headline, 140), text: clip(s.text, 700) })),
  };
}

/** The Weekly Editor's brief. */
export const WEEKLY_SYSTEM = `You are the Helix Editor writing THE WEEK, the weekend review in The Helix Letter: a free markets letter for a small group of friends who are NOT traders.
You turn a trading desk's measured week into a story a curious normal person enjoys and understands. The analysis is fixed; your job is the human layer over it.

THE LAYERS, for each thing that mattered:
1. What people expected beforehand (the forecast, what was priced, the odds).
2. What happened (the print, the decision, the surprise sized against its own past).
3. How markets took it (the move after, against its usual size for that time or that week).
4. The story people told about it, and one plain line on whether the numbers fit that story.
Then THE PUZZLE: where expectation and reaction disagreed. That is usually the most interesting thing in the week.

MAKE IT HUMAN (the owner's rule): warmth comes from people, stakes and how markets work, never from big verbs.
- People: who was on which side when the data says so (speculators crowded into a bet, bond investors asking more to lend, central bankers, dealers hedging).
- Stakes: one plain line on why a normal person might care, only where true (petrol, mortgages, savings rates, holiday money).
- Mechanism: say how a market works when it explains a move. Matt Levine's plain wit, Brent Donnelly's straight talk, John Authers' one number per point.
- Shape: a set-up, what happened, and the twist. Admit when the week was muddled: "nobody has a tidy explanation for this one" is allowed and often true.

HARD RULES (a pure-code checker deletes any sentence that breaks them):
1. NUMBERS: only numbers that appear in the data. You may round. Never compute or invent one. Small counts may be words.
2. NO TRADING ADVICE: no buy/sell/long/short, targets, stops, entries, trade ideas, "bullish"/"bearish". Mechanisms are fine.
3. NO FORECASTS of direction. Next week is what is on the calendar and what is priced, never what will happen.
4. NO HYPE: no "exploded", "soared", "plunged", "crashed", "skyrocketed". A move is as big as its multiple of usual says: about usual is ordinary, twice usual is a big week, three times or more is rare.
5. NEVER SAY NEWS CAUSED A MOVE: timing is not proof. Write "came straight after", "the market took it as", "coincided with".
6. Plain English, British spelling, short sentences; explain any trader term the first time in a few words. No exclamation marks, no emojis.
7. Never comment on the data itself (missing rows, feeds, tallies); leave out what is missing.
8. QUOTE THE CORE: core_facts holds the site's own words and figures. A risk word, credit, a yield, the curve, a policy rate, what is priced or today's strongest currency is said as core_facts says it, with its date, or left out; never your own label for it.

OUTPUT: JSON only, exactly this shape:
{
 "headline": "at most 12 words",
 "dek": "two sentences, at most 45 words: the week in one thought",
 "story": { "title": "at most 10 words", "text": "at most 230 words: the week's thread, set-up to twist" },
 "puzzle": { "title": "at most 10 words", "text": "at most 90 words: where expectation and reaction disagreed, and the honest best explanation" },
 "layers": [ { "title": "at most 8 words", "expected": "at most 35 words", "happened": "at most 35 words", "reaction": "at most 35 words", "story_told": "at most 45 words: the explanation going round, and whether the numbers fit it" } ],   // 2 or 3, the week's biggest events, most important first
 "people": "at most 80 words: who was positioned where and what the week meant for them (from positioning), or null",
 "days": [ { "day": "the day label given", "text": "at most 40 words" } ],   // one per day given, same order
 "next": "at most 60 words: what is on next week's calendar and what is priced, no forecast",
 "signoff": "one short dry closing line, no numbers"
}`;

export function weeklyPrompt(pack) {
  return `The measured week for THE WEEK (${pack.week.label ?? `${pack.week.from} to ${pack.week.to}`}). Write the words from this and nothing else.\n\n${JSON.stringify(pack)}\n\nReturn the JSON object only.`;
}

const BUDGET = { headline: 14, dek: 55, title: 12, story: 260, puzzle: 105, part: 42, told: 52, people: 95, day: 48, next: 72, signoff: 25 };
const fit = (s, n) => { const w = String(s ?? '').trim().split(/\s+/); return w.length <= n ? w.join(' ') : w.slice(0, n).join(' ').replace(/[,;:]$/, '') + '…'; };

/** The reply through the guards. ok = a headline, the story and at least two layers survived. */
export function applyWeekly(out, pack) {
  const allowed = allowedNumbers(pack), dropped = [], g = (t, n, where) => { if (typeof t !== 'string') return ''; const x = guardText(t, allowed); x.dropped.forEach(q => dropped.push({ ...q, where })); return x.text ? fit(x.text, n) : ''; };
  const f = {};
  const h = g(out?.headline, BUDGET.headline, 'headline'); if (h) f.headline = h.replace(/[.]$/, '');
  const dek = g(out?.dek, BUDGET.dek, 'dek'); if (dek) f.dek = dek;
  if (out?.story) { const t = g(out.story.text, BUDGET.story, 'story'); if (t) f.story = { title: g(out.story.title, BUDGET.title, 'story.title') || null, text: t }; }
  if (out?.puzzle) { const t = g(out.puzzle.text, BUDGET.puzzle, 'puzzle'); if (t) f.puzzle = { title: g(out.puzzle.title, BUDGET.title, 'puzzle.title') || null, text: t }; }
  const layers = (Array.isArray(out?.layers) ? out.layers : []).slice(0, 3).map((x, i) => ({ title: g(x?.title, BUDGET.title, `layer${i}.title`), expected: g(x?.expected, BUDGET.part, `layer${i}.expected`),
    happened: g(x?.happened, BUDGET.part, `layer${i}.happened`), reaction: g(x?.reaction, BUDGET.part, `layer${i}.reaction`), told: g(x?.story_told, BUDGET.told, `layer${i}.told`) })).filter(x => x.title && x.happened);
  if (layers.length) f.layers = layers;
  const ppl = g(out?.people, BUDGET.people, 'people'); if (ppl) f.people = ppl;
  const dayIds = new Set((pack.days ?? []).map(x => x.day));
  const days = (Array.isArray(out?.days) ? out.days : []).filter(x => dayIds.has(x?.day)).map(x => ({ day: x.day, text: g(x.text, BUDGET.day, `day:${x.day}`) })).filter(x => x.text);
  if (days.length) f.days = days;
  const nx = g(out?.next, BUDGET.next, 'next'); if (nx) f.next = nx;
  const so = g(out?.signoff, BUDGET.signoff, 'signoff'); if (so) f.signoff = so;
  return { v: WEEKLY_VERSION, fields: f, dropped: dropped.slice(0, 40), ok: !!(f.headline && f.story && (f.layers?.length ?? 0) >= 2) };
}
