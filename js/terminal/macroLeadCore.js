// js/terminal/macroLeadCore.js: THE FIRST LINES OF THE THREE MACRO SECTIONS (site map 2.14, 2.15, 2.16; step 6 of the build order, 2026-12-30).
// Owner, 30 Dec 2026: "in the morning I can come along, I can capture the key pieces of information to actually make trade decisions"; "All with the focus of the main
// direction in mind. We just need this to be amazing, not just a mismatch of thoughts." Each Macro section now opens on a sentence that answers its one question, and ends
// on the hand-off the map names:
//   Economy            which way is each economy heading, and what did the last prints say?   -> a country opens Currencies on that currency; what is due opens the Calendar
//   Credit & liquidity is credit or dollar funding stressed, and is it getting better or worse? -> the dollar on Currencies; the rate evidence on Rates
//   Markets & FX       what kind of market is it, and is today likely to be bigger than normal? -> Today (the same size of day); a market row opens Pair
// Pure: no DOM, no fetch. Nothing here is a new measure. Every figure is read from the payload its home panel draws (site map section 3):
//   the last prints      the Currency x indicator grid's own cells (/api/macro-engines-board: strength is the sign of the surprise, in economic-strength terms)
//   the credit word      js/creditWords.js through the headline word (Macro > Credit & liquidity is its one home)
//   the US growth word   the headline word on Macro > Economy (the quadrant's name is a textbook label, a named part of it)
//   the size of a day    the QLIKE lines' median day, as the core's range used already divides by it (the live layer's range rows carry it)
//   VIX                  the fear complex's own gauge, last finished close, dated
// A description is labelled a description. How far, never which way.

