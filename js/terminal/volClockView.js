/**
 * Desk Terminal, Assets tab: "Implied vol against the forecast" (HTML). Numbers from js/volClockCore.js (/api/vol-clock). Tokens only.
 *
 * A vol-clock dial per market: the arc is how much of the forecast day's median range the session has used (the p50, p75 and p90 lines are the
 * marks on it), the ring around it is the London day with the hours gone lit, the centre is the options-implied sigma over the forecast sigma.
 * Below, every market the vol intelligence covers, ranked and sortable, and the Daily Read's forward record with its interval.
 *
 * SIZE, NEVER DIRECTION. Implied vol has forecast the coming range better than realised-vol models (iv-forecast, VALIDATED) and indices have run wider
 * after implied sat far above realised (iv-over-rv-wider, VALIDATED); neither says which way. The Daily Read's tags are worded as "lines likely too
 * tight / about right / too wide", never as a trade, and its forward record is small, so it is shown with its interval and the design share.
 */
import { ordinal } from './ordinal.js';
import { esc, fin } from './boardViz.js';
import { chipFor } from './corrEvidence.js';
import { memFold } from './memFold.js';
import { impactOk } from './monitorCore.js';
import { ccysOf } from '../core/marketCcys.js';
import { describeVolClock, TAGS, DIAL_MAX, DESIGN_P75 } from '../volClockCore.js';

const pct = v => (fin(v) ? `${Math.round(v * 100)}%` : '–');
const TAG_CHIP = { continue: 'gold', fair: '', exhaust: 'pur' };
const TAG_VAR = { continue: 'var(--gold)', fair: 'var(--tx2)', exhaust: 'var(--pur2)' };
let uid = 0;

// ── the dial ──
const CX = 80, CY = 86, R = 50, RC = 68, A0 = 135, SWEEP = 270;
const rad = a => (a * Math.PI) / 180;
const pt = (a, r) => [CX + r * Math.cos(rad(a)), CY + r * Math.sin(rad(a))];
const ang = v => A0 + (SWEEP * Math.min(DIAL_MAX, Math.max(0, v))) / DIAL_MAX;
const arc = (a1, a2, r) => { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); return `M${x1.toFixed(1)},${y1.toFixed(1)}A${r},${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)}`; };

