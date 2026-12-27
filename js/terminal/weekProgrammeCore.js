// js/terminal/weekProgrammeCore.js: the pure half of the two WEEK programmes (owner, 28 Nov 2026: the Saturday "weekly recap" was a daily snapshot recorded on a Saturday).
//   weekly     THE WEEK IN REVIEW (Saturday 09:00 London): every figure labelled for the week to Friday. Its own lens: it opens on a fly-through of the macro chain across the
//              week, then weekly candles (one candle = the week, scaled to the market's usual week), a week heat-strip (markets x Mon-Fri), the release timeline, central banks
//              and the week's change in pricing, rates and credit start to end, the positioning change bars, Helix's scorecard and next week's top three. Accent: gold.
//   weekahead  THE WEEK AHEAD (Sunday 18:00 London, before the Asia open): last week in two sentences, a Mon-Fri calendar timeline with release pylons by impact, the central-bank
//              meeting cards with what is priced, holidays, positioning as the starting point, the vol regime gauge, and the desk's validated base rates. Accent: green.
// Input: the server blocks (GET /api/helix/week, /api/helix/week-ahead; js/jarvis/helixWeekCore.js). No live intraday feed is read and no line says "today" or "this morning".
// Returns the planner's shape ({ programme, date, lead, segments, items, ticker, totalSec }) so the broadcast director plays it unchanged. Panels are HTML drawn by the overlay.
// DESCRIPTION ONLY: sizes, prints, pricing and validated base rates. Never a direction, a forecast or a trade.
import { spokenName, marketName, plainMarket, capStarts } from './jarvisNames.js';
import { readSeconds } from './showCore.js';
import { boardClosed, sessionBefore } from '../marketCalendars.js';
import { voice, moversSay, perfectToPast } from './speech/phrasing.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const numWord = n => (Number.isInteger(n) && n >= 0 && n < NUMW.length ? NUMW[n] : String(n));
const countWord = n => (n === 0 ? 'none' : numWord(n));
const pctWords = v => { const a = Math.abs(+v); return `${a >= 10 ? Math.round(a) : a >= 1 ? a.toFixed(1) : String(+a.toFixed(2))} percent`; };
const pctFig = v => { if (!fin(v)) return '–'; const a = Math.abs(+v), s = a >= 10 ? Math.round(a) : a >= 1 ? a.toFixed(1) : a.toFixed(2); return `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${s}%`; };
const timesFig = x => `${Math.abs(x) >= 10 ? Math.round(Math.abs(x)) : Math.abs(x).toFixed(1)}×`;
function timesWords(x) { const t = Math.abs(x) >= 10 ? String(Math.round(Math.abs(x))) : Math.abs(x).toFixed(1); return t === '1.0' ? 'about' : t === '2.0' ? 'twice' : t === '0.5' ? 'half' : `${t} times`; }
const bpWords = v => { const a = Math.abs(Math.round(+v)); return `${a} basis point${a === 1 ? '' : 's'}`; };
const name = k => { try { return spokenName(k) || k; } catch (e) { return k; } };
const label = k => { try { return marketName(k, { short: true }) || k; } catch (e) { return k; } };

// ── dates without Intl (ISO dates only) ──
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth',
  'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const D = iso => new Date(`${iso}T12:00:00Z`);
export const spokenDate = iso => { const d = D(iso); return `${WDAY[d.getUTCDay()]} the ${ORD[d.getUTCDate()]} of ${MONTH[d.getUTCMonth()]}`; };
export const cardDate = iso => { const d = D(iso); return `${WDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`.toUpperCase(); };
const wday = iso => WDAY[D(iso).getUTCDay()];
const shortDay = iso => { const d = D(iso); return `${WDAY[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()].slice(0, 3)}`; };