import { scoredPrint } from './macroEnginesCore.js';   // a release is scored once, at its first estimate
import { econPoints, econSay, econMapHtml } from './economyMap.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-30" or a ms time -> "30 Dec" (the terminal's one date style). */
export const dm = d => { const s = fin(d) ? new Date(d).toISOString() : String(d ?? ''), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };
const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const ECON = { USD: 'the United States', EUR: 'the euro area', GBP: 'the United Kingdom', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Switzerland' };
export const economyName = c => ECON[c] ?? c;
export const LABEL = 'A description of figures already on this page. Not a tested signal: it says how far, never which way.';

// ── ECONOMY ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const FAM_WORD = { labour: 'jobs', cpi: 'inflation', ppi: 'producer prices', gdp: 'growth', pmi: 'the business survey', retail: 'retail sales', trade: 'trade', confidence: 'confidence' };
/** One economy's last prints, counted from the grid's own cells: a cell counts when it holds a print against a consensus that is not old or stopped. Each release counts once, at its
 *  first estimate (macroEnginesCore.js scoredPrint): a final version is forecast from the first, so it nearly always reads "in line" and hides the miss. */
export function printsOf(cells = {}) {
  const live = Object.entries(cells).map(([k, c]) => [k, c ? scoredPrint(c) : c]).filter(([, c]) => c && !c.stale && !c.stopped && c.basis === 'consensus' && fin(c.strength) && fin(c.ms));
  const beat = live.filter(([, c]) => c.strength > 0), miss = live.filter(([, c]) => c.strength < 0);
  const last = [...live].sort((a, b) => b[1].ms - a[1].ms)[0] ?? null;
  return { n: live.length, beat: beat.length, miss: miss.length, inline: live.length - beat.length - miss.length,
    beatWords: beat.map(([k]) => FAM_WORD[k] ?? k), missWords: miss.map(([k]) => FAM_WORD[k] ?? k),
    last: last ? { family: last[0], event: last[1].event ?? FAM_WORD[last[0]] ?? last[0], actual: last[1].actual ?? null, ms: last[1].ms, verdict: last[1].strength > 0 ? 'stronger than expected' : last[1].strength < 0 ? 'weaker than expected' : 'as expected' } : null };
}
/** Where a series is heading: its newest print against the print `back` releases earlier (the grid cell's own print list, newest first). null when it holds too few. */
export function driftOf(cell, back = 3) {
  const p = (cell?.prints ?? []).filter(x => fin(x?.value)); if (cell?.stopped || p.length <= back) return null;
  const d = p[0].value - p[back].value;
  return { now: p[0].value, then: p[back].value, last: p[1].value, d, word: Math.abs(d) < 0.25 ? 'flat' : d > 0 ? 'rising' : 'falling', since: dm(p[back].ms) };
}
/**
 * The Economy lead. mb = /api/macro-engines-board; rows = the eight-economies table's own rows (js/terminal/ccyMacroStrip.js countryRows); events = the core calendar's rows
 * ({ ms, country, event, impact, tier }); now = ms.
 * -> { rows: [{ ccy, economy, beat, miss, n, word, tone, last, infl }], say: [sentences], due, label }
 */
export function economyLead({ mb = null, rows = [], events = [], now = Date.now(), nowcast = null } = {}) {
  const ccys = (mb?.ccys?.length ? mb.ccys : rows.map(r => r.ccy)).filter(c => ECON[c]);
  const out = ccys.map(c => {
    const p = printsOf(mb?.cells?.[c] ?? {}), net = p.beat - p.miss, r = rows.find(x => x.ccy === c) ?? null;
    return { ccy: c, economy: economyName(c), ...p, net,
      word: !p.n ? 'no scored print' : net >= 2 ? 'above forecast' : net <= -2 ? 'below forecast' : 'mixed', tone: !p.n ? '' : net >= 2 ? 'up' : net <= -2 ? 'dn' : '',
      infl: fin(r?.cpi?.v) ? r.cpi.v : null, drift: driftOf(mb?.cells?.[c]?.cpi) };
  });
  const scored = out.filter(r => r.n), up = scored.filter(r => r.net >= 2).sort((a, b) => b.net - a.net), dn = scored.filter(r => r.net <= -2).sort((a, b) => a.net - b.net);
  const say = [], beats = [];
  // growth first: the tab's own question is which way each economy is heading (31 Dec 2026: the answer sat near the foot of the page)
  const g = nowcast?.gdpnow?.value, last = [mb?.cells?.USD?.gdp, ...(mb?.cells?.USD?.gdp?.also ?? [])].find(x => x && /gdp q\/q/i.test(x.event ?? '') && !x.stopped), l = parseFloat(last?.actual);
  if (fin(+g) && g != null && fin(l)) say.push(`The US is ${g <= l - 0.5 ? 'slowing' : g >= l + 0.5 ? 'speeding up' : 'growing at about the same pace'}: growth this quarter is running near ${(+g).toFixed(1)}% a year (the Atlanta Fed's estimate), against ${l.toFixed(1)}% in the last one published.`);
  const G = rows.filter(r => ECON[r.ccy] && fin(r.gdp?.v)), shrank = G.filter(r => r.gdp.v < 0).map(r => economyName(r.ccy)), slow = G.filter(r => r.ccy !== 'USD' && r.gdp.v > 0).sort((a, b) => b.gdp.v - a.gdp.v)[0];
  if (G.length > 2) say.push(`${shrank.length ? `${list(shrank).replace(/^the/, 'The')} shrank in ${shrank.length > 1 ? 'their' : 'its'} last published quarter` : 'No economy shrank in its last published quarter'}${slow ? `; outside the US, ${economyName(slow.ccy)} grew fastest (${slow.gdp.v.toFixed(1)}% in the quarter)` : ''}.`);
  if (scored.length) {
    const side = (xs, w) => (xs.length ? `${w === 'stronger' ? 'clearly more beats than misses' : 'clearly more misses than beats'} in ${list(xs.map(r => r.economy))}` : '');
    const a = side(up, 'stronger'), b = side(dn, 'weaker'), rest = scored.length - up.length - dn.length;
    beats.push(a || b ? `Newest figures against forecasts: ${[a, b].filter(Boolean).join('; ')}${rest ? `; close to even in the other ${rest}` : ''}.`
      : `The newest figures are mixed against forecasts in all ${scored.length} economies: none has clearly more beats than misses, or the reverse.`);
  }
  const inf = out.filter(r => fin(r.infl)).sort((a, b) => b.infl - a.infl);
  if (inf.length > 1) {
    const rising = out.filter(r => r.drift?.word === 'rising').map(r => r.economy), falling = out.filter(r => r.drift?.word === 'falling').map(r => r.economy);
    say.push(`Inflation is highest in ${inf[0].economy} (${inf[0].infl.toFixed(1)}%) and lowest in ${inf.at(-1).economy} (${inf.at(-1).infl.toFixed(1)}%)${rising.length || falling.length ? `; against three releases ago it is ${[rising.length ? `higher in ${rising.length > 4 ? `${rising.length} of ${out.filter(r => r.drift).length} economies` : list(rising)}` : '', falling.length ? `lower in ${falling.length > 4 ? `${falling.length} of ${out.filter(r => r.drift).length}` : list(falling)}` : ''].filter(Boolean).join(' and ')}` : ''}.`);
  }
  say.push(...beats);
  const high = e => (e.tier ?? (/high/i.test(e.impact ?? '') ? 1 : 3)) === 1, next = (events ?? []).filter(e => fin(e.ms) && e.ms > now && e.kind !== 'holiday' && high(e)).sort((a, b) => a.ms - b.ms)[0] ?? null;
  return { rows: out, say, map: econPoints({ rows, drift: Object.fromEntries(out.map(r => [r.ccy, r.drift])), nowcast }), due: next ? { country: next.country ?? '', event: next.event ?? '', ms: next.ms, expected: next.certainty === 'expected' } : null, label: LABEL };
}

// ── CREDIT & LIQUIDITY ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The Credit lead. hw = js/terminal/plumbingView.js headlineWords() (the one home of the credit and liquidity words); fr = /api/funding-read.
 * -> { say: [sentences], stressed: bool|null, label }. "Stressed" is the board's own flag count and the credit word's own tone: nothing is judged here.
 */
export function creditLead({ hw = null, fr = null } = {}) {
  const say = [], c = hw?.credit, l = hw?.liquidity;
  // the word, then the one figure behind it (the text before the first colon of the headline word's own line); the full line is in the headline card under this one
  const fig = w => String(w ?? '').split(/: /)[0].replace(/\.$/, '');
  if (c?.word) say.push(`Credit is ${c.word}${c.path ? `: ${c.path}` : c.why ? `: ${fig(c.why)}` : ''}.`);
  if (l?.word) { const m = /^overnight cash: (.+)$/.exec(l.word); say.push(`${m ? `Overnight dollar borrowing is ${m[1]}` : `Dollar funding: ${l.word}`}${l.why ? ` (${String(l.why).replace(/\.$/, '').replace(/^Overnight/, 'overnight')})` : ''}.`); }
  if (fr?.ok) { const n = (fr.flags ?? []).length, t = (fr.items ?? []).length, names = (fr.items ?? []).filter(i => (fr.flags ?? []).includes(i.id)).map(i => i.label);
    say.push(n ? `${n} of ${t} plumbing rows ${n === 1 ? 'is' : 'are'} at a level the table flags as stressed${names.length ? ` (${list(names)})` : ''}.` : `None of the ${t} plumbing rows is at a level the table flags as stressed.`); }
  return { say, stressed: fr?.ok ? (fr.flags ?? []).length > 0 : null, label: LABEL };
}

// ── MARKETS & FX ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// the measured size of each range condition, as its Evidence Book entry gives it (the same words as the Registered range edges card)
export const EDGE_SAY = { 'forecast-miss-month-end-fx': 'it is one of the last two or first two sessions of a month, and FX ranges ran about 7% beyond the forecast on those', 'forecast-miss-shock-fx': 'equity and volatility stress is stacked, and FX ranges ran 6% to 15% beyond the forecast on those days',
  'forecast-miss-shock-idx': 'the S&P fell or the VIX rose over five sessions, and index ranges ran about 6% beyond the forecast on those days', 'vix-inversion': 'the VIX curve is inverted, and the week after it first inverts ran wider' };
/**
 * The Markets & FX lead. rb = /api/regime-board; vb = /api/vol-board; hw = headlineWords(); range = the live layer's range rows (state.range.rows).
 * -> { say: [sentences], on: [edge ids], label }
 */
export function marketsLead({ rb = null, vb = null, hw = null, range = [] } = {}) {
  const say = [];
  if (rb?.ok !== false && rb?.risk) {
    const r = rb.risk, vix = (vb?.gauges ?? []).find(g => g.id === 'VIX');
    say.push(`${r.active ? `${r.active} of ${r.available} daily stress alarms ${r.active === 1 ? 'is' : 'are'} on` : `No daily stress alarm is on (0 of ${r.available})`}${vix && fin(+vix.last) ? `; the VIX closed at ${(+vix.last).toFixed(1)} on ${dm(vix.asOf)}` : ''}${rb.corr?.state ? `; markets are moving together ${rb.corr.state === 'NORMAL' ? 'about as much as usual' : rb.corr.state === 'HIGH' ? 'more than usual, so several positions can be one bet' : 'less than usual'}` : ''}.`);
  }
  const back = [hw?.growth?.word ? `US growth ${hw.growth.word}` : '', hw?.credit?.word ? `credit ${hw.credit.word}` : ''].filter(Boolean);
  if (back.length) say.push(`Backdrop: ${back.join(', ')} (the headline words on Economy and on Credit & liquidity).`);
  const edges = (rb?.edges ?? []).filter(e => e.active === true && e.grade !== 'FRAGILE'), on = edges.map(e => e.id);
  if (rb?.edges?.length) say.push(edges.length ? `Signs of a bigger day than normal: ${edges.length === 1 ? 'one tested condition is' : `${edges.length} tested conditions are`} on: ${edges.map(e => EDGE_SAY[e.id] ?? String(e.label ?? '').toLowerCase()).join('; ')}.`
    : 'Signs of a bigger day than normal: none of the tested conditions that widen the day is on.');
  const rr = (range ?? []).filter(r => fin(r.used)), over = rr.filter(r => r.used >= 1);
  if (rr.length) say.push(over.length ? `${over.length} of ${rr.length} markets ${over.length === 1 ? 'has' : 'have'} already used a full median day.` : `No market has used a full median day yet (${rr.length} read).`);
  return { say, on, label: LABEL };
}

/** The size of a day, one row per market (site map section 4, item 8): the QLIKE lines' median day and 75% line, today's range against the median, and what is left.
 *  range = the live layer's range rows ({ name, used, hl, forecast, basis }); board = the QLIKE board ({ session, levels: { EURUSD: { hl_p50, hl_p75 } } });
 *  live = the live layer's markets ({ EURUSD: { open, hi, lo } }); names = which markets, in order. A market the QLIKE lines do not cover is named, not filled. */
export const SIZE_MARKETS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'XAUUSD', 'NAS100', 'SPX500'];
const NICE = { XAUUSD: 'Gold', GOLD: 'Gold', NAS100: 'Nasdaq 100', NQ: 'Nasdaq 100', SPX500: 'S&P 500', US30: 'Dow', DE30: 'DAX', UK100: 'FTSE 100' };
export const marketName = n => NICE[n] ?? (/^[A-Z]{6}$/.test(n) ? `${n.slice(0, 3)}/${n.slice(3)}` : n);
const isFx = n => /^[A-Z]{6}$/.test(n) && !/^X(AU|AG)/.test(n);
export function sizeRows({ range = [], board = null, live = {}, names = SIZE_MARKETS } = {}) {
  const alias = n => [n, { XAUUSD: 'GOLD', NAS100: 'NQ' }[n], { GOLD: 'XAUUSD', NQ: 'NAS100' }[n]].filter(Boolean);
  const pick = (o, n) => { for (const k of alias(n)) if (o?.[k]) return o[k]; return null; };
  return names.map(n => {
    const r = (range ?? []).find(x => alias(n).includes(x.name)) ?? null, q = pick(board?.levels, n), m = pick(live, n);
    const covered = !!q && fin(q.hl_p50), med = covered ? q.hl_p50 : null, p75 = covered && fin(q.hl_p75) ? q.hl_p75 : null;
    const used = covered && fin(r?.used) && r.basis === 'qlike' ? r.used : covered && fin(m?.rangeUsed) ? m.rangeUsed /* the core's own figure, on the lines of the day the prices are from: on a shut day the sum below set Thursday's range against Friday's lines (136% for 106%, 1 Jan 2027) */ : covered && fin(m?.hi) && fin(m?.lo) && fin(m?.open) && m.open > 0 ? (m.hi - m.lo) / m.open * 100 / med : null;
    const pip = isFx(n) ? (/JPY$/.test(n) ? 0.01 : 0.0001) : null;
    const leftPct = fin(used) && fin(med) ? Math.max(0, (1 - used) * med) : null;
    const leftPips = pip && fin(leftPct) && fin(m?.open) ? leftPct / 100 * m.open / pip : null, medPips = pip && fin(med) && fin(m?.open) ? med / 100 * m.open / pip : null;
    return { name: n, label: marketName(n), covered, med, p75, used, leftPct, leftPips, medPips, state: r?.state ?? null };
  });
}

