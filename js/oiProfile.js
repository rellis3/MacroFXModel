/**
 * OI PROFILE — everything the "OI Profile" TradingView indicator draws for ONE instrument, built from the stored OI record:
 *
 *   • the STRONGEST-DTE book: the DTE bucket (0–1, 2–7, 8–45, 46+ days) carrying the most gamma near spot — its call/put walls, gamma peak, per-strike gamma and vanna are
 *     what the profile shows (the ripple, js/rippleBook.js: near expiry is a tall spike, far expiry a plateau, so "which expiry matters today" is a real question)
 *   • reaction levels: call/put walls, gamma peak, zero gamma (the hedging map's, js/hedgingScenario.js), GEX flip, max pain, vanna/charm flips, volume magnets,
 *     implied-move edges — each with strength, calibrated P(touch)/ETA when supplied, and the expectation word the existing export uses (js/levelExpectation.js)
 *   • binned per-strike gamma / vanna / volume bars, the IV smile (REAL strikes only — nothing is invented to fill the wings), and the hedging-map curves ("helix")
 *
 * EVIDENCE STATUS (printed in the header of the export): the GEX sign as a RANGE read is real on NQ; walls/flips as reaction levels reacted like any neighbouring
 * strike in our placebo tests (oi_research_book/RIPPLE_BOOK_RESULTS.md). This is a picture of the book, not a signal.
 *
 * Pure. `buildOiProfile` returns a plain object; `buildProfileText` serialises it as pipe-delimited lines the Pine indicator parses.
 */
import { oiBookLegs, oiParseVolume, parseOIMatrix, futuresIsInverted, oiCalcMaxPain, oiSpec, oiScaleRawPrices } from './oi.js';
import { gexLadder } from './gexLadder.js';
import { levelExpectation } from './levelExpectation.js';
import { RIPPLE_BUCKETS } from './rippleBook.js';
import { bsVega } from './greekLayers.js';
import { bsGamma } from './gammaGreeks.js';

const LABEL = { call_wall: 'CALL WALL', put_wall: 'PUT WALL', gamma_peak: 'GAMMA PEAK', zero_gamma: 'ZERO GAMMA', gex_flip: 'GEX FLIP', max_pain: 'MAX PAIN',
  vanna_flip: 'VANNA FLIP', charm_flip: 'CHARM FLIP', oi_volume: 'VOLUME', exp_hi: 'EXP MOVE ↑', exp_lo: 'EXP MOVE ↓', short_gamma_node: 'SHORT-GAMMA NODE', long_gamma_node: 'LONG-GAMMA NODE' };
const EXPECT_TYPE = { call_wall: 'call_wall', put_wall: 'put_wall', zero_gamma: 'gex_flip', gex_flip: 'gex_flip', max_pain: 'max_pain', vanna_flip: 'vanna_flip',
  charm_flip: 'charm_flip', oi_volume: 'oi_volume' };
const bucketOf = dte => (Number.isFinite(dte) ? RIPPLE_BUCKETS.find(b => dte <= b.max) : null) || RIPPLE_BUCKETS[RIPPLE_BUCKETS.length - 1];
const r4 = v => (Number.isFinite(v) ? +(+v).toPrecision(8) : null);
const sum = a => a.reduce((x, y) => x + y, 0);

/**
 * opts: { sym, legs?, mult?, flat?  (override oiBookLegs — tests / callers that already have the book),
 *         hedge?  (hedgingScenario(...) result: zero gamma, curves, regime),
 *         reach?  (price => { p: 0..1, eta: minutes|null } | null),
 *         bins?   (target number of price bins across ±windowRm, default 70), windowRm? (default 3.2),
 *         oneBook? (2026-12-29, the TradingView paste only) every line's flip and Break/Reject word comes from the book that is DRAWN, and the charm and vanna
 *                  flips are the re-priced ones. Without it the build is exactly what it was, because the forward records (oi-gamma-peak-pin, the OI hedging plan)
 *                  and the research replays call this function and must not change under them. What oneBook changes, and why:
 *                    the paste's bars and walls are the strongest-DTE book, but `flip` and its line were the PRIMARY single expiry's, and each line's
 *                    Break/Reject word was read off that primary expiry's crossings. On EUR/USD 2026-12-29 the bars were the 8-45 day book and the flip
 *                    1.1058 belonged to the 10-day expiry alone, 390 pips away. `regime` and `zg` stay on the 0-3 day hedging map (the gamma-peak read is
 *                    registered on that regime) and the paste now names that book beside them (regbook, zgbook). }
 */
