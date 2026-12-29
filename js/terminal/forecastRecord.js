// js/terminal/forecastRecord.js: the site's forecast OF RECORD for how far the day reaches, read in one place (site review 2026-12-29: the Pair ladder printed EUR/USD
// "high p75" at 1.07091 and the Chart 1.07151, two methods under one name).
//
// Which one is of record: the desk card's lines. They are the "chosen" forecast (the one that won the written-down comparison in forge/FORECAST_PICK_PREREG.md and the one the
// forward scorecard marks each day), or the standard forecast on the few markets the chosen one does not cover, hung on the 00:00 London open and frozen at the morning run.
// The best-per-line set is a VARIANT: each line from the method that scored best for that line. It stays on the Chart behind its own switch and says so in its labels.
// Nothing here computes a forecast: the prices are the ones the desk run stored. Pure: no fetch, no DOM. Tested in js/terminal/forecastRecord.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v);

export const VARIANT_WORD = 'variant';
const QS = ['p50', 'p75', 'p90'];
/** The name of the forecast behind a card's lines, as the ladder and the chart both print it. */
export const recordFamily = levels => (levels?.source === 'plain' ? 'standard forecast' : levels?.source === 'chosen' ? 'chosen forecast' : 'card forecast');

/** The record's lines for a card's `levels`: [{ id, q, side, label: 'high p50', full: 'chosen forecast high p50', price }]. The ids are the ones the "line reached" marks read. */
export function recordLines(levels) {
  const out = [], fam = recordFamily(levels);
  for (const q of QS) for (const [side, word, k, src] of [[1, 'high', 'oh', levels?.up], [-1, 'low', 'ol', levels?.down]]) {
    if (fin(src?.[q])) out.push({ id: `ql:${k}_${q}`, q, side, label: `${word} ${q}`, full: `${fam} ${word} ${q}`, price: src[q], kind: 'ql', tone: 'gold' });
  }
  return out;
}

/**
 * The record for a chart of one market on one day. card: the desk card; runDate: the desk run's own date (YYYY-MM-DD); day: the London session date on the chart.
 * { ok, lines, family, date, why }: not ok when the card has no lines or the run is another day's, and `why` says which, in words.
 */
export function recordFor(card, runDate, day) {
  const lines = recordLines(card?.levels), family = recordFamily(card?.levels);
  if (!lines.length) return { ok: false, lines: [], family, date: runDate ?? null, why: 'the desk card for this market carries no forecast lines' };
  if (!runDate || runDate !== day) return { ok: false, lines: [], family, date: runDate ?? null, why: runDate ? `the desk run on the page is dated ${runDate}, not today` : 'no desk run is loaded yet' };
  return { ok: true, lines, family, date: runDate, why: '' };
}
