// js/learn/core.js: the maths behind the five Education Terminal games (ghost.html, prophet.html, tank.html, wall.html, thousand.html). Pure: no page, no fetch, seeded.
// Tests: js/learn/core.test.mjs. Only the Ghost uses real prices; the other four are simulations and say so on the page.

/** A seeded random number maker, 0 to 1. The same seed always gives the same run, which is what lets a game replay "the same news without you". */
export function rng(seed) {
  let s = seed >>> 0;
  const u = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  u.normal = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return u;
}
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export const percentile = (v, all) => all.filter(x => x < v).length / all.length * 100;

// ── Meet Your Ghost ─────────────────────────────────────────────────────────────────────────────
export const HOLD = 10, LOOK = 60;
export function unpack(m, gaps, firstDay) {
  let p = 0, d = firstDay; const f = 10 ** m.dp, day = [];
  for (const g of gaps.match(/\(\d+\)|\d/g)) day.push(d += +g.replace(/\D/g, ''));
  return { name: m.name, dp: m.dp, day, px: m.px.map(x => (p += x) / f) };
}
/** What a person can see on the chart at day i: nothing after i is read. Each is in units of that market's own usual move. */
export const FEATURES = [
  { id: 'month', hi: 'You buy what has been rising for a month', lo: 'You sell what has been rising for a month' },
  { id: 'week', hi: 'You buy after a strong week', lo: 'You sell after a strong week' },
  { id: 'range', hi: 'You buy near the top of the chart', lo: 'You buy near the bottom of the chart' },
];
export function features(px, i) {
  const r = []; for (let k = i - 59; k <= i; k++) r.push(Math.log(px[k] / px[k - 1]));
  const sd = Math.sqrt(mean(r.map(x => x * x))) || 1e-9, win = px.slice(i - 59, i + 1), hi = Math.max(...win), lo = Math.min(...win);
  const cap = x => Math.max(-2.5, Math.min(2.5, x));
  return { sd, x: [cap(Math.log(px[i] / px[i - 20]) / sd / Math.sqrt(20)), cap(Math.log(px[i] / px[i - 5]) / sd / Math.sqrt(5)), hi > lo ? (px[i] - lo) / (hi - lo) * 2 - 1 : 0] };
}
/** Ridge fit of your answers (+1 up, 0 pass, -1 down) on what you could see. Returns { w (one per feature), b (your lean), cut (how sure it must be to trade) }. */
export function fitGhost(calls, ridge = 3) {
  const n = 4, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  for (const c of calls) { const v = [...c.x, 1]; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += v[i] * v[j]; A[i][n] += v[i] * c.y; } }
  for (let i = 0; i < n; i++) A[i][i] += ridge;
  for (let i = 0; i < n; i++) { const p = A[i][i]; for (let j = i; j <= n; j++) A[i][j] /= p; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } }
  const w = [A[0][n], A[1][n], A[2][n]], b = A[3][n];
  const s = calls.map(c => Math.abs(score({ w, b }, c.x))).sort((p, q) => p - q), pass = calls.filter(c => c.y === 0).length;
  return { w, b, cut: pass === 0 ? 0 : pass >= s.length ? Infinity : (s[pass - 1] + s[pass]) / 2 };
}
export const score = (g, x) => g.b + g.w[0] * x[0] + g.w[1] * x[1] + g.w[2] * x[2];
export const ghostCall = (g, x) => { const s = score(g, x); return Math.abs(s) < g.cut || s === 0 ? 0 : Math.sign(s); };
/** How often the copy gives your answer on a chart it was NOT fitted on (leave one out), against always giving your favourite answer. */
export function ghostLikeness(calls) {
  const hit = calls.filter((c, i) => ghostCall(fitGhost(calls.filter((_, k) => k !== i)), c.x) === c.y).length;
  const fav = Math.max(...[-1, 0, 1].map(v => calls.filter(c => c.y === v).length));
  return { hit, fav, n: calls.length };
}
/** The copy trades every market every HOLD days. pnl is in "usual two-week moves", after `cost` (a fraction of price) per trade. Twins take the same trades with a coin for the side. */
export function runGhost(g, markets, { cost = 0.0002, twins = 300, seed = 1 } = {}) {
  const u = rng(seed), T = Math.floor((markets[0].px.length - LOOK - HOLD - 1) / HOLD), you = [0], tw = Array.from({ length: twins }, () => [0]), day = [markets[0].day[LOOK]];
  let trades = 0, wins = 0;
  for (let t = 0; t < T; t++) {
    const i = LOOK + t * HOLD; let y = 0; const z = new Float64Array(twins);
    for (const m of markets) {
      const f = features(m.px, i), side = ghostCall(g, f.x); if (!side) continue;
      const sc = f.sd * Math.sqrt(HOLD), r = Math.log(m.px[i + HOLD] / m.px[i]) / sc, c = cost / sc;
      trades++; if (side * r - c > 0) wins++; y += side * r - c;
      for (let k = 0; k < twins; k++) z[k] += (u() < .5 ? r : -r) - c;
    }
    you.push(you[t] + y); for (let k = 0; k < twins; k++) tw[k].push(tw[k][t] + z[k]); day.push(markets[0].day[i + HOLD]);
  }
  const ends = tw.map(x => x.at(-1));
  return { you, tw, day, trades, wins, end: you.at(-1), ends, pct: percentile(you.at(-1), ends) };
}

