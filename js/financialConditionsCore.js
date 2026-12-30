/**
 * Financial conditions by region (Desk Terminal, Macro tab > Credit & liquidity). Pure: no fetch, no DOM, no clock.
 *
 * For the US, the euro area, the UK and Japan: an EQUAL-WEIGHT average of z-scores of the policy-relevant parts we hold.
 *   2y yield · 10y yield · credit spread · equity drawdown from its 1-year high · trade-weighted currency · implied volatility
 * Every part is signed so that HIGHER = TIGHTER: higher yields, wider spreads, a deeper equity drawdown, a stronger currency, higher vol.
 *   - Each z is against the part's own trailing three years (756 sessions; at least 250), computed day by day from data up to that day only.
 *   - A part we do not hold for a region is listed as "no series" and the index is the average of the rest (coverage = parts held / 6).
 *   - A part whose last print is more than 7 calendar days before the day being scored drops out of that day (it does not carry stale values).
 *   - The index's 1w and 1m change are the same construction 5 and 21 sessions earlier.
 *   - Contributions = each part's z divided by the number of parts in the index that day: they add up to the index.
 *
 * Description, not a signal (Evidence Book: UNTESTED). The z is against a recent history, so "tight" means tight for the last three years.
 */

/** What each part is and which way it points. sign +1: a higher reading is tighter. kind 'drawdown': close / trailing 252-session high - 1. */
export const FCI_PARTS = [
  { key: 'y2', label: '2y yield', sign: +1 },
  { key: 'y10', label: '10y yield', sign: +1 },
  { key: 'credit', label: 'Credit spread', sign: +1 },
  { key: 'equity', label: 'Equity drawdown vs 1y high', sign: -1, kind: 'drawdown' },   // drawdown is <= 0; deeper (more negative) = tighter
  { key: 'fx', label: 'Trade-weighted currency', sign: +1, kind: 'log' },
  { key: 'vol', label: 'Implied volatility', sign: +1 },
];

/** Which series feeds each part per region; null = not held (why says so). The server fetches by `id`. */
export const FCI_REGIONS = {
  US: { name: 'United States', parts: {
    y2: { id: 'DGS2', src: 'fred', label: 'US Treasury 2y (FRED DGS2)' },
    y10: { id: 'DGS10', src: 'fred', label: 'US Treasury 10y (FRED DGS10)' },
    credit: { ids: ['BAMLH0A0HYM2', 'BAMLC0A0CM'], src: 'fred', label: 'ICE BofA US high-yield and investment-grade OAS (mean of the two z-scores)' },
    equity: { id: 'SPX500_USD', src: 'oanda', label: 'S&P 500 (OANDA SPX500 daily close)' },
    fx: { id: 'US', src: 'bis', label: 'BIS nominal broad effective dollar, daily' },
    vol: { id: 'VIXCLS', src: 'fred', label: 'VIX (FRED VIXCLS)' } } },
  EA: { name: 'Euro area', parts: {
    y2: { id: 'BUND2', src: 'bund', label: 'German Bund 2y (Bundesbank), the euro area\'s benchmark' },
    y10: { id: 'BUND10', src: 'bund', label: 'German Bund 10y (Bundesbank)' },
    credit: { ids: ['BAMLHE00EHYIOAS'], src: 'fred', label: 'ICE BofA euro high-yield OAS (no euro investment-grade series held)' },
    equity: { id: 'EU50_EUR', src: 'oanda', label: 'Euro Stoxx 50 (OANDA EU50 daily close)' },
    fx: { id: 'XM', src: 'bis', label: 'BIS nominal broad effective euro, daily' },
    vol: null, volWhy: 'no V2X (euro implied vol) series held' } },
  UK: { name: 'United Kingdom', parts: {
    y2: { id: 'BOE_IUDSNPY', src: 'fred', label: 'Gilt 5y (BoE IUDSNPY), standing in for the 2y' },
    y10: { id: 'BOE_IUDMNZC', src: 'fred', label: 'Gilt 10y (BoE IUDMNZC)' },
    credit: null, creditWhy: 'no sterling credit spread series held',
    equity: { id: 'UK100_GBP', src: 'oanda', label: 'FTSE 100 (OANDA UK100 daily close)' },
    fx: { id: 'GB', src: 'bis', label: 'BIS nominal broad effective sterling, daily' },
    vol: null, volWhy: 'no FTSE implied vol series held' } },
  JP: { name: 'Japan', parts: {
    y2: { id: 'JGB2', src: 'jgb', label: 'JGB 2y (Ministry of Finance)' },
    y10: { id: 'JGB10', src: 'jgb', label: 'JGB 10y (Ministry of Finance)' },
    credit: null, creditWhy: 'no yen credit spread series held',
    equity: { id: 'JP225_USD', src: 'oanda', label: 'Nikkei 225 (OANDA JP225 daily close)' },
    fx: { id: 'JP', src: 'bis', label: 'BIS nominal broad effective yen, daily' },
    vol: null, volWhy: 'no Nikkei implied vol series held' } },
};
export const FCI_REGION_IDS = Object.keys(FCI_REGIONS);

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = (v, d = 2) => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
export const Z_WINDOW = 756, Z_MIN = 250, STALE_DAYS = 7;
const dayMs = d => Date.parse(`${d}T00:00:00Z`);

