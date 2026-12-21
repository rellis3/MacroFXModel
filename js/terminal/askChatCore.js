// js/terminal/askChatCore.js: the PURE half of the desk terminal's Ask panel (owner 2026-12-21: "feels like a modal which asks a question instead of a
// conversation with an AI - how do I ask follow up questions about the thread"). No DOM, no fetch, no clock (pass `now`). The view is askChat.js.
//
// The server already remembers the conversation (KV desk_ask_memory_v1, js/deskAskAgent.js MEMORY_*), so a follow-up like "and gold?" has always worked;
// what was missing was the thread ON SCREEN: the old box wiped the last answer with every question and forgot everything when it closed. This keeps the
// thread in this browser (localStorage), cut to the same length and age as the server's memory so what is on screen is what Helix still remembers.
// "New chat" clears both.
export const THREAD_KEY = 'deskAskThread:v1';
export const KEEP = 30;          // turns kept: js/deskAskAgent.js MEMORY_KEEP
export const HOURS = 72;         // older turns are dropped: js/deskAskAgent.js MEMORY_HOURS

const str = (v, n) => String(v ?? '').slice(0, n);
const list = (v, n, len) => (Array.isArray(v) ? v.slice(0, n).map(x => str(x, len)) : []);

/** One stored turn, cleaned: anything that is not a turn is dropped (null). */
export function cleanTurn(t) {
  if (!t || typeof t !== 'object' || !Number.isFinite(+t.at) || !str(t.q, 1).trim()) return null;
  const state = t.state === 'done' || t.state === 'error' ? t.state : 'lost';   // a turn stored while waiting was cut off by a reload
  return {
    id: str(t.id, 40) || `t${+t.at}`, at: +t.at, q: str(t.q, 800), spoken: !!t.spoken, who: str(t.who, 20), deep: !!t.deep, state,
    answer: str(t.answer, 12000), error: state === 'lost' ? 'The page was reloaded before the answer arrived. Ask again.' : str(t.error, 400),
    name: str(t.name, 40), sources: list(t.sources, 20, 160), steps: list(t.steps, 30, 200), still: list(t.still, 12, 60),
    meta: str(t.meta, 200), serverAt: t.serverAt ?? null, vote: t.vote === 'up' || t.vote === 'down' ? t.vote : null,
  };
}

/** The thread from a store: cleaned, the old turns dropped, at most KEEP. A blocked or broken store gives []. */
export function loadThread(store, now) {
  let raw = null; try { raw = JSON.parse(store?.getItem(THREAD_KEY) ?? 'null'); } catch { raw = null; }
  return (Array.isArray(raw) ? raw : []).map(cleanTurn).filter(t => t && now - t.at <= HOURS * 3600e3).slice(-KEEP);
}
export function saveThread(store, turns) { try { store?.setItem(THREAD_KEY, JSON.stringify(turns.slice(-KEEP))); return true; } catch { return false; } }

/** A question just asked: a new waiting turn at the end. */
export function addQuestion(turns, { id, at, q, spoken = false, who = '', deep = false }) {
  return [...turns, { id, at, q: str(q, 800), spoken: !!spoken, who: str(who, 20), deep: !!deep, state: 'wait', answer: '', error: '', name: '', sources: [], steps: [], still: [], meta: '', serverAt: null, vote: null }].slice(-KEEP);
}

/** The line under an answer: who answered, what kind of answer, the model and how long it took. */
export function metaLine(r) {
  if (!r?.ok) return '';
  return [r.who && r.who !== 'helix' ? r.name : '', r.fast ? 'quick catch-up' : '', r.remembered ? `remembers ${r.remembered} earlier` : '', r.deep ? 'deep' : '', r.model ?? '', r.web ? 'web on' : '',
    r.timing?.totalMs ? `${Math.round(r.timing.totalMs / 1000)} s` : ''].filter(Boolean).join(' · ');
}

/** The server's reply (or a failure) put on its waiting turn. */
export function settle(turns, id, r) {
  return turns.map(t => (t.id !== id ? t : r?.ok
    ? { ...t, state: 'done', answer: str(r.answer, 12000), name: r.who && r.who !== 'helix' ? str(r.name, 40) : '', sources: list(r.sources, 20, 160), steps: list(r.steps, 30, 200), still: list(r.check?.still, 12, 60), meta: metaLine(r), serverAt: r.at ?? null }
    : { ...t, state: 'error', error: str(r?.error ?? 'No answer came back.', 400), steps: list(r?.steps, 30, 200) }));
}
export const setVote = (turns, id, vote) => turns.map(t => (t.id === id ? { ...t, vote } : t));

/** What to show when nothing has been asked yet. */
export const STARTERS = [
  'What has changed since I last looked?',
  'What matters most today, and why?',
  'What moved overnight, and was any of it unusual?',
  'Walk me through the risk state in plain words.',
];

const FOLLOW = [
  ['Say that more simply.', a => a.length > 500],
  ['What would change the picture?', a => !/What would change the picture/i.test(a)],
  ['What is the evidence for that, and how sure are we?', a => !/How sure:/i.test(a)],
  ['Has this happened before? What followed?', () => true],
  ['Which numbers on the desk should I watch for this?', () => true],
  ['Go deeper on that.', a => a.length <= 500],
];
/** Follow-ups offered under the latest answer: the ones that fit it and were not already asked in this thread. At most `n`. */
export function followUps(turns, n = 4) {
  const last = turns.at(-1); if (!last || last.state !== 'done') return [];
  const asked = new Set(turns.map(t => t.q.trim().toLowerCase()));
  return FOLLOW.filter(([q, fits]) => fits(last.answer) && !asked.has(q.toLowerCase())).slice(0, n).map(([q]) => q);
}

const LABELS = /(^|\n)(Bottom line|Why|Think of it like|In context|What the market already thinks|What would change the picture|How sure):/g;
/** An answer as HTML: escaped, its section labels in bold, one paragraph per blank line. `esc` escapes text for HTML. */
export function answerHtml(text, esc) {
  return String(text ?? '').trim().split(/\n{2,}/).map(p => `<p>${esc(p).replace(LABELS, (_, n, l) => `${n}<b>${l}:</b>`).replace(/\n/g, '<br>')}</p>`).join('');
}

/** The waiting line: what Helix is doing, by how long it has been. */
export function waitText(secs, deep) {
  if (deep) return secs < 20 ? 'Looking things up' : secs < 60 ? 'Checking both sides' : 'Thinking it through (deep can take a few minutes)';
  return secs < 8 ? 'Looking things up' : secs < 25 ? 'Reading what it found' : secs < 50 ? 'Writing the answer' : 'Still working (up to a minute)';
}

/** The clock time of a turn in London, "09:42"; with the day when it is not today. */
export function turnTime(at, now) {
  const d = new Date(at), hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const day = x => new Date(x).toLocaleDateString('en-GB', { timeZone: 'Europe/London' });
  return day(at) === day(now) ? hm : `${d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Europe/London' })} ${hm}`;
}
