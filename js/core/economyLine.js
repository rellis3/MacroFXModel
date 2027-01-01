// js/core/economyLine.js: CORE BRAIN, layer 4. A SHORT LINE FOR EACH ECONOMY: growth, prices, jobs, what the central bank pays and is expected to do, and the next release, for ten
// economies, with one verdict of at most twelve words. Owner, 1 Jan 2027, panel review item 4: "a short line for each economy" ("Do 1-6 of your suggestion from the panel review now").
// It is the step between the world and one market: which economies are running hot, and which banks are expected to answer.
//
// NOTHING NEW IS MEASURED. For the eight main economies every figure is the Economy table's own (js/terminal/ccyMacroStrip.js countryRows); the rate and what is priced are core
// cb-pricing's, and world-rates' where nothing is priced. China and Mexico: prices and the policy rate from /api/china-em, growth from the OECD leading index, because the site holds no
// GDP or unemployment figure for either and says so. A figure the site does not hold is null, never a guess.
// THE VERDICT IS A WRITTEN RULE (RULES below), not a model and not an opinion. It describes; the site's tests found no proven edge on which way a currency goes next.
// Pure: no fetch, no clock. Tested in js/core/economyLine.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { countryRows, aimGap, periodWords } from '../terminal/ccyMacroStrip.js';
import { plainName } from '../terminal/releasePlain.js';

export const DATASET = 'economy-line', VERSION = 'economy-line-1';
export const RULES = Object.freeze({
  growth: 'Shrinking below 0% on the quarter, barely growing below 0.2%, growing from there. Without a GDP figure: the OECD leading index, above or below 100 (its usual pace).',
  prices: 'Within 0.3 points of the bank\u2019s aim is near target; up to 1 point above is a little hot; more is too hot; more than 0.3 below is too low.',
  bank: 'Priced a year ahead: a move of 0.125 points or more (half a normal step) is expected to raise or cut, less is expected to hold. Without a market price: what the bank did in the last three months.',
});
export const ECONOMIES = Object.freeze([
  { id: 'US', ccy: 'USD', name: 'United States', short: 'US', bank: 'Fed' }, { id: 'EA', ccy: 'EUR', name: 'Euro area', short: 'Euro area', bank: 'ECB' }, { id: 'GB', ccy: 'GBP', name: 'United Kingdom', short: 'UK', bank: 'BoE' },
  { id: 'JP', ccy: 'JPY', name: 'Japan', short: 'Japan', bank: 'BoJ' }, { id: 'CA', ccy: 'CAD', name: 'Canada', short: 'Canada', bank: 'BoC' }, { id: 'AU', ccy: 'AUD', name: 'Australia', short: 'Australia', bank: 'RBA' },
  { id: 'NZ', ccy: 'NZD', name: 'New Zealand', short: 'N Zealand', bank: 'RBNZ' }, { id: 'CH', ccy: 'CHF', name: 'Switzerland', short: 'Switzerland', bank: 'SNB' },
  // China's government aims for about 2% inflation; the Bank of Mexico aims for 3%
  { id: 'CN', ccy: 'CNY', name: 'China', short: 'China', bank: 'PBoC', aim: { lo: 2, hi: 2, text: 'about 2%' }, cli: 'CHN' }, { id: 'MX', ccy: 'MXN', name: 'Mexico', short: 'Mexico', bank: 'Banxico', aim: { lo: 3, hi: 3 }, cli: 'MEX' },
]);
const fin = v => typeof v === 'number' && Number.isFinite(v), D = 864e5, r1 = v => Math.round(v * 10) / 10, dirOf = (a, b) => (!fin(a) || !fin(b) ? null : Math.abs(a - b) < 0.05 ? 0 : a > b ? 1 : -1);

/** The three words, each by its rule. -> { k, text } or null when the figure is not held. */
export const growthWord = g => (fin(g?.v) ? (g.v < -0.049 ? { k: 'shrinking', text: 'Shrinking' } : g.v < 0.15 ? { k: 'slow', text: 'Barely growing' } : { k: 'growing', text: 'Growing' }) : fin(g?.index) ? (g.index >= 100 ? { k: 'growing', text: 'Growth outlook above usual' } : { k: 'slow', text: 'Growth outlook below usual' }) : null);
export const pricesWord = gap => (!fin(gap) ? null : gap > 1 ? { k: 'hot', text: 'prices too hot' } : gap > 0.3 ? { k: 'warm', text: 'prices a little hot' } : gap >= -0.3 ? { k: 'near', text: 'prices near target' } : { k: 'low', text: 'prices rising too slowly' });
export const bankWord = b => (fin(b?.bp12) ? (b.bp12 >= 12.5 ? { k: 'raise', text: 'bank expected to raise' } : b.bp12 <= -12.5 ? { k: 'cut', text: 'bank expected to cut' } : { k: 'hold', text: 'bank expected to hold' })
  : fin(b?.change3m) ? (b.change3m > 0 ? { k: 'raise', text: 'bank has been raising' } : b.change3m < 0 ? { k: 'cut', text: 'bank has been cutting' } : { k: 'hold', text: 'bank on hold' }) : null);
