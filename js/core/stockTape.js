// js/core/stockTape.js: CORE BRAIN, layer 1. THE STOCK TAPE behind Helix Live (owner, 2026-12-23: "news on stocks which make up the Nasdaq / S&P / Russell /
// Dow"): the large names those indices lean on and the US sector funds, each against its previous close, plus the latest headlines on the biggest movers.
// Prices: Yahoo's chart endpoint through js/core/yahoo.js (free, may be delayed). Headlines: Finnhub company news through js/core/pull.js (the desk's key).
// What it does NOT claim: how much a stock moved its index (no live weights are held, so none are shown), or that a headline caused a move. The Russell 2000
// has no name big enough to list; its fund (IWM) stands in. Outside US hours the change is the last session's, and `open` says so.
// Pure parsers here, tested in js/core/stockTape.test.mjs; load() takes its two fetchers.
import { membership } from '../equityExposure.js';

export const VERSION = 'stock-tape-1';
export const STOCKS = { NVDA: 'Nvidia', AAPL: 'Apple', MSFT: 'Microsoft', AMZN: 'Amazon', GOOGL: 'Alphabet', META: 'Meta', AVGO: 'Broadcom', TSLA: 'Tesla', AMD: 'AMD', NFLX: 'Netflix', COST: 'Costco', MU: 'Micron',
  JPM: 'JPMorgan', GS: 'Goldman Sachs', V: 'Visa', UNH: 'UnitedHealth', LLY: 'Eli Lilly', JNJ: 'Johnson & Johnson', XOM: 'Exxon Mobil', CVX: 'Chevron', WMT: 'Walmart', HD: 'Home Depot', CAT: 'Caterpillar', BA: 'Boeing' };
export const SECTORS = { XLK: 'Technology', SMH: 'Semiconductors', XLC: 'Communications', XLY: 'Consumer cyclical', XLP: 'Consumer staples', XLF: 'Financials', XLV: 'Health care', XLI: 'Industrials', XLE: 'Energy', XLB: 'Materials', XLU: 'Utilities', XLRE: 'Real estate', IWM: 'Small caps (Russell 2000)' };
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** A Yahoo one-day chart -> { last, prev, pct, spark, at, open } or null. */
export function parseChart(json, nowMs) {
  const r = json?.chart?.result?.[0], m = r?.meta, last = m?.regularMarketPrice, prev = m?.chartPreviousClose ?? m?.previousClose;
  if (!fin(last) || !fin(prev) || !(prev > 0)) return null;
  const cs = (r.indicators?.quote?.[0]?.close ?? []).filter(fin), step = Math.max(1, Math.ceil(cs.length / 40)), p = m.currentTradingPeriod?.regular;
  return { last, prev, pct: +(((last - prev) / prev) * 100).toFixed(2), spark: cs.filter((_, i) => i % step === 0 || i === cs.length - 1).map(v => +v.toFixed(2)),
    at: fin(m.regularMarketTime) ? m.regularMarketTime * 1000 : null, open: !!(p && nowMs / 1000 >= p.start && nowMs / 1000 < p.end) };
}
/** Finnhub company news -> the newest headlines that name the company or its ticker (its feed also returns loosely related pieces). */
export function parseNews(list, sym, nowMs, { n = 2, hours = 36 } = {}) {
  const name = (STOCKS[sym] ?? sym).split(' ')[0].toLowerCase();
  return (Array.isArray(list) ? list : []).filter(x => x?.headline && fin(x.datetime) && nowMs - x.datetime * 1000 <= hours * 3600e3 && (x.headline.toLowerCase().includes(name) || new RegExp(`\\b${sym}\\b`).test(x.headline)))
    .sort((a, b) => b.datetime - a.datetime).slice(0, n).map(x => ({ ms: x.datetime * 1000, title: String(x.headline).slice(0, 220), source: x.source ?? null, link: /^https?:\/\//.test(x.url ?? '') ? x.url : null }));
}
async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()); })); }

/** The whole tape. d = { chart(symbol) -> json, news(symbol) -> json | null }. A symbol that fails is listed in `missing`; news is best effort. */
export async function load(d, nowMs) {
  const got = {}, missing = [];
  await pool([...Object.keys(STOCKS), ...Object.keys(SECTORS)], 5, async s => { try { const q = parseChart(await d.chart(s), nowMs); if (q) got[s] = q; else missing.push(s); } catch { missing.push(s); } });
  const row = (s, name, x = {}) => (got[s] ? { sym: s, name, ...got[s], ...x } : null);
  const stocks = Object.entries(STOCKS).map(([s, n]) => row(s, n, { idx: membership(s) })).filter(Boolean), sectors = Object.entries(SECTORS).map(([s, n]) => row(s, n)).filter(Boolean);
  if (d.news) await pool([...stocks].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 4), 2, async s => { try { s.news = parseNews(await d.news(s.sym), s.sym, nowMs); } catch { /* headlines are a bonus */ } });
  return { ok: stocks.length > 0, version: VERSION, at: new Date(nowMs).toISOString(), open: stocks.some(s => s.open), stocks, sectors, missing,
    note: 'Change against the previous close. Yahoo prices, possibly delayed. A headline beside a stock is the latest on file about it, not the reason it moved.' };
}
