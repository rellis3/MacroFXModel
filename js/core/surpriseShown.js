// js/core/surpriseShown.js: CORE BRAIN, layer 3 helper. AN ECONOMY'S SURPRISE SCORE AS A PAGE SHOWS IT: the beats, the misses and the score together.
// Panel review, 1 Jan 2027: New Zealand read best of eight on one print, producer prices of 18 August at 15.85 usual misses, while most of its later figures had missed.
// FOR DISPLAY ONLY. Each print counts for at most CAP usual misses, prints older than MAX_DAYS are dropped, and a later version of a figure is left out where its first estimate is held (the
// Economy page's rule). The index itself (js/econSurprise.js), the factor composite and the macro bias read the uncapped one and are not changed: some are frozen.
// Pure: no fetch, no clock. Tested in surpriseShown.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v), DAY = 864e5;
export const CAP = 3, MAX_DAYS = 120, HALF_LIFE = 60, MIN_N = 4;
const LATER = /^(final|second estimate|revised)\b/i, FIRST = /^(advance|flash|prelim)\b/i, base = e => String(e ?? '').toLowerCase().replace(/^(final|second estimate|revised|advance|flash|prelim)\s+/, '').replace(/\bflash estimate\s*/, '').trim();
/** Is this print a later version of a figure whose first estimate is also held (same economy, the quarter before)? It is forecast from the first one, so it nearly always reads "in line". */
export function laterVersion(r, releases) {
  if (!LATER.test(r?.event ?? '') && !/^prelim gdp/i.test(r?.event ?? '')) return false; const b = base(r.event);
  return (releases ?? []).some(x => x !== r && x.ccy === r.ccy && x.country === r.country && x.ms < r.ms && r.ms - x.ms <= 85 * DAY && x.estimate != null && x.estimate !== '' && base(x.event) === b && (FIRST.test(x.event) || /flash estimate/i.test(x.event)) && !(/^prelim/i.test(r.event) && !/^advance/i.test(x.event)));
}
/** releases = core surprise-z data.releases. -> { score, n, beat, miss, inline, capped, from, mixed } or null when fewer than MIN_N prints score. mixed = the count and the score point opposite ways. */
export function shownSurprise(releases, ccy, now) {
  const mine = (releases ?? []).filter(r => r.ccy === ccy), xs = mine.filter(r => fin(r.z) && !r.withheld && fin(r.ms) && r.ms <= now && now - r.ms <= MAX_DAYS * DAY && !laterVersion(r, mine)); if (xs.length < MIN_N) return null;
  let a = 0, w = 0; for (const r of xs) { const k = 0.5 ** ((now - r.ms) / DAY / HALF_LIFE); a += k * Math.max(-CAP, Math.min(CAP, r.z)); w += k; }
  // a beat is a stronger economy than forecast: unemployment above its forecast is a miss
  const side = r => (r.beat === 'inline' || !r.beat ? 0 : (r.beat === 'above' ? 1 : -1) * (r.sign ?? 1)), beat = xs.filter(r => side(r) > 0).length, miss = xs.filter(r => side(r) < 0).length, score = Math.round(a / w * 100) / 100;
  return { score, n: xs.length, beat, miss, inline: xs.length - beat - miss, capped: xs.filter(r => Math.abs(r.z) > CAP).length, from: new Date(Math.min(...xs.map(r => r.ms))).toISOString().slice(0, 10), mixed: Math.abs(score) >= 0.1 && beat !== miss && Math.sign(score) !== Math.sign(beat - miss) };
}
export const shownAll = (releases, now) => Object.fromEntries(['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'].map(c => [c, shownSurprise(releases, c, now)]));
