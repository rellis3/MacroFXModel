// js/core/sessions.js: CORE BRAIN, shared. THE SESSION WINDOWS of the London day, one set for the whole site (owner 2026-12-22: "I don't want the same
// site showing contradictory info"). Before this file the windows were written in js/marketLive.js and the core's session-refs dataset imported them
// from there; now the core owns them and the live layer reads them from here, so the live cards, the session-refs dataset and their text agree by
// construction. The numbers did not change: Asia 00:00-06:00 London (owner ruling 2026-12-04), London 07:00-12:00, New York from 12:00 (after 21:00
// still counts as New York). 06:00-07:00 London belongs to no session: the session-refs definitions asia0006 and london0712 leave it out, and the
// level-scenario shadow's forward test was fitted on London from 07:00, so it is said on screen rather than quietly folded into one of them.
// Pure: no fetch; one shared formatter (never one per bar: the 2026-11-22 Railway memory fault). Tested in js/core/sessions.test.mjs.

/** The windows by London wall hour: [fromH, toH). */
export const SESSIONS = [
  { id: 'asia', label: 'Asia', fromH: 0, toH: 6, ref: 'asia0006' },
  { id: 'london', label: 'London', fromH: 7, toH: 12, ref: 'london0712' },
  { id: 'ny', label: 'New York', fromH: 12, toH: 24, ref: 'ny12' },
];
/** The session of a London wall hour (0-23), or null (06:00-07:00). */
export const sessionOfHour = h => SESSIONS.find(s => h >= s.fromH && h < s.toH)?.id ?? null;
const _hourFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/London' });
/** The London wall hour of an instant (ms). */
export const londonHour = ms => Number(_hourFmt.format(new Date(ms)));
/** The session of an instant (ms): 'asia' | 'london' | 'ny' | null. */
export const sessionOf = ms => sessionOfHour(londonHour(ms));
const hh = h => `${String(h % 24).padStart(2, '0')}:00`;
/** The windows in words, for a tooltip or a footer: built from SESSIONS, so the text cannot drift from the rule. */
export const SESSION_TEXT = `Sessions by London time: ${SESSIONS.map(s => `${s.label} ${hh(s.fromH)}-${s.toH === 24 ? 'midnight' : hh(s.toH)}`).join(', ')}; 06:00-07:00 is in no session (the core's session definitions, js/core/sessions.js).`;