export function buildOiProfile(inst, opts = {}) {
  const book = opts.legs ? { legs: opts.legs, spot: inst?.spot, mult: opts.mult ?? 1, flat: opts.flat ?? 0.2 } : oiBookLegs(inst);
  if (!book || !(book.spot > 0) || !book.legs?.length) return null;
  const { legs, spot, mult, flat } = book;
  // ONE DAY's move: the forecast σ in price units (the caller passes opts.dayMove). inst.refMove is the implied move to the PRIMARY expiry — for gold that is ±5% to a
  // 41-day expiry, 4× a day — so it is only a fallback. The window is ±windowRm × this (default 3σ): well past the p90 one-sided range (~1.7σ) and the live projected p75 extreme (~2.2σ), so a big day is still on the page.
  const rm = (opts.dayMove > 0 ? opts.dayMove : null) ?? (inst?.refMove?.move > 0 ? inst.refMove.move : null) ?? spot * 0.01;
  const windowRm = opts.windowRm ?? 3.0, nBins = opts.bins ?? Math.round(24 * windowRm);   // ±3σ of a day: past the p90 one-sided range (~1.7σ) and the live projected p75 high (~2.2σ); 24 bins per σ keeps ~28-point bins on NQ
  const winFrac = Math.min(0.15, windowRm * rm / spot);

  // ── 1. which DTE bucket carries the gamma near spot? ──────────────────────────────────────────────────────────────
  const byBucket = {};
  for (const l of legs) (byBucket[bucketOf(l.dte).id] ||= []).push(l);
  const bucketStat = [];
  for (const b of RIPPLE_BUCKETS) {
    const ls = byBucket[b.id]; if (!ls?.length) continue;
    const lad = gexLadder(ls, spot, { mult, flatSigma: flat, windowFrac: winFrac, maxSeries: 99 });
    if (!lad) continue;
    const near = lad.strikes.map((k, i) => (Math.abs(k - spot) <= 2 * rm ? i : -1)).filter(i => i >= 0);
    const abs = sum(near.map(i => sum(lad.series.map(s => Math.abs(s.call[i]) + Math.abs(s.put[i])))));
    bucketStat.push({ id: b.id, label: b.label, abs, lad, legs: ls });
  }
  if (!bucketStat.length) return null;
  const total = sum(bucketStat.map(b => b.abs)) || 1;
  // BOOK CHOICE (opts.book): 'strongest' (default) = the bucket with the most gamma near spot; 'nearest' = the nearest-dated bucket that exists (the whole picture, bars and levels, comes from it);
  // 'both' = the strongest book as usual PLUS the nearest book's walls/nodes/pain/flip as tagged extra lines (same machinery as allBooks, nearest bucket only). Not a claim that either is the better book.
  const nearest = bucketStat[0];
  const strong = opts.book === 'nearest' ? nearest : bucketStat.reduce((m, b) => (b.abs > m.abs ? b : m), bucketStat[0]);
  const lad = strong.lad, n = lad.strikes.length;
  const call = new Array(n).fill(0), put = new Array(n).fill(0), van = new Array(n).fill(0);
  for (const s of lad.series) for (let i = 0; i < n; i++) { call[i] += s.call[i]; put[i] += s.put[i]; van[i] += s.vanna[i]; }
  const net = call.map((c, i) => c - put[i]);

  // ── 2. reaction levels ───────────────────────────────────────────────────────────────────────────────────────────
  // OI CHANGE at each strike-based level: the day's net change in open interest (all expiries, calls plus puts) as a share of the OI there. It tells you whether the
  // line was BUILT up or run DOWN since the last snapshot. Descriptive: it does not change a level's strength (that is gamma share) and has not been tested as a predictor.
  const chgMap = new Map();
  if (inst?.rawChg) {
    try {
      const _ps = oiSpec(inst.pair || '')?.priceScale ?? 1;   // grains: the stored change matrix is in CME cents, like rawOI (see oiBookLegs)
      const m = parseOIMatrix(_ps !== 1 ? oiScaleRawPrices(inst.rawChg, 'matrix', _ps) : inst.rawChg, { signed: true, mode: 'aggregate' });
      const basis0 = Number.isFinite(inst.basis) ? inst.basis : 0, inv0 = futuresIsInverted(inst.pair || '');
      const shift0 = s => (basis0 !== 0 ? (inv0 ? 1 / s - basis0 : s - basis0) : s);
      if (m) m.strikes.forEach((s, i) => { const px = shift0(s); if (Number.isFinite(px)) chgMap.set(px, (m.calls[i] || 0) + (m.puts[i] || 0)); });
    } catch { /* no change data */ }
  }
  const oiMap = new Map();
  for (const l of legs) l.strikes.forEach((s, i) => oiMap.set(s, (oiMap.get(s) || 0) + (l.calls[i] || 0) + (l.puts[i] || 0)));
  const nearestVal = (map, px, tol) => { let best = null, bd = Infinity; for (const [s, v] of map) { const d = Math.abs(s - px); if (d < bd) { bd = d; best = v; } } return bd <= tol ? best : null; };
  const CHG_TYPES = new Set(['call_wall', 'put_wall', 'gamma_peak', 'short_gamma_node', 'long_gamma_node', 'oi_volume', 'max_pain']);
  const levels = [];
  const add = (type, price, strength = 0.5, extra = {}) => { if (Number.isFinite(price) && Math.abs(price - spot) <= windowRm * rm) levels.push({ type, price, strength, ...extra }); };
  // WALL SIDE (opts.wallSide): 'price' (default, the live Profile) = call walls are the biggest call gamma ABOVE spot, put walls the biggest put gamma BELOW, so a strike
  // heavy on both sides is named by where price is when the book is built; 'book' = the biggest call gamma and the biggest put gamma wherever they sit in the window
  // (a strike can be both), so the name never changes with price. 'book' is the OI Replay's comparison switch; nothing live passes it.
  const sideOK = (k, above) => opts.wallSide === 'book' || (above ? k > spot : k < spot);
  const topSide = (arr, above) => lad.strikes.map((k, i) => ({ k, v: arr[i], i })).filter(x => sideOK(x.k, above) && x.v > 0).sort((a, b) => b.v - a.v);
  const distinct = (list, k = 2) => { const out = []; for (const x of list) if (out.every(o => Math.abs(o.k - x.k) > 0.12 * rm)) out.push(x); return out.slice(0, k); };
  const cmax = Math.max(...call, 1e-12), pmax = Math.max(...put, 1e-12);
  distinct(topSide(call, true), 2).forEach((x, i) => add('call_wall', x.k, x.v / cmax, { rank: i + 1 }));
  distinct(topSide(put, false), 2).forEach((x, i) => add('put_wall', x.k, x.v / pmax, { rank: i + 1 }));
  const peak = lad.strikes.map((k, i) => ({ k, v: Math.abs(net[i]) })).sort((a, b) => b.v - a.v)[0];
  const nmax = Math.max(...net.map(Math.abs), 1e-12);
  if (peak) add('gamma_peak', peak.k, peak.v / nmax);
  // Gamma NODES: the next-largest net-gamma strikes. Walls rank one side's gamma (calls above spot, puts below), so a strike where the OTHER side dominates (puts above spot,
  // calls below) never qualifies as a wall even when it carries a lot of net gamma. These are labelled by the sign of the net, not by a wall name. Skipped where a wall or the peak already sits.
  {
    const taken = levels.filter(l => l.type === 'call_wall' || l.type === 'put_wall' || l.type === 'gamma_peak');
    const byNet = lad.strikes.map((k, i) => ({ k, i, v: Math.abs(net[i]) })).sort((a, b) => b.v - a.v);
    let nodes = 0;
    for (const x of byNet) {
      if (nodes >= 2 || x.v < 0.25 * nmax) break;
      if (taken.some(u => Math.abs(u.price - x.k) <= 0.12 * rm)) continue;
      add(net[x.i] < 0 ? 'short_gamma_node' : 'long_gamma_node', x.k, x.v / nmax); nodes++;
    }
  }
  const zg = (opts.hedge?.zeroGamma || []).slice().sort((a, b) => Math.abs(a.price - spot) - Math.abs(b.price - spot))[0];
  // oneBook: the drawn book's own net gamma, re-priced at any price (each leg at its own time and vol, as the bars are), and where it changes sign
  const oneBook = !!opts.oneBook;
  const bookGammaAt = P => { let t = 0; for (const l of strong.legs) { const T = (Number.isFinite(l.dte) ? Math.max(1, l.dte) : 14) / 365, sg = l.sigma > 0 ? l.sigma : flat;
    for (let i = 0; i < l.strikes.length; i++) { const g = bsGamma(P, l.strikes[i], T, sg); if (g != null) t += g * ((l.calls[i] || 0) - (l.puts[i] || 0)) * mult * P; } } return t; };
  let bookFlips = null;
  if (oneBook) {
    const lo0 = spot * 0.75, hi0 = spot * 1.25, N = 400; bookFlips = [];
    let pv = { S: lo0, v: bookGammaAt(lo0) };
    for (let j = 1; j <= N; j++) { const S = lo0 + (hi0 - lo0) * j / N, v = bookGammaAt(S);
      if (pv.v !== 0 && v !== 0 && Math.sign(v) !== Math.sign(pv.v)) bookFlips.push({ price: pv.S + (S - pv.S) * Math.abs(pv.v) / (Math.abs(pv.v) + Math.abs(v)), dir: pv.v > 0 ? 'long->short' : 'short->long' });
      pv = { S, v }; }
    // no crossing in reach: one sign everywhere. A far marker carries that sign so the band is known, not guessed.
    if (!bookFlips.length) { const sg0 = bookGammaAt(spot); if (sg0 !== 0) bookFlips.push({ price: hi0 * 4, dir: sg0 > 0 ? 'long->short' : 'short->long', marker: true }); }
  }
  const realFlips = (bookFlips || []).filter(f => !f.marker);
  const bookFlip = realFlips.length ? realFlips.reduce((m, f) => (Math.abs(f.price - spot) < Math.abs(m.price - spot) ? f : m)).price : null;
  const flipPx = oneBook ? bookFlip : inst?.gexFlip;
  if (zg) add('zero_gamma', zg.price, 0.9);
  else if (Number.isFinite(flipPx)) add('gex_flip', flipPx, 0.8);
  if (zg && Number.isFinite(flipPx) && Math.abs(flipPx - zg.price) > 0.1 * rm) add('gex_flip', flipPx, 0.5);
  add('max_pain', inst?.maxPain, 0.6);
  const gk = inst?.greeksFlow || {};
  // default: the flips as they were before 2026-12-29 (the per-strike scan; a record saved before that date holds only that). oneBook: the re-priced flips.
  add('vanna_flip', oneBook ? gk.vannaFlip : (gk.vannaFlipScan ?? gk.vannaFlip), 0.45); add('charm_flip', oneBook ? gk.charmFlip : (gk.charmFlipScan ?? gk.charmFlip), 0.4);
  const vmags = (inst?.volumeMagnets || []).slice(0, 6).filter(v => Number.isFinite(v.strike)); const vmx = Math.max(...vmags.map(v => v.volume || 0), 1);
  vmags.slice(0, 2).forEach(v => add('oi_volume', v.strike, (v.volume || 0) / vmx));
  const emRaw = inst?.expectedMove, em = emRaw;
  const emDay = (emRaw && Number.isFinite(emRaw.dte) && emRaw.dte <= 2) ? { upper: emRaw.upper, lower: emRaw.lower } : (opts.dayMove > 0 ? { upper: spot + opts.dayMove, lower: spot - opts.dayMove } : null);
  if (emDay) { add('exp_hi', emDay.upper, 0.3); add('exp_lo', emDay.lower, 0.3); }
  // ALL BOOKS (opts.allBooks, the "All lines" export): the walls, gamma peak and gamma nodes of EVERY expiry bucket, not only the strongest one, so a line the Profile would hide stays on the chart (a 0–1 day put wall on a day
  // when 8–45 day gamma dominates, say). A hidden line's strength is its gamma against the biggest gamma in ANY bucket, so a small near-dated wall stays faint rather than looking as strong as the main book's.
  // A line the strongest book already draws keeps its strength and gains the other books it also sits in as a "+tag"; a hidden-only line is labelled "· tag". Off by default: the normal paste is unchanged.
  if (opts.allBooks || (opts.book === 'both' && nearest.id !== strong.id)) {
    const tagOf = b => b.label.replace(/\s*DTE/i, 'd').replace(/\s+/g, '');
    const sides = bucketStat.map(b => { const n2 = b.lad.strikes.length, c2 = new Array(n2).fill(0), p2 = new Array(n2).fill(0); for (const s of b.lad.series) for (let i = 0; i < n2; i++) { c2[i] += s.call[i]; p2[i] += s.put[i]; } return { b, c2, p2 }; });
    const gMax = Math.max(1e-12, ...sides.map(x => Math.max(...x.c2, ...x.p2)));
    for (const { b, c2, p2 } of sides) {
      if (!opts.allBooks && b.id !== nearest.id) continue;   // 'both': only the nearest-dated book is added
      const k2 = b.lad.strikes, net2 = c2.map((c, i) => c - p2[i]), isStrong = b.id === strong.id;
      const top2 = (arr, above) => k2.map((k, i) => ({ k, v: arr[i] })).filter(x => sideOK(x.k, above) && x.v > 0).sort((a, c) => c.v - a.v);
      const found = [];
      // every distinct wall that is at least 10% of the biggest gamma in any book, up to 5 a side (the normal paste's top 2 are the strongest book's ranks 1-2)
      distinct(top2(c2, true), 5).forEach((x, i) => found.push(['call_wall', x.k, x.v / gMax, i + 1]));
      distinct(top2(p2, false), 5).forEach((x, i) => found.push(['put_wall', x.k, x.v / gMax, i + 1]));
      const pk2 = k2.map((k, i) => ({ k, v: Math.abs(net2[i]) })).sort((a, c) => c.v - a.v)[0];
      if (pk2) found.push(['gamma_peak', pk2.k, pk2.v / gMax, null]);
      const nm2 = Math.max(...net2.map(Math.abs), 1e-12); let nn = 0;
      for (const x of k2.map((k, i) => ({ k, s: net2[i], v: Math.abs(net2[i]) })).sort((a, c) => c.v - a.v)) {
        if (nn >= 3 || x.v < 0.25 * nm2) break;
        if (found.some(f => Math.abs(f[1] - x.k) <= 0.12 * rm)) continue;
        found.push([x.s < 0 ? 'short_gamma_node' : 'long_gamma_node', x.k, x.v / gMax, null]); nn++;
      }
      // this book's own max pain (from its legs) and its net-gamma flip nearest spot, the two lines the analysis export carries per expiry
      try {
        const ks = [...new Set(b.legs.flatMap(l => l.strikes))].sort((u, v) => u - v);
        const cm = new Map(), pm = new Map();
        for (const l of b.legs) l.strikes.forEach((k, i) => { cm.set(k, (cm.get(k) || 0) + (l.calls[i] || 0)); pm.set(k, (pm.get(k) || 0) + (l.puts[i] || 0)); });
        const mp = oiCalcMaxPain(ks, ks.map(k => cm.get(k) || 0), ks.map(k => pm.get(k) || 0));
        if (Number.isFinite(mp)) found.push(['max_pain', mp, 0.3, null]);
      } catch { /* no max pain for this book */ }
      {
        let best = null;
        for (let i = 1; i < k2.length; i++) if (net2[i - 1] * net2[i] < 0) { const px = k2[i - 1] + (k2[i] - k2[i - 1]) * (-net2[i - 1] / (net2[i] - net2[i - 1])); if (!best || Math.abs(px - spot) < Math.abs(best - spot)) best = px; }
        if (best != null) found.push(['gex_flip', best, 0.3, null]);
      }
      for (const [t, px, g, rank] of found) {
        if (Math.abs(px - spot) > windowRm * rm) continue;
        if ((t === 'call_wall' || t === 'put_wall' || t === 'gamma_peak' || t.endsWith('_node')) && g < 0.1) continue;
        if (isStrong && rank && rank <= 2 && (t === 'call_wall' || t === 'put_wall')) continue;   // already drawn by the normal build
        const ex = levels.find(l => l.type === t && Math.abs(l.price - px) <= 0.05 * rm);
        if (ex) { if (!isStrong) ex.tags = [...(ex.tags || []), tagOf(b)]; }
        else levels.push({ type: t, price: px, strength: Math.min(1, g), rank, tags: [tagOf(b)], hidden: true });
      }
    }
  }
  const short = lab => String(lab ?? '').replace(/\s*DTE/i, 'd').replace(/\s+/g, '');
  for (const l of levels) {
    l.label = LABEL[l.type] + (l.rank ? ` ${l.rank}` : '') + (l.tags?.length ? (l.hidden ? ' · ' : ' +') + l.tags.join('/') : '')
      // oneBook: the two lines that come from a different book than the bars say so in their name
      + (oneBook && !l.tags?.length && l.type === 'zero_gamma' ? ' 0–3d' : oneBook && !l.tags?.length && l.type === 'gex_flip' ? ` ${short(strong.label)}` : '');
    if (CHG_TYPES.has(l.type)) {
      const c = nearestVal(chgMap, l.price, 0.1 * rm), o = nearestVal(oiMap, l.price, 0.1 * rm);
      l.chg = c; l.chgPct = (c != null && o > 0) ? Math.round(c / o * 100) : null;
    }
    const ex = EXPECT_TYPE[l.type] ? levelExpectation({ type: EXPECT_TYPE[l.type], price: l.price }, oneBook ? { spot, gexFlips: bookFlips, refMove: rm } : { spot, gexFlips: inst?.gexFlips, gammaFlip: inst?.gammaFlip, refMove: rm }) : null;
    l.expect = ex?.short || ({ gamma_peak: 'Biggest gamma', vanna_flip: 'IV-driven', charm_flip: 'Time pull', exp_hi: 'Range edge', exp_lo: 'Range edge', short_gamma_node: 'Speeds moves', long_gamma_node: 'Pins moves' }[l.type] ?? '');
    const r = opts.reach ? opts.reach(l.price) : null;
    l.touchPct = r && Number.isFinite(r.p) ? Math.round(r.p * 100) : null; l.etaMin = r && Number.isFinite(r.eta) ? Math.round(r.eta) : null;
  }
  levels.sort((a, b) => b.price - a.price);

  // ── 3. binned bars ───────────────────────────────────────────────────────────────────────────────────────────────
  const lo = spot - windowRm * rm, hi = spot + windowRm * rm, bw = (hi - lo) / nBins;
  const binOf = p => Math.floor((p - lo) / bw);
  const mk = () => new Array(nBins).fill(0);
  const gC = mk(), gP = mk(), gV = mk(), vol = mk();
  lad.strikes.forEach((k, i) => { const b = binOf(k); if (b >= 0 && b < nBins) { gC[b] += call[i]; gP[b] += put[i]; gV[b] += van[i]; } });
  // per-strike volume: the stored call/put split (volCP). A re-analyse of an unchanged volume paste can drop that split, leaving only rawVol (total volume per strike):
  // fall back to it, moved onto the same basis the ladder uses, so the VOLUME column never silently empties.
  let volRows = Array.isArray(inst?.volCP) && inst.volCP.length ? inst.volCP : null;
  if (!volRows && inst?.rawVol) {
    try {
      const basis = Number.isFinite(inst.basis) ? inst.basis : 0, inv = futuresIsInverted(inst.pair || '');
      const shift = s => (basis !== 0 ? (inv ? 1 / s - basis : s - basis) : s);
      volRows = oiParseVolume(inst.rawVol).map(x => [shift(x.strike), x.volume, 0]).filter(r => Number.isFinite(r[0]) && r[0] > 0);
    } catch { volRows = null; }
  }
  for (const r of volRows || []) { const b = binOf(r[0]); if (b >= 0 && b < nBins) vol[b] += (r[1] || 0) + (r[2] || 0); }
  // OI CHANGE by strike: the day's net change in open interest (contracts opened minus closed, all expiries, calls plus puts), signed. Building = positioning added, unwinding = positions closed.
  // It comes from the QuikStrike change columns already stored as inst.rawChg; strikes move onto the same basis as the rest of the profile.
  const chg = mk();
  for (const [px, v] of chgMap) { const b = binOf(px); if (b >= 0 && b < nBins) chg[b] += v; }
  const rows = (fn) => Array.from({ length: nBins }, (_, b) => fn(b)).filter(Boolean);
  const mid = b => lo + (b + 0.5) * bw;
  const gex = rows(b => ((gC[b] || gP[b]) ? { price: mid(b), net: gC[b] - gP[b], call: gC[b], put: gP[b] } : null));
  const vanna = rows(b => (gV[b] ? { price: mid(b), v: gV[b] } : null));
  const volume = rows(b => (vol[b] ? { price: mid(b), v: vol[b] } : null));
  const oiChg = rows(b => (chg[b] ? { price: mid(b), v: chg[b] } : null));
  // VEGA by strike (2026-11-05): GROSS vega, the whole book (calls + puts, every expiry), per vol point. Gross, not net: "vega-heavy" asks where the book is most sensitive to a vol
  // move, and that does not need the (assumed) dealer sign. Every expiry is in because vega lives in the longer-dated options the gamma bucket leaves out. A profit-and-loss exposure
  // that dealers hedge with options, not the underlying; descriptive, and no link to any outcome has been tested.
  const vg = mk();
  for (const l of legs) {
    const T = Math.max(Number.isFinite(l.dte) ? l.dte : 1, 0.25) / 365, sg = l.sigma > 0 ? l.sigma : flat;
    l.strikes.forEach((K, i) => { const b = binOf(K); if (b >= 0 && b < nBins && K > 0) vg[b] += ((l.calls[i] || 0) + (l.puts[i] || 0)) * mult * bsVega(spot, K, T, sg) / 100; });
  }
  const vega = rows(b => (vg[b] > 0 ? { price: mid(b), v: vg[b] } : null));
  const vegaPeak = vega.reduce((m, r) => (r.v > (m?.v ?? 0) ? r : m), null);

  // ── 4. IV smile: real points only (best-covered smile on the record) ─────────────────────────────────────────────
  const smiles = [inst?.ivSmile, ...(Array.isArray(inst?.ivSmiles) ? inst.ivSmiles.map(s => s?.smile ?? s) : [])].filter(s => s?.strikes?.length && s?.iv?.length);
  const sm = smiles.sort((a, b) => b.strikes.length - a.strikes.length)[0];
  const smile = sm ? sm.strikes.map((k, i) => ({ price: k, iv: sm.iv[i] * (sm.iv[i] < 2 ? 100 : 1) })).filter(p => Number.isFinite(p.iv) && Math.abs(p.price - spot) <= windowRm * rm) : [];

  // ── 5. helix: the hedging map's curves, downsampled ──────────────────────────────────────────────────────────────
  let helix = null;
  if (opts.hedge?.grid?.length) {
    const g = opts.hedge.grid, step = Math.max(1, Math.round(g.length / 27));
    const cv = dv => opts.hedge.curves.find(c => c.dv === dv)?.gamma;
    const hed = opts.hedge.curves.find(c => c.dv === 0)?.hedge;
    helix = []; for (let i = 0; i < g.length; i += step) helix.push({ price: g[i], g: [-2, 0, 2, 4].map(dv => cv(dv)?.[i] ?? 0), hedge: hed?.[i] ?? 0 });
  }

  const netSum = sum(net);
  const regime = opts.hedge?.atSpot?.regime ? (opts.hedge.atSpot.regime === 'short' ? 'BREAKOUT' : 'PIN') : (netSum < 0 ? 'BREAKOUT' : 'PIN');
  return {
    sym: opts.sym ?? inst?.pair ?? null, spot, refMove: rm, regime, netGex: netSum,
    book: { id: strong.id, label: strong.label, share: Math.round(strong.abs / total * 100), buckets: bucketStat.map(b => ({ id: b.id, label: b.label, share: Math.round(b.abs / total * 100) })) },
    zeroGamma: zg?.price ?? null, flip: (oneBook ? bookFlip : inst?.gexFlip) ?? null,
    // which book each header number is read from (the paste prints them): regime and zero gamma are the 0-3 day hedging map's when there is one
    ...(oneBook ? { oneBook: true, regimeBook: opts.hedge?.atSpot?.regime ? '0–3 DTE' : strong.label, zgBook: zg ? '0–3 DTE' : null, flipBook: bookFlip != null ? strong.label : null } : {}),
    em: (em && Number.isFinite(em.dte) && em.dte <= 2) ? { hi: em.upper, lo: em.lower, pct: em.pct, dte: em.dte, source: 'options' }
      : (opts.dayMove > 0 ? { hi: spot + opts.dayMove, lo: spot - opts.dayMove, pct: +(opts.dayMove / spot * 100).toFixed(3), dte: 1, source: 'forecast' } : null),
    iv: { atm: inst?.ivDynamics?.atmIV ?? null, rr: inst?.riskReversal?.rr ?? null, tilt: inst?.riskReversal?.tilt ?? null },
    // ATM IV by days to expiry (the captured term structure), for OI Profile v2's forward cone: the expiry nearest each of 1, 3, 7, 14, 30, 60, 120 days, so the curve spans the horizon
    ivTerm: (() => {
      const pts = (inst?.ivTermStructure?.points || []).filter(q => q && Number.isFinite(q.dte) && q.dte > 0 && q.dte <= 150 && q.iv > 0);
      const pick = new Map();
      for (const t of [1, 3, 7, 14, 30, 60, 120]) { const q = pts.slice().sort((x, y) => Math.abs(x.dte - t) - Math.abs(y.dte - t))[0]; if (q) pick.set(q.dte, { dte: q.dte, iv: +(+q.iv).toFixed(1) }); }
      return [...pick.values()].sort((x, y) => x.dte - y.dte);
    })(),
    levels, gex, vanna, volume, oiChg, vega, vegaPeak: vegaPeak?.price ?? null, smile, helix, binWidth: bw,
    hedgeRead: opts.hedge?.atSpot ? { up1: opts.hedge.atSpot.hedgeUp1pct, dn1: opts.hedge.atSpot.hedgeDown1pct } : null,
  };
}

