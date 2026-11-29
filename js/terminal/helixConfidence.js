// js/terminal/helixConfidence.js: H.E.L.I.X. SCORE FEEDBACK, pure. The evening self-score (helixScoreCore.js, helix/scores/_summary.json) says how often each KIND of claim
// still described the day by the close. Here that record sets how Helix words a claim of that kind: side by side with the live wording, description only, no calculation changes.
//   plain        hit rate >= 0.7, n >= 30 and Wilson low >= 0.6: one record phrase may be said once per programme ("a read like this has held 8 times in 10 ...")
//   soft         hit rate <= 0.45 with n >= 30: the claim is softened ("... though reads like this have held less than half the time")
//   normal       anything between: nothing extra
//   insufficient n < 30: nothing extra
// MONTHS, NOT DAYS: only the rolling summary is read, over its last `windowDays` (60 by default) of scored days, never one day's score. The gamma "amplified" wording is untouched
// (it is not a scored claim kind). Nothing here forecasts: a hit rate is how often a description held, not what a market will do.
import { wilson, CLAIM_KINDS } from './helixScoreCore.js';

export const MIN_N = 30, PLAIN_RATE = 0.7, PLAIN_LO = 0.6, SOFT_RATE = 0.45, WINDOW_DAYS = 60;
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The window's numbers for one kind: { kind, hits, n, rate, lo, hi, days, windowDays, from, to }. From summary.days (date -> { kind: [hits, n] }); falls back to summary.kinds when no days. */
export function kindStats(kind, summary, { windowDays = WINDOW_DAYS } = {}) {
  const days = summary?.days;
  if (days && typeof days === 'object' && Object.keys(days).length) {
    const dates = Object.keys(days).sort(), to = summary.to ?? dates.at(-1), from = new Date(Date.parse(`${to}T12:00:00Z`) - (windowDays - 1) * 864e5).toISOString().slice(0, 10);
    let hits = 0, n = 0, nd = 0;
    for (const d of dates) { if (d < from || d > to) continue; const c = days[d]?.[kind]; if (Array.isArray(c) && c[1] > 0) { hits += c[0]; n += c[1]; nd++; } }
    return { kind, hits, n, days: nd, windowDays, from, to, ...wilson(hits, n) };
  }
  const k = summary?.kinds?.[kind] ?? summary;      // a per-kind stats object ({ n, rate, lo }) is accepted as is
  return { kind, hits: k?.hits ?? null, n: fin(k?.n) ? k.n : 0, rate: fin(k?.rate) ? k.rate : null, lo: fin(k?.lo) ? k.lo : null, hi: fin(k?.hi) ? k.hi : null, days: k?.days ?? null, windowDays: null };
}

/** 'plain' | 'normal' | 'soft' | 'insufficient' for a claim kind, from the rolling summary. */
export function confidenceFor(kind, summary, opts = {}) {
  const s = kindStats(kind, summary, opts);
  if (!(s.n >= MIN_N) || !fin(s.rate)) return 'insufficient';
  if (s.rate >= PLAIN_RATE && fin(s.lo) && s.lo >= PLAIN_LO) return 'plain';
  if (s.rate <= SOFT_RATE) return 'soft';
  return 'normal';
}

/** Every claim kind's level and numbers: { kind: { level, rate, n, lo, hi, days } } (the optional `confidence` input of the narration). null without a summary. */
export function confidenceMap(summary, opts = {}) {
  if (!summary || typeof summary !== 'object') return null;
  return Object.fromEntries(Object.keys(CLAIM_KINDS).map(k => { const s = kindStats(k, summary, opts); return [k, { level: confidenceFor(k, summary, opts), rate: s.rate, n: s.n, lo: s.lo, hi: s.hi, days: s.days }]; }));
}

const windowWords = d => (d >= 55 && d <= 65 ? 'the last two months' : d >= 85 && d <= 95 ? 'the last three months' : `the last ${d} days`);
/** The record phrase for a 'plain' kind: "A read like this has held 8 times in 10 over the last two months." */
export function recordPhrase(c, { windowDays = WINDOW_DAYS } = {}) {
  if (!c || c.level !== 'plain' || !fin(c.rate)) return '';
  const k = Math.max(1, Math.min(10, Math.round(c.rate * 10)));
  return `A read like this has held ${k === 10 ? 'nearly every time' : `${k} times in 10`} over ${windowWords(windowDays)}.`;
}
/** The softener for a 'soft' kind, added to the end of the sentence that makes the claim. */
export const SOFTENER = ', though reads like this have held less than half the time';
/** A sentence with the softener added before its final stop ("... used 80 percent of its typical range, though reads like this have held less than half the time."). */
export function soften(sentence) {
  const s = String(sentence ?? '').trimEnd(); if (!s || s.includes(SOFTENER.slice(2))) return s;
  const m = s.match(/^(.*?)([.!?]+)$/s); return m ? `${m[1]}${SOFTENER}${m[2]}` : `${s}${SOFTENER}.`;
}

