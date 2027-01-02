// js/core/pairEconomy.js: CORE BRAIN, layer 4. THE TWO ECONOMIES BEHIND A PAIR: jobs, growth, spending, trade, interest rates, inflation, lending and dollar funding, side by side.
// Owner, 2026-12-30: "For all the education we have about how banking, credits, funding, plumbing, unemployment etc strengthen and weaken country economies and that impact on a pair
// trading weak/strong, is that how the macro analysis works?" It was not: the pair story read rates, the last surprise, mood and commodities. This joins the rest, for the reader.
//
// NOTHING NEW IS MEASURED. The figures are the Economy table's own (js/terminal/ccyMacroStrip.js countryRows); the scores are the core fundamental engine's pillars (each country against
// its OWN history, -1 to +1); the rate move is the 2-year gap the pair story prints, by the same rule. A topic favours a side when the two scores differ by GAP or more.
// WHAT IT IS NOT. An explanation of the background, not a lean and not a vote: core macro-bias (rule frozen, forward record running) does not read it. This site's tests of macro
// scores found no proven edge on which way price goes next, and the card says so. Pure: no fetch, no clock. Tested in js/core/pairEconomy.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { countryRows } from '../terminal/ccyMacroStrip.js';
import { NAME, futuresGap } from '../terminal/worldStoryCore.js';