/** "Growing, prices too hot, bank expected to raise": the parts that are held, at most twelve words. '' when nothing is. */
export function verdictOf(row) { const t = [row.growth?.word?.text, row.inflation?.word?.text, row.bank?.word?.text].filter(Boolean).join(', '); return t ? t[0].toUpperCase() + t.slice(1) : ''; }

const PLACES = /^(US|euro-area|UK|Japanese|Canadian|Australian|New Zealand|Swiss|Chinese) /;
/** The next release that matters: the soonest one the calendar rates high, else the soonest it rates medium. */
export function nextFor(rows, country, now) {
  const due = (rows ?? []).filter(r => r.country === country && fin(r.ms) && r.ms > now && (r.kind === 'release' || r.kind === 'decision')).sort((a, b) => a.ms - b.ms || (/^core/i.test(a.event) ? 1 : 0) - (/^core/i.test(b.event) ? 1 : 0)), x = due.find(r => r.tier === 1) ?? due.find(r => r.tier === 2);
  return x ? { event: x.event, name: x.kind === 'decision' || /policy rate|bank rate|cash rate|rate decision/i.test(x.event) ? 'rate decision' : plainName(x).replace(PLACES, ''), ms: x.ms, about: x.certainty === 'expected' } : null;
}
const SHOWN = x => (x ? { v: r1(x.v), prev: fin(x.prev) ? r1(x.prev) : null, dir: x.dir ?? null, period: periodWords(x), date: x.date ?? null, tag: x.tag ?? null, src: x.src ?? null } : null);

