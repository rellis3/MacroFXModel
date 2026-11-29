// js/terminal/showCore.js: the pure half of Jarvis's SHOW: a narrated, directed tour of the morning. It turns today's data into a list of scenes; each scene says which view to show, where the camera goes
// and what Jarvis says. The director (jarvisModShow.js) moves on when the narration FINISHES, never on a timer, so the voice always leads the picture. No model call: the words are templates over numbers.
// DESCRIPTION ONLY. The only direction said is the desk's (its book's current call per market); the bias engine is said only as evidence under it, never as a direction of its own.
import { spokenName } from './jarvisNames.js';
/** A market in spoken words: Nasdaq, gold, Euro Dollar. */
export const spoken = k => spokenName(k);
const pct = v => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))} percent`;
const dayWord = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' }).format(d);
const greeting = d => { const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }).format(d); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

// Extra scenes: a module registers { id, after, prepare?(api) -> data, build(inp, data) -> scene | null }. `after` is the id of the scene it follows ('candles', 'lean', 'chain' ...). The scene may carry
// enter?(api) and motion?(api, p) (p runs 0..1 over the line's estimated length) so it can steer its own view. buildScenes() never throws because of a hook.
export const SHOW_HOOKS = [];
/** The scenes of the quick MORNING BRIEF (about two minutes). Everything else is in the FULL TOUR. */
export const QUICK_IDS = new Set(['wake', 'movers', 'candles', 'lean', 'book', 'chain', 'chainfly', 'reactor', 'ahead', 'dayahead', 'close']);
export const registerShowScene = h => { if (h?.id && typeof h.build === 'function' && !SHOW_HOOKS.some(x => x.id === h.id)) SHOW_HOOKS.push(h); return h; };

/** Reading time in seconds for a line when nobody is speaking it (about 2.6 words a second, never under 2 seconds). */
export const readSeconds = text => Math.max(2, String(text ?? '').split(/\s+/).filter(Boolean).length / 2.6);

/**
 * The scenes. in = { now: Date, movers: candleRows[] (biggest first), board: boardSummary, chain: { holding, broken, quiet, headline } | null, radar: radarRank items | null,
 *                    events: [string] | null, memory: number | null }.
 * Each scene: { id, title, view: 'globe'|'candles'|'skyline'|'bubbles', cam: { ... } | null, text }.
 */
export function buildScenes(inp = {}) {
  const now = inp.now ?? new Date(), mv = inp.movers ?? [], bd = inp.board ?? null, ch = inp.chain ?? null, ev = inp.events ?? [], sc = [];
  sc.push({ id: 'wake', title: 'Good morning', view: 'globe', cam: { region: 'world' }, text: `${greeting(now)}. It is ${dayWord(now)}. Here is where things stand.` });
  if (mv.length) {
    const top = mv.slice(0, 3).map(m => `${spoken(m.key)} ${m.ratio > 0 ? 'up' : 'down'} ${pct(m.oc)}`);
    sc.push({ id: 'movers', title: 'The biggest moves', view: 'globe', cam: { focus: mv[0].key }, text: `The biggest moves against their own normal: ${list(top)}.` });
    sc.push({ id: 'candles', title: 'Today as candles', view: 'candles', cam: { fly: true }, text: `Today as candles: green above the floor, red below, sized against each market's usual move. ${bd ? `${bd.up} up, ${bd.dn} down, ${bd.quiet} barely moving.` : ''}` });
  }
  // ONE VOICE (owner, 2026-11-29: "Jarvis should only show the direction of the desk"): the direction scene is the desk book's current calls (boardSummary over callOfRecord's current
  // cards). The bias engine is said only as evidence under them; with no book there is no direction scene at all. The id stays 'lean' because other scenes are placed after it.
  if (bd && bd.haveCall) {
    const upd = bd.updated ? ` ${bd.updated === 1 ? 'One call was' : `${bd.updated} calls were`} changed at the session update${bd.updated === 1 ? '' : 's'}.` : '';
    const ev = bd.ev?.total ? ` As evidence only, the bias engine agrees with the desk on ${bd.ev.agrees} of ${bd.ev.total}.` : '';
    sc.push({ id: 'lean', title: "The desk's calls", view: 'candles', cam: { fly: true, calls: true }, text: `Over each candle, the desk's own call from its book: long on ${bd.long}, short on ${bd.short}, flat on ${bd.flat}.${upd}${ev}` });
  }
  if (ch) {
    const head = ch.headline ? ch.headline.replace(/\s+/g, ' ') : `${ch.holding} links are holding and ${ch.broken} are broken.`;
    sc.push({ id: 'chain', title: 'The chain', view: 'skyline', cam: { drift: true }, text: `Now the chain. ${head}` });
  }
  if (ev.length) sc.push({ id: 'ahead', title: 'The day ahead', view: 'globe', cam: { region: 'world' }, text: `Looking ahead today: ${list(ev.slice(0, 4))}.` });
  for (const h of SHOW_HOOKS) {
    try {
      const x = h.build(inp, inp.extra?.[h.id] ?? null); if (!x || !x.text) continue;
      let at = sc.findIndex(y => y.id === h.after); at = at < 0 ? sc.length : at + 1; sc.splice(at, 0, { id: h.id, title: x.title ?? h.id, view: x.view ?? 'globe', cam: x.cam ?? null, text: x.text, enter: x.enter, motion: x.motion, figure: x.figure ?? null });
    } catch (e) { /* a scene must never stop the show */ }
  }
  sc.push({ id: 'close', title: 'Standing by', view: 'globe', cam: { region: 'world' }, text: 'That is the picture. Description, not advice. I am watching.' });
  const has = id => sc.some(x => x.id === id);
  const fly = has('chainfly') || has('reactor');      // a 3D chain scene replaces the skyline-blocks chain scene in the brief; the REACTOR, when present, replaces the fly-through too
  const drop = x => (fly && x.id === 'chain') || (has('reactor') && x.id === 'chainfly') || (has('dayahead') && x.id === 'ahead');
  return inp.mode === 'full' ? sc : sc.filter(x => QUICK_IDS.has(x.id) && !drop(x));
}

/** Recorder formats to try, best first: MP4 (plays everywhere: WhatsApp, Telegram, phones) where the browser can write it, else WebM. */
export const RECORD_TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
/** The first type the browser supports (isSupported = MediaRecorder.isTypeSupported), with its file extension; null when it supports none. */
export function pickRecorderType(isSupported) {
  const t = RECORD_TYPES.find(x => { try { return isSupported(x); } catch (e) { return false; } });
  return t ? { mime: t, ext: t.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
}