// ── The Perfect Prophet ─────────────────────────────────────────────────────────────────────────
export const PROPHET_N = 6400, PROPHET_WEEKS = 6;
/** results[w] = 1 up / 0 down. Every inbox is told a side; half are told each. `you` is always one of those never told wrong. alive[w] = who is still being written to after week w. */
export function prophet(seed) {
  const u = rng(seed), results = Array.from({ length: PROPHET_WEEKS + 1 }, () => +(u() < .5)), ids = Array.from({ length: PROPHET_N }, (_, i) => i);
  let live = ids; const out = Array(PROPHET_N).fill(PROPHET_WEEKS), counts = [PROPHET_N];
  for (let w = 0; w < PROPHET_WEEKS; w++) {
    const a = [...live]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const keep = a.slice(0, a.length / 2); for (const x of a.slice(a.length / 2)) out[x] = w; live = keep; counts.push(live.length);
  }
  return { results, out, counts, you: live[0] };   // out[i] = the week inbox i was told wrong (PROPHET_WEEKS = never)
}
/** The chance at least one of n coin-flipping strategies gets k in a row right. */
export const luckyOne = (n, k) => 1 - (1 - 2 ** -k) ** n;

// ── The Tank ────────────────────────────────────────────────────────────────────────────────────
// A small market. Big funds buy or sell in the same direction for days at a time, so the price keeps drifting a while: a real edge, put there on purpose, for anyone who
// follows the last few days. Everyone who trades moves the price against themselves, a little each. One copy is harmless; a crowd pays for its own footprints.
export const TANK = { persist: .9, flow: .55, noise: 1, footprint: .012, look: 5, fee: .02 };
export function tankInit(seed) { return { u: rng(seed), f: 0, px: [0], pos: { trend: 0, fade: 0, coin: 0 }, t: 0 }; }
/** One day. n = how many hold each style. Returns each style's profit PER TRADER for the day; the state moves on. */
export function tankStep(s, n, P = TANK) {
  const L = s.px.length, past = L > P.look ? s.px[L - 1] - s.px[L - 1 - P.look] : 0, dir = past > .6 ? 1 : past < -.6 ? -1 : 0;
  const want = { trend: dir, fade: -dir, coin: s.t % P.look ? s.pos.coin : s.u() < .5 ? 1 : -1 };
  s.f = P.persist * s.f + Math.sqrt(1 - P.persist ** 2) * s.u.normal();
  const news = P.flow * s.f + P.noise * s.u.normal();
  let push = 0; for (const k of Object.keys(want)) push += (n[k] || 0) * (want[k] - s.pos[k]) * P.footprint;
  const pnl = {};
  // Orders go in first and move the price by `push`; everyone fills at the moved price, then the day's news arrives.
  for (const k of Object.keys(want)) pnl[k] = s.pos[k] * push + want[k] * news - Math.abs(want[k] - s.pos[k]) * P.fee;
  s.px.push(s.px[L - 1] + push + news); s.pos = want; s.t++;
  return { pnl, push, want };
}
/** Copying: people pile into what has paid lately and drift out of what has not. avg = recent profit per trader per day. */
export const nextCopies = (c, avg) => Math.max(1, Math.min(400, c * (1 + Math.max(-.05, Math.min(.05, avg * .12))) + (avg > .02 ? .35 : avg < -.02 ? -.35 : 0)));

