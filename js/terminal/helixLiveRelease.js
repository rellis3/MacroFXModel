// js/terminal/helixLiveRelease.js: RELEASE MODE's half of Helix Live's presenter (pure). v = /api/core/release-mode (js/core/releaseMode.js).
//   relItem(v, kind, now)   one screen as a broadcast item: 'pre' (countdown and history), 'wait' (due, not in yet), 'num' (the number), 'board' (the moves)
//   nextRelease(v, ...)     which of them the channel should show now, or null to carry on with the programme
// History is told as counts with the desk's own test beside it. No line says which way next, and a number that is late says so.
import { capStarts, plainCurrency, marketName } from './jarvisNames.js';
import { londonTime } from './helixLiveCore.js';

const MIN = 60_000, fin = v => typeof v === 'number' && Number.isFinite(v), sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
export const RECORD = { ids: { 'post-release-momentum-pooled': 'NULL', 'release-book': 'VALIDATED' } };
export const HOLD_BEFORE = 2 * MIN, LATE = 6 * MIN;
export const relKey = v => (v?.ms ? `${v.ms}|${v.lead?.event}` : null);
/** 9:59, 0:07. */
export const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Size of a surprise in words, by the release's own history. */
export const sizeWord = z => (!fin(z) ? '' : Math.abs(z) >= 2 ? 'a large surprise by its own history' : Math.abs(z) >= 1 ? 'a clear surprise by its own history' : Math.abs(z) >= 0.5 ? 'a small surprise by its own history' : 'about in line');
const name = l => `${l.ccy} ${l.event}`, vs = l => (l.estimate ? `forecast ${l.estimate}` : 'no forecast on file'), dirWord = d => (d === 'above' ? 'above forecast' : d === 'below' ? 'below forecast' : 'in line with forecast');
export const lagText = s => (!fin(s) ? '' : s < 90 ? `read ${s} seconds after the release` : `read ${Math.round(s / 60)} minutes after the release`);

export function relItem(v, kind, now) {
  const l = v?.lead; if (!l) return null; const left = v.ms - now, up = left > 0;
  const b = { id: `rel|${kind}|${v.ms}|${now}`, kind: 'segment', seg: 'release', rel: kind, scene: kind === 'pre' ? 'relpre' : kind === 'wait' ? 'relwait' : kind === 'num' ? 'relnum' : 'relboard', pri: 0, at: v.ms, focus: null, data: v, record: v.caveat }, size = v.size?.x30 ? `The first half hour has usually been ${v.size.x30.toFixed(1)} times a normal one on ${marketName(v.size.key)}.` : '';
  if (kind === 'pre') { const soon = left <= 90 * MIN; return { ...b, kicker: v.active ? 'RELEASE COMING' : 'NEXT BIG RELEASE', headline: `${name(l)} at ${londonTime(v.ms)} London`, sub: [vs(l), l.prev && `previous ${l.prev}`, v.others.length && `with ${v.others.length} more at the same minute`].filter(Boolean).join(' · '), record: size ? v.caveat : null,
    say: capStarts(`${soon ? `In ${Math.max(1, Math.round(left / MIN))} ${Math.round(left / MIN) <= 1 ? 'minute' : 'minutes'}` : `At ${londonTime(v.ms).replace(':', ' ')} London time`}: ${l.event}, for the ${plainCurrency(l.ccy)}.${l.estimate ? ` The forecast is ${l.estimate}${l.prev ? `, against ${l.prev} last time` : ''}.` : ''}${size ? ` ${size}` : ''}`) }; }
  if (kind === 'wait') return { ...b, record: null, kicker: 'DUE NOW', headline: `${name(l)}: waiting for the number`, sub: vs(l), say: `${l.event} is due now. We are waiting for the number.` };
  if (kind === 'num') return { ...b, record: null, kind: 'release', fam: 'data', pri: 100, kicker: 'JUST OUT', headline: `${name(l)}: ${l.actual}`, sub: [vs(l), l.prev && `previous ${l.prev}`, lagText(l.lagSec)].filter(Boolean).join(' · '),
    say: `${l.event}: ${l.actual}.${l.dir ? ` That is ${dirWord(l.dir)}${l.estimate ? ` of ${l.estimate}` : ''}${fin(l.z) && Math.abs(l.z) >= 0.5 ? `, ${sizeWord(l.z)}` : ''}.` : ''}` };
  const done = v.horizons.filter(h => v.reactions.some(r => fin(r.m[h]?.pct))).at(-1), key = done ?? null, rows = key ? [...v.reactions].filter(r => fin(r.m[key]?.pct)).sort((a, c) => Math.abs(c.m[key].x ?? c.m[key].pct) - Math.abs(a.m[key].x ?? a.m[key].pct)) : [], t = rows[0], x = t?.m[key]?.x;
  return { ...b, kicker: 'AFTER THE NUMBER', headline: t ? `${marketName(t.key)} ${sg(t.m[key].pct)}% ${key} ${key === 1 ? 'minute' : 'minutes'} after ${l.event}${fin(x) ? `, ${x.toFixed(1)}× its usual` : ''}` : `${name(l)}: the first minute is still running`, sub: [l.actual ? `${l.actual} against ${l.estimate ?? 'no forecast'}` : 'the number has not reached our feeds yet', l.dir && dirWord(l.dir)].filter(Boolean).join(' · '),
    say: t ? capStarts(`${key} ${key === 1 ? 'minute' : 'minutes'} after ${l.event}: ${rows.slice(0, 3).map(r => `${marketName(r.key).replace(' / ', ' ')} ${r.m[key].pct < 0 ? 'minus' : 'plus'} ${Math.abs(r.m[key].pct).toFixed(2)} percent`).join(', ')}.${fin(x) ? ` For ${marketName(t.key).replace(' / ', ' ')}, that is ${x.toFixed(1)} times its usual move at this time of day.` : ''}`) : `The first minute after ${l.event} is still running.`, ...(up ? { at: now } : {}) };
}

/**
 * What release mode wants on screen, or null. st = { told: the key whose number has been shown, since: screens shown since the last release screen }.
 * Ten minutes out: every third screen. Two minutes out: the countdown stays. Due: waits, up to six minutes. Then the number once, the board every second
 * screen for a quarter of an hour, every fourth to the hour.
 */
export function nextRelease(v, st, now) {
  if (!v?.active || !v.lead) return null; const left = v.ms - now;
  if (left > 0) return left <= HOLD_BEFORE || st.since >= 2 ? 'pre' : null;
  if (v.lead.actual && st.told !== relKey(v)) return 'num';
  if (!v.lead.actual && -left < LATE) return 'wait';
  if (-left < MIN) return null;
  return st.since >= (-left < 15 * MIN ? 1 : 3) ? 'board' : null;
}
/** True while nothing else may take the screen: the last two minutes, and until the number is in (or late). */
export const holding = (v, st, now) => !!v?.active && !!v.lead && v.ms - now <= HOLD_BEFORE && (now < v.ms || (!v.lead.actual && now - v.ms < LATE) || (!!v.lead.actual && st.told !== relKey(v)));
/** How often to ask the server: ten seconds round the minute, thirty while the release is on, else ten minutes. */
export function pollEvery(groupsMs, now) { const d = (groupsMs ?? []).map(ms => now - ms).filter(x => x > -12 * MIN && x < 62 * MIN); return d.some(x => x > -90_000 && x < 8 * MIN) ? 10_000 : d.length ? 30_000 : 10 * MIN; }
