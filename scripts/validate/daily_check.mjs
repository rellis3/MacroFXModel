#!/usr/bin/env node
// scripts/validate/daily_check.mjs: the daily self-check. Repeats the 2026-12-11 manual validation pass by machine, so the next
// wrong number is caught the morning it appears and not when someone happens to look.
//
//   node scripts/validate/daily_check.mjs                      against production, writes selfcheck_out/daily_check.{json,md}
//   node scripts/validate/daily_check.mjs --out DIR --base URL --no-claims
//
// Runs in GitHub Actions (.github/workflows/daily-self-check.yml), NEVER inside the live server: a check that loads data costs the
// server memory, and every restart reloads it (CLAUDE.md). Production is called GET-only, and only on routes whose handlers were read
// and do not call an AI model, write KV/R2, run a job or force a refresh (each route below says what it reads). Primary sources:
// FRED / ALFRED CSV, the NY Fed markets API, Treasury Fiscal Data, BIS, federalreserve.gov. About 40 requests in all, no keys.
//
// Exit 1 only when a result is `wrong` (scripts/validate/checks.mjs): a served number contradicting its source beyond tolerance, or
// an empty calendar on a weekday. Staleness and claim hits are warnings in the summary. The checks themselves are pure functions
// with fixture tests in scripts/validate/checks.test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './checks.mjs';
import { DESK_FEEDS, asOfAt, staleFlags } from '../../js/deskPack.js';
import { FOMC_MEETINGS } from '../../js/fomcCalendar.js';
import { DESK_EVIDENCE } from '../../js/deskEvidence.js';
import { EVIDENCE_AUDIT } from '../../js/evidenceAudit.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = (opt('--base', process.env.SELFCHECK_BASE || 'https://macrofxmodel-production.up.railway.app')).replace(/\/$/, '');
const OUT = path.resolve(opt('--out', path.join(ROOT, 'selfcheck_out')));
const CLAIMS = !args.includes('--no-claims');
const NOW = Date.now(), startedAt = new Date(NOW).toISOString();
const UA = { 'User-Agent': 'macrofx-selfcheck/1.0', Accept: '*/*' };
let requests = 0;

async function get(url, { as = 'json', timeoutMs = 45_000, tries = 2 } = {}) {
  let last;
  for (let k = 0; k < tries; k++) {
    requests++;
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeoutMs) });
      const headers = Object.fromEntries(res.headers.entries());
      if (!res.ok) { last = new Error(`HTTP ${res.status}`); if (res.status < 500 && res.status !== 429) break; continue; }
      const body = as === 'json' ? await res.json() : await res.text();
      return { body, headers };
    } catch (e) { last = e; }
  }
  throw new Error(`${url.replace(/\?.*/, '')}: ${last?.message ?? 'failed'}`);
}
const settle = async (url, o) => { try { return { ok: true, ...(await get(url, o)) }; } catch (e) { return { ok: false, error: e.message }; } };
const daysAgo = n => new Date(NOW - n * 864e5).toISOString().slice(0, 10);

