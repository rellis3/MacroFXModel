// dbp-without-v1 step 2: replay the Desk Bias Process every London weekday at 06:00 with the point-in-time V1 record,
// and score three arms (forge/DBP_WITHOUT_V1_PREREG.md). Every DBP / H2H function is IMPORTED from the live files.
//   DBP_DATA=<dir> node scripts/dbp-without-v1/replay.mjs [--parity]
// Inputs (DBP_DATA): <MARKET>_{W,D,H4,H1,M15}.json (fetch_oanda.mjs), calendar.json (prep_calendar.py),
//   engine_out/engine_full.jsonl (run_engine.mjs --jsonl). Outputs: analysis/output/dbp-without-v1/rows.csv.gz (one row per
//   market-day with every arm and outcome), h2h.json (headToHead on arms A / B / C), parity.json (--parity).
import fs from 'node:fs';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { buildLayers, systemCall, invalidationOf, regimeSupports, structureLayer, macroLayer, PROCESS_MARKETS, londonMs, prevWeekday } from '../../js/deskBiasProcess.js';
import { tradeRule, callOutcome, headToHead, SEED, BOOT_B } from '../../js/deskBiasH2H.js';

const D = process.env.DBP_DATA, OUT = 'analysis/output/dbp-without-v1';
fs.mkdirSync(OUT, { recursive: true });
const M15 = 15 * 60e3, DUR = { W: 7 * 864e5, D: 864e5, H4: 4 * 3600e3, H1: 3600e3 };
const COUNT = { W: 60, D: 300, H4: 120, H1: 30 };   // the live _dbpGather counts
const KEY = { W: 'w1', D: 'd1', H4: 'h4', H1: 'h1' };
const LAST_ISSUE = process.env.DBP_LAST ?? '2026-10-16';
const dirOf = s => (s > 0 ? 'BULLISH' : s < 0 ? 'BEARISH' : 'NEUTRAL');
const sideOf = d => (d === 'BULLISH' ? 1 : d === 'BEARISH' ? -1 : 0);
const fin = x => typeof x === 'number' && Number.isFinite(x);

// ── data ──────────────────────────────────────────────────────────────────────────────────────────────────────
const load = f => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
const BARS = {}, M15B = {}, SPREAD = {};
for (const m of PROCESS_MARKETS) {
  BARS[m] = {};
  for (const g of ['W', 'D', 'H4', 'H1']) BARS[m][g] = load(`${m}_${g}.json`).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], complete: r[5] === 1 }));
  M15B[m] = load(`${m}_M15.json`).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], sp: fin(r[5]) && r[5] > 0 ? r[5] : null }));
  const sps = M15B[m].map(b => b.sp).filter(fin).sort((a, b) => a - b);
  SPREAD[m] = sps[Math.floor(sps.length / 2)];
}
const CAL = load('calendar.json');
const calMs = CAL.map(e => e.ms);
const lb = (arr, x, key = v => v) => { let lo = 0, hi = arr.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (key(arr[mid]) < x) lo = mid + 1; else hi = mid; } return lo; };
/** The live view of bars at T: the last COUNT candles that had OPENED by T (the live fetch returns the open bar too, flagged incomplete). */
function sliceAt(arr, T, g) {
  const j = lb(arr, T + 1, b => b.t);            // bars with t <= T
  return arr.slice(Math.max(0, j - COUNT[g]), j).map(b => ({ ...b, complete: b.complete && b.t + DUR[g] <= T }));
}
/** The FF-week feed as live: this week's events (Sunday on), coversFrom = that Sunday. Only a window around T is passed. */
function calendarAt(date, T) {
  const d = new Date(`${date}T12:00:00Z`), sunday = new Date(d.getTime() - d.getUTCDay() * 864e5).toISOString().slice(0, 10);
  const from = Date.parse(`${sunday}T00:00:00Z`) - 864e5, to = T + 2 * 864e5;
  return { ok: true, events: CAL.slice(lb(calMs, from), lb(calMs, to)), source: 'history', coversFrom: sunday };
}
const gate = L => !L.event?.state ? 'event state unknown' : L.event.state === 'PRE-EVENT' ? 'tier-1 release pending' : null;

