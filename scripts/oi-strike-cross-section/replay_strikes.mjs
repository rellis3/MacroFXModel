// oi-strike-cross-section, stage 0: every listed strike and expiry of every archived capture, in spot terms. No price data is read here.
//   node scripts/oi-strike-cross-section/replay_strikes.mjs <rawCacheDir> <profiles.jsonl from oi-profile-lines/replay.mjs> <out.jsonl>
// Each leg gets its OWN futures month's basis (matrix header price), so a deferred quarterly strike is not placed ~1 sigma off.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { oiMatrixExpiryLegs, parseSettlementTermStructure, oiFlatVol } from '../../js/oi.js';

const [cache, profFile, outFile] = process.argv.slice(2);
const INV = new Set(['USD/JPY', 'USD/CAD', 'USD/CHF']);
const out = fs.createWriteStream(outFile);
const log = { rows: 0, noLegs: 0, noHeaderFut: 0, noIV: 0, days: new Set() };
let cur = null, store = null;
for await (const line of readline.createInterface({ input: fs.createReadStream(profFile) })) {
  const r = JSON.parse(line);
  if (cur !== r.date) { const j = JSON.parse(fs.readFileSync(path.join(cache, `oi_raw_${r.date}.json`), 'utf8')); store = j.data ?? j; cur = r.date; }
  const c = store[r.sk]; const inv = INV.has(r.sk);
  const legs = oiMatrixExpiryLegs(c.rawOI, { basis: 0, minOI: 1 });
  if (!legs) { log.noLegs++; continue; }
  const i = c.rawOI.indexOf('STRIKE');
  const futs = [...c.rawOI.slice(0, i).matchAll(/([A-Z0-9]+)\s*\n\s*([\d.,]+)/g)].map(m => +m[2].replace(/,/g, ''));
  const codes = [...c.rawOI.slice(i, c.rawOI.indexOf('\n\t\tC') > 0 ? c.rawOI.indexOf('\n\t\tC') : i + 4000).matchAll(/\t([A-Z0-9]+)\s*\n\s*(\d+)\s*DTE/g)].map(m => ({ code: m[1], dte: +m[2] }));
  const ok = futs.length === codes.length && futs.length > 0;
  if (!ok) log.noHeaderFut++;
  const f0 = ok ? futs[0] : null, basis = Number.isFinite(r.basis) ? r.basis : (Number.isFinite(c.basis) ? c.basis : 0);
  let pts = []; try { const t = parseSettlementTermStructure(c.rawIVTerm || ''); pts = (t?.points || t || []).filter(p => p && p.iv > 0 && Number.isFinite(p.dte)); } catch { pts = []; }
  if (!pts.length) log.noIV++;
  const flat = oiFlatVol(r.sk);
  const sig = d => pts.length ? pts.reduce((a, b) => Math.abs(b.dte - d) < Math.abs(a.dte - d) ? b : a).iv / 100 : flat;
  const L = [];
  for (const l of legs) {
    if (!Number.isFinite(l.dte)) continue;
    const h = ok ? codes.findIndex(x => x.code === l.code) : -1;
    const dF = h >= 0 ? (inv ? 1 / futs[h] - 1 / f0 : futs[h] - f0) : 0;
    L.push({ dte: l.dte, code: l.code, iv: +sig(l.dte).toFixed(4), off: basis + dF, k: l.strikes, c: l.calls, p: l.puts });
  }
  out.write(JSON.stringify({ date: r.date, fk: r.fk, inv, savedAtMs: r.savedAtMs, U: r.dayMove, spot: r.spot, regime: r.regime, hedgeRegime: r.hedgeRegime, legs: L }) + '\n');
  log.rows++; log.days.add(r.date);
}
out.end();
console.log(JSON.stringify({ ...log, days: log.days.size }));
