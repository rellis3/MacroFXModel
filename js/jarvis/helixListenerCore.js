// js/jarvis/helixListenerCore.js: THE LISTENER (owner idea, 2026-12-19: "play the script through an agent who is like me and doesn't know things, to make sure it
// can understand the outcome ... validate the outcome before we build the video / podcasts"). SHADOW: it records, it never blocks a programme.
//
// The claims checker asks "is each sentence true?". The listener asks "what does someone believe after hearing it?". On 18 Dec 2026 every number in the morning
// story was true, yet a listener would have come away thinking trouble was coming (the Fed's reverse repo cushion "nearly empty", with the Fed adding cash and the
// tight days on tax dates left out). Two calls:
//   1. LISTENER: reads ONLY the script, as a capable non-trader, and says what they took away, how it left them feeling, and what they did not follow.
//      It never sees what was meant, so it cannot be steered.
//   2. JUDGE: compares that takeaway with what the desk meant (the story's thesis, or the episode's stated subject) and says whether they match, and if a
//      listener would be misled, how the script could close the gap.
// Pure: prompts, packing and validation. The server (server.js _listen) makes the calls and stores the result.

export const LISTENER_VERSION = 1;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

export const LISTENER_SYSTEM = `You are a listener. You are a capable, curious adult: you run your own business, you follow the news, and you like hearing about markets, but you are not a trader and have no finance training. You know what interest rates, inflation and the stock market are in everyday terms, and nothing more technical.

You will be given the script of a short markets programme. Read it the way you would hear it once, then say honestly what you took from it. Use ONLY what the script says: if it uses a term without explaining it, you do not know what that term means, and you say so. Do not fill gaps from your own knowledge, and do not be generous: if a line left you worried or confused, say that.

Reply with JSON only, exactly this shape:
{
 "takeaway": "two or three sentences in your own words: what is going on, and what it means for an ordinary person",
 "feeling": "one of: calm, curious, uneasy, alarmed",
 "feeling_why": "one sentence: which part of the script made you feel that",
 "lost": [ { "quote": "a few words from the script you did not follow", "why": "what you did not understand" } ],
 "would_think": "one sentence: what you would now think about doing or watching, if anything"
}
"lost" has at most five entries, and is empty if you followed everything.`;

export const JUDGE_SYSTEM = `You compare what a programme MEANT listeners to take away with what an ordinary non-trader listener ACTUALLY took away after hearing it once.

Judge the meaning, not the wording. A listener who is more worried than the programme meant (for example, who heard a description of tight markets as a warning of a crisis), or who takes a description as advice to act, has been misled even if every fact they repeat is right. A listener who missed a minor detail but got the point has not.

Reply with JSON only:
{
 "verdict": "match, partial or mismatch",
 "misled": "none, mild or serious: how far the listener's belief or feeling is from what was meant",
 "gap": "one sentence: the difference, or empty when they match",
 "fix": "one sentence: what the script should add or change to close the gap, or empty"
}`;

/** The listener's prompt: the script only. text = the script (lines may carry a speaker). */
export function listenerPrompt({ what, text }) {
  return `Programme: ${clip(what, 120)}.\n\nThe script:\n\n${clip(text, 24_000)}\n\nWhat did you take away? Reply with the JSON.`;
}

/** The judge's prompt: what was meant, and the listener's reply. */
export function judgePrompt({ what, intended, heard }) {
  return `Programme: ${clip(what, 120)}.\n\nWHAT IT MEANT listeners to take away:\n${clip(intended, 2_000)}\n\nWHAT THE LISTENER TOOK AWAY (their own JSON reply):\n${JSON.stringify(heard)}\n\nReply with the JSON.`;
}

const FEEL = new Set(['calm', 'curious', 'uneasy', 'alarmed']), VERDICT = new Set(['match', 'partial', 'mismatch']), MISLED = new Set(['none', 'mild', 'serious']);

/** Validates the listener's reply; null when unusable. */
export function cleanHeard(o) {
  if (!o || typeof o !== 'object' || !String(o.takeaway ?? '').trim()) return null;
  const feeling = String(o.feeling ?? '').toLowerCase().trim();
  return { takeaway: clip(o.takeaway, 700), feeling: FEEL.has(feeling) ? feeling : null, feeling_why: clip(o.feeling_why, 300),
    lost: (Array.isArray(o.lost) ? o.lost : []).slice(0, 5).map(x => ({ quote: clip(x?.quote, 140), why: clip(x?.why, 200) })).filter(x => x.quote),
    would_think: clip(o.would_think, 300) };
}

/** Validates the judge's reply; null when unusable. */
export function cleanJudged(o) {
  const verdict = String(o?.verdict ?? '').toLowerCase().trim(), misled = String(o?.misled ?? '').toLowerCase().trim();
  if (!VERDICT.has(verdict)) return null;
  return { verdict, misled: MISLED.has(misled) ? misled : null, gap: clip(o.gap, 300), fix: clip(o.fix, 300) };
}

/** The morning story as the listener hears it (the parts spoken on the video), and what it meant (the thesis and its test). */
export function storyScript(story) {
  const s = story ?? {};
  const text = [s.thesis?.headline && `${s.thesis.headline}.`, s.thesis?.say, ...(s.stories ?? []).map(x => `${x.title}. ${x.say}`), s.against && `What would show this wrong: ${s.against}`, s.question && `The open question: ${s.question}`].filter(Boolean).join('\n\n');
  const intended = [s.thesis?.headline, s.thesis?.say, s.against && `It would be shown wrong if: ${s.against}`].filter(Boolean).join(' ');
  return { text, intended };
}

/** A podcast script as the listener hears it ("HOST: ..." lines), and what it meant (its title, description and chapters, or the week's stories). */
export function podcastScript(out, { kind = 'daily', stories = null } = {}) {
  const segs = Array.isArray(out?.segments) ? out.segments : [];
  const text = segs.map(x => `${x.speaker ?? ''}: ${x.text ?? ''}`).join('\n');
  const chapters = [...new Set(segs.map(x => x.chapter).filter(Boolean))];
  const meant = [out?.episodeTitle && `Episode: ${out.episodeTitle}.`, out?.desc, out?.topic && `Subject: ${typeof out.topic === 'string' ? out.topic : out.topic?.title ?? ''}.`,
    chapters.length && `It covers: ${chapters.join(', ')}.`, ...(stories ?? []).slice(-5).map(d => d?.story?.thesis?.headline && `The desk's story on ${d.date}: ${d.story.thesis.headline}.`),
    'It is description and education, not advice and not a forecast.'].filter(Boolean).join(' ');
  return { text, intended: meant || `A ${kind} markets programme: description and education, not advice.` };
}

/** One line for logs and the review: verdict, how misled, the feeling. */
export const listenerLine = r => (r?.judged ? `${r.judged.verdict}${r.judged.misled && r.judged.misled !== 'none' ? ` (${r.judged.misled}ly misled)` : ''}, listener ${r.heard?.feeling ?? '?'}${r.judged.gap ? `: ${r.judged.gap}` : ''}` : r?.error ? `listener failed: ${r.error}` : 'no listener');
