// js/jarvis/forecastCheck.js: one part of the live check (_pcRun in server.js, compared by checkSame in publishedCheck.js). Pure: no fetch.
/**
 * The forecast of record against the forecast it is taken from (site review 2026-12-29: the Pair ladder and the Chart printed two methods under one name).
 *   run     /api/desk-run: the card lines the Pair ladder, the Chart and the gamma chart draw (js/terminal/forecastRecord.js), frozen at the morning run
 *   ladder  /api/vol-forecast/persist-ladder/json: the chosen forecast, in percent of the open      read  /api/global-read: the median day the Deep dive prints
 * Only markets whose card says "chosen", and only when run and ladder are for one session: a card on the standard forecast has another source by design.
 * The percentages are published to two decimals, so a price is held to 0.01% of itself.
 */
export function forecastGroups({ run = null, ladder = null, read = null } = {}) {
  const out = [], P = ladder?.instruments ?? {}, cards = run?.head?.book?.instruments ?? {};
  if (run?.date && run.date === ladder?.session_date) for (const [k, c] of Object.entries(cards)) {
    const L = c?.levels, f = P[k]; if (L?.source !== 'chosen' || !f || !(L.open > 0)) continue;
    for (const [side, leg, sgn, word] of [['up', 'oh', 1, 'high'], ['down', 'ol', -1, 'low']]) for (const q of ['p50', 'p75', 'p90']) {
      const pct = f[leg]?.[q], v = L[side]?.[q]; if (!Number.isFinite(pct) || !Number.isFinite(v)) continue;
      out.push({ key: `fc:${k}:${leg}_${q}`, label: `${k} chosen forecast ${word} ${q}`, pctTol: 0.0001, items: [{ route: '/api/desk-run', value: v }, { route: '/api/vol-forecast/persist-ladder/json', value: L.open * (1 + sgn * pct / 100) }] });
    }
  }
  for (const [k, c] of Object.entries(read?.cards ?? {})) { const a = c?.range?.hlP50, b = P[k]?.hl?.p50; if (c?.range?.lines === 'chosen' && Number.isFinite(a) && Number.isFinite(b)) out.push({ key: `fc:${k}:hl_p50`, label: `${k} median day, high to low (%)`, tol: 0.011, items: [{ route: '/api/global-read', value: a }, { route: '/api/vol-forecast/persist-ladder/json', value: b }] }); }
  return out;
}