const sentencesOf = text => String(text ?? '').trim().split(/(?<=[.!?])\s+(?=\S)/).filter(Boolean);
/**
 * The narration hook: an item's text with the record's wording applied. claims: the item's tagged claims; conf: confidenceMap(); state: { plainSaid } shared across the programme.
 * soft: the sentence holding the claim's cue (else the item's last sentence) gets the softener; plain: the record phrase is added after the item once per programme; normal and
 * insufficient: the text is returned as it was.
 */
export function applyConfidence(text, claims, conf, state = { plainSaid: false }, opts = {}) {
  let t = String(text ?? ''); if (!t || !conf || !Array.isArray(claims) || !claims.length) return t;
  for (const c of claims) {
    const lv = conf[c?.kind]; if (!lv) continue;
    if (lv.level === 'soft') {
      const parts = sentencesOf(t); if (!parts.length) continue; let i = c.cue ? parts.findIndex(s => s.includes(c.cue)) : -1; if (i < 0) i = parts.length - 1;
      parts[i] = soften(parts[i]); t = parts.join(' ');
    } else if (lv.level === 'plain' && !state.plainSaid) {
      const p = recordPhrase(lv, opts); if (p) { t = `${t.trimEnd()} ${p}`; state.plainSaid = true; }
    }
  }
  return t;
}

/**
 * THE MONTHLY CALIBRATION REPORT (GET /api/helix/calibration, the Diary panel): per claim kind the last 60 days' hit rate, n, Wilson interval and wording level, the trend
 * (the last 30 days against the 30 before, 'up' / 'down' / 'flat', null under 10 checks in either), and the fact check's disagreements per feed over the last 30 days.
 * `fix` lists what the owner may want to look at; nothing is changed automatically. summary: helix/scores/_summary.json; facts: helix/factcheck/_summary.json.
 */
export function calibrationReport(summary, facts, { now = Date.now(), windowDays = WINDOW_DAYS } = {}) {
  const kinds = {}, fix = [];
  for (const k of Object.keys(CLAIM_KINDS)) {
    const s = kindStats(k, summary, { windowDays }), lvl = confidenceFor(k, summary, { windowDays });
    let trend = null;
    if (summary?.days && s.to) {
      const mid = new Date(Date.parse(`${s.to}T12:00:00Z`) - 29 * 864e5).toISOString().slice(0, 10), a = [0, 0], b = [0, 0];
      for (const [d, c] of Object.entries(summary.days)) { const x = c?.[k]; if (!Array.isArray(x) || d > s.to || d < s.from) continue; const t = d >= mid ? a : b; t[0] += x[0]; t[1] += x[1]; }
      if (a[1] >= 10 && b[1] >= 10) { const dr = a[0] / a[1] - b[0] / b[1]; trend = { last30: Math.round((a[0] / a[1]) * 1000) / 1000, prior30: Math.round((b[0] / b[1]) * 1000) / 1000, dir: dr > 0.05 ? 'up' : dr < -0.05 ? 'down' : 'flat' }; }
    }
    kinds[k] = { label: CLAIM_KINDS[k].label, rule: CLAIM_KINDS[k].rule, level: lvl, hits: s.hits, n: s.n, rate: s.rate, lo: s.lo, hi: s.hi, days: s.days, trend };
    if (lvl === 'soft') fix.push(`${CLAIM_KINDS[k].label}: held ${Math.round((s.rate ?? 0) * 100)}% of ${s.n} checks (interval ${Math.round((s.lo ?? 0) * 100)}-${Math.round((s.hi ?? 0) * 100)}%); the wording is softened. Worth a look at the rule or the claim.`);
    if (trend?.dir === 'down' && s.n >= MIN_N) fix.push(`${CLAIM_KINDS[k].label}: the last 30 days held less often than the 30 before (${Math.round(trend.last30 * 100)}% against ${Math.round(trend.prior30 * 100)}%).`);
  }
  const feeds = {}, fdays = facts?.days ?? {}, to = facts?.to ?? null, from30 = to ? new Date(Date.parse(`${to}T12:00:00Z`) - 29 * 864e5).toISOString().slice(0, 10) : null;
  for (const [d, v] of Object.entries(fdays)) { if (from30 && d < from30) continue; for (const [f, c] of Object.entries(v?.feeds ?? {})) { const e = (feeds[f] ??= { checked: 0, disagrees: 0, days: 0 }); e.checked += c.checked ?? 0; e.disagrees += c.disagrees ?? 0; if ((c.disagrees ?? 0) > 0) e.days++; } }
  for (const [f, e] of Object.entries(feeds)) if (e.days >= 2) fix.push(`Feed ${f}: a second source disagreed on ${e.days} day(s) in the last 30 (${e.disagrees} of ${e.checked} numbers). Check the feed before trusting its numbers.`);
  const win = kindStats(Object.keys(CLAIM_KINDS)[0], summary, { windowDays });
  return { builtAt: new Date(now).toISOString(), windowDays, from: win.from ?? null, to: win.to ?? summary?.to ?? null,
    thresholds: { minN: MIN_N, plainRate: PLAIN_RATE, plainLo: PLAIN_LO, softRate: SOFT_RATE }, kinds, factcheck: { from: from30, to, feeds }, fix,
    note: 'What Helix described, checked against the close, and the numbers it spoke, checked against a second source. For the owner to decide what to fix: nothing here changes an analysis.' };
}
