// js/terminal/goldView.js: the Gold board (gold's own Pair page since 2 Jan 2027; before that, Insight), from js/terminal/goldCore.js. Four glowing lines (gold, the 10-year real yield, the dollar index, gold implied vol), the
// implied-against-realised vol line, how much of gold's recent move the dollar and real yields usually account for, speculative positioning (CFTC) and the ETF holdings.
// Each card says how old its data is and how far to trust it; a feed that is empty or failed says so in words. Descriptive: not a forecast and not a trade.
// Presentation only; theme tokens only (insight.css); motion off under prefers-reduced-motion.
import { goldBoard } from './goldCore.js';
import { glowLine, esc } from './boardViz.js';

const nth = p => { const n = Math.round(p * 100); return `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')}`; };
const sgn = (v, d = 1, u = '%') => (v == null || !Number.isFinite(v) ? 'n/a' : `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(d)}${u}`);
const usd = v => (v >= 1e9 ? `$${(v / 1e9).toFixed(1)}bn` : v >= 1e6 ? `$${(v / 1e6).toFixed(0)}m` : `$${Math.round(v)}`);

/** THE ANSWER (panel review, 2 Jan 2027): is gold doing better or worse than the dollar and real yields say it should? Judged against the fit's own normal miss, so a small gap is called one. */
export function goldSay(b) {
  const f = b?.fit; if (!f) return null; const a = f.actualPct, e = f.fittedPct, u = f.unexplainedPct, did = `${a >= 0 ? 'rose' : 'fell'} ${Math.abs(a).toFixed(1)}%`, n = f.n < f.window ? `the ${f.n} of the last ${f.window} trading days where all three have a close` : `the last ${f.window} trading days`;
  const inside = !f.errPct || Math.abs(u) <= f.errPct, big = f.errPct && Math.abs(u) > 2 * f.errPct;
  const head = inside ? 'Gold is doing about what the dollar and real yields say it should.' : u > 0 ? `Gold is holding up ${big ? 'much ' : ''}better than the dollar and real yields say it should.` : `Gold is ${big ? 'much ' : ''}weaker than the dollar and real yields say it should be.`;
  return { head, inside, a, e, u, err: f.errPct ?? null, text: `Over ${n} it ${did}. Their moves would usually go with about ${sgn(e)}. ${inside ? `The gap of ${sgn(u)} is a normal miss${f.errPct ? ` (this yardstick is usually out by up to ${f.errPct.toFixed(1)}%)` : ''}.` : `The gap of ${sgn(u)} is ${(Math.abs(u) / f.errPct).toFixed(1)} times the usual miss: something else has been ${u > 0 ? 'supporting' : 'weighing on'} gold.`}` };
}
function leadHtml(b) {
  const s = goldSay(b); if (!s) return ''; const top = Math.max(1, Math.abs(s.a), Math.abs(s.e) + (s.err ?? 0)) * 1.08, x = v => 50 + v / top * 50, bar = (v, c) => `<i class="${c}" style="left:${Math.min(50, x(v)).toFixed(1)}%;width:${Math.max(0.6, Math.abs(v) / top * 50).toFixed(1)}%"></i>`;
  const row = (l, v, c, band = '') => `<div class="in-gvr"><span>${l}</span><div class="in-gvb"><u></u>${band}${bar(v, c)}</div><b>${sgn(v)}</b></div>`;
  return `<p class="in-gsay"><b>${esc(s.head)}</b> ${esc(s.text)}</p><div class="in-gvs" role="img" aria-label="${esc(`What gold did ${sgn(s.a)}; what the dollar and real yields usually give ${sgn(s.e)}`)}">${row('What gold did', s.a, 'g')}${row('What those two usually give', s.e, 'e', s.err ? `<em style="left:${x(s.e - s.err).toFixed(1)}%;width:${(s.err / top * 100).toFixed(1)}%"></em>` : '')}</div><p class="in-cap">${s.err ? 'Shaded: the normal miss of this yardstick. ' : ''}A real yield is what a bond pays after expected inflation. Gold pays nothing, so higher real yields and a dearer dollar usually weigh on it.</p>`;
}
function cardHtml(c) {
  const mv = [1, 5, 20].map(k => c.moves[k] ? `<span class="in-chip ${c.moves[k].chg > 0 ? 'u' : c.moves[k].chg < 0 ? 'd' : ''}" title="${k} session move, bigger than ${Math.round(c.moves[k].pct * 100)}% of its own such moves">${k}s ${esc(c.moves[k].text)}</span>` : '').join('');
  const lv = c.level ? `<p class="in-cap">${nth(c.level.pct)} percentile of its own ${Number(c.years ?? c.n / 252).toFixed(1)} years: that is where the level sits, 100 = the highest${c.stale ? ` (last value ${esc(c.stale)})` : ''}</p>` : (c.stale ? `<p class="in-cap">last value ${esc(c.stale)}</p>` : '');
  return `<div class="in-gcard"><div class="in-gh"><span class="in-gl">${esc(c.label)}</span><b class="in-gv" title="daily close${c.lastDate ? ` of ${esc(c.lastDate)}` : ''}, not a live price">${esc(c.last)}</b></div>${c.to && !c.stale ? `<p class="in-cap">last close ${esc(c.to)}: its moves end there</p>` : ''}<div class="in-chips">${mv}</div>${glowLine(c.spark, { w: 300, h: 76, tone: c.tone, label: `${c.label}, last ${CHART_LABEL} sessions` })}<p class="in-cap">The last ${CHART_LABEL} sessions, to the close${c.lastDate ? ` of ${esc(c.lastDate)}` : ''}.</p>${lv}</div>`;
}
const CHART_LABEL = 120;

