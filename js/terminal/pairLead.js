// js/terminal/pairLead.js: the first screen of the Pair page (wave 10, 2026-12-29): the answers a morning reader needs on one market before scrolling.
//   leadHtml(o)      six tiles: the price now, how much of the day's range is used, the nearest levels each side, the site's call with the desk's read of each currency,
//                    the next release for either currency, and what pushes the site's score
//   contextHtml(o)   one row under them: each session's range so far, the hours this market usually moves in with the current hour marked, positioning
//   eventsRows(o)    the releases ahead for the market's currencies (the "Releases ahead" fold)
// Nothing is worked out here that the site does not already show: every figure is the page's own (the live layer, the card, the calendar, the desk run), placed first.
// Pure: no fetch and no DOM. Tested in js/terminal/pairLead.test.mjs.
import { USED_TITLE } from '../core/rangeUsed.js';
import { nearestLevels } from './cardTidy.js';
import { leansOn } from './leansOff.js';
import { ordinal } from './ordinal.js';
import { pctToCcyTerms } from '../cotState.js';
import { plainLines, sayLevel } from './fxMorningCore.js';

/** The macro bias in a few words, or null when the market has none. */
export const leanText = b => (b ? { up: { tone: 'up', text: 'Macro facts lean up' }, down: { tone: 'dn', text: 'Macro facts lean down' }, mixed: { tone: '', text: 'Macro facts are mixed' }, none: { tone: '', text: 'Macro facts show no lean' } }[b.lean] ?? null : null);

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => { if (!fin(v)) return '–'; const t = Math.abs(v).toFixed(d); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}`; };
export const px = v => (fin(v) ? v.toFixed(v >= 1000 ? 1 : v >= 100 ? 2 : v >= 10 ? 3 : 5) : '–');
const tone = v => (!fin(v) ? '' : v > 0.05 ? 'up' : v < -0.05 ? 'dn' : '');
const FX = /^(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|NOK|SEK){2}$/;

/** A price distance in the market's own unit: pips for a currency pair (0.01 for a yen pair), points for anything else. */
export function distText(inst, d) {
  if (!fin(d)) return '';
  const a = Math.abs(d), s = String(inst ?? '');
  if (FX.test(s)) { const p = a / (s.endsWith('JPY') ? 0.01 : 0.0001); return `${p < 10 ? p.toFixed(1) : Math.round(p)} pips`; }
  return `${a >= 100 ? Math.round(a) : a >= 1 ? a.toFixed(1) : a.toFixed(3)} points`;
}
const LON = o => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hourCycle: 'h23', ...o });
const DAY = LON({ weekday: 'short', day: 'numeric', month: 'short' }), HM = LON({ hour: '2-digit', minute: '2-digit' });
export const whenText = ms => `${DAY.format(new Date(ms)).replace(',', '')} ${HM.format(new Date(ms))}`;
export const inText = (ms, now) => { const m = Math.max(0, Math.round((ms - now) / 60e3)); return m < 60 ? `in ${m}m` : m < 1440 ? `in ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `in ${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`; };
/** The medium and high-impact releases still ahead for these currencies, soonest first; ccyOf names the currency of a calendar row (liveLayer.js evCcy). */
export function eventsAhead(events, ccys, { now, days = 7, ccyOf = e => e.ccy ?? e.country } = {}) {
  const seen = new Set();
  return (events ?? []).map(e => ({ ...e, ms: Number(e.ms ?? Date.parse(e.time ?? e.date)), cc: ccyOf(e) }))
    .filter(e => ccys.includes(e.cc) && /high|medium/i.test(e.impact ?? '') && e.ms > now && e.ms < now + days * 864e5)
    .sort((a, b) => a.ms - b.ms || (/high/i.test(b.impact) ? 1 : 0) - (/high/i.test(a.impact) ? 1 : 0))
    .filter(e => { const k = `${e.cc}|${e.ms}|${String(e.event ?? e.title).toLowerCase()}`; return !seen.has(k) && seen.add(k); });
}
const evName = e => String(e.label ?? e.event ?? e.title ?? '');
const est = e => (e.estimate ?? e.forecast) != null && (e.estimate ?? e.forecast) !== '' ? ` · expected ${E(e.estimate ?? e.forecast)}` : '';

