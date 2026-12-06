/**
 * The newsletter's opening, written by the intelligence brief at the moment it is generated, and the checks that stand between the model's words and the page.
 *
 * Two jobs, both pure:
 *   checkOpening(opening, facts)  server side, once, when the brief is made. Keeps { headline, lede } only if it is the right size, predicts and advises nothing
 *                                 (the same test the market reads pass) and every figure in it can be found in the facts the model was given. Otherwise null and a reason.
 *   briefOpening(n)               client side, each build. Returns the saved opening only when the brief was written on the same UK day as the issue, with the time it was written.
 * Anything else falls back to the rule-built opening, so the daily never goes out without one.
 *
 * Tested in js/openingCheck.test.mjs.
 */
import { readIsSafe } from './newsletterRecord.js';

const TZ = 'Europe/London';
const ukDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const ukTime = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const NUM = /(\d[\d,]*(?:\.\d+)?)(\s*(?:%|bp|bps|pts|points|pp|basis points)(?![a-z]))?/gi;

/** Every number in the facts, as floats. */
function factNumbers(facts) {
  const out = [];
  for (const m of String(facts ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)) { const v = parseFloat(m[0].replace(/,/g, '')); if (Number.isFinite(v)) out.push(v); }
  return out;
}

/** The figures in a piece of text that must be traceable: anything with a unit, a decimal point, or three or more digits. Times, dates and years are left alone. */
function claims(text) {
  const out = [], s = String(text ?? '');
  for (const m of s.matchAll(NUM)) {
    const raw = m[1].replace(/,/g, ''), unit = (m[2] ?? '').trim().toLowerCase(), end = m.index + m[0].length, before = s[m.index - 1] ?? '', after = s.slice(end, end + 8);
    if (/^:\d\d/.test(s.slice(end, end + 3)) || before === ':') continue;                  // a time, 13:15
    if (!unit && /^\d{4}$/.test(raw) && /^(19|20)/.test(raw)) continue;                    // a year
    if (!unit && !raw.includes('.') && raw.length < 3) continue;                           // a small whole number: a count, a date, "10-year"
    if (/^-?(year|day|week|month)/i.test(after.trim())) continue;
    out.push({ v: parseFloat(raw), dp: (raw.split('.')[1] ?? '').length, unit });
  }
  return out;
}

/** True when the number can be found in the facts, allowing for the model rounding, and for a yield in percent being quoted in basis points. */
const found = (c, nums) => nums.some(f => Math.abs(f - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 || (/^b/.test(c.unit) && Math.abs(f * 100 - c.v) <= 0.51) || (c.unit === '%' && c.dp === 0 && Math.abs(f - c.v) <= 0.51));

/** { ok: true, opening: { headline, lede } } or { ok: false, reason }. */
export function checkOpening(opening, facts) {
  const h = String(opening?.headline ?? '').replace(/\s+/g, ' ').trim(), l = String(opening?.lede ?? '').replace(/\s+/g, ' ').trim();
  if (!h || !l) return { ok: false, reason: 'missing' };
  if (h.length < 20 || h.length > 170) return { ok: false, reason: 'headline length' };
  if (l.length < 120 || l.length > 1200) return { ok: false, reason: 'lede length' };
  if (!readIsSafe(h) || !readIsSafe(l)) return { ok: false, reason: 'predicts or advises' };
  const nums = factNumbers(facts), lost = claims(`${h} ${l}`).filter(c => !found(c, nums));
  if (lost.length) return { ok: false, reason: `figures not in the data: ${lost.map(c => c.v + c.unit).join(', ')}` };
  return { ok: true, opening: { headline: h, lede: l } };
}

/** The saved opening for this issue, or null. n: { brief, generatedAt, nowMs }. Same UK day only: a brief from yesterday describes yesterday. */
export function briefOpening(n) {
  const o = n?.brief?.opening, at = Date.parse(n?.generatedAt ?? ''), now = Number.isFinite(n?.nowMs) ? n.nowMs : Date.now();
  if (!o?.headline || !o?.lede || !Number.isFinite(at) || ukDay(at) !== ukDay(now)) return null;
  if (!readIsSafe(o.headline) || !readIsSafe(o.lede)) return null;
  return { headline: String(o.headline), lede: String(o.lede), writtenAt: ukTime(at) };
}

// "From the desk": the brief's human-voiced column (owner 2026-12-06: "sound human and argue a little, but never give anything which would be argued as a signal ...
// just information and analysis for people to make their own mind up"). On top of the forecast test the opening passes, it may not advise: no trade words,
// no positions, no levels to act at, no telling the reader what to do. It may argue about WHY markets moved, and against itself.
const _ADVISES = /\b(?:go|going|get|getting|stay|staying|be|being|are|were|got)\s+(?:long|short)\b|\b(?:long|short)\s+(?:positions?|bets?|trades?|ideas?)\b|\b(?:longs|shorts)\b|\b(?:entry|entries|entry point|stop[- ]loss(?:es)?|stops?\s+(?:at|below|above)|take[- ]profit|trade\s+(?:idea|setup)s?|setups?|opportunit\w*|recommend\w*|position\s+yourself|consider\s+(?:buying|selling|adding|trimming|hedging)|(?:add|adding)\s+to\s+(?:it|positions?|longs?|shorts?|exposure)|you\s+(?:should|could|might want|may want|need to|want to)|we(?:'d| would)\s+(?:own|hold|buy|sell|trade))\b/i;
export const fromDeskIsSafe = text => readIsSafe(text) && !_ADVISES.test(String(text ?? ''));

/** { ok: true, fromDesk: { title, paras } } or { ok: false, reason }. Every figure must be in the facts, as for the opening. */
export function checkFromDesk(fd, facts) {
  const title = String(fd?.title ?? '').replace(/\s+/g, ' ').trim(), paras = (Array.isArray(fd?.paras) ? fd.paras : []).map(p => String(p ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!title || paras.length < 3) return { ok: false, reason: 'missing' };
  if (paras.length > 4) return { ok: false, reason: 'too many paragraphs' };
  const all = paras.join(' ');
  if (title.length > 90 || all.length < 500 || all.length > 2400) return { ok: false, reason: 'length' };
  const bad = [title, ...paras].find(t => !fromDeskIsSafe(t));
  if (bad) return { ok: false, reason: `predicts or advises: "${bad.slice(0, 80)}"` };
  const nums = factNumbers(facts), lost = claims(`${title} ${all}`).filter(c => !found(c, nums));
  if (lost.length) return { ok: false, reason: `figures not in the data: ${lost.map(c => c.v + c.unit).join(', ')}` };
  return { ok: true, fromDesk: { title, paras } };
}

/** The saved column for this issue, or null: same UK day only, and re-checked for advice at build time. */
export function briefFromDesk(n) {
  const fd = n?.brief?.fromDesk, at = Date.parse(n?.generatedAt ?? ''), now = Number.isFinite(n?.nowMs) ? n.nowMs : Date.now();
  if (!fd?.title || !Array.isArray(fd.paras) || fd.paras.length < 3 || !Number.isFinite(at) || ukDay(at) !== ukDay(now)) return null;
  if (![fd.title, ...fd.paras].every(fromDeskIsSafe)) return null;
  return { title: String(fd.title), paras: fd.paras.map(String), writtenAt: ukTime(at) };
}
