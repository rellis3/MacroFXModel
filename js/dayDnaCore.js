/**
 * Day DNA: every trading day drawn as a small creature (day-dna.html). DECORATION ONLY: the creature is a picture of
 * one day's open, high, low and close against the trailing 20-day median range. It predicts nothing and is read by
 * nothing else on the site.
 *
 * Which number draws which feature (FEATURES below is the same list, for the page's legend):
 *   size      body size        the day's range (high - low) over the median range of the 20 trading days before it
 *   dir       colour           green for an up day (close above open), rose for a down day, grey when equal
 *   strength  colour depth     |close - open| over the range (0 = all wick, 1 = all body)
 *   mood      mouth            where the close sits in the range (0 = at the low, a frown; 1 = at the high, a smile)
 *   top       ears             the upper wick's share of the range
 *   bottom    feet             the lower wick's share of the range
 *   spiky     spikes           the range is more than twice the median
 *   sleepy    nightcap + shut eyes   the range is less than half the median
 *   tail      tail             the gap from the prior close to the open, over the median range (up gap curls up)
 *
 * Pure: no DOM, no fetch, no clock, no randomness. Tested in js/dayDnaCore.test.mjs.
 */

export const DNA_DEFAULTS = { window: 20, minHistory: 5, spikyAbove: 2, sleepyBelow: 0.5, sizeLo: 0.4, sizeHi: 2.5 };

export const FEATURES = [
  { key: 'size', feature: 'Body size', from: 'The day\'s range (high minus low) against the median range of the 20 trading days before it.' },
  { key: 'dir', feature: 'Colour', from: 'Green when the close is above the open, rose when below, grey when equal.' },
  { key: 'strength', feature: 'Colour depth', from: 'The open-to-close move as a share of the range. Pale means mostly wick.' },
  { key: 'mood', feature: 'Mouth', from: 'Where the close sits in the range. A smile near the high, a frown near the low.' },
  { key: 'top', feature: 'Ears', from: 'The upper wick (the part of the range above the open and close) as a share of the range.' },
  { key: 'bottom', feature: 'Feet', from: 'The lower wick (the part of the range below the open and close) as a share of the range.' },
  { key: 'spiky', feature: 'Spikes', from: 'The range is more than twice the 20-day median.' },
  { key: 'sleepy', feature: 'Nightcap', from: 'The range is less than half the 20-day median.' },
  { key: 'tail', feature: 'Tail', from: 'The gap from the prior close to the open, against the median range. Curls up for a gap up, down for a gap down.' },
];

const fin = Number.isFinite;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));