// ── HTML (theme tokens only; classes are scoped .mxl-, js/terminal/macro-lead.css) ──────────────────────────────────────────────────────
/** The hand-off row every lead ends on. xs: [{ go, label, title }]. go: 'ccy' | 'ccy:EUR' | 'ccyblock:panel.ccy.dollar' | 't:cal' | 'g:today' | 'pair:EURUSD' | 'm:panel.macro.x'. */
export const handHtml = (xs, word = 'Next') => (xs?.length ? `<div class="mxl-hand" role="navigation" aria-label="Where the next question is answered"><span class="lbl">${esc(word)}</span>${xs.map(x => `<button type="button" class="btn" data-mxl-go="${esc(x.go)}" title="${esc(x.title ?? '')}">${esc(x.label)} ›</button>`).join('')}</div>` : '');
const sayHtml = (q, lead) => `<div class="mxl-q"><span class="lbl">${esc(q)}</span><span class="chip" title="${esc(lead.label)}">a description, not a tested signal</span></div>${lead.say.map((s, i) => `<p class="mxl-say${i ? '' : ' first'}">${esc(s)}</p>`).join('')}`;

export function economyLeadHtml(lead, { flag = {} } = {}) {
  if (!lead?.rows?.length) return '';
  const chip = r => `<button type="button" class="mxl-eco ${r.tone}" data-mxl-go="ccy:${esc(r.ccy)}" title="${esc(`${r.economy}: ${r.n ? `${r.beat} of its ${r.n} latest prints with a forecast came in stronger than expected, ${r.miss} weaker${r.beatWords.length ? `. Stronger: ${r.beatWords.join(', ')}` : ''}${r.missWords.length ? `. Weaker: ${r.missWords.join(', ')}` : ''}` : 'no print with a forecast is held'}${r.last ? `. Newest: ${r.last.event} ${r.last.actual ?? ''}, ${r.last.verdict}, ${dm(r.last.ms)}` : ''}. Press to open ${r.ccy} on Currencies.`)}"><b>${flag[r.ccy] ?? ''} ${esc(r.ccy)}</b><span class="mxl-w">${esc(r.word)}</span><span class="mxl-n">${r.n ? `${r.beat} beat, ${r.miss} missed${r.n - r.beat - r.miss > 0 ? `, ${r.n - r.beat - r.miss} in line` : ''}` : '–'}</span>${r.last ? `<span class="mxl-l">${esc(r.last.event)} ${esc(r.last.actual ?? '')} · ${esc(dm(r.last.ms))}</span>` : ''}</button>`;
  const due = lead.due ? `Next high-impact release: ${lead.due.country} ${lead.due.event}, ${lead.due.expected ? 'about ' : ''}${dm(lead.due.ms)}` : '';
  return `<div class="card mxl-lead" data-mxl="economy">${lead.map ? `${sayHtml('Which way is each economy heading?', { ...lead, say: econSay(lead.map) })}${econMapHtml(lead.map, { flag })}<details class="tdy-n" data-keep="ecm"><summary>The same in words, with the figures against forecasts</summary>${lead.say.map(s => `<p class="mxl-say">${esc(s)}</p>`).join('')}</details>` : sayHtml('Which way is each economy heading?', lead)}
<div class="mxl-ecos">${lead.rows.map(chip).join('')}</div>
<p class="muted mxl-note">Each tile counts that economy's newest figures that had a forecast (a falling jobless rate counts as a beat). It says what came out, not what a currency will do. Press a tile to open that currency on Currencies.</p>
${handHtml([{ go: 'ccy', label: 'Why each currency is strong or weak: Currencies', title: 'Rates, data and positioning for each currency: the Currencies tab' }, { go: 't:cal', label: due ? `${due}: Calendar` : 'What is due: Calendar', title: 'What prints today and this week, and how big it usually is: the Calendar' }, { go: 'g:rates', label: 'What central banks are priced to do: Rates', title: 'The Rates tab' }])}</div><div data-lnk="data"></div>`;
}