function volHtml(b) {
  if (!b.vol) return '';
  const r = b.vol.ratio, w = r < 0.98 ? 'below' : r <= 1.02 ? 'about level with' : 'above', p = b.vol.pct;
  // the one judgement is against the usual ratio: "well above ... higher than on 43% of past days" pulled two ways in one paragraph (site review 2026-12-29)
  const say = p == null ? '' : p < 0.2 ? 'Gold options are cheap for them against what gold has been doing. ' : p < 0.35 ? 'Gold options are a little cheaper than usual against what gold has been doing. ' : p <= 0.65 ? 'Gold options are priced about as usual against what gold has been doing. ' : p <= 0.8 ? 'Gold options are a little dearer than usual against what gold has been doing. ' : 'Gold options are dear for them against what gold has been doing. ';
  return `<p class="in-chance quiet">${say}Gold implied vol (the GVZ index${b.vol.impliedAt ? `, close of ${esc(b.vol.impliedAt)}` : ''}) is <b>${b.vol.implied.toFixed(b.vol.implied < 100 ? 2 : 1)}</b>, ${w} the <b>${b.vol.realised.toFixed(1)}</b> gold has actually realised over the last 20 sessions (${r.toFixed(2)} times). ${b.vol.usual ? `The usual ratio is <b>${b.vol.usual.toFixed(2)}</b>, because options normally cost more than what then happens; today's ratio is higher than on ${Math.round(b.vol.pct * 100)}% of past days.` : ''}</p>`;
}
function fitHtml(b) {
  const f = b.fit; if (!f) return '<div class="in-gcard wide"><div class="in-gh"><span class="in-gl">Dollar and real yields against gold</span></div><p class="in-cap">Not enough overlapping history to fit.</p></div>';
  const q = f.fit, tOk = q.t.map(Math.abs).every(t => t >= 2);
  return `<div class="in-gcard half"><div class="in-gh"><span class="in-gl">How much the dollar and real yields explain</span><b class="in-gv">${Math.round(q.r2 * 100)}%</b></div>
<p>Over the last ${f.window} sessions gold moved <b>${sgn(f.wholePct ?? f.actualPct)}</b>${f.n < f.window ? `; on the <b>${f.n}</b> of them where the dollar and the real yield also printed it moved <b>${sgn(f.actualPct)}</b>, and that is the part the fit can judge` : ''}. At the dollar's and the real yield's moves over ${f.n < f.window ? 'those sessions' : 'that stretch'}, and gold's usual sensitivity to them, about <b>${sgn(f.fittedPct)}</b> would normally have come with it. The other <b>${sgn(f.unexplainedPct)}</b> is not accounted for by those two${f.errPct ? `, and ${Math.abs(f.unexplainedPct) <= f.errPct ? `that is inside the fit's normal error: over ${f.n} sessions it usually misses by up to ${f.errPct.toFixed(1)}% either way, so there is nothing here to explain` : Math.abs(f.unexplainedPct) <= 2 * f.errPct ? `that is ${(Math.abs(f.unexplainedPct) / f.errPct).toFixed(1)} times the fit's normal miss of ${f.errPct.toFixed(1)}% over ${f.n} sessions: large, but it happens` : `that is more than twice the fit's normal miss of ${f.errPct.toFixed(1)}% over ${f.n} sessions, so something else has been moving gold`}` : ''}.</p>
<p class="in-cap">Usual sensitivity (fitted on the ${q.n} sessions before that stretch, the dollar and the real yield together; the gold tile on Correlations &gt; Factors takes one factor at a time over the window pressed there, so its dollar figure differs): a 1% move in the dollar goes with ${sgn(f.perDollarPct, 1)} on gold; a 10bp move in the real yield with ${sgn(f.perTenBp, 2)}. ${tOk ? 'Both are well above noise (t above 2).' : 'At least one is not clearly above noise.'} The two together explain ${Math.round(q.r2 * 100)}% of gold's day-to-day variation, so this is a rough guide. A fit to the past: it describes, it does not forecast.</p></div>`;
}
function positioningHtml(b) {
  const p = b.positioning; if (!p) return '<div class="in-gcard"><div class="in-gh"><span class="in-gl">Positioning (CFTC)</span></div><p class="in-cap">Not available.</p></div>';
  // Since 14 December 2026 the CFTC reports twice a week: Monday's positions on the Wednesday, Wednesday's on the Friday
  const kind = p.dow === 1 ? 'positions on the Monday, published that Wednesday' : p.dow === 3 ? 'positions on the Wednesday, published that Friday' : p.dow === 2 ? 'positions on the Tuesday, the old weekly report' : null;
  return `<div class="in-gcard half"><div class="in-gh"><span class="in-gl">Speculative positioning (CFTC)</span><b class="in-gv">${esc(p.label)}</b></div>
<div class="in-rail" role="img" aria-label="Positioning at the ${nth(p.pct / 100)} percentile of its own history"><i class="in-rm" style="left:${Math.max(0, Math.min(100, p.pct))}%"></i><u style="left:10%"></u><u style="left:50%"></u><u style="left:90%"></u></div>
<p class="in-cap">${nth(p.pct / 100)} percentile of its own history (0 = the least net long it has been, 100 = the most). ${esc(p.line)}</p>
<p class="in-cap">Report of ${esc(p.reportDate)}${kind ? ` (${kind}; the CFTC now reports twice a week)` : ''}${p.ageDays != null ? `, ${p.ageDays} days ago${p.stale ? '. That is a week behind the latest the CFTC would have published, so it may be out of date' : ''}` : ''}. Context only: the desk's study found no measured effect on direction for this state.</p></div>`;
}
const day = d => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : String(d); };
const t1 = v => (Number.isFinite(v) ? v.toLocaleString('en-GB', { maximumFractionDigits: 1 }) : 'n/a');
const dt = (v, d) => (v == null ? 'n/a' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`);
function tonnesHtml(t) {
  if (!t) return '';
  const g = t.deltas?.gld ?? {}, W = t.windows ?? {}, w = t.total ? ` · both ${t1(t.total.total)} t` : '', wk = f => [1, 5, 20].map(k => `<td>${dt(W[k]?.[f] ?? (f === 'gld' ? g[k] : null), 1)}</td>`).join('');
  const hd = k => `<th>${k} trading day${k === 1 ? '' : 's'}${W[k]?.from ? `<br><span class="muted">from ${esc(day(W[k].from))}</span>` : ''}</th>`, yr = (t.series ?? []).filter(p => Number.isFinite(p.gld));
  return `<div class="in-scrollx"><table class="in-tbl in-mini in-gton"><thead><tr><th>Tonnes of gold held</th><th>Now</th>${[1, 5, 20].map(hd).join('')}</tr></thead><tbody><tr><th scope="row">GLD${t.gld ? ` (${esc(day(t.gld.date))})` : ''}</th><td>${t.gld ? t1(t.gld.tonnes) : 'n/a'}</td>${wk('gld')}</tr>${t.iau ? `<tr><th scope="row">IAU (${esc(day(t.iau.date))})</th><td>${t1(t.iau.tonnes)}</td>${Object.values(W).some(x => x.iau != null) ? wk('iau') : '<td colspan="3">read daily from the iShares page, history building</td>'}</tr>` : ''}${Object.values(W).some(x => x.total != null) ? `<tr><th scope="row">Both</th><td>${t.total ? t1(t.total.total) : 'n/a'}</td>${wk('total')}</tr>` : ''}</tbody></table></div>
${yr.length > 60 ? `<p class="in-cap">GLD, tonnes held, ${esc(yr[0].date)} to ${esc(yr.at(-1).date)}</p>${glowLine(yr.map(p => p.gld), { w: 900, h: 110, tone: 'var(--gold)', label: 'GLD tonnes held over the last year', from: yr[0].date, to: yr.at(-1).date, unit: 't' })}` : ''}
<p class="in-cap">Tonnes in the trusts${w}. A flow is the change in tonnes: the dollar value also moves with the gold price. GLD's history is SPDR's own daily archive, with no days missing; IAU's is read daily from the iShares page.</p>`;
}
function etfHtml(b) {
  const e = b.etf, tn = tonnesHtml(e.tonnes);
  if (e.state !== 'ok') return `<div class="in-gcard wide"><div class="in-gh"><span class="in-gl">Gold ETF holdings (GLD + IAU)</span><b class="in-gv">${e.state === 'one' ? usd(e.last) : 'none yet'}</b></div>${tn}<p class="in-cap">${esc(e.note)}</p></div>`;
  const bad = Object.values(e.deltas).filter(d => d.squares === false);
  const rows = Object.entries(e.deltas).map(([k, d]) => `<tr><th scope="row">${esc(d.from)} to ${esc(e.asOf)} <span class="muted">(${k} trading day${k === '1' ? '' : 's'})</span></th><td>${sgn(d.raw, 2)}${d.squares === false ? ' <b title="Does not square with the tonnes held and the gold price">⚠</b>' : ''}</td><td>${d.tonnesPct == null ? 'n/a' : sgn(d.tonnesPct, 2)}</td></tr>`).join('');
  const badNote = bad.length ? ` <b>⚠ ${bad.map(d => `The change from ${esc(d.from)} (${sgn(d.raw, 2)}) does not square with the tonnes held and gold's price over the same dates (about ${sgn(d.expect, 2)})`).join('; ')}: one fund's dollar figure is probably from another day, so it is not read as a flow.</b>` : '';
  const gap = (e.gaps ?? []).at(-1), gapNote = gap ? ` <b>No dollar figure was recorded between ${esc(gap.after)} and ${esc(gap.until)} (${gap.missing} weekdays)${gap.after === '2026-12-14' ? ': iShares changed how it writes the figure, and those days were not recorded' : ''}.${e.missing?.length ? ` So the ${e.missing.join('- and ')}-day dollar changes are left out until the record reaches back that far; the tonnes above have no gap.` : ''}</b>` : '';
  return `<div class="in-gcard wide"><div class="in-gh"><span class="in-gl">Gold held by the two big funds (GLD and IAU)</span><b class="in-gv">${e.tonnes?.total ? `${t1(e.tonnes.total.total)}\u00a0t` : e.tonnes?.gld ? `${t1(e.tonnes.gld.tonnes)}\u00a0t` : ''}</b></div>
${tn}<details class="tdy-n"><summary>The same in dollars, which also moves with the gold price</summary><div class="in-scrollx"><table class="in-tbl in-mini"><thead><tr><th>Change</th><th>Total assets, in dollars</th><th>Tonnes held (the flow)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="in-cap">${e.days} days held (since ${esc(e.from)}), each on the funds' own as-of date (to ${esc(e.asOf)}).${gapNote}${badNote} The dollar total moves with the gold price as well as with new money, so the tonnes column is the one that says whether money came in or went out; the difference between the two is the price the trusts value their gold at (the London price, which does not move on a London holiday).</p></details></div>`;
}

