// js/nzMonthly.js: NEW ZEALAND'S YIELDS, MONTHLY, FROM THE OECD.
// Owner, 1 Jan 2027: New Zealand has no daily yield on the site, because the Reserve Bank's statistics files refuse automated readers (js/yield2y.js). The OECD's free service does
// publish two monthly averages for it: the long-term government bond yield (about ten years) and the three-month interbank rate. Neither is a 2-year yield and neither is daily, so
// they are shown on their own line, marked monthly, and never put in the 2-year column, a gap to the US or a reason for a day's move.
// Pure: the fetch is the caller's. Tested in nzMonthly.test.mjs.
import { oecdSeries } from './core/nationalStats.js';
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The OECD file for the last year or so. The OECD refuses browser-like agents: ask with UA 'stats-reader/1.0'. */
export const nzMonthlyUrl = (now = Date.now()) => `https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_FINMARK,/NZL.M.IRLT+IR3TIB.PA._Z._Z._Z._Z.N?startPeriod=${new Date(now - 400 * 864e5).toISOString().slice(0, 7)}&format=csvfile`;
const last = (csv, m) => { try { const s = oecdSeries(csv, { MEASURE: m, REF_AREA: 'NZL', FREQ: 'M' }), a = s.at(-1), b = s.at(-2); return a ? { value: a.value, period: a.date.slice(0, 7), prev: b?.value ?? null } : null; } catch { return null; } };
/** csv -> { ok, ccy, name, cadence: 'monthly', y10, m3, source } where y10 / m3 = { value %, period 'YYYY-MM', prev } or null. */
export function parseNzMonthly(csv) {
  const y10 = last(csv, 'IRLT'), m3 = last(csv, 'IR3TIB');
  return { ok: !!(y10 || m3), ccy: 'NZD', name: 'New Zealand', cadence: 'monthly', y10, m3, source: 'OECD monthly financial statistics (a monthly average, not a daily close)' };
}
const month = p => `${MON[+p.slice(5, 7) - 1]} ${p.slice(0, 4)}`;
/** One plain line for the page, or '' when nothing is held. */
export function nzMonthlyLine(m) {
  if (!m?.ok) return ''; const one = (x, what) => (x ? `${what} averaged ${x.value.toFixed(2)}% in ${month(x.period)}${Number.isFinite(x.prev) && Math.abs(x.value - x.prev) >= 0.005 ? ` (${x.value > x.prev ? 'up' : 'down'} from ${x.prev.toFixed(2)}% the month before)` : ''}` : '');
  return `New Zealand, monthly only: ${[one(m.y10, 'its 10-year government yield'), one(m.m3, 'its 3-month bank rate')].filter(Boolean).join(', and ')}. No daily yield is held for New Zealand, so it has no row above and no gap to the US.`;
}
/** The last answer the OECD gave this project by hand (1 Jan 2027). Used only while the service will not answer: the line names its month, so it cannot pass for newer. */
export const SAVED = Object.freeze({ ok: true, ccy: 'NZD', name: 'New Zealand', cadence: 'monthly', saved: true, y10: { value: 4.78, period: '2026-11', prev: 5.01 }, m3: { value: 3.19, period: '2026-11', prev: 3.25 }, source: 'OECD monthly financial statistics (a monthly average, not a daily close), saved 1 Jan 2027' });
/** Ask up to three times (the service answers "Internal server error" on and off), then the newest answer held, then the saved copy. Never throws. get(url) -> text, or throws. */
let held = null;
export async function readNzMonthly(get, { now = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (let i = 0; i < 3; i++) { try { const m = parseNzMonthly(await get(nzMonthlyUrl(now))); if (m.ok) { held = m; return m; } } catch { /* asked again */ } if (i < 2) await wait(2000 * (i + 1)); }
  return held ?? SAVED;
}
