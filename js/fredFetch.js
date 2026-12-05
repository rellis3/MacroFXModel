/**
 * Minimal FRED fetch brick — one place for a REST pull of a FRED daily series and
 * a date-aligned forward-fill onto a bar calendar. Used by the vol-forecast
 * scheduler to attach the HAR-IV (GVZ/EVZ/VXN…) implied-vol series to daily bars.
 *
 * The pull itself is the core's one FRED series fetch (js/core/fred.js), which
 * server.js fetchFredSeries also calls (2026-12-05).
 */

// Fetch a FRED daily series → Map<'YYYY-MM-DD', number>. Throws on HTTP error; an empty Map when there are no usable observations.
// 2026-12-05: folded into the core's one FRED series fetch (js/core/fred.js fetchFredObservations: same URL, same '.'-filter, same parse, the
// same "FRED <id> HTTP <code>" error), which adds the shared governor and retries on FRED's transient 403/429/5xx. No caller passed timeoutMs.
import { fetchFredObservations } from './core/fred.js';

export async function fetchFredSeries(seriesId, fromDate, fredKey) {
  if (!fredKey) throw new Error('FRED key not set');
  return fetchFredObservations(seriesId, fromDate, fredKey);
}

// Forward-fill a sparse date→value Map onto an ordered list of dates: each date
// gets the last observation on-or-before it (NaN before the first obs). Both inputs
// must be ascending 'YYYY-MM-DD'. Returns an array aligned 1:1 to `dates`.
export function forwardFillToDates(dates, map) {
  const keys = [...map.keys()].sort();
  const out = new Array(dates.length).fill(NaN);
  let ptr = -1, last = NaN;
  for (let i = 0; i < dates.length; i++) {
    const d = dates[i];
    while (ptr + 1 < keys.length && keys[ptr + 1] <= d) { ptr++; last = map.get(keys[ptr]); }
    out[i] = last;
  }
  return out;
}
