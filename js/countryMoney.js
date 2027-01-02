// js/countryMoney.js: WHO OWES THE WORLD AND WHO IS OWED, and where foreign money has gone, for the eight currencies' economies and the big five beside them (owner, 2027-01-01: "Do we need more
// data from more countries ... how money moved and flows and how strong one country/currency is vs a different one?", "Yeah do it", plans/OWNER_DECISIONS.md). Free sources only, no key:
//   IMF, International Investment Position (IIP): what a country owns abroad less what it owes abroad, US dollars, quarterly, about three to six months late
//   IMF, Balance of Payments (BOP): the current account, and net foreign buying of its shares (P_F5) and of its bonds (P_F3), quarterly; the last four quarters are added up
//   World Bank: yearly GDP in US dollars, to say each as a share of the economy
// Quarters are added only when all four are held and follow on. It explains slow pulls and never a day's move. Nothing here is tested as a signal. Served at /api/country-money (js/helixRoutes.js).
import { readFileSync } from 'node:fs';
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** imf = the IMF's code (G163 is the euro area), wb = the World Bank's, n = the map's numeric country id (the euro area is drawn on its members by the page). */
export const COUNTRIES = [
  { id: 'US', ccy: 'USD', name: 'United States', imf: 'USA', wb: 'USA', n: '840' }, { id: 'EA', ccy: 'EUR', name: 'Euro area', imf: 'G163', wb: 'EMU', n: '276' }, { id: 'GB', ccy: 'GBP', name: 'United Kingdom', imf: 'GBR', wb: 'GBR', n: '826' },
  { id: 'JP', ccy: 'JPY', name: 'Japan', imf: 'JPN', wb: 'JPN', n: '392' }, { id: 'CH', ccy: 'CHF', name: 'Switzerland', imf: 'CHE', wb: 'CHE', n: '756' }, { id: 'CA', ccy: 'CAD', name: 'Canada', imf: 'CAN', wb: 'CAN', n: '124' },
  { id: 'AU', ccy: 'AUD', name: 'Australia', imf: 'AUS', wb: 'AUS', n: '036' }, { id: 'NZ', ccy: 'NZD', name: 'New Zealand', imf: 'NZL', wb: 'NZL', n: '554' }, { id: 'CN', ccy: 'CNY', name: 'China', imf: 'CHN', wb: 'CHN', n: '156' },
  { id: 'IN', ccy: 'INR', name: 'India', imf: 'IND', wb: 'IND', n: '356' }, { id: 'KR', ccy: 'KRW', name: 'South Korea', imf: 'KOR', wb: 'KOR', n: '410' }, { id: 'MX', ccy: 'MXN', name: 'Mexico', imf: 'MEX', wb: 'MEX', n: '484' }, { id: 'BR', ccy: 'BRL', name: 'Brazil', imf: 'BRA', wb: 'BRA', n: '076' },
];
const IMF = 'https://api.imf.org/external/sdmx/2.1/data', keys = COUNTRIES.map(c => c.imf).join('+');
export const urls = from => ({
  iip: `${IMF}/IIP/${keys}.NETAL_P.NIIP.USD.Q?startPeriod=${from}&detail=dataonly`, bop: `${IMF}/BOP/${keys}.L_NIL_T+NETCD_T.P_F5+P_F3+CAB.USD.Q?startPeriod=${from}&detail=dataonly`,
  gdp: y => `https://api.worldbank.org/v2/country/${COUNTRIES.map(c => c.wb).join(';')}/indicator/NY.GDP.MKTP.CD?format=json&date=${y - 3}:${y}&per_page=200`,
});
/** The IMF's XML -> Map('USA|CAB' -> [{ q: '2026-Q2', v }]) oldest first. */
export function parseImf(xml) {
  const out = new Map(); for (const [, a, body] of String(xml ?? '').matchAll(/<Series ([^>]+)>([\s\S]*?)<\/Series>/g)) { const at = Object.fromEntries([...a.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]])), obs = [...body.matchAll(/TIME_PERIOD="(\d{4}-Q[1-4])"\s+OBS_VALUE="([^"]+)"/g)].map(m => ({ q: m[1], v: Number(m[2]) })).filter(o => fin(o.v)).sort((x, y) => (x.q < y.q ? -1 : 1)); if (at.COUNTRY && at.INDICATOR && obs.length) out.set(`${at.COUNTRY}|${at.INDICATOR}`, obs); } return out;
}
/** The World Bank's JSON -> { USA: { year, v } }, the newest year held. */
export function parseGdp(j) { const o = {}; for (const r of j?.[1] ?? []) if (fin(r.value) && (!o[r.countryiso3code] || +r.date > o[r.countryiso3code].year)) o[r.countryiso3code] = { year: +r.date, v: r.value }; return o; }
const qn = q => +q.slice(0, 4) * 4 + +q.slice(6);
/** The last four quarters added up, only when they follow on. */
export function last4(obs) { const x = (obs ?? []).slice(-4); return x.length === 4 && qn(x[3].q) - qn(x[0].q) === 3 ? { q: x[3].q, from: x[0].q, v: x.reduce((a, o) => a + o.v, 0) } : null; }
export function buildCountryMoney({ iip, bop, gdp }) {
  const rows = COUNTRIES.map(c => {
    const g = gdp[c.wb] ?? null, as = x => (x ? { usdBn: Math.round(x.v / 1e8) / 10, q: x.q, ...(x.from ? { from: x.from } : {}), pct: g ? Math.round(x.v / g.v * 1000) / 10 : null } : null), N = iip.get(`${c.imf}|NIIP`) ?? [], y = N.at(-1), back = y && N.find(o => qn(y.q) - qn(o.q) === 4);
    return { id: c.id, ccy: c.ccy, name: c.name, n: c.n, gdp: g ? { usdBn: Math.round(g.v / 1e9), year: g.year } : null, net: y ? { ...as(y), yearAgoBn: back ? Math.round(back.v / 1e8) / 10 : null } : null, cab: as(last4(bop.get(`${c.imf}|CAB`))), shares: as(last4(bop.get(`${c.imf}|P_F5`))), bonds: as(last4(bop.get(`${c.imf}|P_F3`))) };
  }).filter(r => r.gdp && (r.net || r.cab));
  const qs = rows.flatMap(r => [r.net?.q, r.cab?.q]).filter(Boolean).sort();
  return { ok: rows.length >= 8, asOf: qs.at(-1) ?? null, oldest: qs[0] ?? null, rows, note: 'Net = what the country owns abroad less what it owes abroad. Current account, shares and bonds = the last four quarters added up; shares and bonds are net foreign buying. Percentages are of one year’s GDP. Slow background, never the reason for a day’s move, and not tested as a signal.', source: 'IMF Balance of Payments and International Investment Position; World Bank GDP' };
}
const SEED = new URL('./data/countryMoney.json', import.meta.url);
/** The last copy saved in the repo: used only when a source does not answer, and marked as saved. */
export const savedCopy = () => { try { return { ...JSON.parse(readFileSync(SEED, 'utf8')), saved: true }; } catch { return null; } };
export async function fetchCountryMoney({ fetchImpl = fetch, now = Date.now() } = {}) {
  const y = new Date(now).getUTCFullYear(), u = urls(`${y - 2}-Q1`), get = async (url, kind) => { const r = await fetchImpl(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; data-reader/1.0)' }, signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`); return r[kind](); };
  try {
    const [a, b, g] = await Promise.all([get(u.iip, 'text'), get(u.bop, 'text'), get(u.gdp(y), 'json')]), out = buildCountryMoney({ iip: parseImf(a), bop: parseImf(b), gdp: parseGdp(g) }); if (!out.ok) throw new Error('too few countries came back');
    return { ...out, builtAt: new Date(now).toISOString() };
  } catch (e) { const s = savedCopy(); if (s) return { ...s, error: e.message }; throw e; }
}
