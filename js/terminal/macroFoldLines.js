/**
 * js/terminal/macroFoldLines.js: the one-line answer printed on each folded board of the Macro tab (page order, 2026-12-29). A fold is one click away, so its bar has to
 * say what is inside: the reading and its date. Every line is read from the payload the board itself draws, so a bar cannot disagree with its board, and a board whose
 * feed has not landed gets no line. Pure: no DOM, no fetch.
 *
 *   foldLines(E, D)   E = the page's feed store, D = the page's desk data (only D.gpr and D.sc are read) -> { foldId: 'plain text' }
 *   The lines of the Rates & central banks boards are built in desk-terminal.html (mxFoldPreviews), from the bank rows.
 */
import { bpWhole } from './bpRound.js';
import { weakModel } from './fairValueView.js';
import { describeReleases } from '../releasesBoardCore.js';
import { creditWords } from '../creditWords.js';

const fin = v => v != null && Number.isFinite(+v);
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${M[+m[2] - 1]}` : ''; };
const mon = d => { const m = /^(\d{4})-(\d{2})/.exec(String(d ?? '')); return m ? `${M[+m[2] - 1]} ${m[1]}` : ''; };
const sg = (v, dp = 1) => (!fin(v) ? '–' : `${+(+v).toFixed(dp) > 0 ? '+' : +(+v).toFixed(dp) < 0 ? '−' : ''}${Math.abs(+v).toFixed(dp)}`);
const pts = v => (!fin(v) ? '–' : Math.round(Math.abs(+v)) === 0 ? 'no change' : `${+v > 0 ? '+' : '−'}${(Math.round(Math.abs(+v)) / 100).toFixed(2)} points`);   // the Curve bars speak in points, like the page's sentences
const nth = n => { const r = Math.round(+n), t = r % 100; return `${r}${t > 10 && t < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[r % 10] ?? 'th')}`; };
const NICE = { XAUUSD: 'gold', GOLD: 'gold', XAGUSD: 'silver', SILVER: 'silver', NAS100: 'the Nasdaq 100', NQ: 'the Nasdaq 100', SPX500: 'the S&P 500', US30: 'the Dow', US2000: 'the Russell 2000', DE30: 'the DAX', UK100: 'the FTSE 100', BTCUSD: 'Bitcoin', WTI: 'WTI crude', BRENT: 'Brent', NATGAS: 'natural gas' };
/** A market as a reader names it, whichever feed's code it came with (EUR/USD, EURUSD, NAS100_USD, SPX500). */
const pairName = s => { const raw = String(s ?? ''), k = raw.replace(/[/_]/g, ''), idx = k.replace(/(USD|EUR|GBP)$/, ''); return NICE[k] ?? (/\d/.test(k) ? NICE[idx] : null) ?? (/^[A-Z]{6}$/.test(k) && raw !== 'COPPER' && raw !== 'NATGAS' ? `${k.slice(0, 3)}/${k.slice(3)}` : raw.toLowerCase()); };
const dot = (...xs) => xs.filter(Boolean).join(' · ');

const LINES = {
  // Curve & yields
  usslopes: E => { const s = E['rates-board']?.slopes ?? []; return s.length ? dot(...s.map(x => `${({ '2s10s': 'ten years pays', '2s30s': 'thirty years pays', '10s30s': 'thirty over ten' })[x.k] ?? x.k} ${fin(x.bp) ? `${(Math.abs(Math.round(x.bp)) / 100).toFixed(2)} points ${x.bp < 0 ? 'less' : 'more'}` : '–'}${x.k === '2s10s' || x.k === '2s30s' ? ' than two' : ''}`), day(s[0].asOf)) : ''; },
  realyields: E => { const r = (E['real-yields']?.rows ?? []).filter(x => !x.missing && x.kind === 'real' && x.country === 'US'); return r.length ? dot(...r.map(x => `US ${x.tenor} after inflation ${(+x.value).toFixed(2)}%${fin(x.chg20dBp) ? `, ${pts(x.chg20dBp)} in a month` : ''}`), day(r[0].date)) : ''; },
  termprem: E => { const t = E['term-premium']; return t?.ok ? dot(`${(+t.value).toFixed(2)}% of the 10-year`, fin(t.chg20d) ? `${pts(t.chg20d)} in a month` : '', fin(t.pctile5y) ? `${nth(t.pctile5y)} percentile of 5 years` : '', day(t.asOf)) : ''; },
  inflation: E => { const i = E['rates-extra']?.inflation, f = i?.fwd5y5y, p = i?.corePce; return dot(f ? `expected inflation 5 to 10 years out ${(+f.value).toFixed(2)}% (${day(f.asOf)})` : '', p ? `core PCE ${(+p.yoy).toFixed(2)}% on the year (${mon(p.asOf)})` : ''); },
  // 2026-12-30 (site map 2.13): The curve through time is one fold; its bar says where the 2y to 10y slope sits in its own three years and whether yields and EUR/USD are coupled
  curvetime: E => { const c = E['curve-board'], s = (c?.slopes ?? []).find(x => x.k === '2s10s'), st = c?.coupling?.ten?.state; return c?.ok ? dot(s && fin(s.bp) ? `ten-year yield less the two-year: ${pts(s.bp)}${fin(s.pct3y) ? `, ${nth(s.pct3y)} percentile of 3 years` : ''}` : '', st ? `yields and ${c.coupling.fx ?? 'EUR/USD'} over the last five hours: ${{ decoupled: 'not moving together', coupled: 'moving together', confirmed: 'moving together', divergent: 'moving opposite ways' }[st] ?? st}` : '', day(c.asOf)) : ''; },
  curvememory: E => { const m = E['curve-board']?.memory; return m?.weeks?.length ? dot(`the 2y to 10y curve was ${(m.tally ?? []).map(t => `${t.w} ${t.n}`).join(', ')} of the last ${m.weeks.length} weeks`, `now ${m.weeks.at(-1)}`, day(m.to)) : ''; },
  turnlog: E => { const e = E['curve-board']?.episodes; return e ? dot(fin(e.spread) ? `spread ${e.spread}bp` : '', `${e.n} turns logged`, fin(e.asOfT) ? day(new Date(e.asOfT * 1000).toISOString()) : '') : ''; },
  legchart: E => { const r = (E['global-yields']?.rows ?? []).filter(x => x.ccy !== 'USD' && fin(x.gapChg20d) && fin(x.fxChg20d)).slice(0, 3); return r.length ? `20 sessions, 2-year gap to the US and the currency: ${r.map(x => `${x.ccy} ${pts(x.gapChg20d)}, ${sg(x.fxChg20d)}% (${day(x.y2AsOf ?? x.asOf)})`).join(' · ')}` : ''; },
  jgb: E => { const j = E['rates-extra']?.jgb?.shock; if (!j) return ''; const on = [j.lights?.short?.on ? 'short-end shock' : '', j.lights?.vol?.on ? 'high volatility' : ''].filter(Boolean); return dot(on.length ? `on: ${on.join(', ')}` : 'no light on', `10-year ${(+j.levels['10Y']).toFixed(2)}%, ${pts(j.changesBp?.['10Y'])} in ${j.window} sessions`, day(j.asOf)); },
  auctions: E => { const a = (E['rates-extra']?.auctionResults ?? []).slice(0, 2); return a.length ? a.map(x => `${x.term} on ${day(x.date)}: ${(+x.highYield).toFixed(2)}%, cover ${(+x.bidToCover).toFixed(2)}${fin(x.dBidToCover) ? ` (${sg(x.dBidToCover, 2)} on the one before)` : ''}`).join(' · ') : ''; },
  // Economy
  scorecard: (E, D) => { const r = (D?.sc?.ranked ?? []).filter(x => fin(x.composite)).sort((a, b) => b.composite - a.composite); return r.length > 1 ? dot(`a slower score of six factors, not the beats and misses at the top: highest ${r[0].ccy} ${sg(r[0].composite, 2)}`, `lowest ${r.at(-1).ccy} ${sg(r.at(-1).composite, 2)}`, D.sc.generatedAt ? `scored ${day(D.sc.generatedAt)}` : '') : ''; },
  lastreleases: E => { const x = E['releases-board']?.recent?.[0]; if (!x) return ''; const m = (x.markets ?? [])[0]; return dot(`latest: ${x.country} ${x.event} ${x.actual ?? ''}${x.direction ? `, ${x.direction}` : ''}`, m && fin(m.m30) ? `${m.label} ${sg(m.m30, 2)}${m.unit ?? ''} in 30 minutes` : '', day(new Date(x.ms).toISOString())); },
  releaseregimes: E => { const s = (E['releases-board']?.regimes ?? []).filter(r => fin(r.m30?.asExpected)); return s.length ? `moved as expected: ${s.map(r => `${Math.round(r.m30.asExpected * 100)}% when ${r.regime}`).join(', ')}` : ''; },
  ratelegs: E => { const f = E['releases-board']?.frontEnds, r = (f?.rows ?? []).filter(x => fin(x.d1) && !x.stale).sort((a, b) => (a.unit === 'bp' ? 0 : 1) - (b.unit === 'bp' ? 0 : 1)).slice(0, 3); return r.length ? dot(...r.map(x => `${x.label} ${sg(x.d1)}${x.unit} on the day`), day(f.asOf)) : ''; },
  cli: E => { const r = E['leading-indicators']?.rows ?? []; if (!r.length) return ''; const by = p => r.filter(x => x.phase === p).length; return dot(...['expansion', 'recovery', 'slowdown', 'contraction'].map(p => (by(p) ? `${by(p)} in ${p}` : '')), mon(E['leading-indicators'].asOf)); },
  // Credit & liquidity
  plumbtable: E => { const f = E['funding-read']; if (!f?.ok) return ''; const fl = f.flags ?? [], ds = (f.items ?? []).map(i => i.stat?.date).filter(Boolean).sort(); return dot(`${fl.length ? `${fl.length} of ${(f.items ?? []).length} rows flagged` : 'no row flagged'}`, ds.length ? `newest ${day(ds.at(-1))}` : ''); },
  fedliq: E => { const l = E['liquidity-board'], n = (l?.items ?? []).find(i => /^Net liquidity/.test(i.label)); return n ? dot(`net liquidity $${Math.round(n.value).toLocaleString('en-GB')}bn, ${sg(n.chg4w, 0)}bn in 4 weeks`, l.state, day(n.asOf)) : ''; },
  globalliq: E => { const g = E['credit-liquidity']?.g4; return g ? dot(`four central banks: ${String(g.phase ?? '').toLowerCase()}`, `impulse ${sg(g.impulse, 2)}, level ${sg(g.level, 2)}`, day(g.asOf)) : ''; },
  liqgate: E => { const z = E['credit-liquidity']?.gateZ; return z ? dot(`against a normal year: net liquidity ${sg(z.netliq)}, curve ${sg(z.curve)}, high-yield spread ${sg(fin(z.credit) ? -z.credit : null)}`, 'the pulse was tested, no effect', day(z.asOf)) : ''; },
  // 2026-12-30 (site map 2.15 and 2.16): the bars of the folds made when the sections were re-ordered
  csi: E => { const c = E['credit-liquidity']?.csi; return c && fin(c.value) ? dot(`stress index ${sg(c.value, 2)} (0 = the average of the year before)`, 'above 1 is stretched, above 2 stressed', day(c.asOf)) : ''; },
  xccy: E => { const x = E['xccy-basis']; return x?.ok ? dot(x.stateSays ?? x.state ?? '', 'mostly noise by its own account: a rate decision moves it with no change in funding') : ''; },
  stressflags: E => { const r = E['regime-board']?.risk, c = E['regime-board']?.corr; return r ? dot(r.active ? `${r.active} of ${r.available} alarms on` : `no alarm on (0 of ${r.available})`, c?.state ? `correlation regime ${String(c.state).toLowerCase()}` : '', day(E['regime-board'].asOf)) : ''; },
  creditcycle: E => { const c = E['credit-cycle'], r = (c?.rows ?? []).filter(x => fin(x.gap?.value)); if (!r.length) return ''; const up = r.filter(x => x.gap.value > 2).sort((a, b) => b.gap.value - a.gap.value); return dot(up.length ? `credit above trend: ${up.map(x => `${x.name} ${sg(x.gap.value)} points`).join(', ')}` : 'no economy above trend', c.period); },
  bankcredit: E => { const b = E['bank-credit'], h = b?.headline; return h ? dot(`all cross-border ${sg(h.totalG)}% on the year`, `in dollars ${sg(h.usdG)}% (${h.regime})`, b.latest) : ''; },
  // Markets & FX
  // 2026-12-30 (site map section 3): the US growth word and the credit word each have one home (the headline words on Economy and on Credit & liquidity). These two bars
  // print that word first and the textbook's name after it, as a name, so a bar no longer reads "Stagflation" or "wide but tightening" beside "below trend" and "wide, narrowing".
  quadrant: E => { const q = E['regime-board']?.quadrant; return q ? dot(q.growth === 'up' || q.growth === 'down' ? `US growth ${q.growth === 'up' ? 'above' : 'below'} trend` : '', `the textbook calls this mix ${q.name}`, q.why, day(E['regime-board'].asOf)) : ''; },
  lenses: E => { const f = E['regime-board']?.frames ?? []; return f.length ? dot(...f.slice(0, 5).filter(x => !(x.conformity?.judged > 0 && x.conformity.met === 0)).map(x => (x.id === 'credit' && creditWords(E['credit-board']?.ok ? E['credit-board'] : null) ? `Credit: ${creditWords(E['credit-board']).word} (textbook name: ${String(x.state).split(' (')[0]})` : x.id === 'quadrant' ? `Growth × inflation, textbook name: ${x.state}` : `${x.name}: ${x.state}`)), (n => (n ? `${n} textbook name${n > 1 ? 's' : ''} left off: the market is not acting ${n > 1 ? 'them' : 'it'} out` : ''))(f.slice(0, 5).filter(x => x.conformity?.judged > 0 && x.conformity.met === 0).length), day(E['regime-board'].asOf)) : ''; },
  quietactive: E => { const h = E['regime-board']?.hmm; if (!h) return ''; const a = (h.rows ?? []).filter(r => r.regime === 'TREND').map(r => pairName(r.sym)); return dot(`${h.active} active${a.length ? `: ${a.slice(0, 6).join(', ')}` : ''}`, `${h.quiet} quiet`, day(E['regime-board'].asOf)); },
  // what options charge for the S&P beside how it has really been moving: both are a year's rate, so they can be set side by side
  vol: E => { const g = (E['vol-board']?.gauges ?? []).find(x => x.id === 'VIX'), r = (E['vol-board']?.realised?.rows ?? []).find(x => x.sym === 'SPX500' && !x.stale); return g ? dot(`options charge ${(+g.last).toFixed(1)}% a year for the S&P 500${r && fin(r.ann) ? `; our estimate of how it is moving is ${(+r.ann).toFixed(1)}%, so protection is ${Math.abs(g.last - r.ann) < 1 ? 'about fairly priced' : g.last < r.ann ? 'cheap against recent swings' : 'dear against recent swings'}` : ''}`, day(g.asOf)) : ''; },
  livelayer: E => { const c = E['live-layer']?.state?.corr; return c?.ok ? `the majors are moving together ${({ HIGH: 'more than usual', LOW: 'less than usual' })[c.state] ?? 'about as much as usual'} over five days` : ''; },
  voltiles: E => { const g = E['vol-board']?.gauges ?? []; return g.length ? dot(...g.slice(0, 5).map(x => `${x.label} ${x.last}${fin(x.pct5y) ? ` (${nth(x.pct5y)})` : ''}`), day(g[0].asOf)) : ''; },
  volrealised: E => { const r = (E['vol-board']?.realised?.rows ?? []).filter(x => fin(x.pct) && !x.stale).sort((a, b) => b.pct - a.pct); return r.length > 3 ? dot(`highest for the year: ${r.slice(0, 3).map(x => `${pairName(x.sym)} ${nth(x.pct)}`).join(', ')}`, `lowest: ${r.slice(-2).reverse().map(x => `${pairName(x.sym)} ${nth(x.pct)}`).join(', ')}`) : ''; },
  connected: E => { const c = E['markets-extra']?.connected; return c ? dot(`${Math.round(c.total)}% of the swings come from the other markets`, `${nth(c.pct)} percentile of its own history`, day(c.asOf)) : ''; },
  commodfx: E => { const r = (E['commodity-fx']?.rows ?? []).filter(x => x.ok); return r.length ? dot(...r.map(x => `${x.ccy} ${sg(x.ccy12m)}% against its basket ${sg(x.commodity12m)}% over 12 months`), mon(r[0].asOf)) : ''; },
  coupling: E => { const r = (E['markets-extra']?.coupling ?? []).filter(x => x.ok); return r.length ? dot(...r.map(x => `${x.ccy} with ${x.comLabel} ${sg(x.corr, 2)}, usual ${sg(x.median, 2)}`), day(r[0].asOf)) : ''; },
  trendbasket: E => { const t = E['markets-extra']?.trend, c = t?.current ?? []; if (!c.length) return ''; const dn = c.filter(x => x.trend < 0), up = c.filter(x => x.trend > 0); return dot(`against the dollar over a year: ${dn.length ? `${dn.length} of ${c.length} lower (${dn.map(x => x.ccy).join(', ')})` : ''}${dn.length && up.length ? ', ' : ''}${up.length ? `${up.length} higher (${up.map(x => x.ccy).join(', ')})` : ''}`, day(t.asOf)); },
  fairvalue: E => { const r = (E['fair-value']?.rows ?? []).filter(x => fin(x.devPct)).sort((a, b) => b.devPct - a.devPct); return r.length > 1 ? dot(`dearest ${r[0].ccy} ${sg(r[0].devPct, 0)}%`, `cheapest ${r.at(-1).ccy} ${sg(r.at(-1).devPct, 0)}% against the 20-year average`, mon(E['fair-value'].asOf)) : ''; },
  fxfv: E => { const r = (E['fx-fair-value']?.rows ?? []).filter(x => x.ok && fin(x.gapPct) && !weakModel(x)).sort((a, b) => Math.abs(b.gapPct) - Math.abs(a.gapPct)).slice(0, 2); return r.length ? dot(`price against the rates-and-VIX model: ${r.map(x => `${pairName(x.pair)} ${sg(x.gapPct)}% (${day(x.date)})`).join(', ')}`, 'when tested, such gaps closed no better than chance') : ''; },
  gpr: (E, D) => { const g = D?.gpr; return g?.ok ? dot(`${g.level} (100 = 1985 to 2019 average)`, `${Math.abs(g.z) < 1 ? 'usual' : g.z > 0 ? 'high' : 'low'} for two years`, g.trend, day(g.asOfDate)) : ''; },
  uncertainty: E => { const r = (E['markets-extra']?.uncertainty ?? []).filter(x => x.ok), d = r.find(x => x.freq === 'daily') ?? r[0], v = (d?.spark ?? []).filter(fin).slice(-20), a = v.length === 20 ? v.reduce((x, y) => x + y, 0) / 20 : null; return d ? dot(a != null ? `averages ${Math.round(a)} over 20 readings (one day alone: ${Math.round(d.value)})` : `US daily index ${Math.round(d.value)}`, day(d.asOf)) : ''; },
  walls: E => { const r = (E['markets-extra']?.walls ?? []).map(x => ({ x, n: [['call', x.callWallD], ['put', x.putWallD]].filter(w => fin(w[1])).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0] })).filter(o => o.n).sort((a, b) => Math.abs(a.n[1]) - Math.abs(b.n[1])).slice(0, 3); return r.length ? dot(`nearest: ${r.map(o => `${pairName(o.x.name)} ${o.n[0]} wall ${sg(o.n[1])} daily moves`).join(', ')}`, day(r[0].x.oiAsOf)) : ''; },
  skewhist: E => { const s = E['markets-extra']?.skew; return s ? dot(`SKEW ${s.value}`, fin(s.pctPost) ? `${nth(s.pctPost)} percentile since May 2022` : '', day(s.asOf)) : ''; },
  rangecoverage: E => { const c0 = E['markets-extra']?.coverage, c = c0?.lines ?? c0, m = c?.pooled?.last; return c ? dot(`last ${c.sessions} sessions, ${c0.lines ? c.per.length : 'ten'} markets`, m?.hl50 && m?.hl75 ? `the middle line held ${Math.round(m.hl50.cov)}% of days (meant to be 50%), the 75% line ${Math.round(m.hl75.cov)}%` : '', day(c.asOf)) : ''; },
};
export const FOLD_LINE_IDS = Object.keys(LINES);
export function foldLines(E, D = {}) {
  const out = {};
  for (const [id, fn] of Object.entries(LINES)) { try { const t = fn(E ?? {}, D ?? {}); if (t && !/NaN|undefined|null/.test(t)) out[id] = t; } catch { /* a feed that has not landed: no line */ } }
  return out;
}
/** The releases board's own sentence, for the top of the Economy section. */
export const releasesSay = rb => { try { return describeReleases(rb); } catch { return null; } };
/** One line a country under that sentence: how far its 2-year yield has moved against the US one over the month, in points, and where its currency went over the same days. The table's own figures. */
export function gapLines(rows) {
  const NM = { EUR: 'Germany, for the euro', GBP: 'The UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Switzerland' }, C = { EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CAD: 'the Canadian dollar', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CHF: 'the Swiss franc' };
  return (rows ?? []).filter(x => NM[x.ccy] && fin(x.gapChg20d)).sort((a, b) => a.gapChg20d - b.gapChg20d).map(x => { const d = x.gapChg20d, f = x.fxChg20d, same = fin(f) && d * f > 0;
    return { ccy: x.ccy, text: `${NM[x.ccy]}: ${Math.abs(d) < 3 ? 'hardly any change' : `${d < 0 ? 'fell behind' : 'gained on'} the US by ${(Math.abs(d) / 100).toFixed(2)} points`}${fin(f) ? `, and ${C[x.ccy]} ${Math.abs(f) < 0.3 ? 'hardly moved' : `${f < 0 ? 'fell' : 'rose'} ${Math.abs(f).toFixed(1)}%`} against the dollar${Math.abs(d) >= 3 && Math.abs(f) >= 0.3 && !same ? ', the other way' : ''}` : ''}.`, asOf: x.asOf ?? null }; });
}
/** Above the Global yields table (issue C08-158, 2026-12-31): how many currencies went the way their 2-year gap to the US went over the same 20 days. A count of the table's own rows; '' under three. */
export function gapWithFx(rows) {
  const r = (rows ?? []).filter(x => x.ccy !== 'USD' && fin(x.gapChg20d) && fin(x.fxChg20d) && Math.abs(x.gapChg20d) >= 1 && Math.abs(x.fxChg20d) >= 0.1); if (r.length < 3) return '';
  const w = r.filter(x => x.gapChg20d * x.fxChg20d > 0), a = r.filter(x => x.gapChg20d * x.fxChg20d < 0), and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  // which way the gaps themselves went, first: it is what the table is for
  const dn = r.filter(x => x.gapChg20d < 0), way = dn.length === r.length ? `Over the past month US 2-year yields have gained on every country here (on the last figures we hold), which usually helps the dollar. ` : !dn.length ? `Over the past month every country's 2-year yield here has gained on the US one, which usually weighs on the dollar. ` : `Over the past month US 2-year yields have gained on ${dn.length} of the ${r.length} countries here (${and(dn.map(x => x.ccy))}). `;
  return `${way}Over 20 trading days ${w.length} of ${r.length} currencies went the same way as their 2-year yield gap to the US (${w.length ? and(w.map(x => x.ccy)) : 'none'})${a.length ? `; ${and(a.map(x => x.ccy))} went the other way, so something else moved ${a.length === 1 ? 'it' : 'them'} more` : ', so over a month the two have moved together. Day to day the link is much looser, so read it as the background and not as a reason for today. Each row runs to its own newest print, so its US leg can cover different days from the US row on top'}.`;
}