// ── per-call one-day trade (the primary R): imported tradeRule, entry at T, forced Neutral at 21:00 London ─────────
const tradeCache = new Map();
function dayTrade(m, date, T, side, inv, sigmaDay) {
  const k = `${m}|${date}|${side}|${inv}`;
  if (tradeCache.has(k)) return tradeCache.get(k);
  const t = tradeRule([{ date, ms: T, dir: dirOf(side), invalidation: inv, sigmaDay }, { date, ms: londonMs(date, 21), dir: 'NEUTRAL' }], M15B[m], { barMs: M15, spread: SPREAD[m] });
  const r = t.length && !t[0].open ? t[0] : null;
  tradeCache.set(k, r);
  return r;
}

// ── replay ────────────────────────────────────────────────────────────────────────────────────────────────────
async function* engineDays() {
  const rl = readline.createInterface({ input: fs.createReadStream(`${D}/engine_out/engine_full.jsonl`), crlfDelay: Infinity });
  for await (const ln of rl) if (ln.trim()) yield JSON.parse(ln);
}
const COLS = ['date', 'market', 'T', 'event', 'w1', 'd1', 'h4', 'bos', 'sside', 'mscore', 'mside', 'mcov', 'risk', 'R', 'crowded', 'sigmaDay', 'price',
  'A', 'Aconv', 'Ainv', 'B', 'Binv', 'C', 'Cinv', 'regSupB', 'd21_y', 'd21_ret', 'n07_y', 'n07_ret', 'A_R', 'A_Rnet', 'A_exit', 'B_R', 'B_Rnet', 'B_exit', 'C_R', 'C_Rnet', 'C_exit'];
async function replay() {
  const gz = zlib.createGzip(), ws = fs.createWriteStream(`${OUT}/rows.csv.gz`); gz.pipe(ws);
  gz.write(COLS.join(',') + '\n');
  const calls = [];
  let n = 0;
  for await (const rec of engineDays()) {
    const date = rec.date;
    if (date > LAST_ISSUE) break;
    const T = londonMs(date, 6), asOf = new Date(T).toISOString(), calendar = calendarAt(date, T);
    for (const m of PROCESS_MARKETS) {
      const prices = Object.fromEntries(Object.entries(KEY).map(([g, k]) => [k, sliceAt(BARS[m][g], T, g)]));
      const card = buildLayers({ date, asOf, market: m, engine: rec, prices, calendar, vol: null, todayRange: null });
      const L = card.layers, g = gate(L);
      const A = sideOf(card.system.dir), B = g ? 0 : (L.structure.side ?? 0), C = g ? 0 : (L.macro.side ?? 0);
      const sig = L.range.sigmaDay;
      const inv = s => (s ? invalidationOf(dirOf(s), L.structure, L.range).level : null);
      const Ai = inv(A), Bi = inv(B), Ci = inv(C);
      const out = callOutcome({ date, ms: T }, M15B[m], { barMs: M15 });
      const tr = (s, i) => (s && fin(sig) ? dayTrade(m, date, T, s, i, sig) : null);
      const tA = tr(A, Ai), tB = tr(B, Bi), tC = tr(C, Ci);
      const row = [date, m, T, L.event.state ?? '', L.structure.w1 ?? '', L.structure.d1 ?? '', L.structure.h4 ?? '', L.structure.bos ?? '', L.structure.side ?? '',
        L.macro.score ?? '', L.macro.side ?? '', L.macro.coverage ?? '', L.regime.risk ?? '', L.regime.R ?? '', L.positioning.crowdedSide ?? '', sig ?? '', L.structure.price ?? '',
        A, card.system.conviction ?? '', Ai ?? '', B, Bi ?? '', C, Ci ?? '', B ? (regimeSupports(B, L.regime) ? 1 : 0) : '',
        out.d21?.y ?? '', out.d21?.ret ?? '', out.n07?.y ?? '', out.n07?.ret ?? '',
        tA?.R ?? '', tA?.Rnet ?? '', tA?.exitWhy ?? '', tB?.R ?? '', tB?.Rnet ?? '', tB?.exitWhy ?? '', tC?.R ?? '', tC?.Rnet ?? '', tC?.exitWhy ?? ''];
      gz.write(row.join(',') + '\n');
      for (const [comp, s, i] of [['arm-A', A, Ai], ['arm-B', B, Bi], ['arm-C', C, Ci]]) calls.push({ competitor: comp, market: m, date, ms: T, dir: dirOf(s), conviction: comp === 'arm-A' ? card.system.conviction : null, invalidation: i, sigmaDay: sig });
    }
    if (++n % 250 === 0) console.log(date, n);
  }
  gz.end();
  await new Promise(r => ws.on('finish', r));
  console.log('days', n, 'calls', calls.length);
  // secondary: the live head-to-head on the three arms' full daily sequences (hits there use a flat 0.5 B0: the study's
  // point-in-time B0 hit tables come from rows.csv; only the trade-rule R blocks of this table are quoted)
  const bars = Object.fromEntries(PROCESS_MARKETS.map(m => [m, M15B[m]]));
  const H = headToHead({ calls, bars, spreads: SPREAD, barMs: M15, seed: SEED, b: BOOT_B });
  // per group as well
  const GROUPS = { fx: PROCESS_MARKETS.filter(m => !['GOLD', 'NQ', 'SPX500', 'US30'].includes(m)), gold: ['GOLD'], idx: ['NQ', 'SPX500', 'US30'] };
  const byGroup = {};
  for (const [gname, ms] of Object.entries(GROUPS)) {
    const G = headToHead({ calls: calls.filter(c => ms.includes(c.market)), bars, spreads: SPREAD, barMs: M15, seed: SEED, b: BOOT_B });
    byGroup[gname] = G.table.map(t => ({ competitor: t.competitor, R: t.all.R, speaking: t.all.speaking, records: t.all.records }));
  }
  fs.writeFileSync(`${OUT}/h2h.json`, JSON.stringify({ pooled: H, byGroup, spreads: SPREAD, barMs: M15, lastIssue: LAST_ISSUE }, null, 1));
  console.log('h2h done');
}