const tile = (key, label, big, rows, title = '') => `<div class="pl-tile" data-pl="${key}"${title ? ` title="${E(title)}"` : ''}><span class="lbl">${label}</span>${big}${rows.filter(Boolean).join('')}</div>`;
const sub = (t, cls = '') => (t ? `<span class="pl-s ${cls}">${t}</span>` : '');

/** The site's score on its own scale, −1 to +1, with the line a call needs on each side (0.35 on untested inputs). */
export function scoreBar(score, need = 0.35) {
  if (!fin(score)) return '';
  const X = v => 50 + Math.max(-1, Math.min(1, v)) * 50, a = Math.min(50, X(score)), w = Math.abs(X(score) - 50);
  return `<span class="pl-bar" role="img" aria-label="score ${sg(score)}; a call on untested inputs needs ${need} either way"><i class="${score > 0 ? 'up' : 'dn'}" style="left:${a.toFixed(1)}%;width:${w.toFixed(1)}%"></i><em style="left:${X(-need)}%"></em><em style="left:${X(need)}%"></em><em class="z" style="left:50%"></em></span>`;
}
/** The share of the day's median range used, with 100% marked, and the price's place inside the day so far. */
const usedBar = r => `<span class="pl-bar pl-used" role="img" aria-label="${Math.round(r * 100)}% of the forecast median range"><i class="${r >= 1 ? 'gold' : 'pur'}" style="left:0;width:${Math.min(100, (r / 2) * 100).toFixed(1)}%"></i><em class="z" style="left:50%"></em></span>`;

/**
 * o: { inst, m (one market of /api/market-live), card, rows (mergedLevels), biases (the desk run's currency rulings), ccys, runAt, events (eventsAhead), now, readAt, risk, against,
 *      callHtml (the call and grade chips), spark (the day's path, HTML), drives (one line: where the full reading is) }
 */
