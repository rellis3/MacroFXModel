/**
 * Evidence week (2026-12-13): what the Evidence Book learned in a window of days, said plainly, for the research hub, the
 * Desk Terminal (Insight board) and the Sunday H.E.L.I.X. deep dive. A verdict is reported with its own word (VALIDATED,
 * NULL, UNDERPOWERED, CONTEXT) and the Evidence Book's claim; a null is a finding, said as one. Nothing here ranks ideas.
 *
 * Pure: evidenceWeek(entries, { until, days }) -> { from, to, days, n, counts, domains, entries, text }. Tested in js/evidenceWeek.test.mjs.
 */
export const VERDICTS = ['validated', 'null', 'underpowered', 'context'];
export const VERDICT_SAY = { validated: 'validated: the registered gate held', null: 'null: tested and nothing found', underpowered: 'underpowered: too little data to settle it', context: 'context: a description of past cases, not a prediction' };
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
const shift = (iso, d) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };

/** The entries dated in (until - days, until], newest first, with counts by verdict and domain. */
export function evidenceWeek(entries, { until = new Date().toISOString().slice(0, 10), days = 7 } = {}) {
  const to = String(until).slice(0, 10), from = shift(to, -(days - 1));
  const rows = (Array.isArray(entries) ? entries : []).filter(e => typeof e?.date === 'string' && e.date >= from && e.date <= to)
    .sort((a, b) => b.date.localeCompare(a.date) || String(a.id).localeCompare(String(b.id)))
    .map(e => ({ id: e.id, verdict: VERDICTS.includes(e.verdict) ? e.verdict : 'context', date: e.date, domain: e.domain ?? 'misc', claim: clip(e.claim, 240), result: clip(e.result, 300), use: clip(e.use, 200), instruments: Array.isArray(e.instruments) ? e.instruments.slice(0, 6) : [], doc: e.doc ?? null }));
  const counts = Object.fromEntries(VERDICTS.map(v => [v, rows.filter(r => r.verdict === v).length]));
  const domains = {}; for (const r of rows) domains[r.domain] = (domains[r.domain] ?? 0) + 1;
  const w = { from, to, days, n: rows.length, counts, domains, entries: rows, label: 'the Evidence Book\'s own verdicts and wording; a null is a finding' };
  return { ...w, text: weekText(w) };
}

/** Plain lines: the count by verdict, then one line per entry (id, verdict, claim). */
export function weekText(w) {
  if (!w?.n) return `No study was banked between ${w?.from ?? '?'} and ${w?.to ?? '?'}.`;
  const parts = VERDICTS.filter(v => w.counts[v]).map(v => `${w.counts[v]} ${v}`);
  return [`${w.n} ${w.n === 1 ? 'study' : 'studies'} banked ${w.from} to ${w.to}: ${parts.join(', ')}.`, ...w.entries.map(r => `- ${r.id} [${r.verdict.toUpperCase()}] ${r.claim}`)].join('\n');
}

/** Sentences for the ear (the H.E.L.I.X. weekly): the count, then up to `max` entries, each as "the desk tested whether …; verdict". Never a result word beyond the Evidence Book's own. */
export function weekSay(w, { max = 4 } = {}) {
  if (!w?.n) return [`The desk's Evidence Book banked no new study this week, so there is no new verdict to report.`];
  const parts = VERDICTS.filter(v => w.counts[v]).map(v => `${w.counts[v]} ${v === 'null' ? 'came back null, meaning tested and nothing found' : v === 'underpowered' ? `${w.counts[v] === 1 ? 'was' : 'were'} underpowered, too little data to settle` : v === 'context' ? `${w.counts[v] === 1 ? 'is' : 'are'} context only, a description of past cases` : `${w.counts[v] === 1 ? 'was' : 'were'} validated, the registered gate held`}`);
  const out = [`This week the desk banked ${w.n} ${w.n === 1 ? 'study' : 'studies'} in its Evidence Book: ${parts.join('; ')}.`];
  for (const r of w.entries.slice(0, max)) out.push(`The desk tested whether ${r.claim.replace(/^./, c => c.toLowerCase()).replace(/\.$/, '')}. Verdict: ${VERDICT_SAY[r.verdict]}.`);
  if (w.n > max) out.push(`${w.n - max} more ${w.n - max === 1 ? 'verdict is' : 'verdicts are'} in the Research Log.`);
  out.push('A null is a result: it closes a question, which is how the list of things worth testing gets shorter.');
  return out;
}