export const DATASET = 'pair-economy', VERSION = 'pair-economy-1', GAP = 0.25;
export const COUNTRY = Object.freeze({ USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Switzerland' });
const AREA = { USD: 'United States', EUR: 'Euro area', GBP: 'United Kingdom', JPY: 'Japan' };
const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), D = 864e5;
const low = c => { const n = NAME[c] ?? c; return /^(Swiss|Canadian|Australian|New Zealand)/.test(n) ? n : n.toLowerCase(); };
export const legsOf = m => { const a = String(m ?? '').slice(0, 3), b = String(m ?? '').slice(3); return String(m ?? '').length === 6 && COUNTRY[a] && COUNTRY[b] && a !== b ? [a, b] : null; };
/** A pillar's score in words, always against that country's own past. */
export const word = (s, w = ['weak', 'soft', 'about usual', 'firm', 'strong']) => (!fin(s) ? null : s <= -0.5 ? w[0] : s <= -0.2 ? w[1] : s < 0.2 ? w[2] : s < 0.5 ? w[3] : w[4]);
const HEAT = ['well below its usual', 'below its usual', 'about its usual', 'above its usual', 'well above its usual'];

// the slow topics: which pillar scores it, which figure stands for it, and the chain from the fact to the currency
const TOPICS = [
  { id: 'jobs', group: 'economy', pillar: 'labour', name: 'Jobs', why: 'More people in work means more spending and higher pay, so the central bank can keep rates up. Rising unemployment pushes it to cut.', fig: r => r?.unemp && `${r.unemp.v.toFixed(1)}% unemployed` },
  { id: 'growth', group: 'economy', pillar: 'growth', name: 'Growth', why: 'A growing economy draws in investment, and investors must buy the currency to get in.', fig: r => r?.gdp && `${r.gdp.v > 0 ? '+' : r.gdp.v < 0 ? '\u2212' : ''}${Math.abs(r.gdp.v).toFixed(1)}% on the quarter`, parts: [['gdp', 'growth'], ['ism', 'business surveys']] },
  { id: 'spending', group: 'economy', pillar: 'demand', name: 'Spending and confidence', why: 'Shoppers are the largest part of most economies. When they pull back, growth and rates usually follow.', fig: (r, lv) => fin(lv?.retailYoy?.value) && `shop sales ${lv.retailYoy.value >= 0 ? 'up' : 'down'} ${Math.abs(lv.retailYoy.value).toFixed(1)}% on the year`, parts: [['retailSales', 'shop sales'], ['consumerConfidence', 'confidence']] },
  { id: 'trade', group: 'economy', pillar: 'external', name: 'Trade', why: 'A country selling more abroad has foreigners buying its currency to pay. One that buys more than it sells must attract money from abroad.', fig: () => null, words: ['much worse than its usual', 'worse than its usual', 'about its usual', 'better than its usual', 'much better than its usual'] },
  { id: 'inflation', group: 'rates', pillar: 'inflation', name: 'Inflation', why: 'High inflation usually lifts a currency when the central bank answers it with higher rates, and hurts it when the bank does not.', fig: r => r?.cpi && `prices up ${r.cpi.v.toFixed(1)}% on the year`, words: HEAT, both: true },
];
/** The 2-year gap's move, by the pair story's rule: a month's move of 5bp, or five sessions' of 3bp; opposite moves cancel. A gap older than a week says nothing. */
export function rateMove(g, now) {
  if (!g?.ok || !fin(g.bp) || !g.date || now - Date.parse(`${g.date}T12:00:00Z`) > 7.5 * D) return null;
  const a = g.chg?.d20?.bp, c = g.chg?.d5?.bp, sa = fin(a) && Math.abs(a) >= 5 ? Math.sign(a) : 0, sc = fin(c) && Math.abs(c) >= 3 ? Math.sign(c) : 0;
  // a month's move no bigger than this pair usually makes is not a pull (the same test the Deep dive and the story use)
  const z = g.chg?.d20?.z, small = !!sa && fin(z) && Math.abs(z) < 1;
  return { ...(small ? { small, to: sa } : {}), side: small || (sa && sc && sa !== sc) ? 0 : sa || sc, bp: sa ? a : c, span: sa ? 'about a month' : 'five sessions', split: !!(sa && sc && sa !== sc), date: g.date };
}
const favour = (a, b) => (!fin(a) || !fin(b) ? null : a - b >= GAP ? 1 : b - a >= GAP ? -1 : 0);

/** o = { fund: core fundamental-core, st: /api/state countries, lab, mb, el: core econ-levels, wr: world-rates, rr: core rates-read, regime: core macro-regime, credit: credit-cycle, funding: funding-read, stress: world-stress, cs: core ccy-strength }, each as its route answers, or null */
export function build(market, o, now) {
  const legs = legsOf(market); if (!legs) return null;
  const [b, q] = legs, rows = Object.fromEntries(countryRows({ st: o.st?.data ?? null, lab: o.lab, mb: o.mb, el: o.el?.data ?? null }).map(r => [r.ccy, r])), F = c => o.fund?.data?.currencies?.[c]?.pillars ?? {}, lv = c => o.el?.data?.ccys?.[c];
  const pw = c => Object.values(o.wr?.banks ?? {}).find(x => x.ccy === c), out = [];
  for (const t of TOPICS) {
    const side = c => { const p = F(c)[t.pillar], s = p?.score, f = t.fig(rows[c], lv(c)) || null, dm = o.fund?.data?.currencies?.[c]?.dims ?? {};
      // a score made of two readings names both, so a shrinking quarter is never printed beside the word "firm" that its surveys earned
      const two = (t.parts ?? []).map(([k, n]) => (fin(dm[k]) ? [n, word(dm[k])] : null)).filter(Boolean);
      if (two.length) return { score: fin(s) ? s : null, asOf: p?.asOf ?? null, text: two.map(([n, x], i) => (i === 0 && f && n === t.parts[0][1] ? `${f}, ${x}` : `${n} ${x}`)).join('; ') };
      const w = word(s, t.words); return { score: fin(s) ? s : null, asOf: p?.asOf ?? null, text: f && w ? `${f}: ${w}${t.words ? '' : ' for ' + COUNTRY[c]}` : f || (w ? `${w}${t.words ? '' : ' for ' + COUNTRY[c]}` : null) }; };
    const x = side(b), y = side(q); if (!x.text && !y.text) continue;
    out.push({ id: t.id, group: t.group, name: t.name, why: t.why, base: x, quote: y, side: t.both ? null : favour(x.score, y.score) });
  }
  const pol = c => { const x = pw(c); return !fin(x?.rate) || x.stale ? null : `pays ${c === 'USD' && Math.abs((x.rate * 8) % 2) === 1 ? `${(x.rate - 0.125).toFixed(2)} to ${(x.rate + 0.125).toFixed(2)}` : x.rate.toFixed(2)}%${fin(x.change12m) && x.change12m ? `, ${x.change12m > 0 ? 'up' : 'down'} ${Math.abs(x.change12m).toFixed(2)} in a year` : ', no change in a year'}`; }, rm = rateMove(o.rr?.data?.pairs?.[market], now) ?? (f => (f && fin(f.d20) ? { side: Math.abs(f.d20) >= 5 ? Math.sign(f.d20) : 0, bp: f.d20, span: 'four weeks', futures: true } : null))(futuresGap(o.cbx, b, q, now));
  if (pol(b) || pol(q) || rm) out.push({ id: 'rates', group: 'rates', name: 'Interest rates', why: 'Money moves to where it is paid more. A currency moves most when that gap changes, not because it is wide.', base: { score: null, asOf: pw(b)?.asOfDay ?? null, text: pol(b) }, quote: { score: null, asOf: pw(q)?.asOfDay ?? null, text: pol(q) }, side: rm ? rm.side : null,
    note: !rm ? 'No current 2-year gap is held for this pair, so there is no read on which way rates are moving.' : rm.futures ? (rm.side ? `What rate markets expect a year from now has moved ${(Math.abs(rm.bp) / 100).toFixed(2)} points towards the ${low(rm.side > 0 ? b : q)} in four weeks (rate futures; the 2-year yields are not current).` : 'What rate markets expect a year from now has hardly moved between the two (rate futures; the 2-year yields are not current).') : rm.side ? `The 2-year gap has moved ${(Math.abs(rm.bp) / 100).toFixed(2)} points towards the ${low(rm.side > 0 ? b : q)} in ${rm.span}.` : rm.small ? `The 2-year gap has moved ${(Math.abs(rm.bp) / 100).toFixed(2)} points towards the ${low(rm.to > 0 ? b : q)} in about a month, an ordinary amount for this pair.` : rm.split ? 'The 2-year gap moved one way over the month and back over the last week.' : 'The 2-year gap has hardly moved in a month.' });
  // money and credit: shown with the chain, never scored for a side (our tests of these on price were too small to settle or found nothing)
  const fc = c => (o.regime?.data?.pillars ?? []).find(p => p.id === 'fc')?.inputs?.find(i => i.label.startsWith(AREA[c] ?? '\u0000'))?.value, cr = c => o.credit?.rows?.find(r => r.ccy === c);
  const money = c => { const f = fc(c), d = cr(c)?.dsr, bits = [fin(f) && `borrowing conditions ${f >= 1 ? 'much tighter' : f >= 0.4 ? 'tighter' : f <= -1 ? 'much easier' : f <= -0.4 ? 'easier' : 'no tighter or easier'} than usual`, fin(d?.value) && `debt payments take ${d.value.toFixed(0)}% of income${fin(d.pctile) ? d.pctile >= 80 ? ', high for ' + COUNTRY[c] : d.pctile <= 20 ? ', low for ' + COUNTRY[c] : '' : ''}`].filter(Boolean); return { score: null, asOf: d?.period ?? null, text: bits.length ? bits.join('; ') : null }; };
  const mb = money(b), mq = money(q); if (mb.text || mq.text) out.push({ id: 'credit', group: 'money', name: 'Banks and borrowing', why: 'Tight credit draws in money for the higher return at first, then slows the economy. Heavy debts make each rate rise bite harder. So it can pull either way.', base: mb, quote: mq, side: null });
  const sw = o.funding?.items?.find(i => i.id === 'swaplines');
  // two different questions, both answered: borrowing dollars overnight in the US (the stress strip's own funding light) and a shortage of dollars abroad (the Fed's swap lines)
  const tile = o.stress?.tiles?.find(t => t.id === 'funding'), home = tile?.level === 'stress' ? 'Inside the US it is strained: overnight borrowing costs more than the Fed\'s own rate or bank reserves are low (red on the stress strip).' : tile?.level === 'watch' ? 'Inside the US it is on watch (amber on the stress strip).' : tile?.level === 'ok' ? 'Inside the US it is normal.' : '';
  if (sw && legs.includes('USD')) out.push({ id: 'funding', group: 'money', name: 'Dollar funding', why: 'Banks abroad borrow in dollars. When dollars get hard to find they must buy them, and the dollar jumps. This matters in a crisis and little otherwise.', shared: sw.state === 'quiet' ? `${home} Abroad it is quiet: foreign banks are barely using the Fed's emergency dollar lines, so there is no dollar shortage outside the US.`.trim() : `${home} Abroad, worth watching: ${sw.text}.`.trim(), side: sw.state === 'quiet' ? 0 : legs[0] === 'USD' ? 1 : -1, asOf: sw.stat?.date ?? null });

  const eco = out.filter(r => r.group === 'economy' && r.side != null), up = eco.filter(r => r.side > 0).length, dn = eco.filter(r => r.side < 0).length, close = up !== dn && Math.max(up, dn) < 2, es = close ? 0 : Math.sign(up - dn), rs = rm?.side ?? 0, pc = c => cap(COUNTRY[c]);
  const ahead = s => eco.filter(r => r.side === s).map(r => r.name.toLowerCase()).join(', ');
  const econ = !eco.length ? 'The two economies cannot be compared: the figures did not answer.' : es ? `${pc(es > 0 ? b : q)} has the stronger economy when each is judged against its own past, which is not the same as beating forecasts: ahead on ${Math.max(up, dn)} of ${eco.length} (${ahead(es)}).` : close ? `The two economies are close when each is judged against its own past, which is not the same as beating forecasts: ${COUNTRY[up > dn ? b : q]} is ahead only on ${ahead(Math.sign(up - dn))}.` : `Neither economy is clearly stronger when each is judged against its own past, which is not the same as beating forecasts${up ? `: ${COUNTRY[b]} is ahead on ${ahead(1)}, ${COUNTRY[q]} on ${ahead(-1)}` : ''}.`;
  const rate = rs ? `Interest rates have moved towards the ${low(rs > 0 ? b : q)} over the past weeks.` : rm ? 'Interest rates have not moved unusually towards either.' : '';
  const net = es && rs ? (es === rs ? `Both usually help the ${low(es > 0 ? b : q)}.` : `So the economy helps the ${low(es > 0 ? b : q)} and rates help the ${low(rs > 0 ? b : q)}: they pull against each other.`) : es || rs ? `That usually helps the ${low((es || rs) > 0 ? b : q)}.` : '';
  const W = o.cs?.data?.windows ?? {}, k = ['m1', 'w1'].find(x => W[x]?.available), sc = c => o.cs?.data?.ccys?.[c]?.[k]?.score, gap = k && fin(sc(b)) && fin(sc(q)) ? sc(b) - sc(q) : null, over = k === 'm1' ? 'the last month' : 'the last week';
  const pull = es && rs && es !== rs ? 0 : es || rs, px = gap == null ? 0 : Math.abs(gap) < 0.4 ? 0 : Math.sign(gap);
  const price = gap == null ? '' : !px ? `Over ${over} the two currencies have moved about the same.` : `Over ${over} the ${low(px > 0 ? b : q)} has been the stronger of the two${!pull ? '.' : px === pull ? ', so price agrees.' : ', so price is going against this. Something else is driving it: see the story above.'}`;
  return { market, base: b, quote: q, names: [NAME[b] ?? b, NAME[q] ?? q], rows: out, economy: { up, down: dn, of: eco.length, side: es }, rates: { side: rs }, agrees: pull && px ? px === pull : null, text: [econ, rate, net, price].filter(Boolean),
    missing: [['fund', 'the economy scores'], ['mb', 'the latest prints'], ['el', 'the economic levels'], ['wr', 'policy rates'], ['rr', '2-year yields'], ['cbx', 'rate futures'], ['regime', 'borrowing conditions'], ['credit', 'debt figures'], ['funding', 'dollar funding'], ['stress', 'the stress lights'], ['cs', 'currency strength']].filter(([x]) => !o[x]).map(x => x[1]) };
}
export const QUALITY = [
  { id: 'held', what: 'the economy scores answered', fail: 'they did not: the two economies cannot be compared' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its row or figure is missing' },
];
export function coreStore(d, { now = Date.now() } = {}) {
  const held = !d.missing.includes('the economy scores'), at = new Date(now).toISOString();
  const quality = Q.summarise({ [d.market]: Q.item([Q.rule('held', held, 'fail', 'the economy scores did not answer'), d.missing.length ? Q.rule('sources', false, 'warn', `did not answer: ${d.missing.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok: held, version: VERSION, builtAt: at, asOf: at, stale: false, staleWhy: null, sources: ['core/fundamental-core', 'core/econ-levels', 'macro-engines-board', 'world-rates', 'core/rates-read', 'cb-expectations', 'core/macro-regime', 'credit-cycle', 'funding-read', 'world-stress', 'core/ccy-strength'].map(id => ({ id: `/api/${id}`, label: id, asOf: null, ageH: null })),
    notes: ['The background behind a pair, explained. Not a forecast: macro scores have shown no proven edge on direction here.'], quality, data: d });
}