// ── production routes (GET, read-only; handler notes from server.js / js/helixRoutes.js) ──────────────────────────────────
const SITE = {
  rates: '/api/rates',                       // in-memory FRED series (refetched on the normal 6 h cache only)
  policy: '/api/policy-rates',               // each bank's own series, 6 h cache; reads the release-reaction log (KV read)
  liquidity: '/api/liquidity-board',         // FRED WALCL/WTREGEN/RRPONTSYD/WRESBAL, 6 h cache
  funding: '/api/funding-board',             // R2 archive read (NY Fed, DTS), 1 h cache
  ratesBoard: '/api/rates-board',            // the /api/rates series + the core 2y store (KV read)
  credit: '/api/credit-board',               // FRED ICE BofA OAS, 6 h cache
  econ: '/api/core/econ-levels',             // core dataset over the engine stores (KV read)
  payrolls: '/api/release-history?country=US&event=non-farm%20employment%20change&n=2',   // surprise store (KV read, 10 min cache)
  world: '/api/world-rates',                 // BIS WS_CBPOL, 12 h cache
  events: '/api/events',                     // the week's calendar (shared 30 min cache with cooldowns)
  ratesRegime: '/api/rates-regime',          // stored state (KV read only)
  deskPack: '/api/desk-pack?summary=1',      // the saved pack's summary (KV read)
  catalogue: '/api/core/catalogue',          // route statuses held in memory
};
// ── primary sources ────────────────────────────────────────────────────────────────────────────────────────────────────────
const fred = (id, lookbackDays) => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${daysAgo(lookbackDays)}`;
const FRED = { DFEDTARU: 60, DFEDTARL: 60, IORB: 60, WALCL: 120, WTREGEN: 120, WRESBAL: 120, DGS2: 45, DGS10: 45, CPIAUCSL: 500, CPILFESL: 500, UNRATE: 200, BAMLH0A0HYM2: 45, BAMLC0A0CM: 45, ECBDFR: 120 };
const SRC = {
  sofr: 'https://markets.newyorkfed.org/api/rates/secured/sofr/last/10.json',
  effr: 'https://markets.newyorkfed.org/api/rates/unsecured/effr/last/10.json',
  rrp: `https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?startDate=${daysAgo(20)}`,
  dts: `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?filter=record_date:gte:${daysAgo(20)}&sort=-record_date&page[size]=200&fields=record_date,account_type,open_today_bal,close_today_bal`,
  bis: `https://stats.bis.org/api/v1/data/WS_CBPOL/D.US+GB+JP+XM+CA+AU+CH+NZ/all?startPeriod=${daysAgo(150)}&format=csv`,
  fomc: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm',
  alfred: d => `https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=PAYEMS&cosd=${new Date(Date.parse(d) - 120 * 864e5).toISOString().slice(0, 10)}&vintage_date=${d}`,
};

const results = [];
const push = x => results.push(...(Array.isArray(x) ? x : [x]));