/** /api/ohlc-range `values` -> clean weekday rows [{ date, open, high, low, close }], oldest first, one per date. */
export function toDays(values) {
  const byDate = new Map();
  for (const v of Array.isArray(values) ? values : []) {
    const date = String(v?.date ?? v?.datetime ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;   // the short weekend stub bars are not trading days
    const open = num(v.open), high = num(v.high), low = num(v.low), close = num(v.close);
    if (![open, high, low, close].every(fin) || high < low) continue;
    byDate.set(date, { date, open, high, low, close });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function median(xs) {
  const a = xs.filter(fin).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/**
 * The traits of one day. `history` = the days BEFORE it, oldest first (only the last 20 are read; the day itself is
 * never in its own median). Every drawn trait is a finite, bounded number; `ratio` and `gap` are null when unknown.
 */
export function traits(day, history = [], opts = {}) {
  const o = { ...DNA_DEFAULTS, ...opts };
  const prior = (Array.isArray(history) ? history : []).slice(-o.window);
  const med = prior.length >= o.minHistory ? median(prior.map(d => d.high - d.low)) : null;
  const hasMed = fin(med) && med > 0;
  const open = num(day?.open), high = num(day?.high), low = num(day?.low), close = num(day?.close);
  const okDay = [open, high, low, close].every(fin) && high >= low;
  const range = okDay ? high - low : 0;
  const ratio = okDay && hasMed ? range / med : null;
  const body = okDay ? Math.abs(close - open) : 0;
  const prev = prior.length ? prior[prior.length - 1] : null;
  const gapRaw = okDay && prev && fin(prev.close) ? open - prev.close : null;
  const gap = gapRaw !== null && hasMed ? gapRaw / med : null;
  const share = x => (range > 0 ? clamp(x / range, 0, 1) : 0);
  return {
    size: clamp(((ratio === null ? 1 : clamp(ratio, o.sizeLo, o.sizeHi)) - o.sizeLo) / (o.sizeHi - o.sizeLo), 0, 1),
    dir: !okDay ? 0 : close > open ? 1 : close < open ? -1 : 0,
    strength: share(body),
    mood: range > 0 ? clamp((close - low) / range, 0, 1) : 0.5,
    top: share(high - Math.max(open, close)),
    bottom: share(Math.min(open, close) - low),
    spiky: ratio !== null && ratio > o.spikyAbove,
    sleepy: ratio !== null && ratio < o.sleepyBelow,
    tail: gap === null ? 0 : clamp(gap, -1, 1),
    // the raw numbers, for the tooltip (null = not known, shown as a dash)
    ratio, gap, range, medianRange: hasMed ? med : null, historyDays: prior.length,
  };
}

/** Every day with its traits: [{ ...day, traits }]. */
export function build(days, opts = {}) {
  return (days ?? []).map((d, i) => ({ ...d, traits: traits(d, days.slice(Math.max(0, i - (opts.window ?? DNA_DEFAULTS.window)), i), opts) }));
}

const vec = t => [t.size, (t.dir * t.strength + 1) / 2, t.mood, t.top, t.bottom, (t.tail + 1) / 2, t.spiky ? 1 : 0, t.sleepy ? 1 : 0];

/** Distance between two creatures in trait space (plain Euclidean over the drawn traits). */
export function distance(a, b) {
  const x = vec(a), y = vec(b);
  let s = 0;
  for (let i = 0; i < x.length; i++) s += (x[i] - y[i]) ** 2;
  return Math.sqrt(s);
}

/** The n days that look most like `day` (never the day itself). They look alike; nothing more is claimed. */
export function twins(day, all, n = 5) {
  if (!day?.traits) return [];
  return (all ?? [])
    .filter(d => d?.traits && d.date !== day.date)
    .map(d => ({ day: d, distance: distance(day.traits, d.traits) }))
    .sort((a, b) => a.distance - b.distance || (a.day.date < b.day.date ? -1 : 1))
    .slice(0, n);
}

// ── the drawing ───────────────────────────────────────────────────────────────
const f = x => (Math.round(x * 10) / 10).toString();
const INK = '#141a22';

function colour(t) {
  if (t.dir === 0) return { fill: 'hsl(214,12%,66%)', shade: 'hsl(214,12%,52%)' };
  const hue = t.dir > 0 ? 156 : 348, sat = Math.round(30 + 55 * t.strength), lit = Math.round(74 - 16 * t.strength);
  return { fill: `hsl(${hue},${sat}%,${lit}%)`, shade: `hsl(${hue},${sat}%,${lit - 14}%)` };
}

/**
 * The creature as an SVG string, fully determined by the traits. opts.px = rendered size, opts.title = accessible name.
 */
export function glyph(t, opts = {}) {
  const px = fin(opts.px) ? opts.px : 64;
  const { fill, shade } = colour(t);
  const cx = 50, cy = 54, rx = 17 + 17 * t.size, ry = rx * 0.92;
  const p = [];
  const title = opts.title ? `<title>${String(opts.title).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))}</title>` : '';

  // tail: left side, length from the gap, curling up for a gap up and down for a gap down
  if (Math.abs(t.tail) >= 0.02) {
    const len = 5 + 11 * Math.abs(t.tail), s = t.tail > 0 ? -1 : 1, x0 = cx - rx + 2, y0 = cy + ry * 0.35;
    p.push(`<path d="M${f(x0)} ${f(y0)} q${f(-len * 0.6)} ${f(s * 1)} ${f(-len)} ${f(s * len * 0.55)} q${f(-1.5)} ${f(s * 4)} ${f(3)} ${f(s * 3.5)}" fill="none" stroke="${shade}" stroke-width="3.2" stroke-linecap="round"/>`);
  }
  // spikes: behind the body, all the way round
  if (t.spiky) {
    const k = 12, pts = [];
    for (let i = 0; i < k * 2; i++) {
      const a = (Math.PI * 2 * i) / (k * 2) - Math.PI / 2, r = i % 2 ? 0.96 : 1.26;
      pts.push(`${f(cx + Math.cos(a) * rx * r)},${f(cy + Math.sin(a) * ry * r)}`);
    }
    p.push(`<polygon points="${pts.join(' ')}" fill="${shade}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`);
  }
  // feet: length from the lower wick share
  const fl = 2 + 10 * t.bottom, fy = cy + ry - 2;
  for (const s of [-1, 1]) p.push(`<rect x="${f(cx + s * rx * 0.42 - 3.2)}" y="${f(fy)}" width="6.4" height="${f(fl + 2)}" rx="3.2" fill="${shade}" stroke="${INK}" stroke-width="1.2"/>`);
  // ears: height from the upper wick share
  const eh = 4 + 17 * t.top, ew = rx * 0.34;
  for (const s of [-1, 1]) {
    const ex = cx + s * rx * 0.55, ey = cy - ry * 0.74;
    p.push(`<path d="M${f(ex - ew)} ${f(ey + 4)} Q${f(ex + s * 2)} ${f(ey - eh * 1.25)} ${f(ex + ew)} ${f(ey + 4)} Z" fill="${fill}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`);
  }
  // body
  p.push(`<ellipse cx="${cx}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" stroke="${INK}" stroke-width="1.6"/>`);
  p.push(`<ellipse cx="${f(cx - rx * 0.3)}" cy="${f(cy - ry * 0.45)}" rx="${f(rx * 0.3)}" ry="${f(ry * 0.16)}" fill="#fff" opacity=".22"/>`);
  // eyes
  const ed = rx * 0.38, eyY = cy - ry * 0.12, er = Math.max(2.2, rx * 0.15);
  for (const s of [-1, 1]) {
    const x = cx + s * ed;
    if (t.sleepy) p.push(`<path d="M${f(x - er)} ${f(eyY)} q${f(er)} ${f(er * 0.9)} ${f(er * 2)} 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`);
    else p.push(`<circle cx="${f(x)}" cy="${f(eyY)}" r="${f(er)}" fill="${INK}"/><circle cx="${f(x + er * 0.3)}" cy="${f(eyY - er * 0.35)}" r="${f(er * 0.38)}" fill="#fff"/>`);
  }
  // cheeks
  for (const s of [-1, 1]) p.push(`<ellipse cx="${f(cx + s * rx * 0.62)}" cy="${f(cy + ry * 0.2)}" rx="${f(rx * 0.14)}" ry="${f(rx * 0.09)}" fill="#ff8fa3" opacity=".55"/>`);
  // mouth: the curve bends with where the close sat in the range
  const mw = rx * 0.3, my = cy + ry * 0.36, bend = (t.mood - 0.5) * 2 * rx * 0.3;
  p.push(`<path d="M${f(cx - mw)} ${f(my - bend * 0.35)} Q${cx} ${f(my + bend)} ${f(cx + mw)} ${f(my - bend * 0.35)}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`);
  // nightcap
  if (t.sleepy) {
    const ty = cy - ry;
    p.push(`<path d="M${f(cx - rx * 0.7)} ${f(ty + 5)} Q${f(cx)} ${f(ty - 20)} ${f(cx + rx * 1.1)} ${f(ty - 6)} Q${f(cx + rx * 0.5)} ${f(ty - 5)} ${f(cx + rx * 0.7)} ${f(ty + 5)} Z" fill="#8f9bf5" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`);
    p.push(`<circle cx="${f(cx + rx * 1.1)}" cy="${f(ty - 6)}" r="3" fill="#fff" stroke="${INK}" stroke-width="1.1"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" role="img">${title}${p.join('')}</svg>`;
}

// ── the wall: month blocks, a row per week, Monday to Friday ────────────────────
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mondayOf = date => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/**
 * Items (anything with a `date`) -> [{ key: 'YYYY-MM', label, weeks: [{ monday, cells: [Mon..Fri item or null] }] }].
 * A week that crosses a month end appears in both months, each holding its own days.
 */
export function wall(items) {
  const months = new Map();
  for (const it of items ?? []) {
    const key = String(it?.date ?? '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) continue;
    const dow = new Date(`${it.date}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    if (!months.has(key)) months.set(key, { key, label: `${MONTHS[+key.slice(5) - 1]} ${key.slice(0, 4)}`, weeks: new Map() });
    const m = months.get(key), mon = mondayOf(it.date);
    if (!m.weeks.has(mon)) m.weeks.set(mon, { monday: mon, cells: [null, null, null, null, null] });
    m.weeks.get(mon).cells[dow - 1] = it;
  }
  return [...months.values()].sort((a, b) => (a.key < b.key ? -1 : 1))
    .map(m => ({ key: m.key, label: m.label, weeks: [...m.weeks.values()].sort((a, b) => (a.monday < b.monday ? -1 : 1)) }));
}
