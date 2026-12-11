// scripts/swing-noise-stop/fetch_fx_hl.mjs: OANDA daily mid candles (London-midnight aligned, as the live swing book) for the replay's FX pairs, so FX
// excursions have real highs and lows (the replay's prices.json carries London-midnight opens only). Read-only. forge/SWING_NOISE_STOP_PREREG.md.
// OANDA_TOKEN=... node scripts/swing-noise-stop/fetch_fx_hl.mjs <dataDir>      -> <dataDir>/fxhl/<PAIR>.json  [{date, o, h, l, c}]
// OANDA_HOST defaults to api-fxpractice.oanda.com (where the proxy injects the token, OANDA_TOKEN can be any placeholder).
import fs from 'node:fs'; import path from 'node:path';
const [DIR] = process.argv.slice(2); if (!DIR) { console.error('usage: fetch_fx_hl.mjs <dataDir>'); process.exit(1); }
// Token: OANDA_TOKEN, else OANDA_KEY, else OANDA_KEY in RegimeV2/.env (the laptop's practice key, as scripts/release_layer1/oanda_lib.py).
const envFile = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..', 'RegimeV2', '.env');
const fileKey = fs.existsSync(envFile) ? (fs.readFileSync(envFile, 'utf8').match(/^OANDA_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '') : '';
const HOST = process.env.OANDA_HOST ?? 'api-fxpractice.oanda.com', TOKEN = process.env.OANDA_TOKEN ?? process.env.OANDA_KEY ?? (fileKey || 'placeholder');
const pairs = Object.keys(JSON.parse(fs.readFileSync(path.join(DIR, 'prices.json'))));
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });
fs.mkdirSync(path.join(DIR, 'fxhl'), { recursive: true });
for (const p of pairs) {
  const inst = `${p.slice(0, 3)}_${p.slice(3)}`, out = new Map(); let from = '2004-06-01T00:00:00Z';
  for (let page = 0; page < 20; page++) {
    const u = `https://${HOST}/v3/instruments/${inst}/candles?granularity=D&price=M&dailyAlignment=0&alignmentTimezone=Europe%2FLondon&count=5000&from=${encodeURIComponent(from)}`;
    const r = await fetch(u, { headers: { Authorization: `Bearer ${TOKEN}` } }); if (!r.ok) throw new Error(`${inst} HTTP ${r.status}`);
    const cs = (await r.json()).candles ?? []; if (!cs.length) break;
    for (const c of cs) if (c.complete) out.set(day.format(new Date(c.time)), { o: +c.mid.o, h: +c.mid.h, l: +c.mid.l, c: +c.mid.c });
    const last = cs.at(-1).time; if (cs.length < 5000 || last <= from) break; from = last;
  }
  // London-midnight alignment gives a short Sunday-evening bar (the week's open to midnight): fold it into Monday (Monday opens at the Sunday open,
  // high/low span both), so the hold and sigma count trading sessions only, as the Yahoo bars the replay uses.
  const rows = []; let carry = null;
  for (const [date, v] of [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const dow = new Date(date + 'T12:00:00Z').getUTCDay();
    if (dow === 0 || dow === 6) { carry = carry ? { o: carry.o, h: Math.max(carry.h, v.h), l: Math.min(carry.l, v.l) } : { o: v.o, h: v.h, l: v.l }; continue; }
    rows.push(carry ? { date, o: carry.o, h: Math.max(carry.h, v.h), l: Math.min(carry.l, v.l), c: v.c } : { date, ...v }); carry = null;
  }
  fs.writeFileSync(path.join(DIR, 'fxhl', `${p}.json`), JSON.stringify(rows));
  console.log(p, rows.length, rows[0]?.date, rows.at(-1)?.date);
}