/** One market's vol-clock dial (SVG). */
export function dialSvg(t) {
  const id = `vc${++uid}`, c = t.clock ?? { mode: 'none' }, L = t.lines;
  const used = fin(c.used) ? +c.used : null, hot = used != null && L && used >= L.k75;
  const marks = L ? [[1, 'p50'], [L.k75, 'p75'], [L.k90, 'p90']] : [[1, 'p50']];
  const hours = c.mode === 'live' && fin(c.hours) ? Math.min(24, Math.max(0, c.hours)) : c.mode === 'last' ? 24 : 0;
  const ring = Array.from({ length: 24 }, (_, i) => { const [x, y] = pt(-90 + (i + 0.5) * 15, RC), lit = i < hours; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${lit ? 1.7 : 1.2}" class="${lit ? (c.mode === 'last' ? 'vc-hr vc-hr-done' : 'vc-hr vc-hr-on') : 'vc-hr'}"/>`; }).join('');
  const tick = marks.map(([v, l]) => { const a = ang(v), [x1, y1] = pt(a, R - 7), [x2, y2] = pt(a, R + 7), [tx, ty] = pt(a, l === 'p50' ? R - 14 : R + 16); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="vc-tk"/><text x="${tx.toFixed(1)}" y="${(ty + 2.5).toFixed(1)}" text-anchor="middle" class="vc-tl">${l}</text>`; }).join('');
  const expected = c.mode === 'live' && fin(c.hours) && c.hours >= 2 ? Math.sqrt(c.hours / 24) : null;
  const pace = expected != null ? (() => { const a = ang(expected), [x, y] = pt(a, R + 6); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" class="vc-pace"><title>where a typical day's range would be by this hour</title></circle>`; })() : '';
  const fill = used != null && used > 0.005 ? `<path d="${arc(A0, ang(used), R)}" fill="none" stroke="url(#${id}g)" stroke-width="12" stroke-linecap="round" opacity="0.35" filter="url(#${id}f)"/><path class="vc-fill" pathLength="1" d="${arc(A0, ang(used), R)}" fill="none" stroke="url(#${id}g)" stroke-width="6" stroke-linecap="round"/>` : '';
  const aria = `${t.sym}: options price ${t.ratio.toFixed(2)} times the forecast sigma (${TAGS[t.tag]?.short ?? 'no tag'}). ${used != null ? `Range ${c.mode === 'last' ? 'in the last session' : 'so far'}: ${pct(used)} of the forecast median.` : 'No range reading yet.'} Size, not direction.`;
  return `<svg class="vc-dial" viewBox="0 0 160 168" role="img" aria-label="${esc(aria)}">
<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${CX - R}" y1="0" x2="${CX + R}" y2="0"><stop offset="0" stop-color="var(--pur2)"/><stop offset="1" stop-color="${hot ? 'var(--gold)' : 'var(--pur2)'}"/></linearGradient><filter id="${id}f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter></defs>
${ring}<path d="${arc(A0, A0 + SWEEP, R)}" fill="none" class="vc-track" stroke-width="6" stroke-linecap="round"/>${fill}${tick}${pace}
<text x="${CX}" y="${CY + 2}" text-anchor="middle" class="vc-ratio" fill="${TAG_VAR[t.tag] ?? 'var(--tx)'}">${t.ratio.toFixed(2)}×</text>
<text x="${CX}" y="${CY + 16}" text-anchor="middle" class="vc-sub">IV ÷ σ</text>
</svg>`;
}

// A dial's hours are the hourly bars that market has traded since 00:00 London (the live layer's bar count). Gold and the US index markets stop for an hour at
// 22:00 London (their daily break), so late in the evening their dials read "22h" beside the currencies' "23h" in the same row (2026-12-29). The caption says
// so when a market has had fewer trading hours than the clock has had hours.
const londonHours = now => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map(x => [x.type, x.value])); return +p.hour + +p.minute / 60; };
export const behindClock = (hours, now = Date.now()) => { if (!fin(hours)) return ''; const gap = Math.ceil(londonHours(now) - 0.05) - Math.round(hours); return gap < 1 ? '' : ` (hours in which it traded: ${gap} fewer than the clock, for its daily break at 22:00 London or a shut session, so it reads behind the currencies)`; };
const clockCaption = (t, now = Date.now()) => {
  const c = t.clock ?? {};
  if (c.mode === 'live') return c.used == null ? `Too early in the London day to judge the range used` : `Range so far ${pct(c.used)} of the forecast median, in hour ${Math.round(c.hours ?? 0)} of the London day${behindClock(c.hours, now)}${c.state && c.state !== 'early' ? ` · ${esc(c.state)}` : ''}`;
  if (c.mode === 'last') return `Last session (${esc(c.date)}): range ${pct(c.used)} of the forecast median`;
  return 'No range reading yet';
};