export function creditLeadHtml(lead) {
  if (!lead?.say?.length) return '';
  return `<div class="card mxl-lead" data-mxl="credit">${sayHtml('Is credit or dollar funding stressed, and is it getting better or worse?', lead)}
${handHtml([{ go: 'ccyblock:panel.ccy.dollar', label: 'What it means for the dollar: Currencies', title: 'The dollar on the Currencies tab: DXY and the broad index, each dated' }, { go: 'g:rates', label: 'The rate evidence: Rates', title: 'What central banks are priced to do and the yield gaps: the Rates tab' }, { go: 'g:today', label: 'Back to Today', title: 'The currencies and pairs table' }])}</div><div data-lnk="credit"></div>`;
}

const pc = (v, d = 2) => (fin(v) ? `${v.toFixed(d)}%` : '–');
export function sizeTableHtml(rows, { session = '' } = {}) {
  const xs = (rows ?? []).filter(r => r.covered || r.name); if (!xs.length) return '';
  const row = r => (r.covered ? `<tr data-mxl-go="pair:${esc(r.name)}" tabindex="0" title="${esc(`Open ${r.label} on the Pair page`)}"><td><b>${esc(r.label)}</b></td><td class="n mono">${pc(r.med)}${fin(r.medPips) ? `<span class="muted"> · ${Math.round(r.medPips)} pips</span>` : ''}</td><td class="n mono">${pc(r.p75)}</td><td class="n mono">${fin(r.used) ? `<span class="mxl-bar"><i style="width:${Math.min(100, Math.round(r.used * 100))}%"></i></span> ${Math.round(r.used * 100)}%` : '–'}</td><td class="n mono">${fin(r.used) && r.used >= 1 ? '<span class="muted" title="Today\'s range is already wider than the median day">none left</span>' : fin(r.leftPips) ? `${Math.round(r.leftPips)} pips` : fin(r.leftPct) ? pc(r.leftPct) : '–'}</td></tr>`
    : `<tr><td><b>${esc(r.label)}</b></td><td class="muted" colspan="4">the QLIKE lines do not cover this market today</td></tr>`);
  return `<div class="card mxl-size" data-mxl="size"><div class="ch"><span class="lbl">The size of a day, market by market</span><span class="r muted">the QLIKE lines${session ? ` for ${esc(dm(session))}` : ''}, set at 00:00 London and held all day · the one size of day on the site</span></div>
<div class="scroll"><table><thead><tr><th>Market</th><th class="n" title="The middle of the forecast: half of days are expected to have a smaller high-to-low range than this">Median day</th><th class="n" title="Three days in four are expected to stay inside this range">75% line</th><th class="n" title="Today's high minus low since 00:00 London, as a share of the median day (the core's range used)">Used so far</th><th class="n" title="The median day minus today's range so far">Left in the median day</th></tr></thead><tbody>${xs.map(row).join('')}</tbody></table></div>
<p class="muted mxl-note">High to low, as a % of the 00:00 London open. "Used" is the site's one range-used figure. How far, never which way. The 75% line has held less often than 75% of days: its record is the card "Did the range lines hold?" below. Press a row to open that market on Pair.</p></div>`;
}

export function marketsLeadHtml(lead, { linked = null } = {}) {
  if (!lead?.say?.length) return '';
  return `<div class="card mxl-lead" data-mxl="markets">${sayHtml('What kind of market is it, and is today likely to be bigger than normal?', lead)}
${handHtml([{ go: 'g:today', label: 'The same size of day on Today', title: 'Today reads the same QLIKE lines and the same range used' }, ...(linked ? [{ go: `pair:${linked}`, label: `${marketName(linked)}: Pair`, title: `Open ${marketName(linked)}, the linked market, on the Pair page` }] : [{ go: 'pair', label: 'One market: Pair', title: 'The Pair page' }]), { go: 't:cal', label: 'What is due: Calendar', title: 'The Calendar' }])}</div>`;
}