async function main() {
  // one pass: production and sources in parallel (small: ~13 + ~25 requests)
  const siteKeys = Object.keys(SITE);
  const site = Object.fromEntries((await Promise.all(siteKeys.map(k => settle(BASE + SITE[k], { timeoutMs: k === 'events' ? 90_000 : 60_000 })))).map((v, i) => [siteKeys[i], v]));
  const fredKeys = Object.keys(FRED);
  const F = Object.fromEntries((await Promise.all(fredKeys.map(id => settle(fred(id, FRED[id]), { as: 'text' })))).map((v, i) => [fredKeys[i], v.ok ? C.parseFredCsv(v.body) : []]));
  const [sofr, effr, rrp, dts, bis, fomc] = await Promise.all([settle(SRC.sofr), settle(SRC.effr), settle(SRC.rrp), settle(SRC.dts), settle(SRC.bis, { as: 'text', timeoutMs: 60_000 }), settle(SRC.fomc, { as: 'text' })]);
  const B = bis.ok ? C.parseBisCsv(bis.body) : {};
  for (const k of siteKeys) if (!site[k].ok) push({ group: 'B', id: `route:${k}`, label: `Route ${SITE[k]}`, severity: 'error', detail: site[k].error });
  const S = k => (site[k].ok ? site[k].body : null);

  // ── A. data vs source ──
  const rates = S('rates'), now = rates?.now ?? {}, plumb = rates?.plumbing ?? {};
  const sofrS = sofr.ok ? C.parseNyFedRates(sofr.body) : [], effrS = effr.ok ? C.parseNyFedRates(effr.body) : [];
  const rrpS = rrp.ok ? C.parseNyFedRrp(rrp.body) : [], tgaS = dts.ok ? C.parseDtsTga(dts.body) : [];
  if (rates) {
    push(C.compareStep({ id: 'us-fed-upper', label: 'Fed funds target upper (/api/rates policy)', site: now.policy, series: F.DFEDTARU, src: 'FRED DFEDTARU' }));
    push(C.compareObs({ id: 'us-sofr', label: 'SOFR (/api/rates)', site: plumb.sofr ?? now.sofr, series: sofrS, tol: 0.005, unit: '%', src: 'NY Fed SOFR' }));
    push(C.compareObs({ id: 'us-effr', label: 'EFFR (/api/rates)', site: plumb.effr ?? now.effr, series: effrS, tol: 0.005, unit: '%', src: 'NY Fed EFFR' }));
    push(C.compareObs({ id: 'us-iorb', label: 'IORB (/api/rates)', site: now.iorb, series: F.IORB, tol: 0.005, unit: '%', maxLagObs: 10, src: 'FRED IORB (dated ahead by FRED)' }));
    push(C.compareObs({ id: 'us-2y', label: 'US 2y (/api/rates)', site: now.us2y, series: F.DGS2, tol: 0.005, unit: '%', src: 'FRED DGS2' }));
    push(C.compareObs({ id: 'us-10y', label: 'US 10y (/api/rates)', site: now.us10y, series: F.DGS10, tol: 0.005, unit: '%', src: 'FRED DGS10' }));
    push(C.compareObs({ id: 'us-rrp-rates', label: 'ON RRP take-up (/api/rates)', site: now.rrp, series: rrpS, tol: 0.01, unit: ' $bn', src: 'NY Fed reverse repo operations' }));
  }
  const pol = S('policy')?.rates ?? {};
  if (S('policy')) {
    const usd = pol.USD;
    push(C.compareStep({ id: 'pol-usd-lower', label: 'Fed target lower (/api/policy-rates USD)', site: usd && { value: usd.lower, date: usd.asOf }, series: F.DFEDTARL, src: 'FRED DFEDTARL' }));
    push(C.compareStep({ id: 'pol-usd-upper', label: 'Fed target upper (/api/policy-rates USD)', site: usd && { value: usd.upper, date: usd.asOf }, series: F.DFEDTARU, src: 'FRED DFEDTARU' }));
    push(C.compareStep({ id: 'pol-eur', label: 'ECB deposit rate (/api/policy-rates EUR)', site: pol.EUR && { value: pol.EUR.rate, date: pol.EUR.asOf, carried: pol.EUR.carried }, series: F.ECBDFR, src: 'FRED ECBDFR' }));
    for (const [ccy, area, name] of [['GBP', 'GB', 'BoE Bank Rate'], ['JPY', 'JP', 'BoJ policy rate'], ['CAD', 'CA', 'BoC target'], ['AUD', 'AU', 'RBA cash rate'], ['CHF', 'CH', 'SNB policy rate'], ['NZD', 'NZ', 'RBNZ OCR']]) {
      const v = pol[ccy];
      push(C.compareStep({ id: `pol-${ccy.toLowerCase()}`, label: `${name} (/api/policy-rates ${ccy})`, site: v && { value: v.rate, date: v.asOf, carried: v.carried }, series: B[area] ?? [], src: `BIS WS_CBPOL D.${area}` }));
    }
  }
  const world = S('world')?.banks ?? null;
  if (world) {
    for (const area of ['US', 'GB', 'JP', 'XM']) {
      const b = world[area];
      push(C.compareObs({ id: `bis-${area.toLowerCase()}`, label: `BIS policy rate ${area} (/api/world-rates)`, site: b && { value: b.rate, date: b.asOfDay }, series: B[area] ?? [], tol: 0.001, unit: '%', maxLagObs: 5, src: `BIS WS_CBPOL D.${area}` }));
    }
    // the same bank served two ways: the BIS copy lags decisions, so a gap is a warning that the desk reads two Fed rates
    const wu = world.US?.rate, pu = pol.USD?.rate;
    if (wu != null && pu != null) push({ group: 'A', id: 'fed-two-ways', label: 'Fed rate: world-rates (BIS) vs policy-rates', severity: Math.abs(wu - pu) > 0.001 ? 'warn' : 'ok', detail: `world-rates US ${wu} (${world.US.asOfDay}), policy-rates USD ${pu} (${pol.USD.asOf})` });
  }
  const liq = S('liquidity')?.items ?? null, li = l => liq?.find(x => x.label === l);
  if (liq) {
    const bn = s => s.map(o => ({ date: o.date, value: o.value / 1000 }));
    push(C.compareObs({ id: 'walcl', label: 'Fed balance sheet WALCL (/api/liquidity-board)', site: li('Fed balance sheet') && { value: li('Fed balance sheet').value, date: li('Fed balance sheet').asOf }, series: bn(F.WALCL), tol: 0.11, unit: ' $bn', maxLagObs: 1, src: 'FRED WALCL ($mn)' }));
    push(C.compareObs({ id: 'wresbal', label: 'Bank reserves WRESBAL (/api/liquidity-board)', site: li('Bank reserves') && { value: li('Bank reserves').value, date: li('Bank reserves').asOf }, series: bn(F.WRESBAL), tol: 0.11, unit: ' $bn', maxLagObs: 1, src: 'FRED WRESBAL ($mn)' }));
    push(C.compareObs({ id: 'wtregen', label: 'TGA week average WTREGEN (/api/liquidity-board)', site: li('Treasury cash (TGA)') && { value: li('Treasury cash (TGA)').value, date: li('Treasury cash (TGA)').asOf }, series: bn(F.WTREGEN), tol: 0.11, unit: ' $bn', maxLagObs: 1, src: 'FRED WTREGEN ($mn)' }));
    push(C.compareObs({ id: 'rrp-liq', label: 'ON RRP (/api/liquidity-board)', site: li('Reverse repo') && { value: li('Reverse repo').value, date: li('Reverse repo').asOf }, series: rrpS, tol: 0.051, unit: ' $bn', src: 'NY Fed reverse repo operations' }));
  }
  const fund = S('funding')?.items ?? null, fi = id => fund?.find(x => x.id === id);
  if (fund) {
    push(C.compareObs({ id: 'tga-dts', label: 'TGA daily (/api/funding-board)', site: fi('tga') && { value: fi('tga').value, date: fi('tga').date }, series: tgaS, tol: 0.11, unit: ' $bn', src: 'Treasury DTS operating cash' }));
    push(C.compareObs({ id: 'rrp-funding', label: 'ON RRP (/api/funding-board)', site: fi('rrp') && { value: fi('rrp').value, date: fi('rrp').date }, series: rrpS, tol: 0.051, unit: ' $bn', src: 'NY Fed reverse repo operations' }));
  }
  const board = S('ratesBoard');
  if (board) {
    const t2 = board.tenors?.find(t => t.k === '2y'), t10 = board.tenors?.find(t => t.k === '10y');
    push(C.compareObs({ id: 'board-2y', label: 'US 2y (/api/rates-board)', site: t2 && { value: t2.level, date: t2.asOf }, series: F.DGS2, tol: 0.005, unit: '%', maxLagObs: 0, src: 'FRED DGS2' }));
    push(C.compareObs({ id: 'board-10y', label: 'US 10y (/api/rates-board)', site: t10 && { value: t10.level, date: t10.asOf }, series: F.DGS10, tol: 0.005, unit: '%', maxLagObs: 0, src: 'FRED DGS10' }));
    push(C.compareSlope({ board, dgs2: F.DGS2, dgs10: F.DGS10 }));
  }
  const usd = S('econ')?.data?.ccys?.USD;
  if (S('econ')) {
    push(C.compareYoy({ id: 'us-cpi-yoy', label: 'US CPI y/y (/api/core/econ-levels)', site: usd?.cpiHeadline, series: F.CPIAUCSL, src: 'FRED CPIAUCSL' }));
    push(C.compareYoy({ id: 'us-core-cpi-yoy', label: 'US core CPI y/y (/api/core/econ-levels)', site: usd?.cpiCore, series: F.CPILFESL, src: 'FRED CPILFESL' }));
    push(C.compareObs({ id: 'us-unrate', label: 'US unemployment rate (/api/core/econ-levels)', site: usd?.unemployment, series: F.UNRATE, tol: 0.051, unit: '%', maxLagObs: 0, src: 'FRED UNRATE' }));
  }
  const credit = S('credit')?.rows ?? null, cr = id => credit?.find(x => x.id === id);
  if (credit) {
    const bp = s => s.map(o => ({ date: o.date, value: o.value * 100 }));
    for (const [id, name] of [['BAMLH0A0HYM2', 'US high yield OAS'], ['BAMLC0A0CM', 'US investment grade OAS']]) {
      push(C.compareObs({ id: `oas-${id}`, label: `${name} (/api/credit-board)`, site: cr(id) && { value: cr(id).oas, date: cr(id).asOf }, series: bp(F[id]), tol: 0.51, unit: 'bp', src: `FRED ${id} (%)` }));
    }
  }
  const pay = S('payrolls')?.rows?.slice(0, 2) ?? null;
  if (pay?.length) {
    const vint = Object.fromEntries(await Promise.all(pay.map(async row => { const v = await settle(SRC.alfred(row.date), { as: 'text' }); return [row.date, v.ok ? C.parseFredCsv(v.body) : null]; })));
    push(C.comparePayrolls({ rows: pay, vintages: vint }));
  }

  // ── B. freshness ──
  const cat = S('catalogue');
  if (S('deskPack')) push(C.checkDeskPack(S('deskPack'), NOW));
  if (cat) push(C.checkCatalogue(cat));
  const feedOf = id => DESK_FEEDS.find(f => f.id === id);
  for (const [k, route] of [['rates', 'rates'], ['policy', 'policy-rates'], ['liquidity', 'liquidity-board'], ['credit', 'credit-board'], ['world', 'world-rates'], ['ratesRegime', 'rates-regime'], ['funding', 'funding-board'], ['ratesBoard', 'rates-board']]) {
    if (!S(k)) continue;
    const f = feedOf(route);
    push(C.checkOkButOld({ route, json: S(k), maxAgeH: f?.maxAgeH ?? 4 * 24, asOfPath: f?.asOfPath, nowMs: NOW, tools: { asOfAt, staleFlags }, catalogue: cat }));
  }

  // ── C. calendar ──
  push(C.checkEvents(site.events.ok ? site.events.body : undefined, site.events.headers, NOW));
  push(C.checkFomc(FOMC_MEETINGS, fomc.ok ? C.parseFomcCalendar(fomc.body) : [], NOW));
  if (S('ratesRegime')) push(C.checkBondBars(S('ratesRegime'), NOW));

  // ── D. claims ──
  if (CLAIMS) {
    const allow = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'validate', 'claims_allowlist.json'), 'utf8'));
    const hits = C.scanClaims({ files: claimFiles(), evidence: DESK_EVIDENCE, audit: EVIDENCE_AUDIT, allow });
    push(hits.length ? hits : [{ group: 'D', id: 'claims', label: 'Claims near Evidence Book ids', severity: 'ok', detail: 'no hits' }]);
  }

  // source failures: say which source, once
  for (const [name, v] of Object.entries({ 'NY Fed SOFR': sofr, 'NY Fed EFFR': effr, 'NY Fed RRP': rrp, 'Treasury DTS': dts, BIS: bis, 'Fed FOMC calendar': fomc })) if (!v.ok) push({ group: 'A', id: `source:${name}`, label: `Source ${name}`, severity: 'error', detail: v.error });
  for (const id of fredKeys) if (!F[id].length) push({ group: 'A', id: `source:FRED ${id}`, label: `Source FRED ${id}`, severity: 'error', detail: 'no observations' });
}

