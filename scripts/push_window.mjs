#!/usr/bin/env node
// Is it safe to push to main right now? (2026-12-23)
//
// Why: every push to main restarts the live server, and the reference-engine rebuild starts at 00:30 London.
// On 2026-12-23 three pushes landed at 00:49, 01:09 and 01:21 on top of that rebuild. The job resumed on every
// boot, the server restarted four times in 20 minutes, and the two largest memory readings of the whole day
// (4.53 GB at 00:52 and 4.31 GB at 01:12, against a 1.81 GB quiet baseline) sit three minutes after two of them.
// CLAUDE.md has said "don't push between 00:00 and 01:15 London" since that morning; this makes it a guard.
//
//   node scripts/push_window.mjs            exit 0 if clear, 1 if inside the window (message on stderr)
//   node scripts/push_window.mjs --at ISO   as at a given instant (tests)
//
// London time comes from Intl, which carries real tzdata, so BST is handled. Do NOT swap this for
// `TZ=Europe/London date`: Git Bash on Windows has no tzdata and silently answers GMT all year, which would
// move the window to 23:00-00:15 every summer.

export const WINDOW_START_MIN = 0;    // 00:00 London
export const WINDOW_END_MIN = 75;     // 01:15 London, inclusive

/** Minutes since London midnight for an instant. */
export function londonMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return get('hour') * 60 + get('minute');
}

/** { blocked, minutes, hhmm } for an instant. */
export function pushWindow(date = new Date()) {
  const minutes = londonMinutes(date);
  const hhmm = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return { blocked: minutes >= WINDOW_START_MIN && minutes <= WINDOW_END_MIN, minutes, hhmm };
}

import { pathToFileURL } from 'node:url';

const invokedDirectly = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (invokedDirectly) {
  const at = process.argv.indexOf('--at');
  const when = at >= 0 ? new Date(process.argv[at + 1]) : new Date();
  if (Number.isNaN(when.getTime())) { console.error(`[push-window] not a date: ${process.argv[at + 1]}`); process.exit(2); }
  const { blocked, hhmm } = pushWindow(when);
  if (!blocked) process.exit(0);
  process.stderr.write([
    '',
    `[pre-push] BLOCKED: it is ${hhmm} London — the overnight rebuild window (00:00–01:15).`,
    '',
    '  A push restarts the live server. The reference-engine rebuild starts at 00:30; pushes landing on it',
    '  on 2026-12-23 made the server restart four times in 20 minutes and produced the day\'s worst memory spikes.',
    '',
    '  Wait until after 01:15, or check the rebuild has finished first:',
    '      railway logs -n 300 | grep "nightly tick complete"',
    '',
    '  If the LIVE SITE IS BROKEN this is the stated exception — push the fix now with:',
    '      LIVE_FIX=1 git push',
    '',
  ].join('\n'));
  process.exit(1);
}