/** Re-express every PRICE in the profile through `fn` (e.g. spot CFD terms → futures terms for an NQ1!/GC1! chart). P(touch) was computed on the spot-terms levels first, so it is not recomputed.
 *  A plain basis shift leaves distances (refMove, binWidth) alone. Where `fn` also rescales (grains in cents) or inverts (6J/6C/6S = 1/pair) the distances follow the slope of `fn` at spot.
 *  An INVERTED contract is the same book seen upside down: up and down swap (exp-move edges, the ±1% hedge, the risk reversal, vanna's sign), and with opts.swapCP (the stored book had its
 *  calls/puts flipped into pair terms) a pair call wall goes back to being the contract's put wall. Gamma, volume, OI change and vega keep their values. */
export function shiftProfilePrices(p, fn, label = 'futures', { swapCP = true } = {}) {
  if (!p) return p;
  const f = v => (Number.isFinite(v) ? fn(v) : v);
  const h = p.spot * 1e-4, slope = (fn(p.spot + h) - fn(p.spot - h)) / (2 * h);
  const inv = slope < 0, k = Math.abs(Math.abs(slope) - 1) < 1e-6 ? 1 : Math.abs(slope);
  const dist = v => (Number.isFinite(v) ? v * k : v);
  const mapRows = (rows, sign = 1) => { const out = (rows || []).map(r => ({ ...r, price: f(r.price), ...(sign < 0 && Number.isFinite(r.v) ? { v: -r.v } : {}) })); return inv ? out.reverse() : out; };
  const SWAP = { exp_hi: 'exp_lo', exp_lo: 'exp_hi', ...(swapCP ? { call_wall: 'put_wall', put_wall: 'call_wall' } : {}) };
  const turn = l => (inv && SWAP[l.type] ? { ...l, type: SWAP[l.type], label: String(l.label ?? '').replace(LABEL[l.type], LABEL[SWAP[l.type]]) } : l);
  const em = p.em ? { ...p.em, hi: f(inv ? p.em.lo : p.em.hi), lo: f(inv ? p.em.hi : p.em.lo) } : null;
  const neg = v => (Number.isFinite(v) ? -v : v);
  return { ...p, terms: label, spot: f(p.spot), refMove: dist(p.refMove), binWidth: dist(p.binWidth), distScale: k, zeroGamma: f(p.zeroGamma), flip: f(p.flip), em,
    levels: mapRows(p.levels).map(turn),
    gex: mapRows(p.gex).map(r => (inv && swapCP ? { ...r, call: r.put, put: r.call } : r)), vanna: mapRows(p.vanna, inv ? -1 : 1),
    volume: mapRows(p.volume), oiChg: mapRows(p.oiChg ?? []), vega: mapRows(p.vega ?? []), vegaPeak: f(p.vegaPeak ?? NaN), smile: mapRows(p.smile), helix: p.helix ? mapRows(p.helix) : null,
    ...(inv ? { iv: p.iv ? { ...p.iv, rr: neg(p.iv.rr) } : p.iv, hedgeRead: p.hedgeRead ? { up1: neg(p.hedgeRead.dn1), dn1: neg(p.hedgeRead.up1) } : null } : {}) };
}