// Pages and prompt builders a reader or the desk sees: root and lesson pages, and the js modules (not tests, not the ledger itself).
function claimFiles() {
  const SKIP = new Set(['node_modules', '.git', 'analysis', 'archive', 'scratchpad', 'output', 'data', 'forge', '.claude', 'tests', 'scripts', 'selfcheck_out', '.github']);
  const out = [];
  (function walk(d) {
    for (const n of fs.readdirSync(d)) {
      if (SKIP.has(n)) continue;
      const p = path.join(d, n); let st; try { st = fs.statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p);
      else if (/\.(html|js|mjs)$/.test(n) && !/\.test\./.test(n) && !/^(deskEvidence|evidenceAudit)\.js$/.test(n) && st.size < 3e6) out.push({ path: path.relative(ROOT, p).split(path.sep).join('/'), text: fs.readFileSync(p, 'utf8') });
    }
  })(ROOT);
  return out;
}

try { await main(); }
catch (e) { push({ group: 'B', id: 'runner', label: 'Self-check runner', severity: 'error', detail: e.stack?.split('\n').slice(0, 3).join(' ') ?? e.message }); }
const md = C.toMarkdown({ results, startedAt, base: BASE, requests });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'daily_check.json'), JSON.stringify({ startedAt, finishedAt: new Date().toISOString(), base: BASE, requests, tally: C.tally(results), failed: C.failed(results), results }, null, 1));
fs.writeFileSync(path.join(OUT, 'daily_check.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
console.log(`wrote ${path.join(OUT, 'daily_check.json')}`);
process.exit(C.failed(results) ? 1 : 0);