/** The whole board as HTML. Pure. */
export function goldHtml(b) {
  if (!b.haveBundle || !b.cards.length) return '<div class="in-empty">The daily market bundle has no gold series, so the board cannot be drawn.</div>';
  const cards = b.cards, tail = `${volHtml(b)}<div class="in-ggrid">${cards.map(cardHtml).join('')}${fitHtml(b)}${positioningHtml(b)}</div>`;
  return `${leadHtml(b)}<div class="in-ggrid">${etfHtml(b)}</div>
<details class="tdy-n" data-keep="gold-more"><summary>The figures behind it: gold, the real yield, the dollar and gold's own volatility, each against its past; the fit; positioning</summary>${tail}</details>
<p class="in-asof">As at the close of <b>${esc(b.asOf)}</b> (a card whose own last close is earlier says so). Prices are completed daily closes. Positioning is the latest CFTC report we hold; ETF holdings are as recorded daily.</p>
<p class="in-foot muted">Everything here describes what has happened to gold and the things it is read against. None of it is a forecast or a trade: the dollar and real-yield link is a fit to the past, the positioning study found no measured effect on direction, and the ETF history is short.</p>`;
}

export function mountGold(host, ctx) {
  let alive = true;
  host.innerHTML = '<div class="in-empty">Reading gold, real yields, the dollar, positioning and the ETF holdings…</div>';
  Promise.allSettled([ctx.getBundle(), ctx.fetchJson('/api/cot-state'), ctx.fetchJson('/api/gold-etf-flow')]).then(([b, c, e]) => {
    if (!alive) return;
    const bundle = b.status === 'fulfilled' ? b.value : null;
    if (!bundle?.ok) { host.innerHTML = `<div class="in-empty">${esc(bundle?.error || 'The daily market bundle is not available.')}</div>`; return; }
    host.innerHTML = goldHtml(goldBoard(bundle, c.status === 'fulfilled' ? c.value : null, e.status === 'fulfilled' ? e.value : { ok: false, error: 'the gold ETF feed did not answer' }, { now: Date.now() }));
  });
  return { destroy() { alive = false; } };
}