/** Trailing z of every point of a [{date, value}] series (point-in-time: each z uses the window ending at that point). -> Map(date -> z) */
export function rollingZ(points, window = Z_WINDOW, min = Z_MIN) {
  const p = points.filter(x => fin(x.value)), out = new Map();
  let s = 0, s2 = 0;
  for (let i = 0; i < p.length; i++) {
    s += p[i].value; s2 += p[i].value ** 2;
    if (i >= window) { s -= p[i - window].value; s2 -= p[i - window].value ** 2; }
    const n = Math.min(i + 1, window); if (n < min) continue;
    const m = s / n, v = Math.max(0, (s2 - n * m * m) / (n - 1)), sd = Math.sqrt(v);
    out.set(p[i].date, sd > 1e-12 ? (p[i].value - m) / sd : 0);
  }
  return out;
}

/** The transformed reading of a part: drawdown from the trailing 252-session high, log level, or the level itself. */
export function transform(points, kind) {
  const p = points.filter(x => fin(x.value)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (kind === 'drawdown') {
    const out = []; const q = [];   // monotonic deque of indices for the trailing max
    for (let i = 0; i < p.length; i++) {
      while (q.length && p[q.at(-1)].value <= p[i].value) q.pop();
      q.push(i); while (q[0] <= i - 252) q.shift();
      out.push({ date: p[i].date, value: p[i].value / p[q[0]].value - 1 });
    }
    return out;
  }
  if (kind === 'log') return p.filter(x => x.value > 0).map(x => ({ date: x.date, value: Math.log(x.value) }));
  return p;
}

/** One part's signed z by date, from its series (credit: the mean of its series' z-scores on each date). */
function partZ(def, series) {
  const lists = (def.ids ?? [def.id]).map(id => series[id] ?? []).filter(l => l.length);
  if (!lists.length) return null;
  const meta = FCI_PARTS.find(p => p.key === def.key);
  const zs = lists.map(l => ({ pts: transform(l, meta.kind), z: rollingZ(transform(l, meta.kind)) }));
  const out = new Map(), raw = new Map();
  const dates = [...new Set(zs.flatMap(x => [...x.z.keys()]))].sort();
  for (const d of dates) { const v = zs.map(x => x.z.get(d)).filter(fin); if (v.length) out.set(d, meta.sign * v.reduce((a, b) => a + b, 0) / v.length); }
  for (const p of zs[0].pts) raw.set(p.date, p.value);
  return { z: out, dates: [...out.keys()], raw, lastRaw: lists[0].filter(x => fin(x.value)).at(-1) ?? null };
}

/** The last value of a sorted date list at or before d (binary search), with its date. */
function lastAt(dates, map, d) {
  let lo = 0, hi = dates.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (dates[m] <= d) { k = m; lo = m + 1; } else hi = m - 1; }
  return k < 0 ? null : { date: dates[k], v: map.get(dates[k]) };
}

/** One region. series: { id: [{date, value}] } with every id the region names. */
export function fciRegion(region, series = {}) {
  const def = FCI_REGIONS[region]; if (!def) return { region, ok: false, error: 'unknown region' };
  const parts = FCI_PARTS.map(meta => {
    const src = def.parts[meta.key];
    if (!src) return { key: meta.key, label: meta.label, held: false, why: def.parts[`${meta.key}Why`] ?? 'no series' };
    const pz = partZ({ ...src, key: meta.key }, series);
    if (!pz || !pz.dates.length) return { key: meta.key, label: meta.label, held: false, source: src.label, why: pz ? 'history too short for a three-year z' : 'series did not load' };
    return { key: meta.key, label: meta.label, held: true, source: src.label, pz };
  });
  const held = parts.filter(p => p.held);
  const coverage = held.length / FCI_PARTS.length;
  const clean = p => { const { pz, ...rest } = p; return rest; };
  if (!held.length) return { region, name: def.name, ok: false, coverage, parts: parts.map(clean), error: 'no part held with enough history' };
  // the day calendar: every date any held part has a z on, from the latest first z on
  const all = [...new Set(held.flatMap(p => p.pz.dates))].sort();
  const indexAt = d => {
    const got = held.map(p => { const x = lastAt(p.pz.dates, p.pz.z, d); return x && (dayMs(d) - dayMs(x.date)) / 864e5 <= STALE_DAYS ? { p, z: x.v, date: x.date } : null; }).filter(Boolean);
    return got.length ? { value: got.reduce((s, g) => s + g.z, 0) / got.length, got } : null;
  };
  const n = all.length, last = all.at(-1), now = indexAt(last);
  const back = k => (n - 1 - k >= 0 ? indexAt(all[n - 1 - k]) : null);
  const w1 = back(5), m1 = back(21);
  // like for like (2026-12-30): the change over the parts in the index on BOTH days. The UK read -1.77 on the week because two gilt parts and sterling had aged out, not
  // because conditions eased. chg1w / chg1m keep their old meaning: the macro regime's scored record reads them (js/core/macroRegime.js).
  const like = then => { const c = now && then ? now.got.map(g => { const o = then.got.find(x => x.p === g.p); return o ? g.z - o.z : null; }).filter(fin) : []; return { v: c.length ? r2(c.reduce((a, b) => a + b, 0) / c.length) : null, n: c.length }; };
  const lw = like(w1), lm = like(m1);
  const hist = [];
  for (let i = Math.max(0, n - 260); i < n; i += 5) { const x = indexAt(all[i]); if (x) hist.push({ d: all[i], v: r2(x.value) }); }
  if (hist.at(-1)?.d !== last && now) hist.push({ d: last, v: r2(now.value) });
  const outParts = parts.map(p => {
    if (!p.held) return clean(p);
    const g = now?.got.find(x => x.p === p), lr = p.pz.lastRaw;
    return { ...clean(p), z: r2(g?.z ?? null), contribution: g ? r2(g.z / now.got.length, 3) : null, asOf: lr?.date ?? null, value: fin(lr?.value) ? r2(lr.value, 3) : null, inIndex: !!g, why: g ? null : 'last print more than a week old: out of today\'s index' };
  });
  return { region, name: def.name, ok: !!now, asOf: last, coverage: r2(coverage, 3), partsInIndex: now?.got.length ?? 0,
    index: r2(now?.value ?? null), chg1w: now && w1 ? r2(now.value - w1.value) : null, chg1m: now && m1 ? r2(now.value - m1.value) : null, chg1wLike: lw.v, chg1wParts: lw.n, chg1mLike: lm.v, chg1mParts: lm.n,
    parts: outParts, history: hist };
}