// ── You Are the Wall ────────────────────────────────────────────────────────────────────────────
export const WALL = { strike: 100, size: 1000, vol: .9, impact: .0025, steps: 240 };
const cdf = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
/** The share of one call option that behaves like the stock: 0 far below the strike, 1 far above. left = steps to expiry; vol = typical move over the whole round, in points x 2.2. */
export const callDelta = (px, left, W = WALL) => { const sd = W.vol * 2.2 * Math.sqrt(Math.max(left, .5) / W.steps); return cdf((px - W.strike) / sd); };
/** Shares the dealer must hold to be flat. short: you sold the calls (buy as it rises). long: you own them (sell as it rises). Counted from a flat book at the strike. */
export const wallTarget = (mode, px, left, W = WALL) => Math.round((mode === 'short' ? 1 : -1) * (callDelta(px, left, W) - .5) * W.size);
/** The same news with and without the dealer, as a game would play it with a perfect hedger. Returns both price paths. */
export function wallAuto(mode, seed, W = WALL) {
  const u = rng(seed), news = wallNews(u, W); let a = W.strike, b = W.strike, h = 0; const A = [a], B = [b];
  for (let t = 0; t < W.steps; t++) { a += news[t]; b += news[t]; const w = wallTarget(mode, b, W.steps - t, W), tr = Math.max(-120, Math.min(120, w - h)); h += tr; b += tr * W.impact; A.push(a); B.push(b); }
  return { alone: A, withYou: B };
}
/** Ordinary news with a gentle pull home, so a round stays near the strike where the dealer's job is hardest. */
export function wallNews(u, W = WALL) { const out = []; let x = 0; for (let t = 0; t < W.steps; t++) { const d = -.012 * x + u.normal() * W.vol / Math.sqrt(W.steps) * 2.2; x += d; out.push(d); } return out; }
export const range = a => Math.max(...a) - Math.min(...a);

// ── A Thousand Yous ─────────────────────────────────────────────────────────────────────────────
export const EDGES = { none: 0, small: .06, big: .1 };   // 50%, 53% and 55% of trades right:   // average result per trade, in units of what you risked, before the 0.05 cost
/** One run. plan: { risk (% of the account), after: 'same'|'double'|'half' (following a loss), quit: stop for the day at this % down, 0 = never, edge, days, perDay }.
 *  A win pays 1 for 1. Returns { end, low, path, busted } with the account starting at 100. */
export function oneYou(plan, u, keep = false) {
  let eq = 100, peak = 100, low = 0, last = 1, stake = plan.risk; const path = keep ? [100] : null, log = keep ? [] : null, p = .5 + (EDGES[plan.edge] ?? 0) / 2;
  let bust = false;
  for (let d = 0; d < plan.days && !bust; d++) {
    const open = eq; stake = plan.risk; last = 1;
    for (let k = 0; k < plan.perDay; k++) {
      if (plan.quit && eq <= open * (1 - plan.quit / 100)) break;
      if (last < 0) stake = plan.after === 'double' ? Math.min(stake * 2, 100) : plan.after === 'half' ? stake / 2 : plan.risk; else stake = plan.risk;
      const win = u() < p, r = win ? 1 : -1; eq += eq * stake / 100 * (r - .05); last = r;
      peak = Math.max(peak, eq); low = Math.min(low, eq / peak - 1); if (keep) log.push({ win, stake, eq, day: d });
      if (eq <= 50) { bust = true; if (keep) path.push(eq); break; }
      if (keep && plan.days === 1) path.push(eq);
    }
    if (keep && plan.days > 1 && !bust) path.push(eq);
  }
  return { end: eq, low: -low * 100, path, log, busted: bust };
}
export function thousandYous(plan, seed, n = 1000) { const out = []; for (let i = 0; i < n; i++) out.push(oneYou(plan, rng(seed * 7919 + i * 104729), true)); return out; }
