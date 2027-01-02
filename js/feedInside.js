// js/feedInside.js: A SAVE TODAY IS NOT DATA FROM TODAY. On 1 Jan 2027 the broker refused every US future from about 05:00, the laptop kept the last good bars, sent them again every
// 15 minutes, and the data status list read "current" because something had been saved. The laptop already sends the list of what was refused (`errors`) and marks the bars it carried
// over; this reads both, so the row says what was refused, why, and how old the figures being shown are. Pure. Tested in feedInside.test.mjs.
/** The stores whose payload carries the refusals of its own pull. */
export const INSIDE_KEYS = ['bond_fut_m15_v1', 'bond_fut_m5_v1', 'cb_rate_futures_v1', 'options_skew_v1', 'xccy_basis_v1'];
const NAMES = { ZT: 'US 2-year', ZF: 'US 5-year', ZN: 'US 10-year', ZB: 'US 30-year', FGBL: 'German 10-year', FGBS: 'German 2-year', R: 'UK 10-year' };
const day = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** { refused: [names], note, oldest (ms of the oldest carried bar or null) } or null when the last pull got everything. v = the stored payload (unwrapped). */
export function pullGaps(v) {
  const e = v?.errors; if (!e || typeof e !== 'object') return null;
  // "EUR 1w", "EUR 1m" are one market; a bank whose futures came back is not a gap because one of its contracts did not
  const held = new Set(Object.keys(v.banks ?? {}).filter(k => v.banks[k])), ids = [...new Set(Object.keys(e).map(k => k.split(' ')[0]))].filter(k => !held.has(k)); if (!ids.length) return null;
  const old = ids.map(k => v.roots?.[k]?.bars?.at?.(-1)?.[0]).filter(Number.isFinite).map(s => s * 1000), oldest = old.length ? Math.min(...old) : null;
  const names = ids.map(k => NAMES[k] ?? k);
  return { refused: names, oldest, note: `The last pull got nothing for ${names.slice(0, 7).join(', ')}${names.length > 7 ? ` and ${names.length - 7} more` : ''}.${oldest ? ` The figures shown for ${names.length === 1 ? 'it' : 'them'} run to ${day(oldest)}.` : ''}` };
}
/** The row with the gap on it: never "fresh" while part of its last pull was refused. */
export function withGap(row, gap) { return !row || !gap ? row : { ...row, state: row.state === 'fresh' ? 'lagging' : row.state, why: `${gap.note} ${row.state === 'fresh' ? '' : row.why}`.trim() }; }