/** The programmes' identities: the title card, the accent, the sign-off. */
export const WEEK_IDENTITY = {
  weekly: { card: ['WEEK IN', 'REVIEW'], accent: 'var(--gold)', signoff: 'That is the week in review. Description, not advice. The week ahead follows on Sunday evening.' },
  weekahead: { card: ['WEEK', 'AHEAD'], accent: 'var(--up)', signoff: 'That is the week ahead. Description, not advice. The morning briefing returns on Monday.' },
};
const CCY_SAY = { USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Switzerland', CNY: 'China' };
const CUR_SAY = { USD: 'the dollar', EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar', CHF: 'the Swiss franc' };
const clean = t => String(t ?? '').replace(/\bm\/m\b/gi, 'month on month').replace(/\by\/y\b/gi, 'year on year').replace(/\bq\/q\b/gi, 'quarter on quarter').replace(/\s*&\s*/g, ' and ').replace(/(\d)\s*%/g, '$1 percent').replace(/\s+/g, ' ').trim();
const WHERE = { USD: 'US', EUR: 'euro area', GBP: 'UK', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Swiss', CNY: 'China' };
const evSay = e => { const n = clean(e.event), w = WHERE[e.ccy]; return w && !/^(fed|fomc|ecb|boe|boj|rba|rbnz|boc|snb|us|uk|german|french|chinese|japan)\b/i.test(n) ? `${w} ${n}` : n; };
const LEAD_CORE = new Set(['NQ', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD']);

// ── WEEKEND MODE (every programme): the markets are shut from Friday 22:00 London to the Sunday 22:00 Asia open, and on 25 December and 1 January ──
const lastSun = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0)); return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1); };
const ldnOff = ms => { const y = new Date(ms).getUTCFullYear(); return ms >= lastSun(y, 2) && ms < lastSun(y, 9) ? 3600e3 : 0; };
const ldn = ms => new Date(+ms + ldnOff(+ms));
export function marketsClosed(ms) {
  const d = ldn(ms), wd = d.getUTCDay(), mins = d.getUTCHours() * 60 + d.getUTCMinutes(), md = d.toISOString().slice(5, 10);
  return md === '12-25' || md === '01-01' || (wd === 5 && mins >= 22 * 60) || wd === 6 || (wd === 0 && mins < 22 * 60);
}
/** The last Friday on or before a time (London), ISO: the session a closed-market programme reads as "last priced". */
export function lastFridayIso(ms) { const d = ldn(ms), back = (d.getUTCDay() + 2) % 7; return new Date(d.getTime() - back * 864e5).toISOString().slice(0, 10); }
const MON3 = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const weekToLabel = fri => { const d = D(fri); return `WEEK TO ${WDAY[d.getUTCDay()].slice(0, 3).toUpperCase()} ${d.getUTCDate()} ${MON3[d.getUTCMonth()]}`; };
/** The header in closed-market mode: "WEEK TO FRI 27 NOV · LAST PRICED" (never "STALE"). */
export const lastPricedLabel = ms => `${weekToLabel(lastSessionIso(ms))} · LAST PRICED`;
/** The session a closed-market programme reads as "last priced": the last Friday at a weekend, and the last day that traded when 25 December or 1 January falls on it or on a
 * weekday (Friday 25 December 2026: Thursday the 24th, never "Friday's close"). */
export function lastSessionIso(ms) {
  const d = ldn(ms), iso = d.toISOString().slice(0, 10), open = !boardClosed(iso) && d.getUTCDay() >= 1 && d.getUTCDay() <= 5;
  return open ? (marketsClosed(ms) ? iso : lastFridayIso(ms)) : sessionBefore(iso);
}
/** What a closed-market programme calls that session and why the markets are shut: { day: 'Thursday', holiday: 'Christmas Day' | null }. */
export const closedDay = ms => ({ day: WDAY[D(lastSessionIso(ms)).getUTCDay()], holiday: boardClosed(ldn(ms).toISOString().slice(0, 10))?.name ?? null });
/** A daily line made true on a closed market: the live-session words become Friday's close ("so far today" -> "at Friday's close"). */
export function weekendWords(t, day = 'Friday') {
  const up1 = (m, s) => (/^[A-Z]/.test(m) ? s[0].toUpperCase() + s.slice(1) : s);
  const HOL = /\bToday (is|was) (?=Christmas|New Year|Boxing|Good Friday)/g;      // true as said on a holiday: "Today is Christmas Day" is not a session
  // lines that look AHEAD are not the last session's (25 December 2026: "the outlook for Thursday", "to watch on Thursday", said on the Friday): \u0003 = a "today" that stays today
  const ahead = String(t ?? '').replace(/\bthe outlook for today\b/gi, m => up1(m, 'the outlook'))
    .replace(/\bThe rest of today is a quiet calendar: no high-impact releases left on the London clock(?:, after \w+ earlier today)?/g, 'There are no high-impact releases on the London clock \u0003')
    .replace(/\bStill to come today\b/g, 'Still to come \u0003').replace(/\bTo watch today: the test\b/g, 'To watch when markets reopen: the test').replace(/\bTo watch today\b/g, 'To watch \u0003')
    .replace(/\bthe test of (?:this morning|this evening|tonight|today)'s story\b/gi, 'the test of this story');
  const said = /There are no high-impact releases on the London clock/.test(ahead) ? ahead.replace(/\s*On the clock, each mark is one of today's releases, in London time\./, '') : ahead;
  return said.replace(HOL, (m, v) => (v === 'is' ? '\u0001' : '\u0002')).replace(/\b(this morning|this afternoon|this evening|tonight|today)'s\b/gi, m => up1(m, `${day}'s`))
    .replace(/\btoday (is|was)\b/gi, m => up1(m, `${day} was`)).replace(/\b(for|of) today\b/gi, (m, w) => `${w} ${day}`).replace(/^Today as\b/, `${day} as`).replace(/\bso far today\b/gi, m => up1(m, `at ${day}'s close`)).replace(/\b(this morning|this afternoon|this evening|tonight)\b/gi, m => up1(m, `at ${day}'s close`))
    .replace(/\bby this hour of the day\b/gi, m => up1(m, 'by the close')).replace(/\bso far\b/gi, m => up1(m, 'by the close')).replace(/\btoday\b/gi, m => up1(m, `on ${day}`))
    .replace(/\bthe last hour\b/gi, m => up1(m, `the last hour of ${day}`)).replace(/\bis (up|down)\b/g, 'closed $1').replace(/\bare barely moving\b/g, 'closed little changed').replace(/\bbarely moving\b/g, 'little changed')
    .replace(/[^.]+/g, x => perfectToPast(x)).replace(/\u0001/g, 'Today is ').replace(/\u0002/g, 'Today was ').replace(/\u0003/g, 'today');      // "Gold has jumped 2.4 percent" is a finished move at Friday's close
}

// ── panel HTML (classes from broadcastPanels.js PANEL_CSS plus WEEK_CSS below) ──
const panel = (id, kicker, title, html) => ({ id, kicker, title, html });
const tone = v => (+v > 0 ? 'up' : +v < 0 ? 'dn' : 'tx');
/** One candle per market: the week from Monday's open (the zero line), the body to Friday's close, the wick the week's high and low, all in units of the market's usual weekly range. */
function candlesHtml(moves) {
  const ms = moves.slice(0, 14), scale = Math.max(1.2, ...ms.map(m => Math.max(Math.abs(m.hi ?? 0), Math.abs(m.lo ?? 0), Math.abs(m.oc)) / (m.usualHl || 1)));
  const y = v => (50 - (v / scale) * 46).toFixed(1);
  return `<div class="wk-candles">${ms.map((m, i) => { const u = m.usualHl || 1, top = y(Math.max(0, m.oc) / u), bot = y(Math.min(0, m.oc) / u);
    return `<div class="wk-c" style="--i:${i}"><div class="wk-cv"><i class="wk-zero"></i><i class="wk-wick" style="top:${y((m.hi ?? m.oc) / u)}%;bottom:${(100 - +y((m.lo ?? m.oc) / u)).toFixed(1)}%"></i><i class="wk-body ${tone(m.oc)}" style="top:${top}%;bottom:${(100 - +bot).toFixed(1)}%"></i></div><b>${esc(label(m.key))}</b><small class="bp-${tone(m.oc)}">${esc(pctFig(m.oc))}</small><small>${esc(timesFig(m.rangeX))} range</small></div>`; }).join('')}</div><div class="bp-foot">One candle = the week, Monday's open to Friday's close. Height is in units of each market's usual weekly range (the median of its previous 26 weeks).</div>`;
}
function heatHtml(w) {
  const dates = w.dates ?? [], heat = (w.heat ?? []).slice(0, 12);
  const cell = v => (v == null ? '<td class="wk-h0">·</td>' : `<td class="wk-h ${tone(v)}" style="--a:${Math.min(1, Math.abs(v) / 3).toFixed(2)}">${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}</td>`);
  return `<table class="wk-heat"><thead><tr><th></th>${dates.map(d => `<th>${esc(shortDay(d).toUpperCase())}</th>`).join('')}</tr></thead><tbody>${heat.map((h, i) => `<tr style="--i:${i}"><th>${esc(label(h.key))}</th>${h.cells.map(cell).join('')}</tr>`).join('')}</tbody></table><div class="bp-foot">Each day's open-to-close move in units of that market's usual day (the median of its previous 40 sessions); green up, red down.</div>`;
}
function timelineHtml(rows, dates, { pylons = false, focus = null } = {}) {
  const t0 = Date.parse(`${dates[0]}T00:00:00Z`), span = 5 * 864e5, x = ms => Math.max(0, Math.min(100, ((ms - t0) / span) * 100));
  const hgt = e => (e.cb ? 92 : e.tier1 ? 78 : e.big ? 58 : 38), dim = e => (focus && e.date && e.date !== focus ? ' off' : '');
  return `<div class="wk-tl${focus ? ' wk-focus' : ''}">${dates.map((d, i) => `<div class="wk-day${focus === d ? ' on' : ''}" style="left:${i * 20}%">${esc(shortDay(d).toUpperCase())}</div>`).join('')}${rows.slice(0, 18).map((e, i) => `<div class="wk-pin ${pylons ? 'py' : ''} ${e.cb ? 'cb' : ''}${dim(e)}" style="left:${x(e.ms).toFixed(1)}%;--h:${pylons ? hgt(e) : 40 + (i % 4) * 14}%;--i:${i}"><span>${esc(e.time)} ${esc(e.ccy)} ${esc(String(e.event).slice(0, 26))}</span></div>`).join('')}</div>`;
}
function barsHtml(rows, fmt, unit) {
  const mx = Math.max(0.5, ...rows.map(r => Math.abs(r.v)));
  return rows.map((r, i) => `<div class="bp-bar" style="--i:${i}"><span>${esc(r.k)}</span><div class="bp-track"><i class="${r.v >= 0 ? 'up' : 'dn'}" style="${r.v >= 0 ? 'left:50%' : `left:${(50 - Math.abs(r.v) / mx * 50).toFixed(1)}%`};width:${(Math.abs(r.v) / mx * 50).toFixed(1)}%"></i></div><b>${esc(fmt(r.v))}${unit}</b></div>`).join('');
}
const rowsHtml = rows => rows.map((r, i) => `<div class="bp-row" style="--i:${i}"><span>${esc(r[0])}</span><b class="bp-${r[2] ?? 'tx'}">${esc(r[1])}</b></div>`).join('');
export const WEEK_CSS = R => `
#${R} .wk-candles{display:grid;grid-template-columns:repeat(auto-fit,minmax(64px,1fr));gap:10px;flex:1;min-height:0}
#${R} .wk-c{display:flex;flex-direction:column;align-items:center;gap:4px;font:500 13px var(--mono,monospace);color:var(--tx2);opacity:0;animation:bp-in .6s both;animation-delay:calc(.3s + var(--i,0)*.08s)}#${R} .wk-c b{color:var(--tx);font-size:14px}
#${R} .wk-cv{position:relative;width:100%;flex:1;min-height:120px}#${R} .wk-zero{position:absolute;left:0;right:0;top:50%;height:1px;background:color-mix(in srgb,var(--tx2) 40%,transparent)}
#${R} .wk-wick{position:absolute;left:50%;width:2px;margin-left:-1px;background:var(--tx2)}#${R} .wk-body{position:absolute;left:22%;right:22%;border-radius:3px;min-height:2px}#${R} .wk-body.up{background:var(--up)}#${R} .wk-body.dn{background:var(--dn)}#${R} .wk-body.tx{background:var(--tx2)}
#${R} .wk-heat{width:100%;border-collapse:separate;border-spacing:4px;font:500 15px var(--mono,monospace);color:var(--tx)}#${R} .wk-heat th{color:var(--tx2);font-weight:500;text-align:left;letter-spacing:.08em}
#${R} .wk-heat td{text-align:center;padding:6px 4px;border-radius:5px}#${R} .wk-h.up{background:color-mix(in srgb,var(--up) calc(var(--a)*70%),transparent)}#${R} .wk-h.dn{background:color-mix(in srgb,var(--dn) calc(var(--a)*70%),transparent)}#${R} .wk-h0{color:var(--tx2)}
#${R} .wk-tl{position:relative;flex:1;min-height:200px;border-bottom:2px solid color-mix(in srgb,var(--bca) 60%,transparent);margin:10px 0 34px}
#${R} .wk-day{position:absolute;bottom:-28px;width:20%;text-align:center;font:600 13px var(--mono,monospace);letter-spacing:.14em;color:var(--tx2);border-left:1px dashed color-mix(in srgb,var(--tx2) 30%,transparent)}
#${R} .wk-pin{position:absolute;bottom:0;width:2px;height:var(--h);background:linear-gradient(to top,var(--bca),transparent);opacity:0;animation:bp-in .6s both;animation-delay:calc(.3s + var(--i,0)*.1s)}
#${R} .wk-pin.py{width:8px;margin-left:-4px;border-radius:4px 4px 0 0;background:linear-gradient(to top,var(--bca),color-mix(in srgb,var(--bca) 20%,transparent))}#${R} .wk-pin.cb{background:linear-gradient(to top,var(--gold),transparent)}
#${R} .wk-pin span{position:absolute;bottom:100%;left:6px;white-space:nowrap;font:500 12px var(--mono,monospace);color:var(--tx);transform:rotate(-28deg);transform-origin:left bottom}
#${R} .wk-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}#${R} .wk-card{border:1px solid color-mix(in srgb,var(--bca) 40%,transparent);border-top:4px solid var(--bca);border-radius:12px;padding:14px 16px;opacity:0;animation:bp-in .6s both;animation-delay:calc(.3s + var(--i,0)*.15s)}
#${R} .wk-card h4{margin:0 0 6px;font:600 20px Georgia,serif;color:var(--tx)}#${R} .wk-card p{margin:4px 0;font:500 15px/1.4 var(--mono,monospace);color:var(--tx2)}
#${R} .wk-day.on{color:var(--tx);background:color-mix(in srgb,var(--bca) 22%,transparent);border-radius:4px}#${R} .wk-pin.off{filter:grayscale(1);opacity:.25!important}
#${R} .wk-line{font-size:clamp(16px,1.4vw,21px);line-height:1.45;color:var(--tx);margin:0 0 12px;opacity:0;animation:bp-in .6s both;animation-delay:calc(.4s + var(--i,0)*.3s)}
`;

// ── THE CHAIN FILM (owner, 28 Nov 2026: the week's chain fly-by lasted 13 s and said "on Friday ...; by Friday ..."). One stop per session of the week, each judged on that
// session's own 1-day moves (the HUD's daily scrub, win.deskChainData(1, date): nothing after the date is used), compared with the session before. Pure: the HUD passes the links. ──
const linkSay = t => String(t ?? '').replace(/\s*→\s*/g, ' to ').replace(/\s+/g, ' ').trim();
const NODE_SAY = { nq: 'the Nasdaq', spx: 'the S&P 500', dxy: 'the dollar index', vix: 'the VIX', move: 'the MOVE index', oil: 'oil', gold: 'gold', copper: 'copper', btc: 'bitcoin', bei: 'inflation expectations', real: 'the real yield', us2y: 'the US two-year yield', us10y: 'the US ten-year yield', us30y: 'the US thirty-year yield', tp10: 'the term premium on ten-year Treasuries', hy: 'high-yield credit spreads', ccc: 'CCC credit spreads', emoas: 'emerging-market credit spreads', emdollar: 'the dollar against emerging-market currencies', smh: 'chip stocks', xle: 'energy stocks', xlre: 'property stocks', funding: 'overnight funding', crack: 'the crack spread', giltgap: 'the gilt-Treasury gap', bundgap: 'the Bund-Treasury gap', jgbgap: 'the JGB-Treasury gap', audusd: 'AUDUSD', usdcad: 'USDCAD', usdjpy: 'USDJPY', gbpusd: 'GBPUSD', eurusd: 'EURUSD' };
const nodeSay = (k, lbl) => { const x = NODE_SAY[k]; if (x && /^[A-Z]{6}$/.test(x)) return name(x); return x ?? String(lbl ?? k).replace(/\s*\([^)]*\)/g, '').toLowerCase(); };
function deltaSay(e) {
  const v = +e.delta, dir = v > 0 ? 'up' : 'down', a = Math.abs(v);
  if (e.unit === 'pct') return `${dir} ${pctWords(v)}`;
  if (e.unit === 'bp') return `${dir} ${bpWords(a)}`;
  if (e.unit === 'usd') return `${dir} ${a >= 10 ? Math.round(a) : a.toFixed(1)} dollars a barrel`;
  return `${dir} ${a >= 10 ? Math.round(a) : a.toFixed(1)} points`;
}
const chainCounts = links => { const n = { holding: 0, broken: 0 }; for (const l of links) if (l.verdict === 'holding' || l.verdict === 'broken') n[l.verdict]++; return { holding: n.holding, broken: n.broken, judged: n.holding + n.broken, brokenShort: links.filter(l => l.verdict === 'broken').map(l => l.short ?? l.id) }; };
/** The node that moved furthest beyond its own noise floor on a day: { key, label, unit, delta, ratio } or null. A node whose last print is older than the day (FRED on a US holiday) is not that day's move. */
function topNode(links, date = null) {
  let best = null;
  for (const l of links) for (const e of [l.a, l.b]) { if (!e?.key || !e.moved || !fin(e.delta) || !(e.floor > 0) || (date && e.asOf && String(e.asOf).slice(0, 10) < date)) continue; const ratio = Math.abs(e.delta) / e.floor; if (!best || ratio > best.ratio) best = { key: e.key, label: e.label, unit: e.unit, delta: +e.delta, ratio: Math.round(ratio * 10) / 10 }; }
  return best;
}
/**
 * frames = [{ date, links }] (evaluated 1-day chains, any order; a session before `from` is the baseline Monday is compared with). week5 = the 5-session chain at the week's end
 * (links) or null. Returns { days: [{ date, holding, broken, judged, brokenShort, broke, healed, top }], base, week5, net: { broke, healed } } or null with fewer than two sessions.
 */
export function chainFilm(frames, { from = null, week5 = null } = {}) {
  const fs = (frames ?? []).filter(f => /^\d{4}-\d{2}-\d{2}$/.test(String(f?.date)) && Array.isArray(f.links) && f.links.length).sort((a, b) => (a.date < b.date ? -1 : 1));
  const base = from ? [...fs].reverse().find(f => f.date < from) ?? null : null, run = fs.filter(f => !from || f.date >= from);
  if (run.length < 2) return null;
  const byId = links => Object.fromEntries(links.map(l => [l.id, l]));
  const days = []; let prev = base;
  for (const f of run) {
    const pm = prev ? byId(prev.links) : null, broke = [], healed = [];
    if (pm) for (const l of f.links) { const was = pm[l.id]?.verdict; if (!was) continue; if (l.verdict === 'broken' && was !== 'broken') broke.push(l.short ?? l.id); else if (was === 'broken' && l.verdict === 'holding') healed.push(l.short ?? l.id); }
    days.push({ date: f.date, ...chainCounts(f.links), broke: pm ? broke : null, healed: pm ? healed : null, top: topNode(f.links, f.date) });
    prev = f;
  }
  const a = new Set(run[0].links.filter(l => l.verdict === 'broken').map(l => l.short ?? l.id)), z = new Set(run[run.length - 1].links.filter(l => l.verdict === 'broken').map(l => l.short ?? l.id));
  return { days, base: base ? { date: base.date, ...chainCounts(base.links) } : null, week5: Array.isArray(week5) && week5.length ? chainCounts(week5) : null, net: { broke: [...z].filter(x => !a.has(x)), healed: [...a].filter(x => !z.has(x)) } };
}
const linkList = (xs, verb) => { const n = xs.length; if (!n) return ''; const said = xs.slice(0, 2).map(x => `the ${linkSay(x)} link`); return `${list(n > 2 ? [...said, `${numWord(n - 2)} more`] : said)} ${verb}`; };
/** One stop's line: what broke or healed against the session before, the counts, and the day's biggest move against its noise floor. */
export function chainStopText(d, { first = false, i = 0 } = {}) {
  const t = [], ch = [d.broke?.length ? linkList(d.broke, 'broke') : '', d.healed?.length ? linkList(d.healed, 'held again') : ''].filter(Boolean);
  const lead = `${wday(d.date)}${first ? ', the first session' : ''}: `, counts = `${d.holding} held, ${d.broken} broken.`;
  t.push(ch.length ? `${lead}${list(ch)}; ${counts}` : d.broke ? `${lead}no link broke or held again; ${counts}` : `${lead}${counts}`);
  if (d.top) {
    const who = nodeSay(d.top.key, d.top.label), mv = deltaSay(d.top), x = d.top.ratio >= 10 ? Math.round(d.top.ratio) : d.top.ratio.toFixed(1);
    // one shape per stop of the film, so five sessions are not five copies of one sentence (owner, 28 Nov 2026: "x ran, y ran, z ran")
    const say = [`Biggest move: ${who}, ${mv}, ${x} times its noise.`, `The day's big mover was ${who}, ${mv}: ${x} times its noise floor.`, `${cap1(who)} led the moves, ${mv}, about ${x} times what counts as noise for it.`,
      `Nothing moved further past its noise than ${who}, ${mv}, at ${x} times.`, `The standout was ${who}, ${mv}, ${x} times its own noise.`];
    t.push(say[((i % say.length) + say.length) % say.length]);
  }
  return t.join(' ');
}

// ── central-bank events and next decisions, said and shown ──
const CB_EV_SAY = [[/monetary policy report hearings?/i, 'Monetary Policy Report hearings'], [/meeting accounts/i, 'meeting accounts'], [/financial stability report/i, 'Financial Stability Report'], [/fpc statement/i, 'Financial Policy Committee statement'], [/minutes/i, 'minutes'], [/beige book/i, 'Beige Book'], [/bulletin/i, 'Bulletin']];
/** The events worth a spoken line: hearings, accounts, statements and reports before minutes, the Beige Book and bulletins; one per bank and time. */
function cbEvPick(evs, n = 3) {
  const pri = e => { const i = CB_EV_SAY.findIndex(([re]) => re.test(e.event)); return i < 0 ? CB_EV_SAY.length : i; };
  const seen = new Set(), out = [];
  for (const e of [...evs].sort((a, b) => pri(a) - pri(b) || a.ms - b.ms)) { const k = `${e.ccy}|${e.ms}`; if (seen.has(k)) continue; seen.add(k); out.push(e); if (out.length >= n) break; }
  return out.sort((a, b) => a.ms - b.ms);
}
const CB_OWNER = { GBP: "the Bank of England's", EUR: "the ECB's", USD: "the Fed's", JPY: "the Bank of Japan's", AUD: "the RBA's", NZD: "the RBNZ's", CAD: "the Bank of Canada's", CHF: "the SNB's" };
const cbEvSay = e => { const hit = CB_EV_SAY.find(([re]) => re.test(e.event)); return hit ? `${CB_OWNER[e.ccy] ?? ''} ${hit[1]}`.trim() : clean(e.event); };
/** What the futures price for a bank's next meeting, in words ('' when no contract covers it). PRICED, NOT FORECAST. */
export function pricedSay(x) {
  const p = x?.priced; if (!p || !fin(p.bp)) return '';
  if (p.kind === 'meeting') return p.bp === 0 ? 'futures price no change at that meeting' : `futures price about ${bpWords(p.bp)} of ${p.bp > 0 ? 'hikes' : 'cuts'} at that meeting`;
  const where = p.bp === 0 ? 'at the policy rate' : `${bpWords(p.bp)} ${p.bp > 0 ? 'above' : 'below'} the policy rate`;
  return p.kind === 'month' ? `the ${p.monthName} contract sits ${where}` : `the strip to ${p.monthName} ${p.year} sits ${where}`;
}
const pricedFig = x => { const p = x?.priced; if (!p || !fin(p.bp)) return 'not priced here'; const b = `${p.bp > 0 ? '+' : p.bp < 0 ? '−' : ''}${Math.abs(p.bp)} bp`; return p.kind === 'meeting' ? `${b} at the meeting` : `${b} by ${String(p.monthName).slice(0, 3).toUpperCase()}${p.kind === 'strip' ? ` ${String(p.year).slice(2)}` : ''}`; };

// ── THE WEEK AHEAD, explained (owner, 29 Nov 2026: the first Sunday run lasted 2 min 50 s and listed the week without explaining it). Plain English for a lay listener, and still
// description only: what each release measures and why markets watch it, the published consensus, what is priced, the scheduled events, and the desk's own history labelled with its
// Evidence Book grade. Never a direction, a call or a forecast. ──
/** What a release measures and why markets watch it, for the ear: [test(event, ccy), text]. The first match wins; a release with no entry is named, not explained. */
export const RELEASE_EXPLAIN = [
  [(e, c) => c === 'USD' && /non-?farm|payrolls/i.test(e), 'Nonfarm payrolls is the monthly count of jobs American employers added, leaving out farms. It is the broadest single read on the US jobs market. Markets watch it because a strong or weak jobs market feeds into wages, spending and, in the end, inflation, and so into what the Fed does with interest rates.'],
  [(e, c) => /\bcore pce\b|\bpce price/i.test(e), 'The PCE price index tracks what American households pay for goods and services. The core version leaves out food and energy, and it is the inflation gauge the Fed itself prefers, which is why rate markets watch it so closely.'],
  [(e, c) => /\bcpi\b|consumer price/i.test(e), c => `The consumer price index tracks the cost of a typical basket of goods and services in ${CCY_SAY[c] ?? 'that economy'}. It is the headline measure of inflation. Central banks set interest rates to hold inflation near their target, so a reading away from the consensus can change what markets price for rates.`],
  [(e, c) => /\bism\b|\bpmi\b/i.test(e), 'This is a survey of purchasing managers, the people who order materials and services for their firms. A reading above 50 means activity is growing; below 50, shrinking. It comes out early in the month, so it is one of the first looks at how the economy is doing.'],
  [(e, c) => /\bgdp\b/i.test(e), c => `Gross domestic product is the total output of ${CCY_SAY[c] ?? 'the economy'}: the broadest measure of whether the economy is growing. It arrives after the quarter has ended, so markets often know much of it already from other data.`],
  [(e, c) => /retail sales/i.test(e), 'Retail sales measures how much shoppers spent in stores and online over the month. Consumer spending is the largest part of most rich economies, so it is a quick read on demand.'],
  [(e, c) => /jobless claims|unemployment claims/i.test(e), 'Jobless claims counts the people who filed for unemployment benefit for the first time in the past week. It is the most frequent read on the US jobs market, out every Thursday.'],
  [(e, c) => /employment change/i.test(e), c => `This is the monthly jobs count for ${CCY_SAY[c] ?? 'that economy'}: how many people gained or lost work, with the unemployment rate alongside. It is that country's equivalent of the US payrolls report.`],
  [(e, c) => /\bppi\b|producer price/i.test(e), 'Producer prices track what firms receive for the goods they sell. They can show price pressure building before it reaches the shops.'],
  [(e, c) => /jolts|job openings/i.test(e), 'The JOLTS report counts job openings across the US: a read on how much demand for workers there is.'],
  [(e, c) => /unemployment rate/i.test(e), c => `The unemployment rate is the share of people in ${CCY_SAY[c] ?? 'the economy'} who want work and cannot find it.`],
];
export function explainSay(event, ccy) { const hit = RELEASE_EXPLAIN.find(([t]) => t(String(event ?? ''), ccy)); return hit ? (typeof hit[1] === 'function' ? hit[1](ccy) : hit[1]) : ''; }
/** A calendar figure for the ear: "90K" is "90 thousand", "-4.7K" is "minus 4.7 thousand", "4.1%" is "4.1 percent". */
export function figSay(v) {
  const t = String(v ?? '').trim(); if (!t) return '';
  const m = t.match(/^([+-]?)(\d+(?:\.\d+)?)\s*([KMBT%])?$/i); if (!m) return clean(t);
  const unit = { K: ' thousand', M: ' million', B: ' billion', T: ' trillion', '%': ' percent' }[String(m[3] ?? '').toUpperCase()] ?? '';
  return `${m[1] === '-' ? 'minus ' : ''}${m[2]}${unit}`;
}
const FAMILY_SAY = { NFP: 'payrolls', CPI: 'CPI', PCE: 'PCE', RETAIL: 'retail sales', FOMC: 'Fed', ECB: 'ECB', BOE: 'Bank of England', BOJ: 'Bank of Japan' };
const monthYear = iso => { const d = D(String(iso).slice(0, 10)); return `${MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const BANK_SAY = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', AUD: 'the RBA', NZD: 'the RBNZ', CAD: 'the Bank of Canada', CHF: 'the SNB' };
/** The consensus and the previous print, said once: "Economists expect 90 thousand, after 165 thousand last time." */
function consensusSay(x, i = 0) {
  const f = figSay(x.forecast), p = figSay(x.previous);
  if (f && p) return [`Economists expect ${f}, after ${p} last time.`, `The consensus is ${f}; the previous reading was ${p}.`, `Forecasters have pencilled in ${f}, against ${p} last time.`][i % 3];
  if (f) return `The published consensus is ${f}.`;
  if (p) return `There is no published consensus in our calendar; last time it came in at ${p}.`;
  return '';
}
/** The desk's own history for a release family: the usual 30-minute move after it, for the market that moves most against an ordinary half hour. History with its count. */
function histSay(h, i = 0) {
  if (!h || !fin(h.abs30) || !fin(h.x30)) return '';
  const fam = FAMILY_SAY[h.family] ?? h.family, since = h.from ? ` since ${monthYear(h.from)}` : '', who = name(h.key), size = timesWords(h.x30) === 'about' ? 'about an ordinary half hour' : `about ${timesWords(h.x30)} an ordinary half hour`;
  return [`In the desk's release history, ${h.n} ${fam} releases${since}, ${who} has usually covered about ${pctWords(h.abs30)} in the half hour after the number: ${size}, the most of the markets we follow. That is size, not direction.`,
    `Across the ${h.n} ${fam} releases the desk has recorded${since}, the typical half hour afterwards took ${who} about ${pctWords(h.abs30)}, ${size}. Size only; it says nothing about which way.`,
    `History for this one: over ${h.n} past releases${since}, the half hour after it has typically carried ${who} about ${pctWords(h.abs30)}, ${size}. That measures how far, not which way.`][i % 3];
}
const SAME_MINUTE = ['Out at the same minute', 'Alongside it', 'In the same release'];
/** A release name inside a sentence: ordinary words in lower case, acronyms kept ("Average Hourly Earnings (YoY)" is "average hourly earnings over the year"). */
const lc = n => clean(n).replace(/\s*\(YoY\)/i, ' over the year').replace(/\s*\(MoM\)/i, ' over the month').replace(/\b([A-Z])([a-z]+)\b/g, (m, p, q) => p.toLowerCase() + q);
const alsoSay = y => { const n = lc(y.event); return `${/^(average|unemployment|employment|trade|current|core)/.test(n) ? 'the ' : ''}${n}`; };
// THE RELEASE SCENARIOS (owner 2026-12-13, js/core/releaseScenarios.js; the Letter's "Above or Below" page reads the same rows): which way the release's main market
// went in the first 30 minutes after a beat and after a miss, with the count, and always the tested line that it has not held to the close. History, never a call.
const scenOf = (a, x) => (a.scenarios?.rows ?? []).find(y => y.ccy === x.ccy && Date.parse(y.at) === x.ms) ?? null;
const SC_CAVEAT = ['Those moves are counted from just before the print, so they show how the news was priced, not a move anyone could have joined: in our tests, joining it fifteen minutes in made nothing by the close.', 'Counted from just before the print, mind: that is how the news was priced, and in our tests joining the move fifteen minutes later made nothing by the close.', 'That is how the news was priced in the first minutes; in our tests, joining the move fifteen minutes in made nothing by the close.'];
export function scenarioSay(sc, i = 0) {
  if (!sc?.direction || !(sc.cases ?? []).length) return '';
  const mk = sc.direction.id === 'gold' ? 'gold' : sc.direction.id === 'nq' ? 'the Nasdaq' : sc.direction.id === 'spx500' ? 'the S and P 500' : sc.direction.id === 'uk100' ? 'the FTSE' : sc.direction.id === 'de30' ? 'the DAX' : label(String(sc.direction.id).toUpperCase());
  const part = c => { const n = c.up + c.down, k = Math.max(c.up, c.down); if (!(n > 0) || k / n < 2 / 3) return `${mk} went both ways`; return `${mk} ${c.up >= c.down ? 'rose' : 'fell'} in the first half hour ${numWord(k)} times out of ${numWord(c.n)}`; };
  const hot = sc.cases.find(c => c.case === 'hot'), cold = sc.cases.find(c => c.case === 'cold'), w = !sc.raw && /JOBS$|^NFP$/.test(sc.family ?? '') ? ['stronger', 'weaker'] : ['above', 'below'];      // the release book counts raw beats (actual above forecast)
  if (!hot || !cold) return '';
  const t = [`On our stored history: after a print ${w[0]} than forecast, ${part(hot)}; after one ${w[1]}, ${part(cold)}.`];
  return `${t[0]} ${SC_CAVEAT[i % SC_CAVEAT.length]}`;
}
export function cbRecordSay(sc) {
  const r = sc?.record; if (!r || !(r.n >= 6)) return '';
  const off = r.above + r.below, since = String(r.first ?? '').slice(0, 4), b = sc.bank ?? 'the bank';
  return off === 0 ? `In the ${numWord(r.n)} decisions on our records since ${since}, ${b} has always matched the consensus.` : `On our records since ${since}, ${b} has matched the consensus ${numWord(r.inline)} times out of ${numWord(r.n)}.`;
}
/** One scene per big release: what it is, why markets care, the consensus and the previous print, the other prints at that minute, and the desk's history after it. */
function whyScenes(a) {
  const ex = (a.explain ?? []).filter(x => explainSay(x.event, x.ccy) || x.hist).slice(0, 3); if (!ex.length) return null;
  const dates = [0, 1, 2, 3, 4].map(k => isoAdd(a.from, k));
  return ex.map((x, i) => {
    const t = [`${i === 0 ? 'The big releases, one at a time. ' : ''}${cap1(evSay(x))}, out on ${wday(x.date)} at ${x.time}.`, explainSay(x.event, x.ccy), consensusSay(x, i)];
    const also = (x.also ?? []).filter(y => figSay(y.forecast)).slice(0, 3).map(y => `${alsoSay(y)}, forecast at ${figSay(y.forecast)}`);
    if (also.length) t.push(`${SAME_MINUTE[i % 3]}: ${list(also)}.`);
    t.push(histSay(x.hist, i));
    t.push(scenarioSay(scenOf(a, x), i));
    const rows = [[`${shortDay(x.date)} ${x.time} UK`, `${x.ccy}`], ['CONSENSUS', x.forecast ?? '–'], ['PREVIOUS', x.previous ?? '–'], ...(x.also ?? []).slice(0, 3).map(y => [String(y.event).slice(0, 28), `${y.forecast ?? '–'} (prev ${y.previous ?? '–'})`]),
      ...(x.hist ? [[`USUAL 30 MIN · ${label(x.hist.key)}`, `±${x.hist.abs30}% · ${timesFig(x.hist.x30)} a normal 30m`], ['HISTORY', `${x.hist.n} releases${x.hist.from ? ` since ${String(x.hist.from).slice(0, 7)}` : ''}`]] : [])];
    const html = `<div class="bp-grid bp-g2"><section class="bp-box"><h3>${esc(String(x.event).toUpperCase().slice(0, 40))}</h3>${rowsHtml(rows)}</section><section class="bp-box"><h3>THE WEEK</h3>${timelineHtml(a.events ?? [], dates, { pylons: true, focus: x.date })}</section></div><div class="bp-foot">Consensus and previous as the calendar publishes them. The usual move is the median absolute 30-minute move over the desk's past releases of this family, against an ordinary half hour of the four weeks before. Size, not direction.</div>`;
    return { id: 'wawhy', title: `Why it matters · ${String(x.event).slice(0, 30)}`, view: 'globe', cam: { region: 'world' }, text: t.filter(Boolean).join(' '), panel: panel('wawhy', a.label, `Why it matters: ${x.ccy} ${x.event}`.slice(0, 60), html), figure: x.hist ? { value: timesFig(x.hist.x30), label: `${label(x.hist.key)} · usual 30 min` } : { value: x.time, label: `UK · ${wday(x.date).toUpperCase()}` } };
  });
}
/** The day-by-day walk, Monday to Friday: one stop per day with anything on it, the timeline lit on that day; quiet days said once. */
function dayScenes(a) {
  const dates = [0, 1, 2, 3, 4].map(k => isoAdd(a.from, k)), ev = a.events ?? [], cbe = [...(a.cbEvents?.events ?? []), ...(a.cbEvents?.speakers ?? [])], hol = a.closures ?? [];
  const cotDay = a.cot?.next && !a.cot.next.out && dates.includes(a.cot.next.release) ? a.cot.next.release : null;
  const stops = [], quiet = [];
  const OPEN = [d => `${wday(d)}, the ${ORD[D(d).getUTCDate()]}.`, d => `On to ${wday(d)}.`, d => `${wday(d)} next.`, d => `Then ${wday(d)}.`, d => `And finally ${wday(d)}.`];
  let k = 0;
  for (const d of dates) {
    const t = [], groups = [];
    for (const x of ev.filter(y => y.date === d)) { const g = groups.find(q => q.ms === x.ms && q.ccy === x.ccy); if (g) g.rows.push(x); else groups.push({ ms: x.ms, ccy: x.ccy, time: x.time, rows: [x] }); }
    for (const g of groups) {
      const lead = [...g.rows].sort((p, q) => (q.cb ? 3 : q.tier1 ? 2 : q.big ? 1 : 0) - (p.cb ? 3 : p.tier1 ? 2 : p.big ? 1 : 0))[0];
      const jobs = /payrolls|employment/i.test(lead.event), what = lead.cb ? `${BANK_SAY[lead.ccy] ?? evSay(lead)}'s rate decision` : g.rows.length > 2 || (jobs && g.rows.length > 1) ? `the ${WHERE[g.ccy] ?? g.ccy} ${jobs ? 'jobs report' : 'data'}, headed by ${lc(lead.event)}` : list(g.rows.map(evSay));
      const asia = +g.time.slice(0, 2) < 7 ? ', in the Asian session' : '', same = groups.indexOf(g) > 0 && groups[groups.indexOf(g) - 1].time === g.time;
      t.push(same ? `At the same minute, ${what}.` : [`${cap1(what)} is due at ${g.time} UK time${asia}.`, `At ${g.time}${asia}, ${what}.`, `${g.time} brings ${what}${asia}.`][k++ % 3]);
    }
    const c = cbe.filter(x => x.date === d).slice(0, 2);
    if (c.length) t.push(`From the central banks: ${list(c.map(x => `${x.speech ? clean(x.event).replace(/\bSpeaks\b/i, 'speaking') : cbEvSay(x)} at ${x.time}`))}.`);
    for (const h of hol.filter(x => x.date === d)) t.push(`${h.market} has ${/early|half/i.test(h.kind ?? '') ? 'a half day' : 'a holiday'}: ${h.name}.`);
    if (d === cotDay) t.push('In the evening, UK time, the CFTC publishes its delayed positioning report.');
    const nextWd = isoAdd(d, D(d).getUTCDay() === 5 ? 3 : 1);
    if (nextWd.slice(5, 7) !== d.slice(5, 7)) t.push(`It is also the last trading day of ${MONTH[D(d).getUTCMonth()]}: a month end.`);
    else if (+d.slice(8) <= 3 && !dates.some(x => x < d && x.slice(5, 7) === d.slice(5, 7))) t.push(`It is the first trading day of ${MONTH[D(d).getUTCMonth()]}.`);
    if (!t.length) { quiet.push(d); continue; }
    stops.push({ d, t });
  }
  if (!stops.length) return null;
  return stops.map((s, i) => {
    const listRows = ev.filter(x => x.date === s.d).slice(0, 8).map(x => [`${x.time} ${x.ccy}`, String(x.event).slice(0, 34)]).concat(cbe.filter(x => x.date === s.d).slice(0, 3).map(x => [`${x.time} ${x.ccy}`, String(x.event).slice(0, 34)]));
    const head = i === 0 ? `Now the week day by day, in UK time. ${quiet.length ? `${list(quiet.map(wday))} ${quiet.length === 1 ? 'has' : 'have'} nothing high-impact scheduled. ` : ''}` : '';
    return { id: 'waday', title: `Day by day · ${wday(s.d)}`, view: 'globe', cam: { region: 'world' }, dayFocus: s.d,
      text: `${head}${(i > 0 && i === stops.length - 1 ? OPEN[OPEN.length - 1] : OPEN[i % (OPEN.length - 1)])(s.d)} ${s.t.join(' ')}`,
      panel: panel('waday', a.label, `Day by day · ${cardDate(s.d)}`, `${timelineHtml(ev, dates, { pylons: true, focus: s.d })}${listRows.length ? `<div class="bp-box">${rowsHtml(listRows)}</div>` : ''}<div class="bp-foot">UK time. The lit day is the one being described.</div>`),
      figure: { value: String(ev.filter(x => x.date === s.d).length), label: `high-impact · ${wday(s.d).slice(0, 3).toUpperCase()}` } };
  });
}

// ── scene builders: each returns { id, title, view, cam, text, panel, figure } or null ──
const SC = (id, title, text, pnl, figure = null, view = 'globe', cam = { region: 'world' }) => (text ? { id, title, view, cam, text, panel: pnl, figure } : null);
export const WEEK_SCENES = {
  // the opening fly-through: the macro chain across the week (the HUD's own chainfly hologram); the counts come from the stored day records
  // THE CHAIN FLY-BY: one stop per session (Monday to Friday) on the chain as it stood that day, each its own line so the camera holds for the spoken length, then a wide shot with
  // the week's net change. Without the HUD's daily chain (w.film) it falls back to the stored day records, and never names a day it has no reading for.
  wkchain(w, have) {
    const fly = have('chainfly') ? 'chainfly' : have('reactor') ? 'reactor' : 'skyline', wide = have('reactor') ? 'reactor' : have('orbit') ? 'orbit' : fly;
    const f = w.film;
    if (f?.days?.length >= 2) {
      const stops = f.days.map((d, i) => ({ id: 'wkchain', title: `The chain · ${wday(d.date)}`, view: fly, cam: { drift: true }, chainDate: d.date, panel: null,
        text: `${i === 0 ? `The chain, one stop per session, each judged on that day's own moves. ` : ''}${chainStopText(d, { first: i === 0 && wday(d.date) !== 'Monday', i })}`,
        figure: { value: `${d.holding} / ${d.broken}`, label: `${wday(d.date).slice(0, 3).toUpperCase()} · held / broken` } }));
      const a = f.days[0], z = f.days[f.days.length - 1], n = f.net ?? { broke: [], healed: [] }, t = [];
      const bare = (xs, verb) => { const said = xs.slice(0, 2).map(linkSay); return `${list(xs.length > 2 ? [...said, `${numWord(xs.length - 2)} more`] : said)} ${verb}`; };
      t.push(`The week as a whole, ${wday(a.date)} to ${wday(z.date)}: ${n.broke.length || n.healed.length ? [n.broke.length ? bare(n.broke, 'broke') : '', n.healed.length ? bare(n.healed, 'held again') : ''].filter(Boolean).join('; ') : 'the same links ended the week broken as started it'}.`);
      if (f.week5) t.push(`Over the five sessions as one window, ${f.week5.holding} link${f.week5.holding === 1 ? '' : 's'} held and ${f.week5.broken} ${f.week5.broken === 1 ? 'was' : 'were'} broken.`);
      stops.push({ id: 'wkchain', title: 'The chain · the week', view: wide, cam: { drift: true }, chainDate: f.week5 ? 'week5' : z.date, panel: null, text: t.join(' '), figure: { value: `${n.broke.length} / ${n.healed.length}`, label: 'broke / held again, Mon→Fri' } });
      return stops;
    }
    const c = w.chain; if (!c?.days?.length) return null;
    const a = c.days[0], z = c.days[c.days.length - 1], t = [];
    if (c.days.length >= 2 && a.date !== z.date) t.push(`The macro chain across the week: on ${wday(a.date)}${a.date !== w.from ? ', the first day on record' : ''}, ${a.holding ?? 0} links held and ${a.broken ?? 0} were broken; by ${wday(z.date)}, ${z.holding ?? 0} held and ${z.broken ?? 0} were broken.`);
    else t.push(`The macro chain over the week: by ${wday(z.date)}, ${z.holding ?? 0} links held and ${z.broken ?? 0} were broken. That is the only reading on record for the week, so there is no start-of-week comparison.`);
    if (c.days.length >= 2 && (c.broke.length || c.healed.length)) t.push(`${c.broke.length ? `${cap1(numWord(c.broke.length))} broke during the week${c.broke[0] ? `, among them ${linkSay(clean(c.broke[0]))}` : ''}` : 'None broke during the week'}${c.healed.length ? `, and ${numWord(c.healed.length)} healed` : ''}.`);
    return { id: 'wkchain', title: 'The chain across the week', view: fly, cam: { drift: true }, text: t.join(' '), panel: null, figure: c.days.length >= 2 ? { value: `${c.broke.length} / ${c.healed.length}`, label: 'broke / healed' } : { value: `${z.holding ?? 0} / ${z.broken ?? 0}`, label: 'held / broken' } };
  },
  wkcandles(w) {
    const m = w.moves ?? [], b = w.breadth; if (m.length < 3 || !b) return null;
    // owner, 28 Nov 2026: "x ran, y ran, z ran": the movers are said as speech (a family moving together is one sentence), the exact multiple once, the rest in words
    const v = voice(w.to, 'wkcandles');
    const t = [`Over the week, ${b.up} of ${b.n} markets rose and ${b.dn} fell, and ${countWord(b.wide)} covered more ground than in a usual week.`];
    const top = m.slice(0, 3).map(x => ({ key: x.key, name: name(x.key), dir: x.oc, p: pctWords(x.oc), x: x.moveX, exact: timesWords(x.moveX) === 'about' ? 'about its usual weekly move' : `${timesWords(x.moveX)} its usual weekly move` }));
    t.push(...moversSay(top, v, { unit: 'week' }));
    const wide = [...m].sort((p, q) => q.rangeX - p.rangeX)[0]; if (wide && wide.rangeX >= 1.3) t.push(`The widest range belonged to ${name(wide.key)}: ${v.size(wide.rangeX, 'week')} from high to low.`);
    return SC('wkcandles', 'The week as candles', t.join(' '), panel('wkcandles', w.label, 'The week as candles', candlesHtml(m)), { value: timesFig(m[0].moveX), label: `${label(m[0].key)} vs usual week` }, 'globe', { region: 'world' });
  },
  wkheat(w) {
    const d = w.days ?? []; if (!d.length) return null;
    // one shape per day, the exact multiple said once (the heat-strip carries every number on screen)
    const v = voice(w.to, 'wkheat'), shapes = [(D, n, mv, sz) => `${D} belonged to ${n}, which ${mv}, ${sz}.`, (D, n, mv, sz) => `On ${D}, ${n} ${mv}, ${sz}.`, (D, n, mv, sz) => `${D}'s big mover was ${n}: it ${mv}, ${sz}.`,
      (D, n, mv, sz) => `Then ${D}: ${n} ${mv}, ${sz}.`, (D, n, mv, sz) => `And on ${D}, ${n} ${mv}, ${sz}.`];
    const t = ['Day by day.', ...d.map((x, i) => { const sh = i === 0 ? shapes[0] : i === d.length - 1 && d.length > 2 ? shapes[4] : v.pick(shapes.slice(1, 4));
      return sh(wday(x.date), name(x.key), v.move(x.oc > 0 ? 'up' : 'down', x.x, pctWords(x.oc)), v.size(x.x, 'day', timesWords(x.x) === 'about' ? 'about its usual day' : `${timesWords(x.x)} its usual day`)).replace(/^([a-z])/, c => c.toUpperCase()); })];
    return SC('wkheat', 'Day by day', t.join(' '), panel('wkheat', w.label, 'Day by day: the week heat-strip', heatHtml(w)));
  },
  // every high-impact print of the week (owner, 28 Nov 2026: "five high-impact prints" and two described, each "came out, with 0.4 percent expected" and no actual). Prints at the same
  // minute in the same currency are one release (one reaction); each print says its actual, or the group says once that the actual is not in our feed. The four biggest groups are told
  // in full; any others are named.
  wkreleases(w) {
    const rs = (w.releases ?? []).filter(x => !x.cb); if (!rs.length) return null;
    const groups = []; for (const r of rs) { const g = groups.find(x => x.ccy === r.ccy && x.ms === r.ms); if (g) g.rows.push(r); else groups.push({ ccy: r.ccy, ms: r.ms, date: r.date, rows: [r] }); }
    const score = g => Math.max(...g.rows.map(r => (r.tier1 ? 10 : 0) + (fin(r.z) ? Math.abs(r.z) : 0))) + (g.rows[0].react?.[0]?.x30 ?? 0);
    const told = [...groups].sort((a, b) => score(b) - score(a)).slice(0, 4), rest = groups.filter(g => !told.includes(g));
    const t = [`The week's releases: ${numWord(rs.length)} high-impact print${rs.length === 1 ? '' : 's'}${groups.length < rs.length ? `, in ${numWord(groups.length)} release${groups.length === 1 ? '' : 's'}` : ''}.`];
    const v = voice(w.to, 'wkreleases'); let k30 = 0;
    for (const g of told.sort((a, b) => a.ms - b.ms)) {
      const where = WHERE[g.ccy], strip = n => (where && new RegExp(`^${where}\\s+`, 'i').test(n) ? n.replace(new RegExp(`^${where}\\s+`, 'i'), '') : n);
      const one = (r, k) => { const n = k === 0 ? evSay(r) : strip(clean(r.event)), fc = fin(parseFloat(r.forecast)) ? clean(r.forecast) : null;
        if (r.actual == null || r.actual === '') return `${n}${fc ? ` (${fc} expected)` : ''}`;
        const a = clean(r.actual), same = fc && parseFloat(r.actual) === parseFloat(r.forecast);
        return `${n} printed ${a}${fc ? (same ? ', in line with the forecast' : ` against ${fc} expected`) : ''}${fin(r.z) && Math.abs(r.z) >= 1 ? `, a ${Math.abs(r.z).toFixed(1)} standard deviation surprise` : ''}`; };
      const none = g.rows.filter(r => r.actual == null || r.actual === ''), parts = g.rows.map(one), h = g.rows[0].react?.[0], first = g.rows[0];
      const noAct = !none.length ? '' : none.length === g.rows.length ? (g.rows.length === 1 ? '; the actual isn\'t in our feed' : '; the actuals aren\'t in our feed') : `; the actual for ${list(none.map(r => strip(clean(r.event))))} isn't in our feed`;
      const join = a => (a.some(x => x.includes(',')) && a.length > 1 ? `${a.slice(0, -1).join('; ')}; and ${a[a.length - 1]}` : list(a));
      const after = !h ? '' : (k30++ === 0 ? ` In the half hour after, ${name(h.key)} moved ${pctWords(h.m30)}` : ` Over the next thirty minutes, ${name(h.key)} travelled ${pctWords(h.m30)}`)
        + (fin(h.x30) ? `, ${v.size(h.x30, 'half hour', timesWords(h.x30) === 'about' ? 'about an ordinary half hour' : `${timesWords(h.x30)} an ordinary half hour`)}` : '')
        + (fin(h.mClose) ? `; by ${first.closeLabel} it stood ${h.mClose >= 0 ? 'up' : 'down'} ${pctWords(h.mClose)} from the print` : '') + '.';
      t.push(`On ${wday(g.date)}${none.length === g.rows.length ? `, ${join(parts)} ${g.rows.length === 1 ? 'was' : 'were'} released${noAct}` : `, ${join(parts)}${noAct}`}.${after}`);
    }
    if (rest.length) t.push(`Also out: ${list(rest.map(g => `${evSay(g.rows[0])}${g.rows.length > 1 ? ` and ${numWord(g.rows.length - 1)} more` : ''} on ${wday(g.date)}`))}.`);
    const rows = rs.slice(0, 12).map(r => [`${shortDay(r.date)} ${r.time} ${r.ccy} ${String(r.event).slice(0, 30)}`, `${r.actual ?? '–'}${r.forecast != null && r.forecast !== '' ? ` vs ${r.forecast}` : ''}${r.react?.[0] ? ` · ${label(r.react[0].key)} ${pctFig(r.react[0].m30)} 30m` : ''}`]);
    return SC('wkreleases', 'The releases', t.join(' '), panel('wkreleases', w.label, 'The release timeline', `${timelineHtml(rs, w.dates ?? [w.from])}<div class="bp-box">${rowsHtml(rows)}</div><div class="bp-foot">The move in the 30 minutes after each print and to the London close, in the release's home market. What followed is not proof the print caused it.</div>`), { value: String(rs.length), label: 'high-impact prints' });
  },
  // owner, 28 Nov 2026: with no decision the left box sat empty. It now lists the week's central-bank EVENTS (hearings, accounts, statements, speakers) and the NEXT DECISIONS, each
  // bank's next meeting with what the futures price for it, and one line on the soonest.
  wkcb(w) {
    const dec = w.cb?.decisions ?? [], pr = (w.cb?.priced ?? []).filter(p => p.m6 && fin(p.m6.weekBp)), evs = w.cb?.events ?? [], spk = w.cb?.speakers ?? [], nx = w.cb?.next ?? [];
    if (!dec.length && !pr.length && !evs.length && !nx.length) return null;
    const t = [];
    if (dec.length) t.push(`Central banks this week: ${list(dec.map(d => `${d.bank} ${d.actual != null && d.actual !== '' ? `set ${clean(d.actual)}${d.forecast != null && d.forecast !== '' && String(d.forecast) !== String(d.actual) ? ` against ${clean(d.forecast)} expected` : ''}` : `decided${d.forecast ? `, with ${clean(d.forecast)} expected; the decision isn't in our feed` : ''}`}`))}.`);
    else {
      t.push('No G10 central bank decided this week.');
      const ev = cbEvPick(evs).map(e => `${cbEvSay(e)} on ${wday(e.date)}`), nS = w.cb?.speakerCount ?? spk.length;
      if (ev.length || nS) t.push(`On the calendar instead: ${list([...ev, ...(nS ? [`${numWord(nS)} central-bank speaker${nS === 1 ? '' : 's'}`] : [])])}.`);
    }
    if (nx.length) {
      const d0 = nx[0].date, soon = nx.filter(x => x.date === d0), then = nx.filter(x => x.date > d0), d1 = then[0]?.date, after = then.filter(x => x.date === d1);
      t.push(`The next decision${soon.length > 1 ? 's' : ''}: ${list(soon.map(x => x.bank))} on ${spokenDate(d0)}${soon.length === 1 && pricedSay(soon[0]) ? `; ${pricedSay(soon[0])}` : soon.length > 1 && soon.some(pricedSay) ? `. ${cap1(list(soon.filter(pricedSay).slice(0, 2).map(x => `for ${x.bank}, ${pricedSay(x)}`)))}` : ''}${after.length ? `. Then ${list(after.map(x => x.bank))} on ${wday(d1)}` : ''}.`);
    }
    const mv = [...pr].sort((a, b) => Math.abs(b.m6.weekBp) - Math.abs(a.m6.weekBp)).slice(0, 2).filter(p => p.m6.weekBp !== 0);
    if (mv.length) t.push(`Across the week, the biggest change in pricing six months out: ${list(mv.map(p => `${p.bank}, ${p.m6.weekBp > 0 ? 'up' : 'down'} ${bpWords(p.m6.weekBp)}, now ${bpWords(p.m6.bp)} ${p.m6.bp >= 0 ? 'above' : 'below'} the policy rate`))}.`);
    else if (pr.length) t.push('Pricing six months out was little changed over the week.');
    const left = dec.length ? `<h3>DECISIONS THIS WEEK</h3>${rowsHtml(dec.map(d => [`${shortDay(d.date)} ${d.ccy}`, `${d.actual ?? '–'}${d.forecast ? ` (exp ${d.forecast})` : ''}`]))}`
      : `<h3>NO G10 DECISION · CB EVENTS THIS WEEK</h3>${evs.length || spk.length ? rowsHtml([...evs, ...spk].slice(0, 9).sort((a, b) => a.ms - b.ms).map(e => [`${shortDay(e.date)} ${e.time} ${e.ccy}`, String(e.event).slice(0, 40)])) : '<div class="bp-row"><span>None on the calendar</span></div>'}`;
    const next = nx.length ? `<section class="bp-box"><h3>NEXT DECISIONS · WHAT THE FUTURES PRICE</h3>${rowsHtml(nx.slice(0, 8).map(x => [`${shortDay(x.date)} ${x.ccy}`, pricedFig(x), x.priced ? tone(x.priced.bp) : 'tx']))}</section>` : '';
    const bars = pr.length ? `<section class="bp-box"><h3>6-MONTH PRICING · CHANGE ON THE WEEK, BP</h3>${barsHtml(pr.map(p => ({ k: p.ccy, v: p.m6.weekBp })), v => `${v > 0 ? '+' : ''}${v}`, '')}</section>` : '';
    const html = `<div class="bp-grid ${next && bars ? 'bp-g3' : 'bp-g2'}"><section class="bp-box">${left}</section>${next}${bars}</div>${nx.length ? '<div class="bp-foot">Next decisions: each bank\'s next meeting from its own calendar. Priced = the meeting\'s step on the futures path (ECB, BoE, BoJ), else the first contract after the meeting against the policy rate. Priced, not forecast.</div>' : ''}`;
    return SC('wkcb', 'Central banks', t.join(' '), panel('wkcb', w.label, 'Central banks and what is priced', html));
  },
  wkrates(w) {
    const r = w.rates; if (!r || (!r.us2y && !r.g10?.length)) return null;
    const t = [], chg = (x, u = 'bp') => (fin(x) ? `${x > 0 ? 'up' : x < 0 ? 'down' : 'unchanged'}${x ? ` ${u === 'bp' ? bpWords(x) : `${Math.abs(x).toFixed(1)} points`}` : ''}` : '');
    // the core's figures (js/jarvis/helixConsistency.js weekRatesFromCore): each with its own date and its change over five sessions, and the one credit sentence
    const dw = x => (/^\d{4}-\d{2}-\d{2}/.test(String(x?.date ?? '')) ? ` on ${wday(x.date)}` : ''), over = x => (fin(x?.chgBp) ? `, ${chg(x.chgBp)} over five sessions` : '');
    if (r.core && r.us2y) t.push(`The US two-year yield was ${r.us2y.value.toFixed(2)} percent${dw(r.us2y)}${over(r.us2y)}${r.us10y ? `, and the ten-year ${r.us10y.value.toFixed(2)} percent${dw(r.us10y)}${over(r.us10y)}` : ''}.`);
    else if (r.us2y && r.us10y) t.push(`By ${w.to ? wday(w.to) : 'Friday'}'s close, the US two-year yield stood at ${r.us2y.value.toFixed(2)} percent, ${chg(r.us2y.chgBp)}, and the ten-year at ${r.us10y.value.toFixed(2)}, ${chg(r.us10y.chgBp)}.`);
    if (r.core && r.s2s10) t.push(`The two-to-ten curve was at ${r.s2s10.bp} basis points${dw(r.s2s10)}${fin(r.s2s10.chgBp) && r.s2s10.chgBp ? `, ${Math.abs(r.s2s10.chgBp)} ${r.s2s10.chgBp > 0 ? 'steeper' : 'flatter'} over five sessions` : ''}.`);
    else if (r.s2s10 && fin(r.s2s10.chgBp)) t.push(`The two-to-ten curve finished at ${r.s2s10.bp} basis points, ${r.s2s10.chgBp === 0 ? 'unchanged' : `${Math.abs(r.s2s10.chgBp)} ${r.s2s10.chgBp > 0 ? 'steeper' : 'flatter'}`}.`);
    if (r.hy?.line) t.push(r.hy.line);
    else if (r.hy && fin(r.hy.chgBp)) t.push(`High-yield credit spreads ended at ${r.hy.bp} basis points, ${chg(r.hy.chgBp)}.`);
    if (r.vix && fin(r.vix.start)) t.push(`The VIX went from ${r.vix.start} to ${r.vix.value}${r.curve ? `, and finished ${r.curve.inverted ? 'above its three-month, an inverted curve' : 'below its three-month, the usual upward curve'}` : ''}.`);
    const g = (r.g10 ?? []).filter(x => x.ccy !== 'USD' && fin(x.chgBp)).sort((a, b) => Math.abs(b.chgBp) - Math.abs(a.chgBp))[0];
    if (g && Math.abs(g.chgBp) >= 5) t.push(`Among the other G10 short yields, the largest move was the ${WHERE[g.ccy] ?? g.ccy} ${g.tenor === '5y' ? 'five' : 'two'}-year, ${chg(g.chgBp)}.`);
    const rows = [r.us2y && ['US 2Y', `${r.us2y.value.toFixed(2)}%${fin(r.us2y.chgBp) ? ` · ${r.us2y.chgBp > 0 ? '+' : ''}${r.us2y.chgBp} bp` : ''}`, tone(r.us2y.chgBp)], r.us10y && ['US 10Y', `${r.us10y.value.toFixed(2)}%${fin(r.us10y.chgBp) ? ` · ${r.us10y.chgBp > 0 ? '+' : ''}${r.us10y.chgBp} bp` : ''}`, tone(r.us10y.chgBp)],
      r.s2s10 && ['2S10S', `${r.s2s10.bp} bp${fin(r.s2s10.chgBp) ? ` · ${r.s2s10.chgBp > 0 ? '+' : ''}${r.s2s10.chgBp}` : ''}`], r.hy && ['HY OAS', `${r.hy.bp} bp${fin(r.hy.chgBp) ? ` · ${r.hy.chgBp > 0 ? '+' : ''}${r.hy.chgBp}` : ''}`], r.vix && fin(r.vix.start) && ['VIX', `${r.vix.start} → ${r.vix.value}`], r.curve && ['VIX / VIX3M', `${r.curve.vix} / ${r.curve.vix3m} · ${r.curve.inverted ? 'INVERTED' : 'UPWARD'}`]].filter(Boolean);
    const g10 = (r.g10 ?? []).length ? `<section class="bp-box"><h3>G10 SHORT YIELDS · CHANGE ON THE WEEK, BP</h3>${barsHtml(r.g10.map(x => ({ k: x.ccy, v: x.chgBp })), v => `${v > 0 ? '+' : ''}${v}`, '')}</section>` : '';
    const html = `<div class="bp-grid ${g10 ? 'bp-g2' : ''}"><section class="bp-box"><h3>START → END OF THE WEEK</h3>${rowsHtml(rows)}</section>${g10}</div>`;
    return t.length ? SC('wkrates', 'Rates and credit', t.join(' '), panel('wkrates', w.label, 'Rates and credit, start to end', html), r.s2s10 ? { value: `${r.s2s10.bp} bp`, label: '2s10s' } : null) : null;
  },
  wkcot(w) { return cotScene('wkcot', w.cot, w.label, 'Positioning, report on report'); },
  wkscore(w) {
    const s = w.score; if (!s || s.n < 3) return null;
    return SC('wkscore', "Helix's scorecard", `Helix checks its own descriptions against the close. This week, ${s.hit} of ${s.n} checked descriptions held, over ${numWord(s.days.length)} scored day${s.days.length === 1 ? '' : 's'}.`,
      panel('wkscore', w.label, "Helix's own scorecard", `<div class="bp-big">${s.hit} / ${s.n}</div><div class="bp-foot">Descriptions said in the briefings and checked at the close (helix/scores). A calibration of the words, not a trading record.</div>`), { value: `${s.hit} of ${s.n}`, label: 'held at the close' });
  },
  wknext(w) {
    const n = w.next ?? []; if (!n.length) return null;
    return SC('wknext', 'Next week', `Next week's top three: ${list(n.map(e => `${evSay(e)} on ${wday(e.date)} at ${e.time}`))}.`, panel('wknext', w.label, 'Next week, the top three', `<div class="wk-cards">${n.map((e, i) => `<div class="wk-card" style="--i:${i}"><h4>${esc(e.event)}</h4><p>${esc(e.ccy)} · ${esc(shortDay(e.date))} ${esc(e.time)} UK</p></div>`).join('')}</div>`));
  },
  // ── the week ahead ──
  walast(a) {
    const l = a.last; if (!l?.top?.length) return null;
    const t = [`Last week, ${l.breadth ? `${l.breadth.up} of ${l.breadth.n} markets rose` : 'the board was mixed'}; the standout against its usual week was ${name(l.top[0].key)}, which ${voice(a.from, 'walast').move(l.top[0].oc > 0 ? 'up' : 'down', l.top[0].moveX, pctWords(l.top[0].oc))}.`];
    if (l.releases) t.push(`${cap1(numWord(l.releases))} high-impact releases printed.`);
    return SC('walast', 'Last week', t.join(' '), panel('walast', a.label, 'Last week, in brief', `<p class="wk-line">${esc(t.join(' '))}</p>`));
  },
  wacal(a) {
    const ev = a.events ?? []; if (!ev.length) return null;
    const busiest = [...(a.counts?.byDay ?? [])].sort((p, q) => q.n - p.n)[0];
    const t = [`The calendar: ${numWord(ev.length)} high-impact releases between Monday and Friday${busiest?.n ? `, the busiest day ${wday(busiest.date)} with ${numWord(busiest.n)}` : ''}.`];
    const top = a.top ?? []; if (top.length && !(a.explain ?? []).length) t.push(`Ranked by impact: ${list(top.map(e => `${evSay(e)}, ${wday(e.date)} at ${e.time} UK time`))}.`);
    return SC('wacal', 'The calendar', t.join(' '), panel('wacal', a.label, 'The week on the clock: release pylons by impact', `${timelineHtml(ev, [0, 1, 2, 3, 4].map(k => new Date(Date.parse(`${a.from}T12:00:00Z`) + k * 864e5).toISOString().slice(0, 10)), { pylons: true })}<div class="bp-foot">London time. Pylon height is impact: central-bank decisions tallest, then tier-one US prints, then other headline data.</div>`), { value: String(ev.length), label: 'high-impact releases' });
  },
  // owner, 29 Nov 2026: deeper. Each meeting this week with the published consensus, what the futures price three and twelve months out and how that moved over the past week; the
  // week's central-bank speakers and events; then the decisions after this week with what is priced for them. A week with no meeting says so and goes straight to the next ones.
  wacb(a) {
    const m = a.meetings ?? [], nx = (a.nextDecisions ?? []).filter(x => x.date > a.to), spk = a.cbEvents?.speakers ?? [], evs = a.cbEvents?.events ?? [];
    if (!m.length && !nx.length && !spk.length && !evs.length) return null;
    const t = [];
    t.push(m.length ? `Central banks meeting this week: ${list(m.map(x => `${x.bank} on ${wday(x.date)}`))}.` : 'No G10 central bank meets to set rates this week.');
    const bp = v => (v === 0 ? 'right at the policy rate' : `${bpWords(v)} ${v > 0 ? 'above' : 'below'} the policy rate`);
    for (const [i, x] of m.slice(0, 3).entries()) {
      const f = figSay(x.forecast), pv = figSay(x.previous), p = x.priced;
      if (f) t.push(f === pv ? `For ${x.bank}, economists expect no change, with the rate held at ${f}.` : `For ${x.bank}, the consensus is ${f}${pv ? `, from ${pv} now` : ''}.`);
      if (p?.m3) t.push(`Three months out, ${p.m3.bp === 0 ? 'futures price no change from the policy rate' : `futures price ${bpWords(p.m3.bp)} of ${p.m3.bp > 0 ? 'hikes' : 'cuts'}`}${fin(p.m3.weekBp) && p.m3.weekBp ? `; a week ago that price was ${bpWords(Math.abs(p.m3.weekBp))} ${p.m3.weekBp > 0 ? 'lower' : 'higher'}` : ', little changed on the week'}.`);
      if (p?.m12) t.push(`A year out, the strip sits ${bp(p.m12.bp)}${fin(p.m12.weekBp) && p.m12.weekBp ? `, ${bpWords(Math.abs(p.m12.weekBp))} ${p.m12.weekBp > 0 ? 'higher' : 'lower'} than a week ago` : ''}.`);
      { const cr = cbRecordSay(scenOf(a, x)); if (cr) t.push(cr); }
    }
    if (spk.length) t.push(`Speakers on the calendar: ${list(spk.slice(0, 3).map(x => `${clean(x.event).replace(/\s*Speaks\b/i, '')} on ${wday(x.date)} at ${x.time}`))}${spk.length > 3 ? `, and ${numWord(spk.length - 3)} more` : ''}.`);
    const ev = cbEvPick(evs);
    if (ev.length) t.push(`Also from the central banks: ${list(ev.map(e => `${cbEvSay(e)} on ${wday(e.date)}`))}.`);
    if (nx.length) {
      const d0 = nx[0].date, soon = nx.filter(x => x.date <= isoAdd(d0, 3)).slice(0, 4), pr = soon.filter(pricedSay).slice(0, 2);
      t.push(`${m.length ? 'After this week, the next decisions' : 'The next decisions'}: ${list(soon.map(x => `${x.bank} on ${spokenDate(x.date)}`))}.`.replace(/(on \w+day the \w+(?:-\w+)?) of (\w+)(?=,| and)/g, '$1'));
      if (pr.length) t.push(`${cap1(list(pr.map(x => `for ${x.bank}, ${pricedSay(x)}`)))}. That is what is priced, not a forecast.`);
    }
    const sgn = v => `${v > 0 ? '+' : ''}${v}`;
    const cards = m.map((x, i) => `<div class="wk-card" style="--i:${i}"><h4>${esc(x.bank.replace(/^the /, '').toUpperCase())}</h4><p>${esc(shortDay(x.date))} ${esc(x.time)} UK</p>${x.priced?.policy != null ? `<p>Policy ${esc(x.priced.policy)}%</p>` : ''}${x.forecast ? `<p>Consensus ${esc(x.forecast)}${x.previous ? ` (now ${esc(x.previous)})` : ''}</p>` : ''}${x.priced?.m3 ? `<p>3m priced ${esc(sgn(x.priced.m3.bp))} bp${fin(x.priced.m3.weekBp) ? ` (wk ${esc(sgn(x.priced.m3.weekBp))})` : ''}</p>` : ''}${x.priced?.m12 ? `<p>12m priced ${esc(sgn(x.priced.m12.bp))} bp${fin(x.priced.m12.weekBp) ? ` (wk ${esc(sgn(x.priced.m12.weekBp))})` : ''}</p>` : ''}</div>`).join('');
    const side = [...spk, ...evs].sort((p, q) => p.ms - q.ms).slice(0, 6);
    const boxes = `${side.length ? `<section class="bp-box"><h3>SPEAKERS AND EVENTS · UK TIME</h3>${rowsHtml(side.map(e => [`${shortDay(e.date)} ${e.time} ${e.ccy}`, String(e.event).slice(0, 40)]))}</section>` : ''}${nx.length ? `<section class="bp-box"><h3>NEXT DECISIONS · WHAT THE FUTURES PRICE</h3>${rowsHtml(nx.slice(0, 7).map(x => [`${shortDay(x.date)} ${x.ccy}`, pricedFig(x), x.priced ? tone(x.priced.bp) : 'tx']))}</section>` : ''}`;
    const html = `${cards ? `<div class="wk-cards">${cards}</div>` : '<div class="bp-row"><span>NO G10 RATE DECISION THIS WEEK</span></div>'}${boxes ? `<div class="bp-grid ${side.length && nx.length ? 'bp-g2' : ''}">${boxes}</div>` : ''}<div class="bp-foot">Priced, not forecast: the futures strip against the policy rate (3 and 12 months out), and each bank's next meeting from its own calendar.</div>`;
    return SC('wacb', 'Central banks', t.join(' '), panel('wacb', a.label, 'Central banks: meetings, speakers and what is priced', html));
  },
  // the size of a surprise, as far as the desk's validated tests go (surprise-size-pooled-fx): range only. No direction rule passed (post-release-drift-pooled, rate-surprise-*), so none is said.
  wasurp(a) {
    const e = (a.evidence ?? []).find(x => x.id === 'surprise-size-pooled-fx'); if (!e || !(a.explain ?? []).length) return null;
    const t = ['A word on surprises. The surprise is the gap between the number and the consensus.', "The desk has tested what the size of that gap does: a big surprise has made the first half hour in that country's currency about 10 percent wider than a small one, and by the London close the difference has gone.", "That is how far, not which way: no rule for the direction after a surprise has passed the desk's tests.", `Evidence Book grade: ${e.verdict}.`];
    return SC('wasurp', 'Surprises', t.join(' '), panel('wasurp', a.label, 'Surprises: what the size of a miss does', `<p class="wk-line">${esc(t.slice(0, 3).join(' '))}</p><div class="bp-foot">${esc(e.id)} · ${esc(e.verdict.toUpperCase())}. Range only, never a direction.</div>`), { value: '+10%', label: 'first 30 min, big vs small surprise' });
  },
  // the usual week for the main markets (median high-to-low week of the previous 26, from the week block): history, not a forecast for this week
  warange(a) {
    const g = (a.ranges ?? []).slice(0, 6); if (g.length < 2) return null;
    const [f, ...rest] = g, said = rest.slice(0, 4).map(x => `${name(x.key)} about ${pctWords(x.usualHl)}`);
    const t = [`How much ground does a normal week cover? Over the past six months, the typical week for ${name(f.key)} has spanned about ${pctWords(f.usualHl)} from its high to its low.`, `For the others: ${list(said)}.`, 'Those are medians of the last 26 weeks: a yardstick for size, not a forecast for this one.'];
    return SC('warange', 'A typical week', t.join(' '), panel('warange', a.label, 'A typical week: the median high-to-low of the last 26', `<div class="bp-box">${barsHtml(g.map(x => ({ k: label(x.key), v: x.usualHl })), v => v.toFixed(2), '%')}</div><div class="bp-foot">Median weekly high-to-low range over the previous 26 complete weeks, as a percent of the week's open. History, not a forecast.</div>`), { value: `${f.usualHl}%`, label: `${label(f.key)} · typical week` });
  },
  waday(a) { return dayScenes(a); },
  wawhy(a) { return whyScenes(a); },
  wahol(a) {
    const c = a.closures ?? []; if (!c.length) return null;
    return SC('wahol', 'Holidays', `Holidays and half days: ${list(c.map(x => `${x.market}, ${wday(x.date)}, ${x.name}${/early|half/i.test(x.kind) ? ', a half day' : ''}`))}. Thin sessions on those days are the calendar, not a calm market.`,
      panel('wahol', a.label, 'Holidays and half days', `<div class="bp-box">${rowsHtml(c.map(x => [`${shortDay(x.date)} · ${x.market}`, `${x.name}${x.kind ? ` · ${x.kind}` : ''}`]))}</div>`));
  },
  wacot(a) { return cotScene('wacot', a.cot, a.label, 'Positioning: the starting point', { ahead: isoAdd(a.from, -1) }); },
  wavol(a) {
    const v = a.vol; if (!v?.vix) return null;
    const t = [`The vol regime going in: the VIX ended last week at ${v.vix.value}${fin(v.vix.start) ? `, from ${v.vix.start} a week earlier` : ''}.`];
    if (v.curve) t.push(v.curve.inverted ? `It sits above its three-month, at ${v.curve.vix3m}: an inverted curve, near-term fear priced above the longer horizon.` : `It sits below its three-month, at ${v.curve.vix3m}: the usual upward curve.`);
    if (v.move?.value) t.push(`The MOVE index of Treasury volatility is ${Math.round(v.move.value)}.`);
    const pos = Math.max(0, Math.min(100, ((v.vix.value - 10) / 30) * 100));
    return SC('wavol', 'The vol regime', t.join(' '), panel('wavol', a.label, 'The vol regime gauge', `<section class="bp-box"><h3>VIX · 10 TO 40</h3><div class="bp-big">${esc(v.vix.value)}</div><div class="bp-meter"><i style="left:${pos.toFixed(1)}%"></i><span>CALM</span><span>STRESSED</span></div>${rowsHtml([v.curve && ['VIX / VIX3M', `${v.curve.vix} / ${v.curve.vix3m}`, v.curve.inverted ? 'dn' : 'tx'], v.curve && ['CURVE', v.curve.inverted ? 'INVERTED' : 'UPWARD'], v.move?.value && ['MOVE', String(Math.round(v.move.value))]].filter(Boolean))}</section>`), { value: String(v.vix.value), label: 'VIX' });
  },
  // each base rate said with its Evidence Book grade; the surprise result has its own scene, and the event map is said per release in "why it matters" when that scene plays
  waevid(a) {
    const why = (a.explain ?? []).length, e = (a.evidence ?? []).filter(x => x.id !== 'surprise-size-pooled-fx' || !why).sort((p, q) => (q.verdict === 'validated') - (p.verdict === 'validated')); if (!e.length) return null;
    const GRADE = { validated: ['Graded validated.', 'Also validated.', 'Validated in the Evidence Book.', 'That one is validated too.'], context: ['Graded context: a description, not a tested edge.'] };
    let k = 0; const said = e.slice(0, 3).map(x => `${x.line} ${(GRADE[x.verdict] ?? [`Graded ${x.verdict}.`])[x.verdict === 'validated' ? k++ % 4 : 0]}`);
    return SC('waevid', 'What usually happens', `What the desk's tests say about weeks like this, each with its Evidence Book grade. ${said.join(' ')}`, panel('waevid', a.label, "The desk's base rates for this calendar, with their grades", e.slice(0, 3).map((x, i) => `<p class="wk-line" style="--i:${i}">${esc(x.line)} <span class="bp-ch">${esc(x.id)} · ${esc(String(x.verdict).toUpperCase())}</span></p>`).join('')));
  },
};
// owner, 28 Nov 2026: say exactly which report. The CFTC report gives positions as of a TUESDAY, published that FRIDAY (the Monday after in a week with a federal holiday on the
// Thursday or Friday); the change is the change from the report before, never "this week".
const isoAdd = (iso, n) => new Date(D(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
const dayMonth = iso => { const d = D(iso); return `${WDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`; };
const dm = iso => { const d = D(iso); return `${d.getUTCDate()} ${MONTH[d.getUTCMonth()].slice(0, 3).toUpperCase()}`; };
export function cotLine(c, { ahead = null } = {}) {
  if (!c?.reportDate) return '';
  const pub = c.published ? `, published ${dayMonth(c.published)}` : '', nx = c.next;
  // the week ahead (owner, 29 Nov 2026): say plainly how old the latest report is and, in a holiday week, when the delayed one lands (the CFTC normally publishes on the Friday)
  if (ahead && !c.late) {
    const age = Math.round((D(ahead).getTime() - D(c.reportDate).getTime()) / 864e5), t = [`Positioning from the CFTC: the latest report gives positions as of ${dayMonth(c.reportDate)}${pub}, so by this ${wday(ahead)} it is ${numWord(age)} days old.`];
    if (nx && !nx.out && nx.delayed) t.push(`The next report, for positions on ${dayMonth(nx.dataDate)}, would normally have come out on ${dayMonth(isoAdd(nx.dataDate, nx.dataDate >= '2026-12-14' ? 2 : 3))}; ${nx.holiday ?? 'a US holiday'} delayed it to ${dayMonth(nx.release)}${isoAdd(ahead, 1) === nx.release ? ', the first day of this week' : ''}.`);
    else if (nx && !nx.out) t.push(`The next report, for positions on ${dayMonth(nx.dataDate)}, is due ${dayMonth(nx.release)}.`);
    return t.join(' ');
  }
  let tail = '';
  if (c.late) tail = ` The report for positions on ${dayMonth(nx?.dataDate ?? c.reportDate)} should be out by now and is not on file yet.`;
  else if (nx && !nx.out) tail = nx.delayed ? ` The next report, positions on ${dayMonth(nx.dataDate)}, is delayed${nx.holiday ? ` by ${nx.holiday}` : ' by a US holiday'} to ${dayMonth(nx.release)}.` : ` The next report, positions on ${dayMonth(nx.dataDate)}, is due ${dayMonth(nx.release)}.`;
  return `Positioning from the CFTC: the latest report gives positions as of ${dayMonth(c.reportDate)}${pub}.${tail}`;
}
function cotScene(id, c, lbl, title, { ahead = null } = {}) {
  if (!c?.rows?.length) return null;
  const top = c.rows.filter(x => fin(x.chg)).slice(0, 2), t = [cotLine(c, { ahead })], span = c.prevDate ? `from the report before, ${D(c.prevDate).getUTCDate()} to ${D(c.reportDate).getUTCDate()} ${MONTH[D(c.reportDate).getUTCMonth()]}` : 'from the report before';
  if (top.length) t.push(`The largest changes ${span}, as speculators' net share of open interest: ${list(top.map(x => `${CUR_SAY[x.ccy] ?? x.ccy} ${x.chg > 0 ? 'up' : 'down'} ${Math.abs(x.chg).toFixed(1)} points, to ${x.share > 0 ? 'a net long' : 'a net short'} of ${Math.abs(x.share).toFixed(1)} percent`))}.`);
  const head = `SPECULATORS' NET SHARE · CHANGE ${c.prevDate ? `${dm(c.prevDate)} → ${dm(c.reportDate)}` : 'ON THE PRIOR REPORT'}, POINTS`;
  const sub = `POSITIONS AS OF ${dayMonth(c.reportDate).toUpperCase()}${c.published ? ` · PUBLISHED ${dayMonth(c.published).toUpperCase()}` : ''}${c.next && !c.next.out && c.next.delayed ? ` · NEXT (${dm(c.next.dataDate)}) DUE ${dayMonth(c.next.release).toUpperCase()}` : ''}`;
  return SC(id, title, t.join(' '), panel(id, lbl, title, `<section class="bp-box"><h3>${esc(head)}</h3>${barsHtml(c.rows.map(x => ({ k: x.ccy, v: x.chg })), v => `${v > 0 ? '+' : ''}${v.toFixed(1)}`, '')}</section><div class="bp-foot">${esc(sub)}. Since 14 December 2026 the CFTC publishes twice a week: Monday's positions on the Wednesday, Wednesday's on the Friday.</div>`));
}
/** The programmes' scene lists, in order, each its own segment (so the five programmes are told apart by the lint). */
export const WEEK_PLAN = {
  weekly: [['wkchain', 'The Chain'], ['wkcandles', "The Week's Moves"], ['wkheat', 'Day by Day'], ['wkreleases', 'The Releases'], ['wkcb', 'Central Banks'], ['wkrates', 'Rates and Credit'], ['wkcot', 'Positioning'], ['wkscore', 'The Scorecard'], ['wknext', 'Next Week']],
  weekahead: [['walast', 'Last Week'], ['wacal', 'The Calendar'], ['waday', 'Day by Day'], ['wawhy', 'Why It Matters'], ['wasurp', 'Surprises'], ['wacb', 'Central Banks'], ['wahol', 'Holidays'], ['wacot', 'Positioning'],
    ['wavol', 'The Vol Regime'], ['warange', 'A Typical Week'], ['waevid', 'What Usually Happens']],
};
const BUMPER_SAY = { wkchain: 'The week, looking back.', walast: 'The week ahead.' };
// THE VOICE GUIDES THE EYE (owner 2026-12-12, after Grok's review of the Week in Review: the picture carried the meaning and the voice never said what to look at). One line
// before a scene, saying what is on screen and how to read it. Video only: the Letter, which reads these scene texts too, passes { look: false }.
const LOOK = {
  wkcandles: "On screen, each candle is one market's whole week, from Monday's open to Friday's close, sized against its usual week.",
  wkheat: 'Read the strip across: one row per market, one column per day. The deeper the colour, the bigger that day was against its usual; green up, red down.',
  wkreleases: 'Along the timeline, each pin is a release, placed at the minute it came out.',
  wkcb: "On the board, the week's central-bank news on the left, and each bank's next decision with what the futures price for it.",
  wkrates: 'On the left, where yields, credit and the VIX started and finished the week.',
  wkcot: "Each bar is how far speculators' net position in a currency changed since the report before.",
  wacal: 'On the timeline, each pylon is a release; the taller it stands, the bigger its usual impact.',
  wacb: "On screen, this week's central-bank meetings and speakers, and what the futures price for each bank's next decision.",
  wacot: "Each bar is how far speculators' net position in a currency changed since the report before.",
  wavol: 'The gauge runs from calm on the left to stressed on the right.',
  warange: 'Each bar is how far that market travels in a typical week, from high to low.',
};
// THE WEEKLY EDITOR'S WORDS, SPOKEN (owner 2026-12-12; Grok: "dry, no so-what, no hook"). blk.editor = the stored Weekly Editor fields (js/jarvis/helixWeeklyEditorCore.js
// applyWeekly, already through the Letter's guards: every number from the data, no trade words, no hype verbs, nothing said to have caused a move), attached by the recorder
// (js/terminal/jarvisModBroadcast.js). They give the programme its hook (the headline before the greeting), THE STORY after the lead, the people in Positioning and THE PUZZLE
// before the scorecard. Without them the programme is the template, unchanged.
const plainSafe = k => { try { return plainMarket(k); } catch (e) { return ''; } };
export function spokenEditor(t, moves = []) {
  let s = String(t ?? '').replace(/\s+/g, ' ').trim();
  if (/…$/.test(s)) { const k = Math.max(s.lastIndexOf('. '), s.lastIndexOf('? '), s.lastIndexOf('! ')); s = k > 0 ? s.slice(0, k + 1) : ''; }      // a clipped field: end on its last whole sentence
  for (const m of moves) { const p = plainSafe(m.key); if (p && p.includes(' / ')) s = s.split(p).join(name(m.key)); }      // "Euro / US dollar" in print, "the euro against the dollar" aloud
  s = s.replace(/(\d)\s*bps?\b/g, '$1 basis points').replace(/(\d)\s*×/g, '$1 times').replace(/\bvs\.?\s/g, 'against ');
  return capStarts(clean(s));
}
// THE WEEK AHEAD (Sunday) carries LAST week's Editor words forward: the week in a line and the question it left, in Last Week, and the Editor's own "next" (the calendar and
// what is priced, never a forecast) as the hook before the greeting. A hook sentence with any forecast or trade wording is dropped (the template opening alone).
const AHEAD_NEVER = /\b(buy|buying|sell|selling|should|recommend\w*|bullish|bearish|target|we expect)\b|\bwill (rise|fall|go|move|climb|drop)\b/i;
function aheadSegs(ed, blk) {
  if (!ed?.headline) return null;
  const say = t => spokenEditor(t, []), first = t => (String(t ?? '').match(/^[^.?!]+[.?!]/) ?? [''])[0].trim();
  const hook = first(say(String(ed.next ?? '').replace(/\bnext week\b/gi, m => (m[0] === 'N' ? 'This week' : 'this week'))));
  return { hook: hook && !AHEAD_NEVER.test(hook) && hook.split(/\s+/).length <= 30 ? hook : '', last: `Last week, in a line: ${say(`${ed.headline}.`)}${ed.puzzle?.title ? ` The question it left: ${say(`${ed.puzzle.title.replace(/[.]$/, '')}.`)}` : ''}` };
}
function editorSegs(ed, blk) {
  if (!ed?.headline) return null;
  const say = t => spokenEditor(t, blk.moves ?? []), box = (h, t) => `<section class="bp-box"><h3>${esc(h)}</h3><p class="wk-line">${esc(t)}</p></section>`;
  const story = say(ed.story?.text), puzzle = say(ed.puzzle?.text), people = say(ed.people);
  return {
    hook: say(`${ed.headline}.`),
    story: story ? { id: 'wkstory', name: 'The Story', scene: SC('wkstory', ed.story.title || 'The story of the week', story, panel('wkstory', blk.label, 'The story of the week', box(ed.story.title || ed.headline, ed.dek || ed.headline))), more: [] } : null,
    puzzle: puzzle ? { id: 'wkpuzzle', name: 'The Puzzle', scene: SC('wkpuzzle', ed.puzzle.title || 'The puzzle of the week', `The puzzle of the week. ${puzzle}`, panel('wkpuzzle', blk.label, 'The puzzle of the week', box(ed.puzzle.title || 'What did not fit', ed.puzzle.title ? ed.headline : ''))), more: [] } : null,
    people: people ? SC('wkcot', 'The people in it', people, null) : null,
  };
}

/** The lead: the week's top three. Weekly: the biggest movers the owner trades against their usual week, then the release with the biggest half-hour move. Week ahead: the top events. */
export function weekLead(prog, blk) {
  if (prog === 'weekahead') {
    return (blk.top ?? []).map(e => ({ kind: 'event', figure: e.time, figLabel: `UK time · ${wday(e.date).toUpperCase()}`, headline: `${e.ccy} ${e.event}`.slice(0, 60), sub: e.cb ? 'A central-bank decision' : e.tier1 ? 'A tier-one US release' : 'A high-impact release', tone: 'tx', say: `${evSay(e)}, ${wday(e.date)} at ${e.time} UK time.` }));
  }
  const out = [], v = voice(blk.to, 'lead');
  for (const m of (blk.moves ?? []).filter(x => LEAD_CORE.has(x.key) && x.moveX >= 1.2).slice(0, 2))
    out.push({ kind: 'mover', key: m.key, figure: timesFig(m.moveX), figLabel: 'its usual week', headline: `${label(m.key)} ${m.oc > 0 ? 'up' : 'down'} ${pctFig(m.oc).replace(/^[+−]/, '')} on the week`, sub: `${blk.label.toLowerCase().replace(/^week/, 'Week')}, against its own usual week`, tone: m.oc > 0 ? 'up' : 'dn',
      say: `${name(m.key)} ${v.move(m.oc > 0 ? 'up' : 'down', m.moveX, pctWords(m.oc))} ${out.length ? 'on the week' : 'over the week'}, ${v.size(m.moveX, 'week', timesWords(m.moveX) === 'about' ? 'about its usual weekly move' : `${timesWords(m.moveX)} its usual weekly move`)}.` });
  const rel = (blk.releases ?? []).filter(r => r.react?.[0] && fin(r.react[0].x30)).sort((a, b) => b.react[0].x30 - a.react[0].x30)[0];
  if (rel && rel.react[0].x30 >= 1.5) out.push({ kind: 'event', figure: timesFig(rel.react[0].x30), figLabel: 'an ordinary half hour', headline: `${rel.ccy} ${rel.event}`.slice(0, 60), sub: `${wday(rel.date)} ${rel.time} UK: the half hour after the print`, tone: 'gold',
    say: `${evSay(rel)} on ${wday(rel.date)}: in the half hour after it, ${name(rel.react[0].key)} moved ${timesWords(rel.react[0].x30)} an ordinary half hour.` });
  if (!out.length && blk.breadth?.n) out.push({ kind: 'quiet', figure: `${blk.breadth.wide} of ${blk.breadth.n}`, figLabel: 'wider than a usual week', headline: blk.breadth.wide >= blk.breadth.n / 2 ? 'A wide week' : 'A contained week', sub: blk.label, tone: 'tx',
    say: `${countWord(blk.breadth.wide)} of the ${blk.breadth.n} markets covered more ground than in a usual week.` });
  return out.slice(0, 3);
}

/**
 * The whole week programme. prog 'weekly' | 'weekahead'; blk = the server block (null = not in yet: a short programme that says so). opts = { have: view id test, now (Date), mode, short }.
 * Same return shape as planBroadcast.
 */
export function planWeek(prog, blk, { have = () => true, hour = 12, short = false, date = null, look = true } = {}) {
  const id = WEEK_IDENTITY[prog] ?? WEEK_IDENTITY.weekly, ok = !!blk?.ok, h = hour;
  const g = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const span = ok ? (prog === 'weekahead' ? `the week ahead: ${spokenDate(blk.from)} to ${spokenDate(blk.to)}` : `the week in review: the week to ${spokenDate(blk.to)}`) : prog === 'weekahead' ? 'the week ahead' : 'the week in review';
  const lead = ok ? weekLead(prog, blk) : [], items = [];
  const ed = ok && prog === 'weekly' ? editorSegs(blk.editor, blk) : ok && prog === 'weekahead' ? aheadSegs(blk.editor, blk) : null;
  let segs = ok ? WEEK_PLAN[prog].map(([sid, nm]) => { let sc = null; try { sc = WEEK_SCENES[sid](blk, have); } catch (e) { sc = null; } const all = (Array.isArray(sc) ? sc : [sc]).filter(x => x?.text); return all.length ? { id: sid, name: nm, scene: all[0], more: all.slice(1) } : null; }).filter(Boolean) : [];
  if (look) segs = segs.map(s => (LOOK[s.id] ? { ...s, scene: { ...s.scene, text: `${LOOK[s.id]} ${s.scene.text}` } } : s));
  if (ed?.last) segs = segs.map(s => (s.id === 'walast' ? { ...s, scene: { ...s.scene, text: `${s.scene.text} ${ed.last}` } } : s));
  if (ed) {
    if (ed.people) segs = segs.map(s => (s.id === 'wkcot' ? { ...s, more: [...s.more, { ...ed.people, view: s.scene.view, cam: s.scene.cam, panel: s.scene.panel }] } : s));
    if (ed.puzzle) { const k = segs.findIndex(s => s.id === 'wkscore' || s.id === 'wknext'); segs.splice(k < 0 ? segs.length : k, 0, ed.puzzle); }
    if (ed.story) segs.unshift(ed.story);
  }
  const used = short ? segs.slice(0, 5) : segs, total = used.length + 1;
  items.push({ kind: 'open', title: `THE ${id.card.join(' ')}`, view: 'globe', cam: { region: 'world' }, hold: 4.2, text: `${ed?.hook ? `${ed.hook} ` : ''}${g}. This is Helix, with ${span}.${ok ? '' : ' The week\'s data is not in yet, so this one is short.'}` });
  const ords = lead.length === 1 ? [''] : lead.length === 2 ? ['First, ', 'And second, '] : ['First, ', 'Second, ', 'And third, '];
  const opener = prog === 'weekahead' ? `${cap1(numWord(lead.length))} things on next week's calendar lead.` : `Here is what mattered over the week.`;
  lead.forEach((x, i) => items.push({ kind: 'lead', idx: i, n: lead.length, lead: x, title: 'The Lead', view: 'globe', cam: x.key ? { focus: x.key } : { region: 'world' }, hold: 0.6, text: `${i === 0 ? `${opener} ` : ''}${ords[i]}${ords[i] && /^The /.test(x.say) ? `t${x.say.slice(1)}` : x.say}` }));
  used.forEach((s, i) => {
    const seg = { id: s.id, name: s.name, num: i + 1, total };
    items.push({ kind: 'bumper', seg, title: s.name, view: s.scene.view, cam: null, hold: short ? 1.2 : 1.9, text: '' });
    const text = (i === (ed?.story ? 1 : 0) && BUMPER_SAY[s.id] ? `${BUMPER_SAY[s.id]} ` : '') + s.scene.text;
    items.push({ kind: 'scene', seg, scene: s.scene, title: s.scene.title, view: s.scene.view, cam: s.scene.cam, hold: 0.65, text, figure: s.scene.figure });
    for (const m of s.more ?? []) items.push({ kind: 'scene', seg, scene: m, title: m.title, view: m.view, cam: m.cam, hold: 0.65, text: m.text, figure: m.figure });
  });
  items.push({ kind: 'close', seg: { id: 'signoff', name: 'Sign-off', num: total, total }, title: 'Sign-off', view: 'globe', cam: { region: 'world' }, hold: 2.5, text: id.signoff, date });
  const ticker = prog === 'weekly' && ok ? (blk.moves ?? []).filter(m => fin(m.oc) && fin(m.moveX)).map(m => ({ key: m.key, label: label(m.key), arrow: m.oc > 0 ? '▲' : m.oc < 0 ? '▼' : '•', pct: pctFig(m.oc), x: timesFig(m.moveX), tone: m.moveX < 0.5 ? 'quiet' : m.oc > 0 ? 'up' : 'dn' })) : [];
  return { guide: false, programme: prog, date, lead, weekLabel: ok ? blk.label : prog === 'weekahead' ? 'WEEK AHEAD' : 'WEEK IN REVIEW', accent: id.accent, card: id.card,
    segments: used.map((s, i) => ({ id: s.id, name: s.name, num: i + 1, total, scenes: [s.id] })), items, ticker, totalSec: Math.round(items.reduce((a, x) => a + (x.text ? readSeconds(x.text) : 0) + (x.hold ?? 0), 0)) };
}
