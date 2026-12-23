#!/usr/bin/env node
// node scripts/vwap-return-ten-markets/fetch.mjs [MARKET ...] : OANDA M1 mid candles with tick volume, 2016-01-01 -> 2026-08-21 (never past the lockbox cut), one binary
// file a market in data/vwap_ten/ (gitignored). Read only. Needs OANDA_KEY, or a proxy that adds the credential; OANDA_ENV=live for the live host. Resumes by market.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { MARKETS } from '../../js/core/liveScan.js';
export const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data/vwap_ten'), FROM = Date.UTC(2016, 0, 1) / 1000, TO = Date.UTC(2026, 7, 22) / 1000;
const HOST = process.env.OANDA_ENV === 'live' ? 'api-fxtrade.oanda.com' : 'api-fxpractice.oanda.com', wait = ms => new Promise(r => setTimeout(r, ms));
async function page(sym, from, to) {
  const u = `https://${HOST}/v3/instruments/${sym}/candles?granularity=M1&price=M&from=${from}&to=${to}`;
  for (let k = 0; ; k++) { let r = null; try { r = await fetch(u, { headers: { Authorization: `Bearer ${process.env.OANDA_KEY ?? 'proxy'}` }, signal: AbortSignal.timeout(30_000) }); } catch { /* retried */ }
    if (r?.ok) return (await r.json()).candles ?? []; if (r && [400, 401, 403, 404].includes(r.status)) throw new Error(`${sym}: OANDA answered ${r.status} ${(await r.text()).slice(0, 120)}`); if (k >= 6) throw new Error(`${sym}: no answer for ${from}`); await wait(1000 * 2 ** k); }
}
/** rows of six numbers: time, open, high, low, close, volume */
export function load(key) { const b = fs.readFileSync(path.join(DIR, `${key}.f64`)), a = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = a.length / 6, col = c => { const o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = a[i * 6 + c]; return o; }; return { n, times: col(0), opens: col(1), highs: col(2), lows: col(3), closes: col(4), volumes: col(5) }; }
async function market(key) {
  const f = path.join(DIR, `${key}.f64`); if (fs.existsSync(f)) return console.log(key, 'already here'); const STEP = 5000 * 60 - 60, spans = []; for (let t = FROM; t < TO; t += STEP) spans.push([t, Math.min(TO, t + STEP)]);
  const got = Array(spans.length); let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < spans.length) { const k = i++; got[k] = (await page(MARKETS[key], ...spans[k])).filter(c => c.complete !== false && c.mid).map(c => [Date.parse(c.time) / 1000, +c.mid.o, +c.mid.h, +c.mid.l, +c.mid.c, +c.volume || 1]); } }));
  const rows = got.flat().filter((r, k, a) => r[0] < TO && (!k || r[0] > a[k - 1][0])); if (rows.length < 1e5) throw new Error(`${key}: only ${rows.length} bars`); const out = new Float64Array(rows.length * 6); rows.forEach((r, k) => out.set(r, k * 6)); fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(`${f}.part`, Buffer.from(out.buffer)); fs.renameSync(`${f}.part`, f);
  console.log(key, rows.length, 'bars', new Date(rows[0][0] * 1000).toISOString().slice(0, 10), '->', new Date(rows.at(-1)[0] * 1000).toISOString().slice(0, 10));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MARKETS)) await market(k);