/** o = { st, lab, mb, el, cbp: core cb-pricing, wr: world-rates, cn: china-em, cli: leading-indicators, cal: core event-calendar, nc: nowcast }, each as its route answers, or null. */
export function build(o, now) {
  const table = Object.fromEntries(countryRows({ st: o.st?.data ?? o.st ?? null, lab: o.lab, mb: o.mb, el: o.el?.data ?? null }).map(r => [r.ccy, r])), missing = [];
  const rows = ECONOMIES.map(E => {
    const t = table[E.ccy] ?? null, aim = t?.aim ?? E.aim ?? null, P = o.cbp?.data?.banks?.[E.ccy], W = o.wr?.banks?.[E.id === 'EA' ? 'XM' : E.id] ?? Object.values(o.wr?.banks ?? {}).find(x => x.ccy === E.ccy), em = E.id === 'CN' ? o.cn?.china : E.id === 'MX' ? o.cn?.em?.rows?.find(r => r.id === 'MX') : null;
    // growth
    let growth = null;
    if (t?.gdp) growth = { ...SHOWN(t.gdp), unit: '% on the quarter' };
    else if (E.cli) { const c = (o.cli?.rows ?? []).find(r => r.area === E.cli); if (fin(c?.cli)) growth = { v: null, index: r1(c.cli), dir: fin(c.chg1m) ? (Math.abs(c.chg1m) < 0.05 ? 0 : Math.sign(c.chg1m)) : null, period: periodWords({ date: `${c.period}-01` }), date: `${c.period}-01`, tag: 'OECD leading index, 100 = usual', src: 'OECD composite leading indicator; a GDP figure is not held' }; }
    const gd = o.nc?.gdpnow; if (E.id === 'US' && growth && fin(gd?.value) && String(gd.quarter ?? '') > String(growth.date ?? '')) growth.now = { yearly: r1(gd.value), v: Math.round(((1 + gd.value / 100) ** 0.25 - 1) * 1000) / 10, period: periodWords({ date: gd.quarter, quarter: true }), src: 'Atlanta Fed estimate, not a published figure' };
    if (growth) growth.word = growthWord(growth);
    // prices, and how far they sit from the bank's own aim
    let inflation = t?.cpi ? { ...SHOWN(t.cpi), core: t.core ? r1(t.core.v) : null, corePeriod: t.core ? periodWords(t.core) : null } : null;
    if (!inflation && fin(em?.cpi?.value)) inflation = { v: r1(em.cpi.value), prev: fin(em.cpi.prev) ? r1(em.cpi.prev) : null, dir: fin(em.cpi.prev) ? dirOf(em.cpi.value, em.cpi.prev) : null, period: periodWords({ date: `${em.cpi.date}-01` }), date: `${em.cpi.date}-01`, tag: null, core: null, src: em.cpi.source === 'BIS' ? 'BIS consumer prices, y/y' : 'OECD consumer prices, y/y' };
    if (inflation) { const raw = t?.cpi ? t.cpi.v : em.cpi.value; inflation.aim = aim ? { ...aim, text: aim.text ?? `${aim.hi}%` } : null; inflation.gap = aimGap(raw, aim); inflation.word = pricesWord(inflation.gap); }
    const jobs = t?.unemp ? { ...SHOWN(t.unemp), unit: '% out of work' } : null;
    // the bank: what it pays, and the move priced by about a year from now (never an old price as today's)
    const stale = !!o.cbp?.stale, pol = fin(P?.policy) ? P.policy : fin(W?.rate) ? W.rate : fin(em?.policy?.rate) ? em.policy.rate : null, bp12 = !stale && P?.status === 'priced' && fin(P?.m12?.bp) ? P.m12.bp : null, ch3 = fin(W?.change3m) ? W.change3m : fin(em?.policy?.change3m) ? em.policy.change3m : null;
    const bank = pol == null ? null : { name: E.bank, rate: pol, rateText: E.id === 'US' && Math.abs((pol * 8) % 2) === 1 ? `${(pol - 0.125).toFixed(2)} to ${(pol + 0.125).toFixed(2)}%` : `${pol.toFixed(2)}%`, asOf: P?.policyAsOf ?? W?.asOfDay ?? em?.policy?.date ?? null, bp12, by: bp12 != null ? P.m12.date : null, pricedAsOf: bp12 != null ? String(o.cbp.asOf ?? '').slice(0, 10) || null : null, change3m: ch3, change12m: fin(W?.change12m) ? W.change12m : fin(em?.policy?.change12m) ? em.policy.change12m : null, meeting: P?.next?.date ?? null };
    if (bank) { bank.word = bankWord(bank); bank.dir = bank.word ? { raise: 1, cut: -1, hold: 0 }[bank.word.k] : null; }
    const next = nextFor(o.cal?.data?.rows, E.id === 'EA' ? 'EU' : E.id, now), row = { id: E.id, ccy: E.ccy, name: E.name, short: E.short, growth, inflation, jobs, bank, next };
    row.verdict = verdictOf(row); row.notHeld = [!growth ? 'growth' : growth.v == null ? 'GDP' : '', !inflation && 'inflation', !jobs && 'unemployment', bank && bank.bp12 == null && 'a market price for its rate', !next && 'the next release'].filter(Boolean);
    return row;
  });
  for (const [k, n] of [['mb', 'the release board'], ['st', 'the growth engine'], ['el', 'the economic levels'], ['cbp', 'rate pricing'], ['wr', 'policy rates'], ['cn', 'the China and Mexico board'], ['cli', 'the OECD leading index'], ['cal', 'the calendar']]) if (!o[k]) missing.push(n);
  return { rows, say: sayOf(rows), rules: RULES, missing };
}
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), the = r => ({ US: 'the US', EA: 'the euro area', GB: 'the UK', NZ: 'New Zealand' }[r.id] ?? r.name), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
/** The answer above the table, in one or two short sentences. */
export function sayOf(rows) {
  const w = (k, f) => rows.filter(r => r[f]?.word?.k === k), hot = [...w('hot', 'inflation')], up = rows.filter(r => r.bank?.bp12 != null && r.bank.word.k === 'raise'), dn = rows.filter(r => r.bank?.bp12 != null && r.bank.word.k === 'cut'), sh = rows.filter(r => r.growth?.word?.k === 'shrinking'), n = rows.filter(r => r.bank?.bp12 != null).length, N = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  return [hot.length ? `Prices are rising much too fast in ${hot.length > 4 ? `${N[hot.length].toLowerCase()} of ${N[rows.filter(r => r.inflation).length].toLowerCase()} economies` : list(hot.map(the))}${sh.length ? `, and ${list(sh.map(the))} ${sh.length > 1 ? 'are' : 'is'} shrinking` : ''}.` : sh.length ? `${cap(list(sh.map(the)))} ${sh.length > 1 ? 'are' : 'is'} shrinking.` : '',
    n ? `Markets expect higher rates within a year from ${up.length ? `${up.length} of the ${n} banks they price` : 'none of the banks they price'}${dn.length ? `, and lower rates from ${list(dn.map(r => `the ${r.bank.name}`))}` : ''}.` : ''].filter(Boolean);
}
export const QUALITY = [
  { id: 'held', what: 'at least five economies have a verdict', fail: 'they do not: the sources did not answer' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its figures are missing' },
];
export function coreStore(data, { now } = {}) {
  const held = (data?.rows ?? []).filter(r => r.verdict).length, at = new Date(now).toISOString(), ds = (data?.rows ?? []).map(r => r.bank?.pricedAsOf).filter(Boolean).sort();
  const quality = Q.summarise({ all: Q.item([Q.rule('held', held >= 5, 'fail', `only ${held} economies have a verdict`), data?.missing?.length ? Q.rule('sources', false, 'warn', `did not answer: ${data.missing.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { quality, ok: held >= 5, version: VERSION, builtAt: at, asOf: ds.at(-1) ? `${ds.at(-1)}T00:00:00.000Z` : at, stale: false, staleWhy: null, sources: ['state (growth)', 'macro-engines-board', 'labor-market', 'core/econ-levels', 'core/cb-pricing', 'world-rates', 'china-em', 'leading-indicators', 'core/event-calendar', 'nowcast'].map(id => ({ id: `/api/${id}`, label: id, asOf: null, ageH: null })), data,
    notes: ['Each figure carries the month or quarter it is for; they are not all for the same one.', 'A description of published figures and market prices. Not a forecast and not a signal.'] });
}