export function leadHtml(o) {
  const { inst, m, card: c, now } = o, T = [];
  T.push(m ? tile('price', `Price now${o.readAt ? ` <span class="pl-at">read ${E(o.readAt)}</span>` : ''}`,
    `<span class="pl-big mono">${px(m.last)}</span>`,
    [sub(`<b class="${tone(m.nowU)}">${m.chgPct > 0 ? '▲' : m.chgPct < 0 ? '▼' : '▬'} ${sg(m.chgPct)}%</b>${fin(m.open) ? ` · ${distText(inst, m.last - m.open)}` : ''} from today's open${fin(m.nowU) ? `, ${Math.abs(m.nowU).toFixed(1)}× as far as a day usually ends from its open` : ''}`), o.spark ? `<span class="pl-spark">${o.spark}</span>` : '', o.against?.length ? sub(`⚠ day against the call: ${E(o.against.join('; '))}`, 'gold') : ''],
    'A usual day\'s move is how far a normal day reaches from its open (the median day of today\'s forecast).')
    : tile('price', 'Price now', '<span class="pl-big mono">–</span>', [sub('no live price for this market right now')]));
  T.push(m && fin(m.rangeUsed) ? tile('range', 'Range used today', `<span class="pl-big mono ${m.rangeUsed >= 1 ? 'gold' : ''}">${Math.round(m.rangeUsed * 100)}%</span>`,
    [usedBar(m.rangeUsed), sub(`of a normal day by today's forecast, high to low${m.rangeUsedOf?.forecastDate ? ` (${E(DAY.format(new Date(`${m.rangeUsedOf.forecastDate}T12:00:00Z`)).replace(/^\w+,? /, ''))})` : ''}`), sub(`${E(m.where ?? '')}${fin(m.hi) && fin(m.lo) ? `${m.where ? ' · ' : ''}${px(m.lo)} to ${px(m.hi)}, ${distText(inst, m.hi - m.lo)}` : ''}`), m.touched?.length ? sub(`lines reached: ${E(plainLines(m.touched.join(', ')))}`, 'gold') : ''], USED_TITLE)
    : tile('range', 'Range used today', '<span class="pl-big mono">–</span>', [sub('needs a live price and today\'s forecast')]));
  const nl = nearestLevels(o.rows, m?.last), lv = (r, a) => (r ? `<span class="pl-lv"><i class="${a > 0 ? 'up' : 'dn'}">${a > 0 ? '▲' : '▼'}</i><b class="mono">${px(r.price)}</b><span>${E(sayLevel(plainLines(r.labels.join(' · '))))} <span class="muted">${fin(m?.last) ? `${distText(inst, r.price - m.last)} away` : ''}${r.traded ? ' · traded today' : ''}</span></span></span>` : `<span class="pl-lv"><i>${a > 0 ? '▲' : '▼'}</i><span class="muted">no forecast, option or earlier level ${a > 0 ? 'above' : 'below'} price</span></span>`);
  T.push(tile('levels', 'Next levels price has not touched', '', [m ? lv(nl.above, 1) : '', m ? lv(nl.below, -1) : sub('needs a live price; the list below has every level'), sub('today\'s open, high and low are not counted on their own; how far, never which way')]));
  // 2026-12-30: with no call, the tile leads on the macro bias; the call's own chip and score stay in the call card further down
  const flat = !/^(LONG|SHORT)$/.test(c?.call ?? ''), lean = leansOn() && flat && !c?.plan ? leanText(o.bias) : null, mt = lean || !leansOn() ? o.bias?.matters ?? null : null;
  if (leansOn()) T.push(tile('bias', lean ? 'Macro lean' : 'The call', lean ? `<span class="pl-med"><b class="${lean.tone}">${E(lean.text)}</b></span>` : `<span class="pl-chips">${o.callHtml ?? ''}</span>`,
    [lean ? sub('a guide to weigh, not a signal; the reasons are in the story above') : c && fin(c.score) ? `${scoreBar(c.score)}${sub(`score ${sg(c.score)}${c.call === 'FLAT' ? `; a call needs 0.35 either way${Math.abs(c.score) >= 0.3 && Math.abs(c.score) < 0.35 ? `, so this is ${(0.35 - Math.abs(c.score)).toFixed(2)} short of one` : ''}` : ''}`)}` : '',
      // the analysts' up or down marks left the first screen (owner, 2026-12-30, item 4 of the list); they are in the fold below, their score is in Record
      '']));
  const [a, ...more] = o.events ?? [], hi = a && !/high/i.test(a.impact) ? more.find(e => /high/i.test(e.impact)) : null, second = hi ?? more[0];
  T.push(a ? tile('event', 'Next release', `<span class="pl-med"><b class="${/high/i.test(a.impact) ? 'gold' : ''}">${E(a.cc)} ${E(evName(a))}</b></span>`,
    [sub(`<b>${whenText(a.ms)}</b> London · ${inText(a.ms, now)}`), sub(`${/high/i.test(a.impact) ? 'high' : 'medium'} impact${a.certainty === 'expected' ? ' · date expected, not confirmed' : ''}${est(a)}`), second ? sub(`${hi ? 'next high-impact' : 'then'}: ${E(second.cc)} ${E(evName(second))}, ${whenText(second.ms)}`) : ''])
    : tile('event', 'Next release', '<span class="pl-med">None in 7 days</span>', [sub(`no medium or high-impact release for ${E((o.ccys ?? []).join(' or '))} on the calendar`)]));
  if (mt) T.push(tile('drives', 'Does macro drive it?', `<span class="pl-med"><b>${/USD/.test(inst) && /mostly the dollar/.test(mt.text ?? '') ? 'It mostly follows the dollar' : E(mt.word)}</b>${fin(mt.pct) ? ` <span class="mono">${mt.pct}%</span>` : ''}</span>`, [sub(E(mt.text)), /USD/.test(inst) && /mostly the dollar/.test(mt.text ?? '') ? sub('the dollar is half of this pair, so this says little about yields') : '', mt.stale ? sub(`measured to ${E(new Date(`${String(mt.asOf).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }))}`, 'gold') : '', o.drives ?? '']));
  const L = c?.topLayers ?? [], mx = Math.max(0.05, ...L.map(l => Math.abs(l.contribution ?? 0)));
  if (!mt && leansOn()) T.push(tile('drives', 'What drives it', '', [L.length ? `<span class="pl-drv">${L.map(l => `<span><span>${E(l.name)}</span><span class="pl-bar"><i class="${l.contribution > 0 ? 'up' : 'dn'}" style="left:${l.contribution > 0 ? 50 : 50 - (Math.abs(l.contribution) / mx) * 48}%;width:${(Math.abs(l.contribution) / mx) * 48}%"></i><em class="z" style="left:50%"></em></span><b class="mono ${l.contribution > 0 ? 'up' : 'dn'}">${sg(l.contribution)}</b></span>`).join('')}</span>` : sub(E(c?.callWhy ?? 'the bias system has nothing to say here')),
    L.length ? sub(`largest inputs to the site's score${c.tag === 'V' ? '' : '; untested'}`) : '', o.drives ?? '']));
  // a currency pair's story above these tiles already gives the lean with its reason and the next releases with what each would change, so those two sit one press away (31 Dec 2026)
  const said = t => /^<div class="pl-tile" data-pl="event"/.test(t) || (lean && /^<div class="pl-tile" data-pl="bias"/.test(t)), more2 = FX.test(inst) ? T.filter(said) : [];
  return `<div class="pl-tiles">${T.filter(t => !more2.includes(t)).join('')}</div>${more2.length ? `<details class="tdy-n" data-keep="pl-more"><summary>${lean ? 'The lean and the next release, as tiles' : 'The next release, as a tile'}</summary><div class="pl-tiles">${more2.join('')}</div></details>` : ''}`;
}

const SESS = [['asia', 'Asia'], ['london', 'London'], ['ny', 'New York']];
/** Each session's range today, in u from the open and in the market's own unit, on one scale. */
export function sessionsHtml(inst, m) {
  const xs = SESS.map(([k, l]) => [l, m?.sess?.[k]]).filter(([, s]) => fin(s?.loU) && fin(s?.hiU)); if (!xs.length) return '';
  const lo = Math.min(0, ...xs.map(([, s]) => s.loU)), hi = Math.max(0, ...xs.map(([, s]) => s.hiU)), sp = hi - lo || 1, X = v => ((v - lo) / sp) * 100;
  return `<div class="pl-ctx" data-pl="sessions" title="Each session's high and low so far, in u from today's open; the line is the open."><span class="lbl">Sessions so far</span>${xs.map(([l, s]) => `<span class="pl-sess"><span>${l}</span><span class="pl-bar"><i class="blue" style="left:${X(s.loU).toFixed(1)}%;width:${Math.max(1.5, X(s.hiU) - X(s.loU)).toFixed(1)}%"></i><em class="z" style="left:${X(0).toFixed(1)}%"></em></span><span class="mono">${fin(m.u) ? distText(inst, (s.hiU - s.loU) * m.u) : ''} <span class="muted">${sg(s.loU)} to ${sg(s.hiU)}u</span></span></span>`).join('')}</div>`;
}
/** The hours strip of the Deep dive's "When it moves" card, with the current London hour marked and the share of the usual movement still to come. row: one row of /api/session-heat. */
export function hoursHtml(row, { now, window: win = '' } = {}) {
  const S = row?.share; if (!Array.isArray(S) || S.length !== 24) return '';
  const h = Number(HM.format(new Date(now)).slice(0, 2)), mi = Number(HM.format(new Date(now)).slice(3)), mx = Math.max(...S), tot = S.reduce((a, b) => a + b, 0) || 1;
  const left = (S.slice(h + 1).reduce((a, b) => a + b, 0) + S[h] * (1 - mi / 60)) / tot;
  return `<div class="pl-ctx" data-pl="hours" title="How this market's hourly movement is usually shared over the London day${win ? ` (last ${E(win)})` : ''}. Brighter = more. A usual day, not today's forecast."><span class="lbl">When it usually moves</span><span class="pl-hours">${S.map((v, i) => `<i${i === h ? ' class="now"' : ''} title="${String(i).padStart(2, '0')}:00 London · ${v}% of a usual day's hourly movement" style="background:rgba(var(--goldrgb),${(0.08 + (v / mx) * 0.85).toFixed(2)})"></i>`).join('')}</span><span class="pl-hl"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></span><span class="pl-s">busiest hour ${String(row.peakHour).padStart(2, '0')}:00 · now ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}, on a usual day ${Math.round(left * 100)}% of the movement comes after this hour (not a limit on today)</span></div>`;
}
/** Positioning and the day's size conditions as chips. cot: the market's row of /api/cot-state; retail: the live layer's OANDA row; gr: the market's Global Read card. */
export function chipsHtml({ cot, retail, gr, risk } = {}) {
  const out = [];
  // whose long it is: the report is about the currency against the dollar, so a dollar-first pair's figures are turned to the currency's own side (js/cotState.js)
  const cp = cot && fin(cot.pct) ? pctToCcyTerms(cot.sym ?? '', cot.pct) : null, turned = cp != null && pctToCcyTerms(cot.sym ?? '', 0) === 100, cs = fin(cot?.share) ? (turned ? -cot.share : cot.share) : null, who = { EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the franc', CAD: 'the Canadian dollar', AUD: 'the Aussie', NZD: 'the kiwi', GOLD: 'gold', SILVER: 'silver', NQ: 'the Nasdaq', SPX: 'the S&P 500', SPX500: 'the S&P 500', ES: 'the S&P 500' }[cot?.sym] ?? 'this market';
  if (fin(cp)) out.push(`<span class="chip" title="${E(`${cot.line ?? ''} Leveraged funds' net position in ${E(who)}, against the last three years of reports: 0 = the most short, 100 = the most long. Tested null for direction here.`)}">Funds${fin(cs) ? ` net ${cs < 0 ? 'short' : 'long'}` : ''} ${who}: ${cp <= 0 ? 'the most short in 3 years' : cp >= 100 ? 'the most long in 3 years' : cp <= 5 ? 'close to the most short in 3 years' : cp >= 95 ? 'close to the most long in 3 years' : `${ordinal(Math.round(cp))} percentile of 3 years (100 = most long)`}${cot.reportDate ? ` · ${E(DAY.format(new Date(`${cot.reportDate}T12:00:00Z`)).replace(/^\w+,? /, ''))}` : ''}</span>`);
  if (retail && fin(retail.longPct)) out.push(`<span class="chip" title="OANDA clients' share of positions long. Context, not a signal.">Retail ${Math.round(retail.longPct)}% long${fin(retail.d) ? `, ${sg(retail.d, 1)}pp since 07:00` : ''} · ${E(HM.format(new Date(retail.at)))}</span>`);
  // with no condition on the day there is nothing to say (31 Dec 2026: the chip said there was none)
  if (fin(gr?.range?.mult) && gr.range.mult !== 1) out.push(`<span class="chip gold" title="The Global Read's conditions on the size of the day (its own list of events, and the vol state). A release on the calendar that is not on that list does not count here; the forecast lines and the Morning sheet size a high-impact release day themselves. How big, never which way.">Day-size conditions ×${gr.range.mult}: ${E((gr.range.drivers ?? []).map(d => d.why).join(', '))}</span>`);
  if (risk?.direction) out.push(`<span class="chip ${/-on$/i.test(risk.direction) ? 'up' : /-off$/i.test(risk.direction) ? 'dn' : ''}" title="The core risk state, from daily closes; the same word as the header chip.">${E(/^risk/i.test(risk.direction) ? risk.direction : `risk ${risk.direction}`)}</span>`);
  return out.length ? `<div class="pl-ctx pl-pos" data-pl="positioning"><span class="lbl">Around it</span><span class="pl-chips">${out.join('')}</span></div>` : '';
}

/** The rows of the "Releases ahead" fold, by day. */
export function eventsRows(events, now, { moves = [], inst = '', last = null } = {}) {
  // one row per release: when, what is expected, and how far this market usually goes in the half hour after it, from the same book as "What usually happens from here"
  const mv = e => { const m = moves.find(x => x.ms === e.ms && x.ccy === e.cc); return !m || !fin(m.usual30Pct) ? '' : ` <span class="muted">· usually moves it ${fin(last) ? `about ${distText(inst, last * m.usual30Pct / 100)}` : `${m.usual30Pct}%`} in half an hour</span>`; }, told = new Set(), once = e => { const k = `${e.cc}|${e.ms}`; if (told.has(k)) return ''; told.add(k); return mv(e); };
  if (!events?.length) return '';
  let day = '';
  return `<div class="pl-ev">${events.map(e => { const d = DAY.format(new Date(e.ms)).replace(',', ''), head = d !== day ? `<div class="lbl">${E(d)}</div>` : ''; day = d; return `${head}<div class="tt-row"><span class="mono" style="min-width:44px">${HM.format(new Date(e.ms))}</span><b style="min-width:34px">${E(e.cc)}</b><span class="chip ${/high/i.test(e.impact) ? 'gold' : ''}">${/high/i.test(e.impact) ? 'high' : 'medium'}</span><span style="flex:1;min-width:140px">${E(evName(e))}${est(e)}${e.prev != null ? ` <span class="muted">· last ${E(e.prev)}</span>` : ''}${e.certainty === 'expected' ? ' <span class="muted">· date expected</span>' : ''}${once(e)}</span><span class="muted mono">${inText(e.ms, now)}</span></div>`; }).join('')}</div>`;
}
export const eventsPreview = (events, now) => (events?.length ? `${events.filter(e => /high/i.test(e.impact)).length} high and ${events.filter(e => !/high/i.test(e.impact)).length} medium impact in the next 7 days · first ${E(events[0].cc)} ${E(evName(events[0]))}, ${whenText(events[0].ms)}` : 'nothing of medium or high impact in the next 7 days');

export const CSS = `.pl-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:0 0 10px}
.pl-head h2{margin:0 4px 0 0;font:700 24px var(--sans)}
.pl-tiles{display:grid;gap:10px;grid-template-columns:repeat(6,minmax(0,1fr));align-items:stretch;min-height:158px}
@media (max-width:1250px){.pl-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:700px){.pl-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:420px){.pl-tiles .pl-tile[data-pl=levels],.pl-tiles .pl-tile[data-pl=bias],.pl-tiles .pl-tile[data-pl=event],.pl-tiles .pl-tile[data-pl=drives]{grid-column:1/-1}}
.pl-tile{display:flex;flex-direction:column;gap:5px;min-width:0;padding:10px 12px;border:1px solid var(--line2);border-radius:12px;background:var(--bg2)}
.pl-tile .lbl,.pl-ctx .lbl{display:block;font-size:10px}
.pl-at{color:var(--tx3);text-transform:none;letter-spacing:0;font-weight:400}
.pl-big{font-size:22px;font-weight:700;line-height:1.1}.pl-big.gold{color:var(--gold)}
.pl-med{font:600 14.5px/1.3 var(--sans);overflow-wrap:anywhere}.pl-med .gold{color:var(--gold)}
.pl-s{font-size:12px;line-height:1.4;color:var(--tx2);overflow-wrap:anywhere}.pl-s.gold{color:var(--gold)}
.pl-s .up,.pl-lv .up,.pl-drv .up{color:var(--up)}.pl-s .dn,.pl-lv .dn,.pl-drv .dn{color:var(--dn)}
.pl-spark .lv-spark{margin:0;max-width:100%}
.pl-chips{display:flex;flex-wrap:wrap;gap:5px}.pl-cv{opacity:.75}
.pl-lv{display:grid;grid-template-columns:14px auto;gap:0 6px;font-size:12px;line-height:1.35}.pl-lv>i{font-style:normal}.pl-lv>b{font-size:16px}.pl-lv>span{grid-column:2}
.pl-bar{position:relative;display:block;height:8px;border-radius:4px;background:var(--bg3);min-width:40px}
.pl-bar i{position:absolute;top:0;bottom:0;border-radius:4px}.pl-bar i.up{background:var(--up)}.pl-bar i.dn{background:var(--dn)}.pl-bar i.gold{background:var(--gold)}.pl-bar i.pur{background:var(--pur2)}.pl-bar i.blue{background:var(--blue)}
.pl-bar em{position:absolute;top:-3px;bottom:-3px;width:1px;background:var(--gold)}.pl-bar em.z{background:var(--tx3)}
.pl-drv{display:grid;gap:6px;font-size:12px}.pl-drv>span{display:grid;grid-template-columns:minmax(0,1fr) 44px 40px;gap:6px;align-items:center}.pl-drv b{text-align:right}
.pl-row{display:grid;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr));margin:10px 0 0;min-height:86px}
@media (max-width:980px){.pl-row{grid-template-columns:minmax(0,1fr)}}
.pl-ctx{display:flex;flex-direction:column;gap:6px;min-width:0;padding:8px 12px;border:1px solid var(--line);border-radius:12px}
.pl-sess{display:grid;grid-template-columns:62px minmax(40px,1fr) auto;gap:8px;align-items:center;font-size:12px}
.pl-hours{display:grid;grid-template-columns:repeat(24,1fr);gap:2px}.pl-hours i{height:16px;border-radius:2px}.pl-hours i.now{outline:2px solid var(--tx);outline-offset:-1px}
.pl-hl{display:flex;justify-content:space-between;font:500 10px var(--mono);color:var(--tx3);margin-top:-2px}
.mf-small{margin-top:10px}.mf-small>summary{padding:7px 12px}
.tt-lead-l .fl-promos{margin:10px 0 0}
.pl-news{margin:10px 0 0}.pl-news:empty{display:none}
.pl-ev .lbl{margin:8px 0 2px}
#pair [data-lv-pstrip]{position:sticky;top:calc(var(--top-h, 0px) + 6px);z-index:6;height:0;opacity:0;pointer-events:none;transition:opacity .15s}
#pair [data-lv-pstrip].on{opacity:1;pointer-events:auto}
#pair [data-lv-pstrip] .ct-strip{position:static;margin:0}
.pl-pick{display:flex;flex-wrap:wrap;gap:0 14px;align-items:flex-start;margin-bottom:10px}.pl-pick .tt-pick{margin:0;flex:1 1 520px}.pl-pick .fav-tools{margin:7px 0 0}.pl-pick .fav-tools[open]{flex-basis:100%}
/* owner 2026-12-30: on a phone the strip covered about a fifth of the screen over the chart */
@media (max-width:700px){#pair [data-lv-pstrip]{display:none}}
@media (prefers-reduced-motion:reduce){#pair [data-lv-pstrip]{transition:none}}`;
if (typeof document !== 'undefined' && !document.getElementById('pairLeadCss')) { const st = document.createElement('style'); st.id = 'pairLeadCss'; st.textContent = CSS; document.head?.appendChild(st); }