// ── parity: the stored production cards (2026-11-19 ->) against this replay's bars and the stored engine record ───
function parity() {
  const P = process.env.DBP_PROD;
  const dump = JSON.parse(fs.readFileSync(`${P}/dbp_dump.json`, 'utf8')).records;
  const rows = [];
  for (const r of dump) {
    const T = Date.parse(r.asOf), eng = JSON.parse(fs.readFileSync(`${P}/be_${r.date}.json`, 'utf8'));
    for (const [m, c] of Object.entries(r.markets)) {
      const prices = Object.fromEntries(Object.entries(KEY).map(([g, k]) => [k, sliceAt(BARS[m][g], T, g)]));
      const st = structureLayer(prices, T), sc = c.layers.structure, mac = macroLayer(m, eng);
      // system call from the stored event layer + the replayed structure + the stored engine's macro
      const sys = systemCall({ ...c.layers, structure: { ...c.layers.structure, ...st }, macro: mac });
      rows.push({ date: r.date, market: m, w1: st.w1 === sc.w1, d1: st.d1 === sc.d1, h4: st.h4 === sc.h4, bos: st.bos === sc.bos, side: st.side === sc.side,
        swingHigh: st.swingHigh?.level === sc.swingHigh?.level, swingLow: st.swingLow?.level === sc.swingLow?.level, price: fin(st.price) && fin(sc.price) ? Math.abs(st.price / sc.price - 1) : null,
        macroSide: mac.side === (c.layers.macro.side ?? null), macroScore: fin(mac.score) && fin(c.layers.macro.score) ? Math.abs(mac.score - c.layers.macro.score) : null,
        system: sys.dir === c.system.dir, storedSystem: c.system.dir, replaySystem: sys.dir, storedStructSide: sc.side ?? null, replayStructSide: st.side ?? null });
    }
  }
  const share = k => +(rows.filter(x => x[k]).length / rows.length).toFixed(4);
  const sum = { n: rows.length, w1: share('w1'), d1: share('d1'), h4: share('h4'), bos: share('bos'), side: share('side'), swingHigh: share('swingHigh'), swingLow: share('swingLow'),
    macroSide: share('macroSide'), system: share('system'), maxPriceRelDiff: Math.max(...rows.map(x => x.price ?? 0)), maxMacroScoreDiff: Math.max(...rows.map(x => x.macroScore ?? 0)),
    mismatches: rows.filter(x => !x.side || !x.system || !x.macroSide) };
  fs.writeFileSync(`${OUT}/parity.json`, JSON.stringify(sum, null, 1));
  console.log(JSON.stringify({ ...sum, mismatches: sum.mismatches.length }));
}

if (process.argv.includes('--parity')) parity(); else await replay();