export function fciBoard(series = {}, { errors = {} } = {}) {
  return { regions: FCI_REGION_IDS.map(r => fciRegion(r, series)), errors,
    method: 'Equal-weight average of z-scores, each part against its own trailing three years (756 sessions, at least 250), signed so higher = tighter: 2y and 10y yields, credit spread (option-adjusted), the equity index\'s drawdown from its 1-year high, the trade-weighted currency (BIS nominal broad, log) and implied vol. A part not held is left out and the rest are averaged (coverage = parts held of six); a part more than a week stale drops out of that day. Contributions add up to the index. 1w / 1m = the same index 5 and 21 sessions earlier.',
    caveat: 'Tight or easy against the last three years, not against a neutral level. Description, not a signal: untested as a forecast.' };
}

/** BIS WS_EER daily CSV (FREQ,EER_TYPE,EER_BASKET,REF_AREA,...,TIME_PERIOD,OBS_VALUE,...) -> { REF_AREA: [{date, value}] } ascending; NaN rows skipped. */
/**
 * The same series from the BIS BULK file (data.bis.org/static/bulk/WS_EER_csv_flat.zip, another BIS server, about 300 MB unzipped), for when the API is down
 * (2026-12-28: the API answered 503 all evening and the FX part of every region's index was missing). buf = the unzipped CSV as a Buffer: it is scanned in place for
 * the daily nominal broad rows, never turned into one string. -> { US: [{ date, value }], XM: [...], ... } ascending, the same shape as parseBisEerDaily.
 */
export function parseBisEerDailyBulk(buf, { areas = ['US', 'XM', 'GB', 'JP'], from = '0000-00-00' } = {}) {
  const out = {}, mark = Buffer.from(',D: Daily,N: Nominal,B: Broad'), want = new Set(areas);
  if (!buf?.length) return out;
  for (let p = buf.indexOf(mark); p >= 0; p = buf.indexOf(mark, p + 1)) {
    const e = buf.indexOf(10, p), end = e < 0 ? buf.length : e;
    const tail = buf.toString('utf8', p + mark.length, Math.min(end, p + mark.length + 160));   // " (64 economies),US: United States,2026-12-21,105.31,,..."
    const m = /^[^,]*,([A-Z0-9]{2}): [^,]*,(\d{4}-\d{2}-\d{2}),([-0-9.]+)/.exec(tail);
    if (m && want.has(m[1]) && m[2] >= from) { const v = parseFloat(m[3]); if (Number.isFinite(v)) (out[m[1]] ??= []).push({ date: m[2], value: v }); }
    p = end;
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.date < b.date ? -1 : 1));
  return out;
}
export function parseBisEerDaily(csv) {
  const lines = String(csv ?? '').split(/\r?\n/).filter(Boolean); if (!lines.length) return {};
  const head = lines[0].split(','), ia = head.indexOf('REF_AREA'), it = head.indexOf('TIME_PERIOD'), iv = head.indexOf('OBS_VALUE');
  if (ia < 0 || it < 0 || iv < 0) return {};
  const out = {};
  for (const l of lines.slice(1)) {
    // TITLE_TS can hold a comma inside quotes: split on commas outside quotes
    const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')) ?? [];
    const v = parseFloat(c[iv]), d = c[it];
    if (!Number.isFinite(v) || !/^\d{4}-\d{2}-\d{2}$/.test(d ?? '')) continue;
    (out[c[ia]] ??= []).push({ date: d, value: v });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.date < b.date ? -1 : 1));
  return out;
}