// ── which session the forecast is for, and what is due in it ──
const CCY = { US: 'USD', EU: 'EUR', DE: 'EUR', GB: 'GBP', JP: 'JPY', CH: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD' }, ldn = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
export const dayShort = d => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
/** The headline releases on the calendar for this market's currencies on that day: "US ISM Manufacturing PMI 15:00". */
export function dueOn(sym, date, cal) {
  const cs = new Set([...ccysOf(sym), 'USD']);
  return (Array.isArray(cal) ? cal : []).filter(e => fin(+e?.ms) && ldn(+e.ms) === date && impactOk(e, 'headline') && cs.has(CCY[String(e.country ?? '').toUpperCase()] ?? String(e.country ?? '').toUpperCase())).sort((a, b) => a.ms - b.ms).slice(0, 2)
    .map(e => `${String(e.country).toUpperCase()} ${e.event} ${new Date(+e.ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}`);
}
/** The event line: always with the day it is about, and with what the calendar lists when the forecast counted nothing (1 Jan 2027: "no event today" for a Monday with US ISM and Swiss CPI). */
function eventLine(t, date, cal) {
  if (t.eventMult == null || Math.abs(t.eventMult - 1) < 0.03) return ''; const d = dayShort(date) || 'this session', x = `\u03c3 \u00d7${t.eventMult.toFixed(2)}`, ev = String(t.event ?? '');
  if (/^(none|no event)?$/i.test(ev)) { const due = dueOn(t.sym, date, cal);
    return `<span title="Days with no scheduled event have run narrower than average, so the forecaster multiplies that day's \u03c3 by this before drawing the lines. It is not an event.">${esc(d)}: the forecast counts no release, ${x}</span>${due.length ? ` <span class="vc-due" title="The forecast was made before its own feed listed that day, so its lines do not allow for this.">but the calendar lists ${esc(due.join(' and '))}</span>` : ''}`; }
  return `<span title="the event multiplier in the lines for ${esc(d)} (${esc(ev)})">${esc(d)}: ${esc(/^(high|medium|other high)$/i.test(ev) ? `${ev.toLowerCase().replace('other ', '')}-impact release` : ev)}, forecast \u03c3 ${t.eventMult < 1 ? 'narrowed' : 'widened'} \u00d7${t.eventMult.toFixed(2)}</span>`;
}

/** One tile. */
export function tileHtml(t, { date = null, cal = null } = {}) {
  const tag = TAGS[t.tag];
  return `<div class="vc-tile" data-tag="${esc(t.tag ?? '')}" data-lk-inst="${esc(t.sym)}"><div class="vc-h"><b class="mono">${esc(t.sym)}</b>${tag ? `<span class="chip ${TAG_CHIP[t.tag] ?? ''}" title="${esc(tag.plain)}">${esc(tag.label)}</span>` : ''}</div>${dialSvg(t)}
<div class="vc-meta mono"><span title="options-implied annual vol, ${esc(t.ivSource ?? '')}">IV ${fin(t.iv) ? (+t.iv).toFixed(2) : '–'}%</span><span title="The vol forecast's one-day sigma for this session, % of price, before the event multiplier. The Options tab's S/R ladder measures in the same sigma after that multiplier; OI Replay uses each past day's own forecast of this figure.">forecast σ ${t.sigma}%${date ? ` for ${esc(dayShort(date))}` : ''}</span>${eventLine(t, date, cal)}</div>
${fin(t.ratio) && fin(t.sigma) ? `<div class="vc-cap mono" title="The ratio in the dial as moves: one standard deviation of a day's move, from the options (IV ÷ σ × forecast σ) and from the forecast.">options price ±${(t.ratio * t.sigma).toFixed(2)}%, forecast ±${(+t.sigma).toFixed(2)}%${t.ivSource ? ` <span class="muted">· an average day over the next 30, from ${esc(/VXN/.test(t.ivSource) ? 'VXN' : /RVX/.test(t.ivSource) ? 'RVX' : /VIX/.test(t.ivSource) ? 'VIX' : /IV30/.test(t.ivSource) ? 'the CME 30-day vol' : t.ivSource)}</span>` : ''}</div>` : ''}<div class="vc-cap">${tag ? `<b>${esc(tag.short)}</b>` : ''}${t.provisional ? ` <span class="chip" title="${esc(t.provisional)}">provisional</span>` : ''}</div><div class="vc-cap muted">${clockCaption(t)}${t.lines?.line ? ` · marks on ${esc(t.lines.line)}` : ''}</div></div>`;
}

// ── the ranking ──
const RAIL = { lo: 0.6, hi: 1.4, w: 110, h: 14 };
function ratioRail(r) {
  if (!fin(r.ratio)) return '<span class="muted" title="no options-implied number is held for this market">–</span>';
  const x = v => ((Math.min(RAIL.hi, Math.max(RAIL.lo, v)) - RAIL.lo) / (RAIL.hi - RAIL.lo)) * RAIL.w;
  const e = r.edges;
  return `<svg viewBox="0 0 ${RAIL.w} ${RAIL.h}" width="${RAIL.w}" height="${RAIL.h}" class="vc-rail" role="img" aria-label="IV over sigma ${r.ratio.toFixed(2)}"><rect x="0" y="5" width="${RAIL.w}" height="4" rx="2" class="vc-rl"/>${e ? `<rect x="${x(e[0]).toFixed(1)}" y="3" width="${(x(e[1]) - x(e[0])).toFixed(1)}" height="8" rx="2" class="vc-rb"/>` : ''}<circle cx="${x(r.ratio).toFixed(1)}" cy="7" r="3.4" fill="${TAG_VAR[r.tag] ?? 'var(--tx2)'}" class="vc-rd"/></svg> <span class="mono">${r.ratio.toFixed(2)}</span>`;
}
const volBar = p => (!fin(p) ? '<span class="muted">–</span>' : `<div class="vc-vb${p >= 90 ? ' hot' : ''}" title="forecast vol at the ${ordinal(p)} percentile of its own past year"><i style="width:${Math.min(100, Math.max(0, p))}%"></i></div> <span class="mono">${p}</span>`);
// the cards file BTC and ETH under Crypto; the forecaster's own class for them is commodity
const clsOf = r => (/^(BTC|ETH)/.test(String(r.name)) ? 'crypto' : r.cls ?? '');
const TOP = 12;
const SHAPE = { upward: 'rising', downward: 'falling', flat: 'flat' };

export function rankHtml(vc) {
  const rows = [...(vc.rank ?? [])].sort((a, b) => (fin(b.ratio) ? b.ratio : -1) - (fin(a.ratio) ? a.ratio : -1) || (b.volPct ?? -1) - (a.volPct ?? -1));
  const th = (k, label, tip) => `<th class="n"><button type="button" class="vc-sort" data-k="${k}" title="${esc(tip)}">${esc(label)}</button></th>`;
  return `<div class="card" style="margin-top:14px"><div class="ch"><span class="lbl">Every market the vol intelligence covers</span><span class="r muted">${vc.counts.tagged} of ${vc.counts.total} have an options-implied number · click a heading to sort</span></div>
${rows.length > TOP ? `<details class="vc-all" data-fold="vc-all"><summary class="muted"><span class="vc-more">Show all ${rows.length} markets</span><span class="vc-less">Show the first ${TOP} only</span></summary></details>` : ''}<div class="scroll"><table class="vc-rank"><thead><tr><th>Market</th><th>Class</th>${th('ratio', 'IV ÷ σ', 'options-implied sigma over the forecast sigma: the dark band is the "lines about right" zone')}${th('volPct', 'Forecast vol, percentile', 'the vol our forecaster expects, against the past year of this market')}<th>IV curve</th>${th('vrp', 'Options ÷ last 20 days', 'options-implied vol divided by how much the market really moved over its last 20 sessions. Above 1.00 = options charge for bigger moves than it has been making')}</tr></thead>
<tbody>${rows.map(r => `<tr data-ratio="${fin(r.ratio) ? r.ratio : ''}" data-volpct="${r.volPct ?? ''}" data-vrp="${fin(r.ivRv) ? r.ivRv : ''}" data-lk-inst="${esc(r.name)}"><td><b class="mono">${esc(r.name)}</b></td><td class="muted">${esc(clsOf(r))}</td><td>${ratioRail(r)}</td><td>${volBar(r.volPct)}</td><td class="muted">${esc(SHAPE[r.ivShape] ?? r.ivShape ?? '–')}${fin(r.ivFront) ? ` <span class="mono" title="the implied vol at the front of the curve, a year">front ${r.ivFront}%</span>` : ''}</td><td class="n mono"${fin(r.rv20) ? ` title="it moved at ${r.rv20}% a year over the 20 sessions to ${esc(dayShort(r.rvTo))}"` : ''}>${fin(r.ivRv) ? `${r.ivRv.toFixed(2)}×` : '–'}</td></tr>`).join('')}</tbody></table></div>
<p class="muted vc-note">IV ÷ σ exists for the ${vc.counts.tagged} markets where a settlement or index IV is held; the other ${vc.noIv} are ranked on forecast vol alone. A hot market's day lines run wide and a quiet one's narrow: size, not direction.${(() => { const w = rows.filter(r => r.vov), st = w.filter(r => r.vov === 'Stable'), odd = w.filter(r => r.vov !== 'Stable'); return w.length && st.length > w.length / 2 ? ` Vol of vol is Stable on ${st.length} of ${w.length}${odd.length ? `; not on ${odd.slice(0, 8).map(r => `${esc(r.name)} (${esc(r.vov)})`).join(', ')}` : ''}.` : ''; })()}</p></div>`;
}

// ── the Daily Read's forward record ──
function recordCard(vc) {
  const rec = vc.record; if (!rec?.rows?.length) return '';
  const W = 350, X0 = 92, X1 = W - 40, MAX = 0.6, x = v => X0 + (Math.min(MAX, Math.max(0, v)) / MAX) * (X1 - X0), H = 34 + rec.rows.length * 30;
  const body = rec.rows.map((r, i) => { const y = 26 + i * 30;
    return `<text x="0" y="${y + 4}" class="vc-rt">${esc(TAGS[r.tag].short)}</text><text x="0" y="${y + 15}" class="vc-rd2">n=${r.n}</text>
<line x1="${x(r.lo).toFixed(1)}" x2="${x(r.hi).toFixed(1)}" y1="${y}" y2="${y}" stroke="${TAG_VAR[r.tag]}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
<circle cx="${x(r.p75Rate).toFixed(1)}" cy="${y}" r="4.5" fill="${TAG_VAR[r.tag]}"/><text x="${W}" y="${y + 3.5}" text-anchor="end" class="vc-rt mono">${(r.p75Rate * 100).toFixed(1)}%</text><circle cx="${x(r.p75Rate).toFixed(1)}" cy="${y}" r="8" fill="transparent"><title>${esc(TAGS[r.tag].short)}: ${pct(r.p75Rate)} of days ended past the 75th-percentile line (${r.p75} of ${r.n}); 95% interval ${pct(r.lo)} to ${pct(r.hi)}</title></circle>
${fin(r.expect) ? `<path d="M${x(r.expect).toFixed(1)},${y - 7}l4,7l-4,7l-4,-7z" class="vc-ex"><title>share the fitted lines implied for this tag: ${pct(r.expect)}</title></path>` : ''}`; }).join('');
  const dx = x(rec.design), yA = H - 12;
  const axis = [0, 0.2, 0.4, 0.6].map(v => `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${yA - 3}" y2="${yA}" class="vc-design" style="stroke-dasharray:none"/><text x="${x(v).toFixed(1)}" y="${H - 1}" text-anchor="middle" class="vc-rd2">${Math.round(v * 100)}%</text>`).join('');
  // in words, every tag: the dot against what the fitted lines implied, and whether its interval still covers that
  const words = rec.rows.map(r => `<b>${esc(TAGS[r.tag].short)}</b>: ${(r.p75Rate * 100).toFixed(1)}% of ${r.n} market-days (interval ${(r.lo * 100).toFixed(1)}% to ${(r.hi * 100).toFixed(1)}%)${fin(r.expect) ? `, ${(r.expect * 100).toFixed(1)}% implied: ${r.expect < r.lo ? 'more big days than implied' : r.expect > r.hi ? 'fewer big days than implied' : 'in line with it so far'}` : ''}`).join('. ');
  return `<div class="card vc-reccard"><div class="ch"><span class="lbl">The Daily Read's forward record: days ended past the 75th-percentile line</span><span class="r muted">${rec.since ? `since ${esc(rec.since)} · ` : ''}small sample</span></div>
<svg viewBox="0 0 ${W} ${H}" class="vc-rec" role="img" aria-label="Share of days past the 75th-percentile line by tag, with 95% intervals, against 25% by design"><line x1="${dx.toFixed(1)}" x2="${dx.toFixed(1)}" y1="12" y2="${yA}" class="vc-design"/><text x="${dx.toFixed(1)}" y="8" text-anchor="middle" class="vc-rd2">25% design</text>${axis}${body}</svg>
<p class="vc-note">${words}.</p>
<p class="muted vc-note">Dot = the share so far, bar = its 95% interval, diamond = the share the fitted lines implied. Where the bars overlap the record cannot yet separate the tags. A record of how big the day ran, not a rule to trade.</p></div>`;
}

/** The whole board. vc = /api/vol-clock. */
/** The definition of range used and the forecast check, once, under the dials (the core's wording: js/core/rangeUsed.js). */
export function rangeUsedNote(vc) {
  const r = vc?.rangeUsed; if (!r?.definition && !r?.check?.text) return '';
  const fd = r.forecastDate ? ` Forecast of ${esc(r.forecastDate)}.` : '';
  const f = r.check?.fitted, chk = fin(f?.share) ? ` <span class="chip" style="white-space:normal" title="over ${f.n?.toLocaleString?.('en-GB') ?? '?'} market-days, ${esc(r.check.from ?? '')} to ${esc(r.check.to ?? '')}">check: forecast median passed on ${Math.round(f.share * 100)}% of days, target ${Math.round((r.check.target ?? 0.5) * 100)}%</span>` : '';
  return `<details class="muted bv-note" data-ru-note data-fold="ru"><summary style="cursor:pointer">What range used means${chk}</summary><b>Range used</b>, the one definition on this site: ${esc((globalThis.deskTidy ?? (t => t))(r.definition ?? ''))}.${vc.closed ? ' While the market is shut each dial shows the last finished session against that day\'s forecast median.' : fd}${r.check?.text ? ` <span data-ru-check>${esc((globalThis.deskTidy ?? (t => t))(r.check.text[0].toUpperCase() + r.check.text.slice(1)))}.</span>` : ''}</details>`;
}
/** The three counts the board turns on, as chips, with the markets in each (2026-12-29: two paragraphs stood before the dials). */
export function countChips(vc) {
  const T = vc?.tiles ?? [], names = k => T.filter(t => t.tag === k).sort((a, b) => b.ratio - a.ratio);
  const chip = (k, word, cls) => { const xs = names(k); return `<span class="chip ${cls}" title="${esc(TAGS[k].short)}"><b>${xs.length}</b> ${word}</span>${xs.length ? `<span class="muted" style="font-size:12px" title="${esc(xs.map(t => (t.edges ? `${t.sym}: usual band ${t.edges[0].toFixed(2)}× to ${t.edges[1].toFixed(2)}×` : t.sym)).join('; '))}">${esc(xs.map(t => `${t.sym} ${t.ratio.toFixed(2)}×`).join(', '))}</span>` : ''}`; };
  // each market is judged against its own usual band, so 1.32x can be "about" on one and 1.09x "more" on another: the pair that looks out of order is named with its bands (2026-12-30)
  const lo = names('continue').at(-1), hi = names('fair')[0], band = t => `${t.sym} ${t.edges[0].toFixed(2)}× to ${t.edges[1].toFixed(2)}×`;
  const why = lo && hi && lo.edges && hi.edges && hi.ratio > lo.ratio ? ` (${band(hi)}, ${band(lo)})` : '';
  return T.length ? `<div class="vc-counts" style="display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 8px"><span class="lbl">Options price</span>${chip('continue', 'more than the forecast', 'gold')}${chip('fair', 'about the forecast', '')}${chip('exhaust', 'less than the forecast', 'pur')}<span class="muted" style="font-size:12px">Each against its own usual band${esc(why)}.</span></div>` : '';
}
/** The answer before the dials. */
export const leadLine = vc => { const T = vc?.tiles ?? []; if (T.length < 3) return ''; const more = T.filter(t => t.tag === 'continue').length, d = dayShort(vc.setup?.date); return `<p class="vc-lead">Options charge for bigger days than our lines expect on <b>${more} of ${T.length}</b> markets${d ? `, for ${esc(d)}` : ''}. That says how far, not which way.</p>`; };
const recordLine = vc => { const a = vc.record?.rows?.find(x => x.tag === 'continue'), b = vc.record?.rows?.find(x => x.tag === 'exhaust'); return a && b ? `record so far: ${(a.p75Rate * 100).toFixed(0)}% of "more" days (n=${a.n}) and ${(b.p75Rate * 100).toFixed(0)}% of "less" days (n=${b.n}) ended past the 75th-percentile line, 25% by design` : ''; };
export function boardHtml(vc) {
  const head = `<div class="sec"><h2>Implied vol against the forecast</h2><span class="lbl">what the options price for the day against what the forecast lines assume, and how much of the day's range the session has used · size, never direction</span></div>`;
  if (vc == null) return `<div class="sfc" data-surface="panel.asset.volclock">${head}<div class="card muted">Reading the vol surface…</div></div>`;
  if (!vc.ok) return `<div class="sfc" data-surface="panel.asset.volclock">${head}<div class="card muted">${esc(vc.error ?? 'Not available.')}</div></div>`;
  const say = describeVolClock(vc);
  const stateChip = vc.closed ? `<span class="chip" title="the FX week is shut: each dial shows the last completed session's range against that day's forecast median">last session</span>` : `<span class="chip gold" title="range used so far against the share of the London day gone">live</span>`;
  const ev = [
    chipFor('iv-forecast', 'Options-implied vol forecasts the coming range better than realised-vol models: validated, range not direction.', undefined, { name: 'Implied vol forecasts the range best' }),
    chipFor('iv-ladder', 'A forecast ladder built on implied vol beat the realised-vol ladder on 5 of 7 markets.', undefined, { name: 'Implied-vol lines beat realised-vol lines' }),
    chipFor('iv-over-rv-wider', 'Implied far above realised was followed by wider index ranges, not calmer ones.', undefined, { name: 'High implied: wider index days' }),
    chipFor('vol-curve-front', 'The front of the S&P vol curve tells whether the index range lines are too tight or too wide: range passes, trades fail.', undefined, { name: 'Front of the S&P vol curve: index lines tight or wide' }),
  ].filter(Boolean).join('');
  const cal = globalThis.deskCalendar?.() ?? null, date = vc.setup?.date ?? null, rec = recordCard(vc);
  return `<div class="sfc" data-surface="panel.asset.volclock">${head}
${leadLine(vc)}${countChips(vc)}
<div class="vc-bar"><span class="lbl">Vol clock</span>${stateChip}<span class="muted">arc = range used against the forecast median (marks: median, p75, p90) · ring = hours of the London day gone · centre = IV ÷ σ</span></div>
<div class="vc-grid" style="--vc-rest:${6 - (vc.tiles.length % 6) >= 2 ? 6 - (vc.tiles.length % 6) : 6}">${vc.tiles.map(t => tileHtml(t, { date, cal })).join('')}</div>
${rec ? memFold({ id: 'assets.volrecord', title: 'How often a day passed the 75% line', preview: recordLine(vc), body: rec }) : ''}
${rangeUsedNote(vc)}
${memFold({ id: 'assets.volsay', title: 'What the dials say', preview: '', body: say ? `<p style="margin:0">${esc(say)}</p>` : '' })}
${memFold({ id: 'assets.volrank', title: 'Every market the vol intelligence covers', preview: `${vc.counts?.total ?? 0} markets, ${vc.counts?.tagged ?? 0} with an options-implied number`, body: rankHtml(vc) })}
<div class="bv-stamp vc-stamp"><span class="lbl">Evidence Book</span>${ev}<span class="muted">Implied vol has told us how big a move to expect; none of it has been shown to say which way, so a high or low reading is not a signal to buy or sell.</span></div></div>`;
}

/** Click a heading to sort the ranking (event delegation on the Assets slot; idempotent). */
export function mount(root) {
  if (root?.dataset.vcSort) { root.dispatchEvent(new Event('vc-resort')); return; }   // the block was redrawn: put the reader's sort back
  if (!root) return;
  root.dataset.vcSort = '1';
  root.addEventListener('vc-resort', () => { const l = root._vcSort, b = l && root.querySelector(`.vc-sort[data-k="${l.k}"]`); if (!b) return; if (l.dir === 'asc') b.dataset.dir = 'desc'; b.click(); });
  root.addEventListener('click', e => {
    const b = e.target.closest?.('.vc-sort'); if (!b) return;
    const tbody = b.closest('table')?.querySelector('tbody'); if (!tbody) return;
    const k = b.dataset.k, desc = b.dataset.dir !== 'desc';
    b.closest('thead').querySelectorAll('.vc-sort').forEach(x => { delete x.dataset.dir; x.removeAttribute('aria-sort'); });
    b.dataset.dir = desc ? 'desc' : 'asc'; root._vcSort = { k, dir: b.dataset.dir }; b.setAttribute('aria-sort', desc ? 'descending' : 'ascending');
    const v = tr => { const n = parseFloat(tr.dataset[k === 'volPct' ? 'volpct' : k]); return Number.isFinite(n) ? n : null; };
    [...tbody.rows].sort((a, c) => { const x = v(a), y = v(c); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return desc ? y - x : x - y; }).forEach(r => tbody.appendChild(r));
  });
}