/** Pipe-delimited block for the Pine indicator. One instrument per block; first line after the title names it.
 *  Pine strings cannot exceed 4,096 characters (a longer paste raises "String is too long"), so the block is COMPACT: bar series are integers scaled to ±1000,
 *  rows under 2% of the peak are dropped, gamma carries only the net, and the helix is downsampled. Pine's str.tonumber may not read exponent notation and may
 *  drop empty fields, so: plain numbers only, '-' for a missing value. Use chunkText() to split a result into <=4,000-character parts, one per Pine input box. */
export function buildProfileText(p, { name, generated = '', digits = 2, savedAtMs = null, sigma = null, gpSince = null } = {}) {
  if (!p) return '';
  const f = v => (Number.isFinite(v) ? (+v).toFixed(digits) : '-');
  const plain = (v, d = 2) => (Number.isFinite(v) ? (+v).toFixed(d) : '-');
  const mxAbs = arr => Math.max(1e-300, ...arr.map(v => Math.abs(v)));
  const sc = (v, m) => (m > 0 && Number.isFinite(v) ? String(Math.round(v / m * 1000)) : '0');
  const keep = (rows, val, m) => rows.filter(r => Math.abs(val(r)) / m >= 0.02);
  const out = ['──── OI PROFILE ' + '─'.repeat(30), `Generated: ${generated}`, '', name || p.sym];
  out.push(`M|spot|${f(p.spot)}|regime|${p.regime}|netgex|${Number.isFinite(p.netGex) ? Math.round(p.netGex / 1000) : '-'}|book|${p.book.label.replace(/\s+/g, '')}|bookpct|${p.book.share}|zg|${f(p.zeroGamma)}|flip|${f(p.flip)}`
    + `|em_hi|${f(p.em?.hi)}|em_lo|${f(p.em?.lo)}|empct|${plain(p.em?.pct, 2)}|iv|${plain(p.iv.atm, 1)}|rr|${plain(p.iv.rr, 1)}|refmove|${f(p.refMove)}|binw|${f(p.binWidth)}|vegapk|${f(p.vegaPeak)}|terms|${p.terms || 'spot'}` + (Number.isFinite(savedAtMs) ? `|saved|${new Date(savedAtMs).toISOString().slice(0, 16).replace('T', ' ')}` : '')
    // 2026-11-26 touch read: sig = one day's σ in price (the 0.25σ arm/race of the oi-profile-lines study); gpsince = unix ms of a same-morning OI capture
    // (only then can the gamma-peak PIN first-touch ★ show; the indicator counts that level's touches from here)
    + (Number.isFinite(sigma) && sigma > 0 ? `|sig|${(+sigma).toFixed(Math.max(digits, 2) + 1)}` : '') + (Number.isFinite(gpSince) ? `|gpsince|${Math.round(gpSince)}` : '')
    // 2026-12-29 (oneBook pastes): which book each header number is read from. Older indicators skip keys they do not know.
    + (p.oneBook ? `|regbook|${String(p.regimeBook ?? '-').replace(/\s+/g, '')}|zgbook|${String(p.zgBook ?? '-').replace(/\s+/g, '')}|flipbook|${String(p.flipBook ?? '-').replace(/\s+/g, '')}` : ''));
  // T: the ATM IV term structure as dte|iv pairs (OI Profile v2 draws its forward cone from it; the original indicator ignores the row)
  if (p.ivTerm?.length) out.push('T|' + p.ivTerm.map(q => `${q.dte}|${q.iv}`).join('|'));
  if (p.hedgeRead) out.push(`H0|up1|${Math.round(p.hedgeRead.up1)}|dn1|${Math.round(p.hedgeRead.dn1)}`);
  for (const l of p.levels) out.push(`L|${l.type}|${f(l.price)}|${l.label}|${(+l.strength).toFixed(1)}|${l.touchPct ?? '-'}|${l.etaMin ?? '-'}|${l.expect || '-'}|${Number.isFinite(l.chgPct) ? l.chgPct : '-'}`);
  const gm = mxAbs(p.gex.map(r => r.net)); for (const r of keep(p.gex, r => r.net, gm)) out.push(`G|${f(r.price)}|${sc(r.net, gm)}`);
  const vm = mxAbs(p.vanna.map(r => r.v)); for (const r of keep(p.vanna, r => r.v, vm)) out.push(`V|${f(r.price)}|${sc(r.v, vm)}`);
  const om = mxAbs(p.volume.map(r => r.v)); for (const r of keep(p.volume, r => r.v, om)) out.push(`O|${f(r.price)}|${sc(r.v, om)}`);
  // OI change is sparse and spiky: only the biggest movers (at least 5% of the peak, 14 at most) so the paste stays inside Pine's string cap
  const cm = mxAbs((p.oiChg ?? []).map(r => r.v));
  for (const r of (p.oiChg ?? []).filter(r => Math.abs(r.v) / cm >= 0.05).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 14).sort((x, y) => x.price - y.price)) out.push(`C|${f(r.price)}|${sc(r.v, cm)}`);
  // VEGA: gross, so one-sided bars (0..1000). Only strikes at least 5% of the peak, 24 at most, so the paste stays inside Pine's string cap.
  const wm = mxAbs((p.vega ?? []).map(r => r.v));
  for (const r of (p.vega ?? []).filter(r => r.v / wm >= 0.05).sort((x, y) => y.v - x.v).slice(0, 24).sort((x, y) => x.price - y.price)) out.push(`W|${f(r.price)}|${sc(r.v, wm)}`);
  // the IV smile (S rows) and gamma helix (X rows) left the paste on 2026-11-26 (owner: they added looks, not information); p.smile / p.helix stay on the object
  out.push('');
  return out.join(String.fromCharCode(10));
}

/** Split a paste into parts of at most `max` characters, on line boundaries (Pine's per-input string limit is 4,096). Returns the parts, in order. */
export function chunkText(text, max = 4000) {
  const NL = String.fromCharCode(10), parts = []; let cur = '';
  for (const line of String(text || '').split(NL)) {
    if (cur && cur.length + line.length + 1 > max) { parts.push(cur); cur = ''; }
    cur += (cur ? NL : '') + line;
  }
  if (cur) parts.push(cur);
  return parts;
}
