// js/terminal/moneyGlobeLive.js: the PURE half of the MONEY GLOBE's LIVE layer (owner, 2026-12-21: "make the globe look better", and show what we already capture).
// No DOM, no fetch, no three.js. Under every mode of the globe (rates, bank credit, rate gaps) it adds what is true RIGHT NOW:
//   landDots     the land as a field of dots (the coastline was a hairline on black), so day and night and a country's glow have something to fall on
//   subsolar     where the sun is overhead at a moment, so the dots on the day side are bright and the night side dim, with the terminator drawn
//   openCentres  Sydney, Tokyo, London, New York: open 08:00 to 17:00 local on a weekday (the same rule as the terminal's clocks), ringed while open
//   strengthSpots  today's currency strength for the eight currencies (/api/core/ccy-strength, the core's `today` window: since 00:00 London, in sigma) as a glow at
//                  each currency's home: up or down colour, bigger for a bigger move
//   flowRate     particles move faster on a bigger arc, so speed carries the size as well as width
// Each is a published fact or a clock. A glow is the PRICE move so far today; nothing here says which way anything goes next.
import { PLACES } from './moneyGlobeCore.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const RAD = Math.PI / 180;
/** A unit vector for a latitude and longitude, in the globe's own axes (the same as moneyGlobeCore.llVec at r = 1). */
export const unit = (lat, lon) => { const la = lat * RAD, lo = lon * RAD; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };

// ── the land as dots ──
function inRing(ring, lon, lat) {
  let inside = false;
  for (let i = 0, n = ring.length / 2, j = n - 1; i < n; j = i++) {
    const xi = ring[2 * i], yi = ring[2 * i + 1], xj = ring[2 * j], yj = ring[2 * j + 1];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * Points on land, evenly spaced on the sphere: rows every `step` degrees of latitude, and along each row a spacing widened by 1/cos(lat) so the dots do not crowd at
 * the poles. land = jarvisLand.LAND (rings of [lon, lat, ...]). Returns a flat [lat, lon, lat, lon, ...].
 */
export function landDots(land, step = 2) {
  const rings = (Array.isArray(land) ? land : []).filter(r => r?.length >= 6).map(r => { let a = 180, b = -180, c = 90, d = -90; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return { r, a, b, c, d }; });
  const out = []; if (!rings.length || !(step > 0)) return out;
  for (let lat = -84; lat <= 84; lat += step) {
    const dl = step / Math.max(0.15, Math.cos(lat * RAD)), off = (Math.round(lat / step) % 2) * dl / 2;      // alternate rows are offset: a honeycomb, not a grid
    for (let lon = -180 + off; lon < 180; lon += dl) if (rings.some(g => lon >= g.a && lon <= g.b && lat >= g.c && lat <= g.d && inRing(g.r, lon, lat))) out.push(lat, +lon.toFixed(2));
  }
  return out;
}

// ── the sun ──
/** Where the sun is overhead at `ms`: { lat (its declination), lon }. Accurate to a few degrees (the equation of time is left out), which is all a day/night shade needs. */
export function subsolar(ms) {
  const d = new Date(ms), start = Date.UTC(d.getUTCFullYear(), 0, 0), doy = Math.floor((ms - start) / 864e5), h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  let lon = (12 - h) * 15; if (lon < -180) lon += 360; if (lon > 180) lon -= 360;
  return { lat: -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365), lon };
}
/** How fully a place faces the sun: 1 overhead, 0 on the terminator, below 0 at night (the cosine of the angle between them). */
export function sunFacing(lat, lon, sun) { const a = unit(lat, lon), b = unit(sun.lat, sun.lon); return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
/** A dot's brightness for its place under the sun: full by day, a floor at night, a soft edge across the twilight band. */
export const dotLight = f => { const t = Math.max(0, Math.min(1, (f + 0.1) / 0.2)); return 0.24 + 0.76 * t * t * (3 - 2 * t); };

// ── the four trading centres ──
export const CENTRES = [
  { id: 'sydney', name: 'Sydney', tz: 'Australia/Sydney', lat: -33.9, lon: 151.2 }, { id: 'tokyo', name: 'Tokyo', tz: 'Asia/Tokyo', lat: 35.7, lon: 139.7 },
  { id: 'london', name: 'London', tz: 'Europe/London', lat: 51.5, lon: -0.1 }, { id: 'newyork', name: 'New York', tz: 'America/New_York', lat: 40.7, lon: -74.0 },
];
const FMT = Object.fromEntries(CENTRES.map(c => [c.id, new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, weekday: 'short', hour: '2-digit', hourCycle: 'h23' })]));
/** Each centre with `open`: 08:00 to 17:00 local, Monday to Friday. A clock, not a holiday calendar. */
export function openCentres(ms) {
  return CENTRES.map(c => {
    const p = Object.fromEntries(FMT[c.id].formatToParts(new Date(ms)).map(x => [x.type, x.value])), h = +p.hour;
    return { ...c, open: !['Sat', 'Sun'].includes(p.weekday) && h >= 8 && h < 17 };
  });
}

// ── today's currency strength ──
export const CCY_HOME = { USD: 'US', EUR: 'XM', GBP: 'GB', JPY: 'JP', AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH' };
export const QUIET = 0.25;      // under a quarter of a normal move the currency is "flat": a faint grey dot, no colour
/**
 * The eight currencies as glows at their homes. core = the /api/core/ccy-strength envelope ({ data: { ccys: { USD: { today: { score } } } } }), score in typical moves (×; labelled sigma until 2026-12-22: a
 * median move for the time of day). Returns [{ ccy, code, lat, lon, score, tone: 'up'|'dn'|'flat', size (0..1) }], strongest first; [] when the feed has no today window.
 */
export function strengthSpots(core) {
  const ccys = core?.data?.ccys ?? core?.ccys ?? null, out = [];
  for (const [ccy, code] of Object.entries(CCY_HOME)) {
    const s = ccys?.[ccy]?.today?.score, p = PLACES[code]; if (!fin(s) || !p) continue;
    out.push({ ccy, code, lat: p[0], lon: p[1], score: +(+s).toFixed(2), tone: Math.abs(s) < QUIET ? 'flat' : s > 0 ? 'up' : 'dn', size: Math.min(1, Math.abs(s) / 2) });
  }
  out.sort((a, b) => b.score - a.score);
  // the core's noise-floor rule (js/core/ccyStrength.js windows.today.lead): an end inside the floor is not named as strongest / weakest
  const lead = core?.data?.windows?.today?.lead ?? null;
  if (lead && out.length) { out[0].clear = lead.leader === out[0].ccy; out[out.length - 1].clear = lead.laggard === out[out.length - 1].ccy; }
  return out;
}
const sig = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}×`;
/** The live line under the globe: which centres are open, and the strongest and weakest currency by price today. Says so plainly when the strength feed has nothing. */
/** state: 'reading' before the first answer, 'failed' when the feed did not answer (it is asked again), else the feed answered and holds no window for today. */
export function liveLine(centres, spots, state = null) {
  const open = (centres ?? []).filter(c => c.open).map(c => c.name);
  const a = `● open now: ${open.length ? open.join(', ') : 'none of the four centres'}`;
  if (!spots?.length) return `${a}  ·  ${state === 'reading' ? 'reading today\'s currency strength' : state === 'failed' ? 'today\'s currency strength: the feed did not answer, asking again' : 'today\'s currency strength: no reading since 00:00 London yet'}`;
  const top = spots[0], bot = spots[spots.length - 1];
  if (spots.every(s => s.tone === 'flat')) return `${a}  ·  every currency is inside a quarter of a typical move today`;
  const one = (s, word) => (s.clear === false ? `no clear ${word === 'strongest' ? 'leader' : 'laggard'}` : `${word} ${s.ccy} ${sig(s.score)}`);
  return `${a}  ·  by price since 00:00 London: ${one(top, 'strongest')}, ${one(bot, 'weakest')}`;
}

// ── flow ──
/** How fast particles run along an arc, as a multiple of the base speed: 0.55 for the smallest, 2.15 for the largest. share = the arc's size on 0..1. */
export const flowRate = share => 0.55 + 1.6 * Math.max(0, Math.min(1, +share || 0));
/** How brightly an arc's end glows as a particle reaches it: pos = how far along the arc the nearest particle is from that end (0 = there). */
export const arrival = pos => Math.exp(-Math.max(0, pos) * 9);

/** The one figure and sentence for a mode: { value, label } or null. rm, cm, gm = the globe's three models. */
export function heroFor(layer, rm, cm, gm) {
  if (layer === 'credit') return cm?.ok && fin(cm.usdG) ? { value: `${cm.usdG > 0 ? '+' : ''}${(+cm.usdG).toFixed(1)}%`, label: `world cross-border dollar credit, a year to ${cm.quarter ?? 'the latest quarter'}` } : null;
  if (layer === 'gaps') return gm?.ok && gm.widest ? { value: `${gm.widest.gap.toFixed(2)}pp`, label: `the widest policy-rate gap: ${gm.widest.from} to ${gm.widest.to}` } : null;
  if (!rm?.ok) return null;
  // the larger side of the cycle leads (2026-12-30: "3 of 38 central banks cut" was the giant figure in a quarter when 21 raised)
  const s = rm.summary, up = fin(s.hiking) && s.hiking > s.cutting;
  return up ? { value: `${s.hiking} of ${s.n}`, label: `central banks raised rates over three months; ${s.cutting} cut` } : { value: `${s.cutting} of ${s.n}`, label: `central banks cut over three months${fin(s.hiking) ? `; ${s.hiking} raised` : ''}` };
}
