/**
 * NEWSLETTER — the daily issue, built from the rows the Atlas page already shows.
 *
 *   buildNewsletter(input) → { subject, preheader, html, text }
 *
 * The html is ONE self-contained file: inline CSS, inline SVG graphics, no scripts, no external requests, so it can be
 * downloaded, attached, printed to PDF or forwarded and look the same everywhere. The graphics are drawn from the day's own
 * numbers (sparklines, the plumbing diagram, range bars, strength bars, probability bars) under one fixed, stored banner. No model call draws anything.
 *
 * What it will not do: forecast direction. This desk's own tests say direction claims do not survive, so every
 * "what to expect" line is a size, a schedule, a calibrated probability, or a trigger. The footer says "not financial advice"
 * in plain words and cannot be switched off — there is no option that removes it.
 *
 * Pure: no DOM, no fetch. Atlas assembles the input; tests feed it fixtures.
 */

export const DISCLAIMER = [
  'NOT FINANCIAL ADVICE. This is a private, informational and educational summary of market data and analysis from a personal research tool. It is not investment advice, a recommendation, or an offer or solicitation to buy or sell any instrument, and it takes no account of anyone\'s objectives, finances or needs.',
  'Trading leveraged products (FX, CFDs, indices, commodities, crypto) carries a high risk of losing money quickly, including more than you deposited. Past performance, backtests and statistical base rates do not guarantee future results. This issue makes no direction forecasts, because direction claims have not survived testing here.',
  'Parts of this issue are written by AI language models from the data shown and can contain errors, omissions or confident-sounding mistakes. Figures come from third-party feeds that can be delayed, revised or wrong. Check anything that matters at the source, do your own research, and take independent professional advice before acting. Private use only; please do not forward.',
];

// What a release family has been measured to do to the day's range, on the pairs where it was measured. Kept in step with
// EVENT_RANGE_EFFECT in today.html (pre-registered 2026-09-17, MARKET_SENSE_TESTS.md S7): size, never direction.
export const RANGE_EFFECT = {
  'rate decision': { EURUSD: '+0.38 ATR on the day (+0.51 on big surprises)', USDJPY: '+0.24 on the day', GBPUSD: '+0.38 the session after', AUDUSD: '+0.13 on the day' },
  employment: { EURUSD: '+0.17 on the day (big surprises)', USDJPY: '+0.16 the session after', AUDUSD: '+0.12 on the day', USDCAD: '+0.12 on the day' },
  cpi: { EURUSD: '+0.16 the session after', GBPUSD: '+0.17 on the day', AUDUSD: '+0.14 on the day (big surprises)', USDCAD: '+0.14 the session after' },
  gdp: { EURUSD: '+0.14 on the day', USDCAD: '+0.26 on the day (big surprises)' },
  pmi: { USDJPY: '+0.21 on the day (big surprises)' },
  'retail sales': { GBPUSD: '+0.11 on the day', AUDUSD: '+0.12 on the day' },
};
import { CHAIN_LAYOUT, CHAIN_NODES, CHAIN_LINKS, CHAIN_WINDOW_DAYS } from './macroChain.js';
import { buildTheories, buildInsight, plainText, uncoveredBreaks, nodeMoves } from './macroTheories.js';
import { dataChecks, laggingSeries, dollarBasket } from './dataChecks.js';
import { evidenceFor, checkClaims, scrubText, dataHeadline } from './headlineCheck.js';
import { betaFor, betaTop } from './betaShift.js';
import { todayOpening, weekStory } from './newsletterToday.js';
import { todayTables } from './newsletterTables.js';
import { tapeRows, tapeRow, rowText, tapeNote, fmtPct as tPct, fmtMult, dayName as tDay } from './morningTape.js';
import { worldEconomiesHtml } from './worldEconomies.js';
import { policyWeekHtml } from './policyWeek.js';
import { directionNote } from './directionRead.js';
import { briefOpening, briefFromDesk } from './openingCheck.js';
import { storyFor } from './jarvis/helixStoryCore.js';
import { currencyNarrative, pairNarrative } from './newsletterNarrative.js';
import { storyIntro, yieldGuide, chainGuide, relationNote, stressRead, auditGuide, positioningGuide, sectorNote, commodityNote, fearNote, currencyNote } from './newsletterExplain.js';
import { deskPages, deskCover, groupPages, deskBrief, reviewPage, economistPage } from './newsletterDesk.js';
import { reviewDigest, reviewPages, reviewLine, weekTicker, weekDeskState, weekDeskPages } from './newsletterWeekly.js';
import { MAG_CSS, composeMagazine, yieldDecompChart, relationChart, evidenceMatrix, accountabilityPage, evBadge, barFigure, tileRow, flatTable, guide, currencyCard, marketNarrative } from './newsletterMag.js';
import { pressureWords } from './rangePressure.js';
import { buildIdea } from './macroIdea.js';
import { freshness, healthLine } from './dataFreshness.js';
import { questionFor } from './questionOfDay.js';
import { QUESTIONS } from './questionBank.js';
import { WEB_QUESTIONS } from './questionBankWeb.js';
import { fearWords, vixBetaWords, impliedRatioWords } from './fearVsNasdaq.js';
import { hourlyStripSvg, hourlyStripWithAxis, hourlyLegendNote, dailyStripSvg, summarize, summaryWords, pillWords, COLOUR as STATE_COLOUR } from './stateStrip.js';
const FAMILY_RE = [['cpi', /\bcpi\b|consumer price|inflation rate/i], ['employment', /non-farm|nonfarm|payroll|unemployment|jobless|claims|employment change/i], ['gdp', /\bgdp\b/i], ['rate decision', /rate decision|cash rate|official bank rate|federal funds|interest rate|policy rate|refinancing/i], ['pmi', /\bpmi\b|ism /i], ['retail sales', /retail sales/i]];
export const familyOf = event => FAMILY_RE.find(([, re]) => re.test(event ?? ''))?.[0] ?? null;

/**
 * What a scheduled release is measured to do. `book` is js/eventImpactMap.js's eventImpactFor() result (or null);
 * `instrumentKeys` are the instruments the page carries, to say which ones the currency touches.
 */
export function eventNote(e, book, instrumentKeys = []) {
  const family = familyOf(e.event), pairs = e.ccy ? instrumentKeys.filter(k => /^[A-Z]{6}$/.test(k) && k.includes(e.ccy)) : [];
  let bookText = null;
  if (book?.instruments) {
    const top = Object.entries(book.instruments).filter(([, v]) => v?.spike >= 1.5).sort((a, b) => b[1].spike - a[1].spike).slice(0, 2);
    if (top.length) bookText = top.map(([k, v]) => `${k.replace(/^(.{3})(.{3})$/, '$1/$2')} moved ${v.spike}× an ordinary half-hour in the first 30 minutes (next day ${v.next}×, n=${v.n})`).join('; ');
  }
  const eff = family ? Object.entries(RANGE_EFFECT[family] ?? {}).filter(([k]) => !pairs.length || pairs.includes(k)).slice(0, 2).map(([k, v]) => `${k.replace(/^(.{3})(.{3})$/, '$1/$2')} range ${v}`).join('; ') : '';
  return { family, book: bookText, range: eff || null, pairs: pairs.slice(0, 6), measured: !!(bookText || eff) };
}

/** The few numbers that frame the day, each only when it is there and fresh: VIX, the US 10-year, the junk spread, the dollar, gold and the Nasdaq. */
function openBoard(n, weekly = false) {
  if (weekly) {   // the week's own numbers: five-session changes, never the day's
    const g = k => (n.changes ?? []).find(c => c.key === k && !c.stale && Number.isFinite(c.last) && Number.isFinite(c.d5)), sg5 = (v, d, u) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}${u}`, y = g('us10y'), hy = g('hy'), vx = g('vix'), dx = g('dxy'), cv = g('us2s10s');
    const five = ' over 5 sessions', dxPct = dx ? 100 * dx.d5 / (dx.last - dx.d5) : null;
    const cr = !hy ? (n.creditSpreads ?? []).find(c => /high-yield/i.test(c.label ?? '') && c.line) : null;
    return [cr && { label: 'Junk spread', value: `${Math.round(cr.bp)}bp`, move: `${sg5(cr.d20, 0, 'bp')} over 20 sessions` }, y && { label: 'US 10-year', value: `${y.last.toFixed(2)}%`, move: sg5(y.d5, 0, 'bp') + five }, cv && { label: '2s10s curve', value: `${Math.round(cv.last)}bp`, move: sg5(cv.d5, 0, 'bp') + five }, hy && { label: 'Junk spread', value: `${Math.round(hy.last < 20 ? hy.last * 100 : hy.last)}bp`, move: sg5(hy.d5, 0, 'bp') + five }, vx && { label: 'VIX', value: vx.last.toFixed(1), move: sg5(vx.d5, 1, ' pts') + five }, dx && { label: 'Dollar index', value: dx.last.toFixed(1), move: sg5(dxPct, 1, '%') + five }].filter(Boolean);
  }
  const sgn = (v, d = 2, u = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}${u}`, out = [], A = n.assets ?? n.ranges ?? [];
  const vix = (n.volatility ?? []).find(v => /^VIX 1-month/i.test(v.label ?? '')), t10 = (n.changes ?? []).find(c => c.key === 'us10y' && !c.stale && Number.isFinite(c.last));
  const hy = (n.creditSpreads ?? []).find(c => /high-yield/i.test(c.label ?? '')), bk = dollarBasket(A, 'd1');
  if (vix && Number.isFinite(vix.v)) out.push({ label: 'VIX', value: vix.v.toFixed(1), move: Number.isFinite(vix.d1) ? `${sgn(vix.d1, 1)} on the day` : '' });
  if (t10) out.push({ label: 'US 10-year', value: `${t10.last.toFixed(2)}%`, move: Number.isFinite(t10.d1) ? `${sgn(t10.d1, 0)}bp on the day` : '' });
  if (hy && Number.isFinite(hy.bp)) out.push({ label: 'Junk spread', value: `${Math.round(hy.bp)}bp`, move: Number.isFinite(hy.d1) ? `${sgn(hy.d1, 0)}bp on the day` : Number.isFinite(hy.d20) ? `${sgn(hy.d20, 0)}bp over 20 sessions` : '' });
  if (bk.n >= 4) out.push({ label: 'Dollar, 7 majors', value: sgn(bk.avg, 2, '%'), move: 'on the day' });
  // with a live move, the multiple of a normal day and the last full day beside it (js/morningTape.js): the overnight alone hid a -7% day
  for (const [k, lab] of [['GOLD', 'Gold'], ['NQ', 'Nasdaq']]) { const r = A.find(x => x.key === k); if (r && Number.isFinite(r.d1)) { const t = r.d1Basis ? tapeRow(r) : null, x = v => (Number.isFinite(v) ? ` (${fmtMult(v)})` : ''), full = t?.night && t.day ? `; ${tDay(t.day.date)} ${tPct(t.day.pct)}${x(t.day.mult)}` : '';
    out.push({ label: lab, value: sgn(r.d1, 2, '%'), move: `${r.price ? `at ${r.price}${r.d1Label ? `, ${moveWords(r)}` : ''}` : (r.d1Label ? moveWords(r) : 'on the day')}${t?.night ? x(t.night.mult) : t?.day ? x(t.day.mult) : ''}${full}` }); } }
  return out;
}

/** The calendar the opening reads: what is still to come plus, on a daily, today's releases that have already landed (the feed behind `events` only looks forward), once each. */
function withToday(n, weekly) {
  const seen = new Set(), key = e => `${e.ms}|${e.ccy}|${e.event}`;
  return [...(n.events ?? []), ...(weekly ? [] : n.pastEvents ?? [])].filter(e => { const k = key(e); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** The daily opening written by this morning's brief replaces the rule-built headline and lede, when the brief is from today; the clock, the board and the kicker stay rule-built. */
function withBrief(open, n, weekly) {
  const b = weekly ? null : briefOpening({ brief: n.brief, generatedAt: n.generatedAt, nowMs: n.nowMs ?? Date.now() });
  const fd = weekly ? null : briefFromDesk({ brief: n.brief, generatedAt: n.generatedAt, nowMs: n.nowMs ?? Date.now() });
  // THE STORY (owner 2026-12-07): with no brief written today, the opening is this morning's desk story (js/jarvis/helixStoryCore.js), the same argument the Helix video opens on
  const st = weekly || b ? null : storyFor(n.story, n.nowMs ?? Date.now());
  const sLede = st ? `${st.thesis.say} ${st.stories.length} things behind it: ${st.stories.map(x => x.title.replace(/[.]$/, '').toLowerCase()).join('; ')}.${st.against ? ` What would show this is the wrong story: ${st.against.replace(/^[A-Z]/, c => c.toLowerCase())}` : ''}` : null;
  const o = b && open ? { ...open, headline: b.headline, lede: b.lede, note: `Headline and opening written with this morning's brief, ${b.writtenAt} UK time.` }
    : st && open ? { ...open, headline: st.thesis.headline, lede: sLede, note: "Headline and opening from this morning's desk story, the same one the Helix video opens on. Description, not advice." } : open;
  return o && fd ? { ...o, fromDesk: fd } : o;
}

/* ── helpers ── */
const esc = s => (s ?? '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** What a move column is called: 'Today', or the weekday its bars describe ('Fri') when the bundle's last bar is older. */
const dayHead = n => (n?.moveDay && n.moveDay !== 'today' ? n.moveDay : 'Today');
/** The words after a market's move: 'since Fri close' (live price), 'on Fri' (that day's own move) or 'today'. */
/** The tape for one market block: the last full day and the overnight, each with its multiple of a normal day (js/morningTape.js). '' without a basis. */
const tapeHtml = r => { const t = tapeRow(r); if (!r?.d1Basis || (!t.day && !t.night)) return ''; const x = v => (v >= 0 ? 'up' : 'dn');
  return `${t.day ? `${tDay(t.day.date)} <b class="${x(t.day.pct)}">${tPct(t.day.pct)}</b>${Number.isFinite(t.day.mult) ? ` (${fmtMult(t.day.mult)})` : ''}` : ''}${t.day && t.night ? ' · ' : ''}${t.night ? `since close <b class="${x(t.night.pct)}">${tPct(t.night.pct)}</b>${Number.isFinite(t.night.mult) ? ` (${fmtMult(t.night.mult)})` : ''}` : ''}`; };
const moveWords = r => (r?.d1Basis === 'live' ? r.d1Label : r?.d1Basis === 'bars' && r.d1Label && r.d1Label !== 'today' ? `on ${r.d1Label}` : 'today');
const sg = (v, d = 2) => (v == null || !Number.isFinite(v) ? '·' : (v >= 0 ? '+' : '') + v.toFixed(d));
const ord = n => { n = Math.round(n); const m = n % 100; return n + (m >= 11 && m <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')); };
/** Cut at the last full sentence that fits, so a long model line never ends mid-thought. */
const clipS = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; ')); return i > n * 0.4 ? cut.slice(0, i + 1) : clip(s, n); };
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const ukTime = ms => new Date(ms).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

/** Small drawn flags (simplified) so every currency has a flag on any machine. */
const _fl = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" width="${w}" height="${h}" role="img" style="border-radius:3px;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.18)">${inner}</svg>`;
export function flagSvg(ccy, w = 36, h = 24) {
  const R = '#c8102e', B = '#012169', W = '#fff';
  const star = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${W}"/>`;
  const F = {
    USD: `<rect width="30" height="20" fill="${W}"/>${[0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${(i * 20 / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="${R}"/>`).join('')}<rect width="13" height="10.8" fill="#3c3b6e"/>${[2, 5, 8, 11].flatMap(x => [2, 5, 8].map(y => `<circle cx="${x}" cy="${y}" r=".6" fill="${W}"/>`)).join('')}`,
    EUR: `<rect width="30" height="20" fill="#003399"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${15 + 6 * Math.cos(i * Math.PI / 6)}" cy="${10 + 6 * Math.sin(i * Math.PI / 6)}" r="1" fill="#ffcc00"/>`).join('')}`,
    GBP: `<rect width="30" height="20" fill="${B}"/><path d="M0 0L30 20M30 0L0 20" stroke="${W}" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="${R}" stroke-width="1.5"/><path d="M15 0V20M0 10H30" stroke="${W}" stroke-width="6"/><path d="M15 0V20M0 10H30" stroke="${R}" stroke-width="3.4"/>`,
    JPY: `<rect width="30" height="20" fill="${W}"/><circle cx="15" cy="10" r="5.6" fill="#bc002d"/>`,
    AUD: `<rect width="30" height="20" fill="#00008b"/><rect width="15" height="10" fill="${B}"/><path d="M0 0L15 10M15 0L0 10" stroke="${W}" stroke-width="2"/><path d="M7.5 0V10M0 5H15" stroke="${W}" stroke-width="3"/><path d="M7.5 0V10M0 5H15" stroke="${R}" stroke-width="1.6"/>${star(7.5, 15, 1.7)}${star(22, 5, 1.2)}${star(25, 9, 1.2)}${star(22, 15, 1.2)}${star(19, 9.5, 1.2)}`,
    NZD: `<rect width="30" height="20" fill="#00247d"/><rect width="15" height="10" fill="${B}"/><path d="M0 0L15 10M15 0L0 10" stroke="${W}" stroke-width="2"/><path d="M7.5 0V10M0 5H15" stroke="${W}" stroke-width="3"/><path d="M7.5 0V10M0 5H15" stroke="${R}" stroke-width="1.6"/>${[[22, 5], [25, 9], [22, 15], [19, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="${R}" stroke="${W}" stroke-width=".5"/>`).join('')}`,
    CAD: `<rect width="30" height="20" fill="${W}"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4.5L16.6 8.2L19 7.4L17.6 11.2H12.4L11 7.4L13.4 8.2Z" fill="#d52b1e"/><rect x="14.6" y="11" width=".8" height="3" fill="#d52b1e"/>`,
    CHF: `<rect width="30" height="20" fill="#d52b1e"/><rect x="13" y="4.5" width="4" height="11" fill="${W}"/><rect x="9.5" y="8" width="11" height="4" fill="${W}"/>`,
  };
  return F[ccy] ? _fl(w, h, F[ccy]) : `<span class="ccytag">${esc(ccy)}</span>`;
}
/** An icon per market: two flags for an FX pair, bars for an index, a bar of gold, a coin for Bitcoin. */
export function assetIcon(key, label) {
  const k = String(key ?? '').toUpperCase(), m = /^([A-Z]{3})\/([A-Z]{3})$/.exec(label ?? '');
  const tile = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 28" width="40" height="30" aria-hidden="true" style="flex:none"><rect width="36" height="28" rx="7" fill="#eef2fb"/>${inner}</svg>`;
  if (m) return `<span class="pairflags">${flagSvg(m[1], 28, 19)}${flagSvg(m[2], 28, 19)}</span>`;
  if (k === 'GOLD' || k === 'XAUUSD') return tile(`<path d="M8 19l3-8h14l3 8z" fill="#e0a800"/><path d="M11 11h14l-1.5 3H12.5z" fill="#ffd34d"/>`);
  if (k === 'BTCUSD') return tile(`<circle cx="18" cy="14" r="8.5" fill="#f7931a"/><text x="18" y="18.4" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Segoe UI,Arial,sans-serif">B</text>`);
  return tile(`<rect x="8" y="16" width="4" height="6" rx="1" fill="#7a5cff"/><rect x="14" y="12" width="4" height="10" rx="1" fill="#2f6bff"/><rect x="20" y="8" width="4" height="14" rx="1" fill="#2f6bff"/><polyline points="8,13 15,9 21,11 28,5" fill="none" stroke="#0f9f6e" stroke-width="1.8" stroke-linecap="round"/>`);
}
const CCY_NAME = { USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen', AUD: 'Australian Dollar', NZD: 'New Zealand Dollar', CAD: 'Canadian Dollar', CHF: 'Swiss Franc' };
const CCY_BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'Bank of England', JPY: 'Bank of Japan', AUD: 'RBA', NZD: 'RBNZ', CAD: 'Bank of Canada', CHF: 'SNB' };

/** How close each stress warning is to firing. Thresholds are the server's own (server.js computeRiskFlags); a bar at 100% means it fires. */
const FLAG_T = {
  vix_level: [25, 'VIX (market fear gauge)', v => v.toFixed(1)],
  vix_term: [1, 'Near-term fear vs 3-month fear', v => v.toFixed(2)],
  hy_speed: [25, 'Junk-bond spreads, widening over 5 days', v => `${v >= 0 ? '+' : ''}${Math.round(v)}bp`],
  jpy_bid: [-1.5, 'Yen strengthening over 5 days', v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`],
  stock_bond_corr: [0.3, 'Stocks and bonds moving together', v => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`],
};
export const flagProximity = flags => (flags ?? []).filter(f => FLAG_T[f.key] && Number.isFinite(f.value)).map(f => {
  const [t, name, fmt] = FLAG_T[f.key];
  return { key: f.key, name, valueText: fmt(f.value), thresholdText: fmt(t), share: Math.max(0, Math.min(1, f.value / t)), on: f.on === true };
});
const proxHtml = (flags, muted, line) => {
  const rows = flagProximity(flags), dark = (flags ?? []).filter(f => !FLAG_T[f.key] || !Number.isFinite(f.value));
  return rows.map(r => `<div class="px"><span class="pl">${esc(r.name)}</span><span class="pb"><i style="width:${Math.round(r.share * 100)}%;background:${r.on ? COLORS.orange : r.share >= 0.7 ? '#d98a00' : COLORS.green}"></i></span><span class="pv">${esc(r.valueText)} <span class="muted">fires at ${esc(r.thresholdText)}</span></span></div>`).join('')
    + dark.map(f => `<div class="px"><span class="pl">${esc(f.label)}</span><span class="pv muted" style="grid-column:2/4">not measured today</span></div>`).join('');
};
/** The 10-year yield as two stacked parts, so "why did yields move" is a picture. All three numbers come from the page's own series. */
export function yieldStackSvg(y) {
  if (!y || !Number.isFinite(y.nominal) || !Number.isFinite(y.real) || !Number.isFinite(y.bei)) return '';
  const W = 640, H = 124, X0 = 12, bw = W - 24, tot = Math.max(0.01, y.real + y.bei), wr = bw * (y.real / tot), wb = bw - wr, by = 44, bh = 34;
  const lab = (x, w, title, val, d, col) => `<text x="${x + 8}" y="${by + 15}" font-size="12.5" font-weight="700" fill="#fff" font-family="Segoe UI,system-ui,sans-serif">${esc(title)}</text><text x="${x + 8}" y="${by + 29}" font-size="11.5" fill="#fff" fill-opacity=".92" font-family="Consolas,monospace">${val.toFixed(2)}%${Number.isFinite(d) ? '  ' + (d >= 0 ? '+' : '') + Math.round(d) + 'bp over 20 days' : ''}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The 10-year government bond yield split into a real yield and expected inflation" style="display:block;background:${COLORS.paper};border-radius:12px"><text x="${X0}" y="20" font-size="12.5" font-weight="700" fill="${COLORS.ink}" font-family="Segoe UI,system-ui,sans-serif">10-year US government yield ${y.nominal.toFixed(2)}%${Number.isFinite(y.dNom) ? '  (' + (y.dNom >= 0 ? '+' : '') + Math.round(y.dNom) + 'bp over 20 days)' : ''}</text><rect x="${X0}" y="${by}" width="${wr.toFixed(1)}" height="${bh}" rx="8" fill="${COLORS.blue}"/><rect x="${(X0 + wr).toFixed(1)}" y="${by}" width="${wb.toFixed(1)}" height="${bh}" rx="8" fill="#d98a00"/>${lab(X0, wr, 'Real yield: the return above inflation', y.real, y.dReal)}${lab(X0 + wr, wb, 'Expected inflation', y.bei, y.dBei)}<text x="${X0}" y="${by + bh + 22}" font-size="11" fill="${COLORS.muted}" font-family="Segoe UI,system-ui,sans-serif">Real yield + expected inflation = the nominal yield. The market sets each part separately.</text></svg>`;
}
const LIMITS = [
  'A link between two markets describes the last 20 days. It is not a law, and relationships that held for years can break when the reason behind them changes.',
  'Economic figures are revised after release, and the first print is often far from the final number. A "beat" or "miss" is measured against an average forecast that can itself be wrong.',
  'A central bank\'s tone score reads the words of its statement. It is not a prediction of what the bank will do next.',
  'An expected range is a statistical typical size: by construction about half of days run past it. It says how big a move is normal, not which way price goes or when.',
  'Positioning data such as the weekly CFTC report is published days late. It shows who is crowded, not when a crowded trade will unwind.',
  'An explanation of why a market moved is a story fitted after the fact, and several stories usually fit the same move. Treat each as a hypothesis to check.',
];

const COLORS = { ink: '#0b1220', text: '#1b2a41', muted: '#5b6b82', line: '#d8e0ec', paper: '#eef2f8', card: '#ffffff', blue: '#2f6bff', violet: '#7a5cff', green: '#0f9f6e', orange: '#e8710a', amber: '#b7791f' };
const FLAG = { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', AUD: '🇦🇺', NZD: '🇳🇿', CAD: '🇨🇦', CHF: '🇨🇭' };

const PALETTE = { 'RISK-ON': ['#04231f', '#0f9f6e', '#2f6bff'], 'RISK-OFF': ['#27100a', '#e8710a', '#c2410c'], MIXED: ['#0a1233', '#7a5cff', '#2f6bff'], TRANSITION: ['#101a33', '#b7791f', '#7a5cff'] };

/** The stored banner: drawn once, identical every day. Three tiers of the page as a picture: the globe (global), linked
 *  country nodes (country), and a small price line (pair). No data, no model call. */
export const BANNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 160" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="nb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1233"/><stop offset="1" stop-color="#14306b"/></linearGradient><radialGradient id="ng" cx=".78" cy=".45" r=".6"><stop offset="0" stop-color="#2f6bff" stop-opacity=".5"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient></defs><rect width="680" height="160" fill="url(#nb)"/><rect width="680" height="160" fill="url(#ng)"/><g fill="none" stroke="#fff" stroke-opacity=".07"><line x1="0" y1="40" x2="680" y2="40"/><line x1="0" y1="80" x2="680" y2="80"/><line x1="0" y1="120" x2="680" y2="120"/></g><g fill="none" stroke="#7fb0ff" stroke-opacity=".55" stroke-width="1.4"><circle cx="470" cy="80" r="62"/><ellipse cx="470" cy="80" rx="24" ry="62"/><ellipse cx="470" cy="80" rx="46" ry="62"/><line x1="408" y1="80" x2="532" y2="80"/><path d="M416 52 Q470 64 524 52"/><path d="M416 108 Q470 96 524 108"/></g><g stroke="#9ad0ff" stroke-opacity=".6" stroke-width="1.2" fill="none"><polyline points="440,56 478,70 506,50 520,86 492,108 452,100 440,56"/><line x1="478" y1="70" x2="492" y2="108"/></g><g fill="#fff"><circle cx="440" cy="56" r="3.4"/><circle cx="478" cy="70" r="4.4"/><circle cx="506" cy="50" r="3.4"/><circle cx="520" cy="86" r="3.4"/><circle cx="492" cy="108" r="3.4"/><circle cx="452" cy="100" r="3.4"/></g><g fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="560,118 578,104 594,112 612,86 628,94 646,66 664,72" stroke="#3ddc97" stroke-width="2.6"/><polyline points="560,128 580,120 598,124 616,108 634,112 650,92 664,96" stroke="#fff" stroke-opacity=".3" stroke-width="1.6"/></g><circle cx="664" cy="72" r="4" fill="#3ddc97"/></svg>`;

/** The chain of impact as a picture: the same grid and verdicts as the "The chain, today" graphic on today.html, redrawn as plain SVG
 *  (no page styles) so it prints and survives a forward. Green = the textbook link is holding, amber = both ends moved the wrong way
 *  round, grey dashed = an end is inside its noise floor. Boxes are opaque and sit on top of the lines. */
export const CHAIN_POS = CHAIN_LAYOUT;   // the same grid today.html draws (js/macroChain.js)
export function chainSvg(links, opts = {}) {
  const L = (links ?? []).filter(l => l.verdict !== 'unmeasured' && CHAIN_POS[l.a?.key] && CHAIN_POS[l.b?.key]);
  if (!L.length) return '';
  const PX = 150, PY = 66, BW = 124, BH = 40, OX = 8, OY = 8, COLS = 6, ROWS = Math.max(...Object.values(CHAIN_POS).map(p => p[1])) + 1, W = OX * 2 + PX * (COLS - 1) + BW, H = OY * 2 + PY * (ROWS - 1) + BH;
  const cx = k => OX + CHAIN_POS[k][0] * PX + BW / 2, cy = k => OY + CHAIN_POS[k][1] * PY + BH / 2;
  const clipE = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, t = Math.min(dx ? (BW / 2 + 2) / Math.abs(dx) : Infinity, dy ? (BH / 2 + 2) / Math.abs(dy) : Infinity); return [x0 + dx * t, y0 + dy * t]; };
  const ends = {}, state = {};
  for (const l of L) for (const e of [l.a, l.b]) { ends[e.key] = e; const rank = { broken: 3, holding: 2, quiet: 1 }; if ((rank[l.verdict] ?? 0) > (rank[state[e.key]] ?? 0)) state[e.key] = l.verdict; }
  const col = { holding: COLORS.green, broken: '#d98a00', quiet: '#b9c4d4' }, order = { quiet: 0, holding: 1, broken: 2 };
  const edges = [...L].sort((x, y) => order[x.verdict] - order[y.verdict]).map(l => {
    const x0 = cx(l.a.key), y0 = cy(l.a.key), x1 = cx(l.b.key), y1 = cy(l.b.key), [sx, sy] = clipE(x0, y0, x1, y1), [ex, ey] = clipE(x1, y1, x0, y0);
    const c = col[l.verdict] ?? '#b9c4d4', w = l.verdict === 'broken' ? 2.8 : l.verdict === 'holding' ? 2 : 1.2, dash = l.verdict === 'quiet' ? ' stroke-dasharray="3 4"' : '';
    const ang = Math.atan2(ey - sy, ex - sx), ah = 7, p1 = [ex - ah * Math.cos(ang - 0.45), ey - ah * Math.sin(ang - 0.45)], p2 = [ex - ah * Math.cos(ang + 0.45), ey - ah * Math.sin(ang + 0.45)];
    return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash}/>${l.verdict === 'quiet' ? '' : `<polygon points="${ex.toFixed(1)},${ey.toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}" fill="${c}"/>`}`;
  }).join('');
  const nodes = Object.keys(ends).map(k => {
    const e = ends[k], x = OX + CHAIN_POS[k][0] * PX, y = OY + CHAIN_POS[k][1] * PY, st = state[k], c = st === 'broken' ? '#d98a00' : st === 'holding' ? COLORS.green : '#b9c4d4';
    return `<g><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="11" fill="#fff" stroke="${c}" stroke-width="${st === 'quiet' ? 1.2 : 2}"/><text x="${x + 10}" y="${y + 16}" font-size="11.5" font-weight="700" fill="${COLORS.ink}" font-family="Segoe UI,system-ui,sans-serif">${esc(clip(String(e.label ?? k).replace(/\s*\(.*?\)\s*/g, ' ').trim(), 19))}</text><text x="${x + 10}" y="${y + 31}" font-size="10.5" fill="${COLORS.muted}" font-family="Consolas,monospace">${esc(e.text ?? '')}${st === 'quiet' ? '  quiet' : ''}</text></g>`;
  }).join('');
  // numbered markers on chosen links (the magazine edition walks the reader through the broken ones)
  const rects = Object.keys(ends).map(k => [k, OX + CHAIN_POS[k][0] * PX + BW / 2, OY + CHAIN_POS[k][1] * PY + BH / 2]);
  const free = (px, py, own) => rects.every(([k, rx, ry]) => own.includes(k) || Math.abs(px - rx) > BW / 2 + 12 || Math.abs(py - ry) > BH / 2 + 12);   // clear of every box except the link's own two ends
  const marks = (opts.marks ?? []).map((id, i) => { const l = L.find(x => x.id === id); if (!l) return ''; const x0 = cx(l.a.key), y0 = cy(l.a.key), x1 = cx(l.b.key), y1 = cy(l.b.key), [sx, sy] = clipE(x0, y0, x1, y1), [ex, ey] = clipE(x1, y1, x0, y0);
    let mx = (sx + ex) / 2, my = (sy + ey) / 2, best = Infinity; for (let t = 0.1; t <= 0.9; t += 0.05) { const px = sx + (ex - sx) * t, py = sy + (ey - sy) * t; if (free(px, py, [l.a.key, l.b.key]) && Math.abs(t - 0.5) < best) { best = Math.abs(t - 0.5); mx = px; my = py; } }
    return `<g><circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="11" fill="#d98a00" stroke="#fff" stroke-width="2"/><text x="${mx.toFixed(1)}" y="${(my + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="Segoe UI,system-ui,sans-serif">${i + 1}</text></g>`; }).join('');
  const nB = L.filter(l => l.verdict === 'broken').length, nH = L.filter(l => l.verdict === 'holding').length, nQ = L.filter(l => l.verdict === 'quiet').length;
  const key = `<div class="ckey"><span><i style="background:${COLORS.green}"></i>${nH} holding: flowing the textbook way</span><span><i style="background:#d98a00"></i>${nB} broken: both moved, the wrong way round</span><span><i style="background:#b9c4d4"></i>${nQ} quiet: an end is inside its noise floor</span></div>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The chain of impact: textbook links between markets, coloured by whether each is holding today" style="display:block;background:${COLORS.paper};border-radius:12px"><defs></defs>${edges}${nodes}${marks}</svg>${opts.noKey ? '' : key}`;
}

export const sparkSvg = (arr, col, w = 92, h = 28) => {
  const a = (arr ?? []).filter(Number.isFinite); if (a.length < 3) return '';
  const mn = Math.min(...a), mx = Math.max(...a), d = (mx - mn) || 1, pts = a.map((v, i) => `${(i * (w - 4) / (a.length - 1) + 2).toFixed(1)},${(h - 4 - ((v - mn) / d) * (h - 8)).toFixed(1)}`);
  const last = pts[pts.length - 1].split(',');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${col}"/></svg>`;
};
function dialSvg(active, total) {
  const cx = 70, cy = 66, r = 50, pol = (rr, deg) => { const a = (deg - 90) * Math.PI / 180; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
  const arc = (a0, a1, col) => { const p0 = pol(r, a0), p1 = pol(r, a1); return `<path d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A${r} ${r} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}" stroke="${col}" stroke-width="10" fill="none" stroke-linecap="round"/>`; };
  const np = pol(r - 12, -90 + (total ? active / total : 0) * 180);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 84" width="140" height="84" role="img" aria-label="${active} of ${total} risk flags active">${arc(-90, -32, COLORS.green)}${arc(-26, 26, COLORS.amber)}${arc(32, 90, COLORS.orange)}<line x1="${cx}" y1="${cy}" x2="${np[0].toFixed(1)}" y2="${np[1].toFixed(1)}" stroke="${COLORS.ink}" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="5" fill="${COLORS.ink}"/><text x="${cx}" y="${cy - 18}" text-anchor="middle" font-size="18" font-weight="700" fill="${COLORS.ink}" font-family="Segoe UI,system-ui,sans-serif">${active}/${total}</text></svg>`;
}
/** Signed horizontal bars as HTML/CSS (robust in print and in any viewer). */
function bars(rows, { max = 1, fmt = v => sg(v), wide = false } = {}) {
  return rows.map(r => { const v = r.v, w = v == null ? 0 : Math.min(50, Math.abs(v) / max * 50), col = v == null ? COLORS.line : v >= 0 ? COLORS.green : COLORS.orange;
    return `<div class="br${wide ? ' w' : ''}"><span class="bl">${esc(r.label)}</span><span class="bt"><i class="mid"></i><i class="fill" style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${w}%;background:${col}"></i></span><span class="bv">${v == null ? 'no data' : esc(r.text ?? fmt(v))}</span></div>`; }).join('');
}
const pctBars = rows => rows.map(r => `<div class="br p"><span class="bl">${esc(r.label)}</span><span class="bt"><i class="fill" style="left:0;width:${Math.max(0, Math.min(100, r.p))}%;background:${r.color ?? COLORS.blue}"></i></span><span class="bv">${esc(r.text ?? r.p + '%')}</span></div>`).join('');
const sec = (title, kicker, body) => (body ? `<section><h2><small>${esc(kicker)}</small>${esc(title)}</h2>${body}</section>` : '');
/** Five lights for the range-pressure signals: a lit amber dot is a signal that is on, an outline is off, a dashed outline is not measurable today. */
const RP_SHORT = { vixInversion: 'VIX above its 3-month', frontDear: 'Short-term fear high', spxFall: 'S&P down over 20 days', nqWeek: 'Nasdaq down over 5 days', dispersion: 'Crowded market' };
const rpLights = rp => `<div class="lts">${rp.rows.map(r => `<div class="lt ${r.on === true ? 'on' : r.on === false ? '' : 'nd'}" title="${esc(r.label)}"><i></i>${esc(RP_SHORT[r.key] ?? r.label)}${r.value ? `<small>${esc(r.value)}</small>` : ''}</div>`).join('')}</div>`;
/** A positioning gauge: where the speculators' position sits in its own history, with the top and bottom tenths shaded as the crowded zones. */
const posGaugeSm = c => { const x = Math.max(4, Math.min(96, c.pct)), crowded = /crowded/.test(c.state), col = crowded ? COLORS.orange : COLORS.blue;
  return `<svg viewBox="0 0 100 18" width="100%" height="18" role="img" aria-label="${esc(`${c.sym} position at the ${c.pct}th percentile of its history`)}"><rect x="0" y="7" width="100" height="5" rx="2.5" fill="#e6ecf5"/><rect x="0" y="7" width="10" height="5" rx="2.5" fill="#f6d9bd"/><rect x="90" y="7" width="10" height="5" rx="2.5" fill="#f6d9bd"/><line x1="50" y1="4" x2="50" y2="15" stroke="#b8c4d8" stroke-width="1"/><circle cx="${x}" cy="9.5" r="5.5" fill="${col}" stroke="#fff" stroke-width="1.5"/></svg>`; };
const posGauge = c => { const x = Math.max(2, Math.min(98, c.pct)), crowded = /crowded/.test(c.state), col = crowded ? COLORS.orange : COLORS.blue;
  return `<svg viewBox="0 0 200 22" width="100%" height="22" role="img" aria-label="${esc(`${c.sym} position at the ${c.pct}th percentile of its history`)}"><rect x="0" y="8" width="200" height="6" rx="3" fill="#e6ecf5"/><rect x="0" y="8" width="20" height="6" rx="3" fill="#f6d9bd"/><rect x="180" y="8" width="20" height="6" rx="3" fill="#f6d9bd"/><line x1="100" y1="5" x2="100" y2="17" stroke="#b8c4d8" stroke-width="1"/><circle cx="${x * 2}" cy="11" r="6" fill="${col}" stroke="#fff" stroke-width="2"/></svg>`; };
/** The story as a short flow of markets with the move in each, the arrow between two turning orange where the textbook link did not hold. */
const ideaFlow = steps => `<div class="flow">${steps.map((s, i) => `${i ? `<span class="fa ${s.via === 'broken' ? 'bad' : ''}" title="${s.via === 'broken' ? 'this link did not hold' : 'this link held'}">${s.via === 'broken' ? '✕' : '→'}</span>` : ''}<span class="fn ${s.via === 'broken' ? 'bad' : ''}"><b>${esc(s.label)}</b>${esc(s.text)}</span>`).join('')}</div>`;
const pill = (t, cls = '') => `<span class="pill ${cls}">${esc(t)}</span>`;
const plainLine = l => String(l)
  .replace(/(\d+) desk-watch conditions? (?:are|is) firing/i, (_, k) => `${k} watched market condition${k === '1' ? ' is' : 's are'} flashing`).replace(/desk-watch/gi, 'watched')
  .replace(/The global axes are/i, 'The big-picture signals are').replace(/of its inputs agreeing/i, 'of its parts agreeing');
const para = arr => (arr ?? []).filter(Boolean).map(l => `<p>${esc(plainLine(l))}</p>`).join('');

/** The plumbing diagram: four stages joined by pipes, drawn as SVG. */
function plumbingSvg(stages) {
  if (!stages?.length) return '';
  const W = 680, bw = 150, gap = (W - bw * 4) / 3, H = 128, icons = ['▥', '≋', '⌁', '◖'];
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Bonds, credit, FX and equities as a plumbing system">`;
  stages.slice(0, 4).forEach((s, i) => { const x = i * (bw + gap);
    if (i < 3) o += `<rect x="${x + bw}" y="${H / 2 - 5}" width="${gap}" height="10" rx="5" fill="${COLORS.line}"/><rect x="${x + bw + 3}" y="${H / 2 - 2}" width="${gap - 6}" height="4" rx="2" fill="${COLORS.blue}" fill-opacity=".55"/>`;
    o += `<rect x="${x}" y="2" width="${bw}" height="${H - 4}" rx="12" fill="#fff" stroke="${COLORS.line}"/><text x="${x + 12}" y="26" font-size="14" font-weight="700" fill="${COLORS.ink}" font-family="Segoe UI,system-ui,sans-serif">${icons[i]} ${esc(s.n)}</text><text x="${x + 12}" y="41" font-size="10" fill="${COLORS.muted}" font-family="Segoe UI,system-ui,sans-serif">${esc(s.m)}</text>`;
    (s.rows ?? []).slice(0, 3).forEach((r, k) => { const col = r[3] === 'up' ? COLORS.green : r[3] === 'dn' ? COLORS.orange : COLORS.text;
      o += `<text x="${x + 12}" y="${64 + k * 20}" font-size="10.5" fill="${COLORS.muted}" font-family="Segoe UI,system-ui,sans-serif">${esc(clip(r[0], 14))}</text><text x="${x + bw - 12}" y="${64 + k * 20}" text-anchor="end" font-size="11.5" font-weight="600" fill="${col}" font-family="ui-monospace,Menlo,Consolas,monospace">${esc(r[1])}${r[2] ? ' ' + esc(r[2]) : ''}</text>`; });
  });
  return o + '</svg>';
}

const CSS = `
.fb{position:relative;height:7px;border-radius:4px;background:#e6ecf5;margin-top:5px}.fb i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;display:block}.fb u{position:absolute;top:-3px;bottom:-3px;width:2px;background:${COLORS.ink};text-decoration:none}
.zn{font-size:12.5px;margin:8px 0 2px;line-height:1.45}.zn small{display:block;font-size:11.5px;color:${COLORS.muted};margin-top:2px}
.rp{display:grid;gap:7px}.rpr{display:grid;grid-template-columns:62px 1fr;gap:8px;align-items:start;font-size:13px}.rpr small{display:block;font-size:11.5px;color:${COLORS.muted};margin-top:2px}
.qod,.qans{position:relative;border-radius:16px;padding:16px 16px 12px;margin:6px 0 10px;border:1px solid #cfd8ee}.qod{background:linear-gradient(135deg,#eaf0ff,#f1ebff)}.qans{background:#f3fbf7;border-color:#bfe6d4}.qa{display:flex;gap:12px;align-items:flex-start}.qi{flex:none;width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,${COLORS.blue},${COLORS.violet});box-shadow:0 3px 8px rgba(47,107,255,.25)}.qans .qi{background:linear-gradient(135deg,#0f9f6e,#2bb88a);box-shadow:0 3px 8px rgba(15,159,110,.25)}.qb{flex:1;min-width:0}.qt{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;font-weight:700;color:${COLORS.muted}}.qq{font-size:18px;line-height:1.35;font-weight:700;color:${COLORS.ink};margin:5px 0 6px}.qc{font-size:13px;color:${COLORS.muted};font-style:italic}.qfoot{font-size:12px;color:${COLORS.muted};margin-top:10px;border-top:1px dashed #b9c6e6;padding-top:8px}.qq2{font-size:14px;font-weight:700;margin:4px 0}.qa2{font-size:14px;line-height:1.5}.qw{font-size:12.5px;color:${COLORS.muted};margin-top:6px}
.lts{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:6px 0 4px}.lt{text-align:center;font-size:11px;line-height:1.25;color:${COLORS.text}}.lt i{display:block;width:26px;height:26px;border-radius:50%;margin:0 auto 4px;border:2px solid #b8c4d8;background:#fff}.lt.on i{background:${COLORS.amber};border-color:${COLORS.amber};box-shadow:0 0 0 4px rgba(183,121,31,.18)}.lt.nd i{border-style:dashed;background:transparent}.lt small{display:block;color:${COLORS.muted};font-size:10px;margin-top:2px}
.cot2{display:grid;grid-template-columns:1fr 112px;gap:8px;align-items:center;margin:5px 0 2px;font-size:11.5px;line-height:1.25}.cot2 small{display:block;color:${COLORS.muted};font-size:10.5px}
.gg{display:grid;grid-template-columns:150px 1fr;gap:8px;align-items:center;margin:5px 0;font-size:12px}.gg b{font-weight:600}.gg small{display:block;color:${COLORS.muted};font-size:10.5px}
.flow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 2px;margin:6px 0 8px}.fn{background:${COLORS.paper};border:1px solid #cfd8ee;border-radius:10px;padding:5px 8px;font-size:12px;line-height:1.25}.fn b{display:block;font-size:12px}.fn.bad{border-color:${COLORS.orange};background:#fff4e8}.fa{font-size:15px;color:${COLORS.muted};padding:0 2px}.fa.bad{color:${COLORS.orange};font-weight:700}
.hc{background:#fff4e8;border:1px solid #f1c79b;border-radius:10px;padding:6px 10px;margin:0 0 8px;font-size:12px;color:${COLORS.text};text-transform:none;letter-spacing:0}.refs{background:${COLORS.card};border:1px solid ${COLORS.line};border-radius:14px;padding:12px 14px;margin:12px 0;font-size:11.5px;color:${COLORS.muted}}.refs h4{margin:0 0 6px;font-size:11px;letter-spacing:.09em;text-transform:uppercase}.refs .rf{display:grid;grid-template-columns:8px 1fr auto;gap:2px 8px;align-items:baseline;padding:2px 0}.refs .rf i{width:8px;height:8px;border-radius:50%;background:#2bb88a;display:block;align-self:center}.refs .rf.stale i,.refs .rf.missing i{background:${COLORS.orange}}.refs .rf b{color:${COLORS.text};font-weight:600}
.wkd{display:grid;grid-template-columns:62px 1fr;gap:6px 10px;padding:7px 0;border-top:1px solid ${COLORS.line}}.wkd:first-of-type{border-top:0}.wkd .dl{font-size:12px;line-height:1.2}.wkd .dl b{display:block;font-size:13px}.wkd .dl span{color:${COLORS.orange};letter-spacing:1px;font-size:11px}.wkd .ch{display:flex;flex-wrap:wrap;gap:4px}.ev2{display:inline-flex;align-items:center;gap:5px;background:${COLORS.paper};border-radius:999px;padding:3px 9px 3px 7px;font-size:11px;line-height:1.2}.ev2 i{width:8px;height:8px;border-radius:50%;background:#b8c4d8;flex:none}.ev2.hi{background:#fff1e0}.ev2.hi i{background:${COLORS.orange}}.ev2 u{text-decoration:none;color:${COLORS.muted}}
.stax{display:flex;justify-content:space-between;font-size:10px;color:${COLORS.muted};margin-top:2px}.stlg{font-size:10px;color:${COLORS.muted};margin:3px 0 2px}.stlg i{display:inline-block;width:8px;height:8px;border-radius:2px;margin:0 3px 0 6px;vertical-align:-1px}.stlg i:first-child{margin-left:0}
.st{display:flex;flex-wrap:wrap;gap:4px 6px;margin:8px 0 3px}.sp{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:3px 8px;border-radius:999px;background:${COLORS.paper};border:1px solid ${COLORS.line};color:${COLORS.text}}.sp i{display:inline-block;width:8px;height:8px;border-radius:50%}.stl{font-size:10.5px;color:${COLORS.muted};margin:5px 0 2px}
.br.w{grid-template-columns:150px 1fr 170px}.br.w .bv{white-space:nowrap}.rw2{font-size:13px;margin:6px 0;line-height:1.5}
.pxg{display:grid;gap:7px}.px{display:grid;grid-template-columns:minmax(120px,1.1fr) minmax(70px,1fr) auto;gap:8px;align-items:center;font-size:12.5px}.px .pl{font-weight:600}.px .pb{height:8px;border-radius:5px;background:#e6ecf5;position:relative;overflow:hidden}.px .pb i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}.px .pv{font-family:Consolas,monospace;font-size:11.5px;white-space:nowrap}.pc .mv{font-size:12px;color:${COLORS.muted};margin:2px 0 2px}.pc .mv b{font-family:Consolas,monospace}
.glance{margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.glance>div{background:${COLORS.card};border:1px solid ${COLORS.line};border-radius:14px;padding:10px 12px}.glance b{display:block;font-size:19px;line-height:1.15;color:${COLORS.ink}}.glance span{display:block;font-size:11.5px;color:${COLORS.muted};margin-top:2px}
.ckey{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:11.5px;color:${COLORS.muted}}.ckey i{display:inline-block;width:18px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}
.ccg2,.pcg{display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:10px}.cc2,.pc{border:1px solid ${COLORS.line};border-radius:14px;padding:12px 14px;background:${COLORS.card}}.cc2 .h,.pc .h{display:flex;align-items:center;gap:10px;margin-bottom:8px}.cc2 .t,.pc .t{flex:1;min-width:0}.cc2 .t b,.pc .t b{display:block;font-size:17px;line-height:1.1}.cc2 .t small,.pc .t small{display:block;color:${COLORS.muted};font-size:11.5px;margin-top:2px}.cc2 p,.pc p{margin:6px 0 0;font-size:13.5px;line-height:1.5}.pc .rb{margin:6px 0 3px}.chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.chips span{font-size:11.5px;padding:3px 8px;border-radius:999px;background:${COLORS.paper};border:1px solid ${COLORS.line};color:${COLORS.text}}.pairflags{display:flex;flex:none}.pairflags svg+svg{margin-left:-8px}.ccytag{font-weight:700}
.chain{display:grid;gap:4px;margin-top:6px}.cl{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:${COLORS.paper}}.cl.quiet{opacity:.7}.cl .nd{font-weight:600;font-size:13px}.cl .nd small{display:block;font-weight:400;color:${COLORS.muted};font-size:11.5px}.cl .ar{text-align:center;font-size:15px;line-height:1}.cl .ar em{display:block;font-style:normal;font-size:10.5px;font-weight:600;letter-spacing:.02em;margin-top:2px}.chr{margin:-2px 0 4px 10px}
.ccg{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.cc{border:1px solid ${COLORS.line};border-radius:12px;padding:9px 11px;background:${COLORS.card}}.cc .h{display:flex;justify-content:space-between;gap:8px;font-size:13px}.cc ul{margin:6px 0 0;padding-left:16px;font-size:12.5px;color:${COLORS.text}}.cc li{margin-bottom:2px}.pairs td{vertical-align:top}.pairs small{display:block;color:${COLORS.muted};font-size:11.5px}
*{box-sizing:border-box}body{margin:0;background:${COLORS.paper};color:${COLORS.text};font:15px/1.6 "Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
.wrap{max-width:700px;margin:0 auto;padding:16px 14px 40px}
a{color:${COLORS.blue}}
.mast{position:relative;border-radius:18px;overflow:hidden;color:#fff;min-height:190px;background:${COLORS.ink}}
.mast .art{position:absolute;inset:0}.mast .scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,10,25,.78),rgba(5,10,25,.18))}
.mast .in{position:relative;padding:22px 22px 24px}.mast .brand{font:700 12px/1 "Segoe UI",sans-serif;letter-spacing:.18em;text-transform:uppercase;opacity:.9}
.mast .date{font:12px ui-monospace,Menlo,Consolas,monospace;opacity:.75;margin-top:6px}
.mast h1{font:700 clamp(22px,4.6vw,30px)/1.18 "Segoe UI",system-ui,sans-serif;margin:16px 0 0;max-width:30ch;letter-spacing:-.01em}
.mast .tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}
.pill{display:inline-block;border-radius:999px;padding:2px 10px;font:600 11px/1.6 "Segoe UI",sans-serif;background:rgba(120,140,170,.16);color:${COLORS.muted};white-space:nowrap}
.mast .pill{background:rgba(255,255,255,.16);color:#fff}
.pill.g{background:rgba(15,159,110,.14);color:${COLORS.green}}.pill.o{background:rgba(232,113,10,.14);color:${COLORS.orange}}.pill.a{background:rgba(183,121,31,.15);color:${COLORS.amber}}.pill.b{background:rgba(47,107,255,.12);color:${COLORS.blue}}.pill.v{background:rgba(122,92,255,.13);color:${COLORS.violet}}
section{background:${COLORS.card};border:1px solid ${COLORS.line};border-radius:16px;padding:16px 18px;margin-top:14px}
section h2{margin:0 0 10px;font:700 19px/1.25 "Segoe UI",system-ui,sans-serif;color:${COLORS.ink};letter-spacing:-.01em}section h2 small{display:block;font:700 10.5px/1.4 "Segoe UI",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:${COLORS.violet};margin-bottom:3px}
h3{margin:16px 0 6px;font:700 11px/1.4 "Segoe UI",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:${COLORS.muted}}
p{margin:0 0 9px}.muted{color:${COLORS.muted}}.small{font-size:12.5px}
.tense{display:grid;gap:10px}.tense>div{border-radius:12px;padding:10px 12px;background:${COLORS.paper};border-left:4px solid ${COLORS.line}}.tense .b{border-left-color:${COLORS.violet}}.tense .n{border-left-color:${COLORS.blue}}.tense .a{border-left-color:${COLORS.amber}}
.tense b{display:block;font:700 10.5px "Segoe UI",sans-serif;letter-spacing:.12em;text-transform:uppercase;margin-bottom:4px;color:${COLORS.muted}}.tense p{margin:0 0 6px;font-size:14px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.tile{background:${COLORS.paper};border-radius:12px;padding:9px 11px}.tile .k{font:700 10px "Segoe UI",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:${COLORS.muted}}.tile .v{font:700 20px/1.2 "Segoe UI",sans-serif;color:${COLORS.ink}}.tile .d{font:11px ui-monospace,Menlo,Consolas,monospace}
.up{color:${COLORS.green}}.dn{color:${COLORS.orange}}
.strip{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-top:10px}
.links{display:grid;gap:6px;margin-top:8px}.lk{display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:start;font-size:13px;padding:7px 9px;border-radius:10px;background:${COLORS.paper}}.lk small{display:block;color:${COLORS.muted};font-size:11.5px}
table{width:100%;border-collapse:collapse;font-size:13px}th{font:700 10px "Segoe UI",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:${COLORS.muted};text-align:left;padding:4px 6px;border-bottom:1px solid ${COLORS.line}}td{padding:7px 6px;border-bottom:1px solid #eaeff6;vertical-align:top}td.n{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}
.ev td:first-child{white-space:nowrap;font:12px ui-monospace,Menlo,Consolas,monospace;color:${COLORS.muted}}.ev small{display:block;color:${COLORS.muted};font-size:11.5px;line-height:1.45;margin-top:2px}
.rb{position:relative;height:9px;border-radius:5px;background:#e6ecf5;min-width:90px}.rb i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:linear-gradient(90deg,${COLORS.blue},${COLORS.violet})}.rb u{position:absolute;top:-3px;bottom:-3px;width:2px;background:${COLORS.ink};left:66.7%;text-decoration:none}
.br{display:grid;grid-template-columns:96px 1fr 128px;gap:8px;align-items:center;font-size:12.5px;margin:5px 0}.br.p{grid-template-columns:150px 1fr 56px}.bl{color:${COLORS.muted}}.bt{position:relative;height:9px;border-radius:5px;background:#e6ecf5}.bt .fill{position:absolute;top:0;bottom:0;border-radius:5px}.bt .mid{position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:${COLORS.muted};opacity:.5}.br.p .bt .mid{display:none}.bv{font:12px ui-monospace,Menlo,Consolas,monospace;text-align:right}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.card2{background:${COLORS.paper};border-radius:12px;padding:10px 12px}.card2 b{display:block;margin-bottom:3px}
.lesson{background:linear-gradient(135deg,rgba(47,107,255,.10),rgba(122,92,255,.10));border:1px solid rgba(47,107,255,.35);border-radius:14px;padding:13px 15px}.lesson b{color:${COLORS.blue}}
ul.t{margin:0;padding-left:18px}ul.t li{margin:0 0 7px}
.foot{margin-top:18px;border:2px solid ${COLORS.ink};border-radius:14px;padding:14px 16px;background:#fff;font-size:12px;line-height:1.55;color:${COLORS.text}}.foot h4{margin:0 0 6px;font:800 13px "Segoe UI",sans-serif;letter-spacing:.06em;color:${COLORS.ink}}.foot p{margin:0 0 7px}.foot .meta{color:${COLORS.muted};font:11px ui-monospace,Menlo,Consolas,monospace;margin-top:10px}
@media (max-width:560px){.tiles{grid-template-columns:repeat(2,1fr)}.two{grid-template-columns:1fr}.br{grid-template-columns:70px 1fr 104px}.br.p{grid-template-columns:96px 1fr 50px}}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4;margin:12mm}@media print{body{background:#fff}.foot,.mast,.cc,.cc2,.pc,.px,.rw2,.glance>div,.card2,.lk,tr,.tile,.tense>div{break-inside:avoid}h2,h3{break-after:avoid}.wrap{padding:0}}
`;

/**
 * input: see the header comment of newsletter.test.mjs for a full example. Everything is optional except `date`; a missing
 * section is left out rather than filled with placeholder text.
 */
export function buildNewsletter(n) {
  const a = n.brief ?? {}, letter = a.letter ?? {}, headline = n.headline ?? a.headline ?? (n.edition === 'weekly' ? 'The Chain Weekly' : 'The Chain Daily');
  let subject = clip(letter.subject || headline, 78), regimeWord = String(n.regimeWord ?? a.regime ?? 'MIXED').toUpperCase();
  const opening = letter.opening || a.driver?.[0]?.explain || a.driver?.[0]?.what || '';
  let preheader = clip(opening || headline, 140);
  const weekly = n.edition === 'weekly', v2 = n.layout === 'v2';
  const art = `<div class="art">${BANNER_SVG}</div>`;
  const llm = n.llm?.provider ? `${n.llm.label ?? n.llm.provider} (${n.llm.model ?? ''})` : null;

  const mast = `<div class="mast">${art}<div class="scrim"></div><div class="in"><div class="brand">The Chain · ${weekly ? 'Weekly' : 'Daily'}${n.layout === 'v2' ? ' · V2 draft' : ''}</div><div class="date">${esc(n.date)}</div><h1>${esc(headline)}</h1><div class="tags">${pill(regimeWord)}${n.riskFlags ? pill(`${n.riskFlags.active}/${n.riskFlags.total} stress warnings`) : ''}${n.generatedAt ? pill('brief written ' + (new Date(n.generatedAt).toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) === new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) ? '' : new Date(n.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }) + ' ') + new Date(n.generatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) + ' UK') : ''}</div></div></div>`;

  const letterSec = (opening || n.position) ? `<section><div style="font-size:16.5px;line-height:1.65;color:${COLORS.ink}">${opening ? `<p>${esc(opening)}</p>` : ''}</div>${n.position ? `<div class="tense"><div class="b"><b>${weekly ? 'Last week and before' : 'Yesterday and before'}</b>${para((n.position.behind ?? []).slice(0, 2))}</div><div class="n"><b>${weekly ? 'Right now' : 'Today'}</b>${para((n.position.right ?? []).slice(0, 2))}</div><div class="a"><b>${weekly ? 'The week ahead' : 'Coming up'}</b>${para((n.position.ahead ?? []).slice(0, 2))}</div></div>` : ''}${letter.signoff ? `<p class="muted small" style="margin-top:10px">${esc(letter.signoff)}</p>` : ''}</section>` : '';

  const tiles = n.tiles?.length ? sec('The numbers', 'Part 1 · The world', `<div class="tiles">${n.tiles.map(t => `<div class="tile"><div class="k">${esc(t.name)}</div><div class="v">${esc(t.value)}</div><div class="d ${t.tone ?? ''}">${esc(t.sub)}</div>${sparkSvg(t.spark, t.tone === 'dn' ? COLORS.orange : t.tone === 'up' ? COLORS.green : COLORS.blue)}</div>`).join('')}</div>${n.riskFlags ? `<div class="strip">${dialSvg(n.riskFlags.active, n.riskFlags.total)}<div class="small" style="flex:1;min-width:250px">${(n.riskFlags.flags ?? []).length ? `<div class="pxg">${proxHtml(n.riskFlags.flags)}</div>` : `${n.riskFlags.active} of ${n.riskFlags.total} stress warnings are on.`}<div class="muted" style="margin-top:6px">Each bar is how close that warning is to firing; a full bar means it is on. Stress tends to mean bigger daily swings, not a particular direction.</div></div></div>` : ''}`) : '';


  // ── Fear versus the Nasdaq: a CALMING signal, beside the range-pressure gauge and never subtracted from it (js/fearVsNasdaq.js, ledger vvix-ratio-range) ──
  const fv = n.fearVsNasdaq, vb = n.vixBeta, ir = n.impliedRatio;
  // C.OG's dR/dt (ledger vix-beta-change, research only): the one direction reading here, kept apart and labelled as research
  const betaHtml = vb ? `<div class="rpr" style="margin-top:10px"><span class="rps">${vb.on ? pill('bottom tenth', 'a') : pill('normal', 'g')}</span><span><b>C.OG's dR/dt</b> <span class="muted">${esc(vixBetaWords(vb))}</span>${vb.flags?.length ? `<small>Past year: ${vb.flags.map(f => `${esc(f.date ?? '')} Nasdaq ${f.nq5 == null ? 'pending' : (f.nq5 > 0 ? '+' : '') + f.nq5 + '%'}`).join(' · ')}</small>` : ''}</span></div>` : '';
  // dR/dt of the implied ratio VVIX/VXN (vix-calculus C2, ledger vix-second-derivative, research only)
  const impHtml = ir ? `<div class="rpr" style="margin-top:10px"><span class="rps">${ir.on ? pill('top tenth', 'a') : pill('normal', 'g')}</span><span><b>Priced-in ratio VVIX/VXN</b> <span class="muted">${esc(impliedRatioWords(ir))}</span></span></div>` : '';
  const fbar = c => `<div class="fb"><i style="width:${Math.max(2, c.pct)}%;background:${c.on ? COLORS.amber : COLORS.blue}"></i><u style="left:90%"></u></div>`;
  const fearHtml = fv && (fv.a || fv.b) ? sec('Fear versus the Nasdaq', 'Part 1 · The world', `<p style="margin:0 0 8px"><b>${esc(fearWords(fv))}</b></p>${[['VIX', fv.b], ['VVIX, the volatility of the VIX', fv.a]].filter(([, c]) => c).map(([l, c]) => `<div class="rpr"><span class="rps">${c.on ? pill('extreme', 'a') : pill('normal', 'g')}</span><span><b>${esc(l)}</b> <span class="muted">moved ${c.ratio} times as much as the Nasdaq over 20 sessions, ${c.pct}th percentile of the past year</span>${fbar(c)}</span></div>`).join('')}<p class="small muted" style="margin-top:6px">The tick marks the 90th percentile. After the top tenth, the VIX has tended to fall about 7% over the next month. The Nasdaq's own direction after it came out too uncertain to call. This is a signal that fear is overdone, not a view on stocks.</p>${betaHtml}${impHtml}`) : betaHtml || impHtml ? sec('Fear versus the Nasdaq', 'Part 1 · The world', betaHtml + impHtml) : '';
  // ── Range pressure: how many validated "bigger day than usual" signals are on (js/rangePressure.js). Size only, never direction. ──
  const rp = n.rangePressure;
  const rpHtml = rp?.n ? sec('Is today set up for a bigger day than usual?', 'Part 1 · The world', `<p style="margin:0 0 4px"><b>${esc(pressureWords(rp))}</b></p>${rpLights(rp)}<p class="small muted" style="margin-top:4px">A lit dot is a signal that, in the desk's tests, went with a bigger-than-usual range. None says which way. No lit dots means no tested reason to expect more than usual, not a quiet day.</p>`) : '';
  const drivers = (a.driver ?? []).slice(0, 2).map(d => `<div class="card2" style="margin-bottom:8px"><b>${esc(d.what)}</b><p class="small muted" style="margin:0 0 4px">${esc(d.evidence)}</p>${d.explain ? `<p class="small" style="margin:0">${esc(d.explain)}</p>` : ''}</div>`).join('');
  // The chain of impact, as the picture from today.html, with a one-line verdict and the reason each broken link matters.
  const testable = (n.links ?? []).filter(l => l.verdict === 'holding' || l.verdict === 'broken'), broke = testable.filter(l => l.verdict === 'broken');
  const chainHead = testable.length ? `<p style="margin:0 0 8px;font-weight:600">${broke.length} of ${testable.length} testable link${testable.length === 1 ? '' : 's'} ${broke.length === 1 ? 'is' : 'are'} broken${broke.length ? ': ' + broke.map(l => `${esc(l.a.label)} → ${esc(l.b.label)}`).join(', ') : ''}. ${broke.length ? 'That is where the story is.' : 'The textbook mechanisms are all working today.'}</p>` : '';
  const chain = chainSvg(n.links) ? `<h3>The chain of impact</h3>${chainHead}${chainSvg(n.links)}<p class="small muted" style="margin-top:6px">Each arrow is one textbook link: if this moves, that should follow. Left to right is roughly cause to effect. Judged on the last 20 days at both ends.</p>${broke.map(l => `<p class="small" style="margin:6px 0 0"><b>${esc(l.a.label)} → ${esc(l.b.label)}:</b> ${esc(clipS(l.read ?? l.punch ?? '', 210))}</p>`).join('')}` : '';
  const ys = n.yieldStack, yStackHtml = yieldStackSvg(ys) ? `<h3>Why the 10-year yield moved: two things stacked</h3>${yieldStackSvg(ys)}${Number.isFinite(ys.dNom) && Math.abs(ys.dNom) >= 1 ? `<p class="small muted" style="margin-top:6px">Of the ${Math.abs(Math.round(ys.dNom))}bp ${ys.dNom < 0 ? 'fall' : 'rise'} over 20 days, ${Math.abs(Math.round(ys.dReal ?? 0))}bp ${(ys.dReal ?? 0) * ys.dNom >= 0 ? 'came from' : 'went the other way in'} the real yield and ${Math.abs(Math.round(ys.dBei ?? 0))}bp ${(ys.dBei ?? 0) * ys.dNom >= 0 ? 'from' : 'went the other way in'} expected inflation.</p>` : ''}` : '';
  const driving = (drivers || chain || n.stages || yStackHtml) ? sec('What is moving markets', 'Part 1 · The world', `${drivers}${yStackHtml}${n.stages ? `<h3>Where the money is flowing</h3>${plumbingSvg(n.stages)}` : ''}${chain}`) : '';


  // The 30-second strip: the three things to know before reading on. Built only from fields already in the issue.
  const _tl = (n.links ?? []).filter(l => l.verdict === 'holding' || l.verdict === 'broken'), _bk = _tl.filter(l => l.verdict === 'broken').length;
  const _evTop = (n.events ?? []).find(e => e.impact === 'high') ?? (n.events ?? []).find(e => e.impact === 'medium');
  const glance = (n.riskFlags || _tl.length || _evTop) ? `<div class="glance">${n.riskFlags ? `<div><b>${n.riskFlags.active}/${n.riskFlags.total}</b><span>stress warnings on</span></div>` : ''}${_tl.length ? `<div><b>${_bk} of ${_tl.length}</b><span>chain links broken</span></div>` : ''}${_evTop ? `<div><b>${esc(ukTime(_evTop.ms))}</b><span>${esc(clip(_evTop.event, 34))}</span></div>` : ''}</div>` : '';

  // ── The idea of the day: one chain worked through the eight questions (js/macroIdea.js). Reasoning and context, never a trade. ──
  const idea = buildIdea({ links: n.links, events: n.events, rangePressure: n.rangePressure, fear: null, crowding: n.crowding, cotDate: n.cotDate ?? null, nowMs: n.nowMs ?? null });
  const ideaGroups = { view: 'The view', timing: 'The timing', trade: 'How to test it' };
  const IDEA_SHOW = [2, 4, 5, 6, 8];   // questions 3 and 7 only repeat the chain verdict and the story line, so they stay in the data and out of the page
  const ideaHtml = idea ? sec('The idea of the day', 'Reasoning, not a trade', `${ideaFlow(idea.steps)}<p class="small" style="margin:2px 0 6px"><b>${esc(idea.q0.t)}</b> ${esc(idea.q0.body)}</p>${idea.patterns.map(p => `<p class="small" style="margin:2px 0"><b>${esc(p.name)}.</b> ${esc(p.why)}</p>`).join('')}${idea.q.filter(x => IDEA_SHOW.includes(x.n) && !(idea.broken && (x.n === 2 || x.n === 5))).map(x => `<p class="small" style="margin:5px 0"><b>${esc(x.t)}</b> ${esc(x.body)}</p>`).join('')}<p class="small" style="margin:8px 0 0"><b>Ways it could go.</b> ${idea.scenarios.map(s => `<i>${esc(s.name)}:</i> ${esc(s.what)}`).join(' ')}</p><p class="small muted" style="margin-top:6px">No chances attached: direction is close to a coin flip in the desk's tests. This is a way of reading the day, not a call to buy or sell. The next issue says which way it went.</p>`) : '';

  // ── Question of the day / week, from the desk's own lessons (js/questionBank.js, each answer quoted from its lesson). Today's question and clue, yesterday's answer. ──
  const qIso = [n.isoDate, n.date].map(x => String(x ?? '').slice(0, 10)).find(x => /^\d{4}-\d{2}-\d{2}$/.test(x)), qod = qIso ? questionFor([...QUESTIONS, ...WEB_QUESTIONS], qIso, { weekly }) : null;
  const qWord = weekly ? 'week' : 'day', prevWord = weekly ? 'last week' : 'yesterday';
  const TOPIC = { rates: ['Rates and bonds', 'M4 19h16M6 16l4-5 3 3 5-7'], 'central-banks': ['Central banks', 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18'], fx: ['Currencies', 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'], 'cross-asset': ['Across markets', 'M5 6h6v6H5zM13 12h6v6h-6zM11 9h4M13 12V9'], 'macro-data': ['Economic data', 'M5 20V10M10 20V4M15 20v-8M20 20V8'], 'open-interest': ['Open interest', 'M4 18h4V9H4zM10 18h4V5h-4zM16 18h4v-6h-4z'], volatility: ['Volatility', 'M3 12h3l2-7 4 14 3-10 2 3h4'], levels: ['Price levels', 'M4 7h16M4 12h16M4 17h16M8 4v16'], sizing: ['Position size', 'M12 4v16M6 8h12M5 8l-2 6h6zM15 8l-2 6h6z'], statistics: ['Statistics', 'M4 19c3-12 5-12 8 0s5 12 8 0'], reasoning: ['How to think', 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z'] };
  const qCard = (q, kind) => { const [lab, d] = TOPIC[q.topic] ?? ['Macro', 'M12 4v16M4 12h16'], lv = ['Starter', 'Core', 'Stretch'][(q.level ?? 1) - 1] ?? 'Core';
    return `<div class="qa"><div class="qi"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></div><div class="qb"><div class="qt">${esc(lab)} · ${lv}${kind ? ' · ' + kind : ''}</div>`; };
  const qodHtml = qod ? sec(`Question of the ${qWord}`, 'Test yourself', `<div class="qod">${qCard(qod.today, '')}<div class="qq">${esc(qod.today.question)}</div><div class="qc">${esc(qod.today.clue)}</div></div></div><div class="qfoot">Think it through first. This one is answered in the next issue. ${prevWord[0].toUpperCase() + prevWord.slice(1)}'s question and its answer are just below.</div></div>${qod.previous ? `<div class="qans">${qCard(qod.previous, `the answer to ${prevWord}'s question`)}<div class="qq2">${esc(qod.previous.question)}</div><div class="qa2">${esc(qod.previous.answer)}</div><div class="qw">Why it matters: ${esc(qod.previous.why)}</div></div></div></div>` : ''}<p class="small muted qnote" style="margin-top:6px">Questions draw on central-bank, policy and market knowledge.</p>`) : '';

  // What changed since the last issue: the reader's first question every day after the first.
  const since = n.since;

  // ── Positioning: who is crowded, from the weekly CFTC report (Tuesday's book, published Friday evening). Context for who must act if they are wrong, never a direction signal:
  //    no settled test shows crowded positioning predicts which way a market goes (the direct test, cot-positioning-factor, was reopened by a code audit 2026-10-31; COT added nothing out of sample in cot-crowding-p9/p10), nor that it makes a release day wider. ──
  const POS_NAME = { NQ: 'Nasdaq futures', ES: 'S&P 500 futures', YM: 'Dow futures', RTY: 'Russell 2000 futures', GOLD: 'Gold', BTC: 'Bitcoin', WTI: 'Oil' };
  const POS_WORD = { 'crowded long': 'crowded long', 'crowded short': 'crowded short', 'smallest long in years': 'smallest long in years', 'smallest short in years': 'smallest short in years' };
  // Read by currency ("JPY: crowded long" = long the yen), so JPY/CAD/CHF use ccyState/ccyPct (atlasPosition.crowding).
  const posList = (n.crowding ?? []).map(c => ({ ...c, state: c.ccyState ?? c.state, pct: c.ccyPct ?? c.pct })).filter(c => POS_WORD[c.state]).sort((a, b) => Math.abs(b.pct - 50) - Math.abs(a.pct - 50));
  const posIso = [n.isoDate, n.date].map(x => String(x ?? '').slice(0, 10)).find(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
  const posAge = n.cotDate && posIso ? Math.round((Date.parse(posIso) - Date.parse(n.cotDate)) / 864e5) : null;
  const posChanges = (since?.items ?? []).filter(i => i.kind === 'crowd-change');
  // The crowding map (js/cotState.js, study cot-crowding-programme): the one line under a crowded market saying what
  // its place on the map has meant, with the ledger verdict, so a measured finding reads differently from an unsettled one.
  const VERDICT_WORD = { validated: 'measured', null: 'tested, nothing found', underpowered: 'tested, not settled' };
  const posStateLine = c => c.cot && c.cot.ev ? `<p class="small muted" style="margin:-2px 0 6px">${esc(c.cot.line)} <span title="${esc(c.cot.ev)}">(${esc(VERDICT_WORD[c.cot.verdict] ?? c.cot.verdict)})</span></p>` : '';
  const relToday = (n.events ?? []).filter(e => e.impact === 'high' && posList.some(c => c.sym === e.ccy)).slice(0, 2);
  const posHtml = posList.length ? sec(weekly ? 'Positioning: who is crowded' : 'Positioning backdrop', 'Updated weekly', `${n.cotDate ? `<p class="small muted" style="margin:0 0 6px">From the CFTC report for ${esc(n.cotDate)}${posAge != null && posAge > 10 ? `, which is ${posAge} days old: a newer report may not have loaded yet` : ', published two days after it (the CFTC now reports twice a week). It stays the backdrop until the next one'}.</p>` : ''}${posList.map(c => `<div class="gg"><span><b>${esc(POS_NAME[c.sym] ?? c.sym)}</b><small>${esc(POS_WORD[c.state])}, ${ord(c.pct)} percentile${c.cot ? ` · ${esc(c.cot.label.toLowerCase())}` : ''}</small></span>${posGauge(c)}</div>${posStateLine(c)}`).join('')}${posChanges.length ? `<h3>New this week</h3>${posChanges.map(i => `<p class="small" style="margin:3px 0">${esc(i.text)}</p>`).join('')}` : ''}${relToday.length ? `<p class="small" style="margin:8px 0 0"><b>Worth knowing today:</b> ${relToday.map(e => `${esc(e.ccy)} speculators are ${esc(POS_WORD[posList.find(c => c.sym === e.ccy).state])} and ${esc(e.event)} is due, so a surprise would hit hardest where they are caught.`).join(' ')}</p>` : ''}<p class="small muted" style="margin-top:8px">${weekly ? "Crowded means an unusually large position against its own history. It says who has to act if they are wrong, not which way price will go: the desk's test found it does not predict direction. One hint, still to be confirmed: on release days price drifted slightly against a crowded book. " : 'Context only: it says who is exposed, not which way price will go. '}Each bar is the position's own history; the shaded ends are crowded or cut right back, and smallest long or short in years means the position has been cut right back.</p>`) : '';
  const sinceHtml = since ? sec(since.first ? 'No earlier issue to compare with yet' : `What changed since ${esc(since.from ?? 'the last issue')}`, 'Since last time', since.first ? `<p class="small muted">Changes are measured against the previous day's saved issue, and there isn't one yet. From the next day this box lists new broken links, stress warnings switching on or off, backdrop changes and central-bank tone moves.</p>` : (since.items ?? []).length ? `<ul class="t">${since.items.slice(0, 8).map(i => `<li>${esc(i.text)}</li>`).join('')}</ul>` : `<p class="small muted">Nothing on the checklist changed: the same broken links, the same stress warnings, the same backdrop.</p>`) : '';

  // How the last issue's one checkable claim, the size of the day, came out.
  const rec = n.record;
  const recHtml = rec ? sec(weekly ? "How this week's issues did" : "How the last issue's sizes came out", 'Track record', `<p>${esc(rec.line)}</p>${rec.days?.length ? `<table>${rec.days.map(d => `<tr><td>${esc(d.date)}</td><td class="small">${esc(d.line)}</td></tr>`).join('')}</table>` : ''}<p class="small muted">Each issue prints the expected size of the day for every market. After the day closes, the stored audit says how big it really was. This marks size only. The issue makes no direction call, so there is no direction to mark.</p>`) : '';

  // Weekly: the week's calendar by day, and the expected weekly ranges.
  const wk = n.week ?? null;
  const dayLabel = ms => new Date(ms).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Europe/London' });
  const wkCal = (weekly && wk?.events?.length) ? (() => {
    const by = new Map(); for (const e of wk.events) { if (e.impact !== 'high' && e.impact !== 'medium') continue; const k = new Date(e.ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); (by.get(k) ?? by.set(k, []).get(k)).push(e); }
    const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
    const rows = [...by].sort((x, y) => x[0] < y[0] ? -1 : 1).map(([k, es]) => { const d = new Date(es[0].ms), big = es.filter(e => e.impact === 'high').length;
      return `<div class="wkd"><div class="dl"><b>${esc(d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Europe/London' }))} ${esc(d.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Europe/London' }))}</b><span title="${big} big release${big === 1 ? '' : 's'}">${'●'.repeat(Math.min(big, 6)) || '&nbsp;'}</span></div><div class="ch">${es.slice(0, 8).map(e => `<span class="ev2 ${e.impact === 'high' ? 'hi' : ''}" title="${esc(e.event)}${e.note?.measured ? ' · ' + esc([e.note.book, e.note.range].filter(Boolean).join(' · ')) : ''}"><i></i><u>${esc(hm(e.ms))}</u><b>${e.ccy ? esc(e.ccy) + ' ' : ''}${esc(clipS(e.event, 26))}</b></span>`).join('')}${es.length > 8 ? `<span class="small muted">+${es.length - 8} more</span>` : ''}</div></div>`; }).join('');
    return sec('The week ahead', 'Part 1 · The world', `${rows}<p class="small muted" style="margin-top:6px">UK time. Orange is a big release, grey a medium one, and the dots by each day count the big ones. Hover or tap a release for the desk's history on it. Which way a surprise pushes a market cannot be forecast, so none is offered.</p>`);
  })() : '';
  const wkRanges = (weekly && wk?.ranges?.length) ? sec('How far each market is expected to travel this week', 'Part 3 · Pair by pair', `<table class="wkr"><tr><th>Market</th><th class="n">Typical week</th><th class="n">Big week (1 in 4)</th><th class="n">Typical day</th></tr>${wk.ranges.map(r => `<tr><td><b>${esc(r.label)}</b></td><td class="n">${r.hl5 != null ? r.hl5.toFixed(2) + '%' : '·'}</td><td class="n">${r.hl5_75 != null ? r.hl5_75.toFixed(2) + '%' : '·'}</td><td class="n">${r.hlMed != null ? r.hlMed.toFixed(2) + '%' : '·'}</td></tr>`).join('')}</table><p class="small muted">High to low, as a share of price, from the calibrated forecast. About half of weeks run past the typical figure and about one in four past the big-week figure. It is a ruler for size, not a forecast of direction.</p>`) : '';

  const evAll = n.events ?? [];
  // the V3 daily already puts today's big releases on its "On the clock" sheet, with their history: the table below keeps the rest
  const ukD = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), onClock = e => n.v3 && !weekly && e.impact === 'high' && Number.isFinite(e.ms) && ukD(e.ms) === ukD(n.nowMs ?? Date.now());
  const evShow = evAll.filter(e => (e.impact === 'high' || e.impact === 'medium') && !onClock(e)).slice(0, 6);
  const evRows = evShow.map(e => { const note = e.note ?? {}; return `<tr><td>${esc(ukTime(e.ms))}</td><td><b>${e.ccy ? (FLAG[e.ccy] ?? '') + ' ' : ''}${esc(e.event)}</b> ${pill(e.impact === 'high' ? 'big one' : 'medium', e.impact === 'high' ? 'a' : '')}<small>${e.estimate ? 'forecast ' + esc(e.estimate) : 'no forecast listed'}${e.prev ? ', last time ' + esc(e.prev) : ''}</small>${note.measured ? `<small><b style="color:${COLORS.ink}">History:</b> ${esc([note.book, note.range].filter(Boolean).join(' · '))}.</small>` : ''}</td></tr>`; }).join('');
  const ahead = weekly ? wkCal : evRows ? sec('The big releases coming up', 'Part 1 · The world', `<table class="ev">${evRows}</table><p class="small muted">UK time. "History" means we found this release moves that market by more than a normal day. Where it is blank, nothing unusual has been found. Nobody can tell in advance which way a surprise will push the price, so we do not try.</p>`) : '';


  // ── Beyond the calendar: closures, big-company earnings, Treasury supply, Fed speakers. All are schedules, none is a forecast. ──
  const ex = n.extras ?? null;
  const dShort = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const ukClock = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const groupBy = (rows, f) => { const m = new Map(); for (const r of rows) { const k = f(r); (m.get(k) ?? m.set(k, []).get(k)).push(r); } return [...m]; };
  const xb = [];
  if (ex) {
    if (ex.closures?.length) xb.push(`<h3 style="margin-top:0">Markets shut or closing early</h3>${ex.closures.map(c => `<div class="rw2"><b>${esc(dShort(c.date))}</b> ${esc(c.market)}: ${esc(c.name)} <span class="muted">(${esc(c.kind)})</span></div>`).join('')}<p class="small muted">Thin trading and odd price moves around a closure are normal. Japan and other markets are not tracked here.</p>`);
    if (ex.earnings?.length) xb.push(`<h3${xb.length ? '' : ' style="margin-top:0"'}>Big companies reporting</h3>${groupBy(ex.earnings, r => r.date).map(([d, rs]) => `<div class="rw2"><b>${esc(dShort(d))}</b> ${rs.slice(0, 8).map(r => `${r.tracked ? '<b>' : ''}${esc(r.name)}${r.tracked ? '</b>' : ''} <span class="muted">${esc(r.when)}${r.epsForecast ? ', expected earnings per share ' + esc(r.epsForecast) : ''}</span>`).join('; ')}${rs.length > 8 ? ` <span class="muted">and ${rs.length - 8} more</span>` : ''}</div>`).join('')}<p class="small muted">Companies worth over $150bn, plus the nine that move the Nasdaq (in bold). These are dates. Nobody can say in advance how the market will take the numbers.</p>`);
    else if (ex.errors?.includes('earnings')) xb.push(`<p class="small muted">Earnings dates were unavailable when this issue was built.</p>`);
    if (ex.auctions?.length) { const coupons = ex.auctions.filter(a => a.type !== 'Bill'), bills = ex.auctions.filter(a => a.type === 'Bill');
      xb.push(`<h3${xb.length ? '' : ' style="margin-top:0"'}>The Treasury comes to borrow</h3>${groupBy([...coupons, ...bills.length ? [{ date: bills[0].date, bills }] : []], r => r.date).map(([d, rs]) => `<div class="rw2"><b>${esc(dShort(d))}</b> ${rs.map(r => r.bills ? `Bills ${r.bills.map(b => esc(b.term.replace('-Week', 'wk')) + ' $' + b.amountB + 'bn').join(', ')}` : `${esc(r.term)} ${esc(r.type)}${r.reopening ? ' (reopening)' : ''} $${r.amountB}bn${r.ms ? ' <span class="muted">bids close ' + ukClock(r.ms) + ' UK</span>' : ''}`).join('; ')}</div>`).join('')}<p class="small muted">An auction is how the US government borrows. A bigger sale means more bonds for the market to absorb. The sizes are announced in advance.</p>`); }
    else if (ex.errors?.includes('auctions')) xb.push(`<p class="small muted">Treasury auction dates were unavailable when this issue was built.</p>`);
    if (ex.fed?.length) xb.push(`<h3${xb.length ? '' : ' style="margin-top:0"'}>Federal Reserve diary</h3>${ex.fed.map(f => `<div class="rw2"><b>${esc(dShort(f.date))}</b>${f.ms ? ' ' + ukClock(f.ms) + ' UK' : ''} ${esc(f.what)}${f.where ? ` <span class="muted">(${esc(f.where)})</span>` : ''}</div>`).join('')}<p class="small muted">Shown by role. Central banks often avoid speaking in the days before a policy meeting. Other central banks are not covered.</p>`);
    else if (ex.errors?.includes('fed')) xb.push(`<p class="small muted">The Federal Reserve diary was unavailable when this issue was built.</p>`);
  }
  const beyond = xb.length ? sec('Beyond the calendar', 'Part 1 · The world', xb.join('')) : '';

  // ── Stocks under the hood ──
  const stk = n.stocks, lead = (rows, mx) => bars([...rows].filter(x => x.d20 != null).sort((a, b) => b.d20 - a.d20).map(x => ({ label: x.label, v: x.d20, text: `${sg(x.d20, 1)}% · ${dayHead(n) === 'Today' ? 'today' : dayHead(n)} ${x.d1 != null ? sg(x.d1, 2) + '%' : '·'}` })), { max: mx, wide: true });
  const stockHtml = stk?.sectors?.length ? sec('Stocks under the hood', 'Part 1 · The world', `<h3 style="margin-top:0">Which parts of the market are leading (last 20 days)</h3>${lead(stk.sectors, Math.max(3, ...stk.sectors.map(x => Math.abs(x.d20 ?? 0))) * 1.1)}${stk.mega?.length ? `<h3>The big companies that carry the Nasdaq</h3>${lead(stk.mega, Math.max(5, ...stk.mega.map(x => Math.abs(x.d20 ?? 0))) * 1.1)}` : ''}<p class="small muted">The Nasdaq is dominated by a handful of very large technology companies, so their moves explain much of its day. Sector funds show which parts of the economy money is leaning into or leaving. Each bar is the 20-day move, with today's move beside it.</p>`) : '';

  // ── Commodities, volatility and credit ──
  const cm = n.commodities ?? [], vo = n.volatility ?? [], cr2 = n.creditSpreads ?? [];
  const volTable = vo.length ? `<h3>Fear gauges</h3><table><tr><th></th><th class="n">Level</th><th class="n">${dayHead(n)}</th><th class="n">20 days</th></tr>${vo.map(r => `<tr><td>${esc(r.label)}</td><td class="n">${r.v.toFixed(r.v >= 100 ? 0 : 1)}</td><td class="n ${r.d1 > 0 ? 'dn' : r.d1 < 0 ? 'up' : ''}">${r.d1 != null ? sg(r.d1, 1) : '·'}</td><td class="n ${r.d20 > 0 ? 'dn' : r.d20 < 0 ? 'up' : ''}">${r.d20 != null ? sg(r.d20, 1) : '·'}</td></tr>`).join('')}</table><p class="small muted">Higher means more fear, so a rise is shown in orange. When the 9-day VIX sits above the 3-month VIX, the market is more worried about right now than about the months ahead.</p>` : '';
  const crTable = cr2.length ? `<h3>Borrowing costs for companies</h3><table><tr><th></th><th class="n">Extra yield over government bonds</th><th class="n">${dayHead(n)}</th><th class="n">20 days</th></tr>${cr2.map(r => `<tr><td>${esc(r.label)}</td><td class="n">${Math.round(r.bp)}bp</td><td class="n ${r.d1 > 0 ? 'dn' : r.d1 < 0 ? 'up' : ''}">${r.d1 != null ? sg(r.d1, 0) + 'bp' : '·'}</td><td class="n ${r.d20 > 0 ? 'dn' : r.d20 < 0 ? 'up' : ''}">${r.d20 != null ? sg(r.d20, 0) + 'bp' : '·'}</td></tr>`).join('')}</table><p class="small muted">The extra yield investors demand to lend to companies instead of the government. It widens when lenders get nervous. The riskiest companies (CCC) move the most.</p>` : '';
  const marketsHtml = (cm.length || vo.length || cr2.length) ? sec('Commodities, fear and credit', 'Part 1 · The world', `${cm.length ? `<h3 style="margin-top:0">Commodities</h3><div class="tiles">${cm.map(t => `<div class="tile"><div class="k">${esc(t.name)}</div><div class="v">${esc(t.value)}</div><div class="d ${t.tone ?? ''}">${esc(t.sub)}</div>${sparkSvg(t.spark, t.tone === 'dn' ? COLORS.orange : t.tone === 'up' ? COLORS.green : COLORS.blue)}</div>`).join('')}</div>` : ''}${volTable}${crTable}`) : '';

  // Part 2: each currency, as a card
  const strMap = Object.fromEntries((n.strengths ?? []).map(s => [s.ccy, s.score]));
  const cbMap = Object.fromEntries((n.cb ?? []).map(c => [c.ccy ?? c.bank, c])), surMap = Object.fromEntries((n.surprise ?? []).map(x => [x.ccy, x.score])), crMap = Object.fromEntries((n.crowding ?? []).map(c => [c.sym, c]));
  const nextFor = ccy => evAll.find(e => e.ccy === ccy && (e.impact === 'high' || e.impact === 'medium'));
  const NS = (n.strengths ?? []).length, rankStr = [...(n.strengths ?? [])].sort((x, y) => y.score - x.score).map(x => x.ccy);
  const nth = i => ['1st', '2nd', '3rd'][i] ?? `${i + 1}th`;
  const surRank = [...(n.surprise ?? [])].sort((x, y) => y.score - x.score).map(x => x.ccy), surFull = Object.fromEntries((n.surprise ?? []).map(x => [x.ccy, x]));
  const CROWD = { 'crowded long': 'traders are heavily long', 'crowded short': 'traders are heavily short', 'smallest long in years': 'hardly anyone is long', 'smallest short in years': 'hardly anyone is short' };
  const ccyCards = (n.strengths ?? []).map(s0 => {
    const ccy = s0.ccy, c = cbMap[ccy], su = surFull[ccy], cr = crMap[ccy], ev = nextFor(ccy), bank = CCY_BANK[ccy] ?? c?.bank, rk = rankStr.indexOf(ccy), L = [];
    L.push(`${CCY_NAME[ccy] ?? ccy} ranked ${nth(rk)} of ${NS} today (${sg(s0.score)}% on average against the others).`);
    if (c) L.push(`${bank}, last meeting: ${clipS(c.headline ?? '', 190)}${c.scores?.length > 1 ? ` Tone score ${c.latest}, against ${c.scores[c.scores.length - 2]} at the meeting before.` : ` Tone score ${c.latest}.`}`.replace(/\s+/g, ' ').trim());
    if (!c) L.push(`The ${bank ?? 'central bank'}'s meeting tone is not tracked on this page.`);
    if (su) { const t = su.top?.[0]; L.push(`Data against forecasts: score ${sg(su.score)}, ${nth(surRank.indexOf(ccy))} of ${surRank.length}${t && t.actual != null && t.estimate != null ? `. Biggest recent surprise: ${t.event}, ${t.actual} against ${t.estimate} expected` : ''}.`); }
    const stance = c?.regime ? c.regime.charAt(0) + c.regime.slice(1).toLowerCase() : null;
    const chips = [cr && (cr.ccyState ?? cr.state) !== 'mid-range' ? CROWD[cr.ccyState ?? cr.state] : null, ev ? `next: ${ev.event}, ${ukTime(ev.ms)}` : null].filter(Boolean);
    const drives = (n.ranges ?? []).filter(r => (r.label ?? '').split('/').includes(ccy)).map(r => `${esc(r.label)}${r.used != null ? ' <span class="muted">' + Math.round(r.used * 100) + '%</span>' : ''}`);
    return `<div class="cc2"><div class="h">${flagSvg(ccy, 40, 27)}<div class="t"><b>${esc(ccy)}</b><small>${esc(CCY_NAME[ccy] ?? ccy)} — ${esc(CCY_BANK[ccy] ?? '')}</small></div>${stance ? `<span class="pill ${/hawk/i.test(stance) ? 'a' : ''}">${esc(stance)}</span>` : ''}</div>${L.map(x => `<p>${esc(x)}</p>`).join('')}${chips.length ? `<div class="chips">${chips.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}${drives.length ? `<p class="small muted" style="margin:8px 0 0">Pairs it drives (share of a normal day used): ${drives.join(' · ')}</p>` : ''}</div>`;
  }).join('');
  const league = (n.strengths ?? []).length ? `<h3 style="margin-top:0">Today's currency league table</h3>${bars([...n.strengths].sort((x, y) => y.score - x.score).map(x => ({ label: `${x.ccy}`, v: x.score, text: sg(x.score) + '%' })), { max: Math.max(0.3, ...n.strengths.map(x => Math.abs(x.score)) ) * 1.1 })}<p class="small muted" style="margin:4px 0 12px">${n.strengthLine ? `${esc(n.strengthLine)} Each bar is the move since midnight London against the other seven, from the core currency board.` : 'Average one-day move against the other currencies we track.'} Green is stronger, orange is weaker.</p>` : '';
  const people = ccyCards ? sec('The currencies', 'Part 2 · Country by country', `${league}<div class="ccg2">${ccyCards}</div><p class="small muted">The pill is the central bank's own tone label from its last statement, scored by language, not a forecast of what it will do. Heavy positioning shows who gets hurt if they are wrong, not which way price goes.</p>`) : '';

  // Part 3: each market, as a small card
  const trans = a.transmission ?? [];
  const NARR = { strengths: n.strengths ?? [], cb: n.cb ?? [], surprise: n.surprise ?? [], crowding: n.crowding ?? [], events: n.events ?? [], fedPath: n.fedPath ?? null, assets: n.assets ?? n.ranges ?? [], links: n.links ?? [], when: ukTime, nowMs: n.nowMs ?? Date.now(), names: CCY_NAME, banks: CCY_BANK, cotFor: { NQ: ['NQ'], SPX500: ['ES'], US30: ['YM'], US2000: ['RTY'], GOLD: ['GOLD'], BTCUSD: ['BTC'], EURUSD: ['EUR'], GBPUSD: ['GBP'], USDJPY: ['JPY'], AUDUSD: ['AUD'], USDCAD: ['CAD'], USDCHF: ['CHF'], NZDUSD: ['NZD'] } };
  const boardRows = [];   // V2: the same data as each market's card, as one block
  // shifting beta from the weekly market review: shown on a market only when a link flipped or shifted, never as a direction
  const betaDay = [n.isoDate, n.date].map(x => String(x ?? '').slice(0, 10)).find(x => /^\d{4}-\d{2}-\d{2}$/.test(x)), betaAssets = n.assets ?? n.ranges ?? [];
  let betaShown = 0;
  const betaOf = (key, label) => { const b = betaFor(n.beta, key, betaDay, label); if (b) betaShown++; return b; };
  const betaTopLine = betaTop(n.beta, betaAssets.map(r => r.key).filter(Boolean), betaDay, Object.fromEntries(betaAssets.filter(r => r.key).map(r => [r.key, r.label])));
  const NODE_ASSET = { nq: 'NQ', gold: 'GOLD', spx: 'SPX500', audusd: 'AUDUSD', usdcad: 'USDCAD', usdjpy: 'USDJPY', gbpusd: 'GBPUSD', eurusd: 'EURUSD', btc: 'BTCUSD' };
  const storyAssets = new Set((n.links ?? []).filter(l => l.verdict === 'broken').flatMap(l => [l.a.key, l.b.key]).map(k => NODE_ASSET[k]).filter(Boolean));
  const pairCards = (n.assets ?? n.ranges ?? []).map(r => {
    const m = /^([A-Z]{3})\/([A-Z]{3})$/.exec(r.label ?? ''), key = r.key ?? (m ? m[1] + m[2] : ({ Gold: 'GOLD', Bitcoin: 'BTCUSD' })[r.label] ?? null);
    let story = '';
    const t = trans.find(x => new RegExp('(^|[^a-z])' + String(r.label).replace(/[^A-Za-z0-9]+/g, '.?') + '([^a-z]|$)', 'i').test(x.asset ?? '') || (key && new RegExp(String(key).replace(/(...)(...)/, '$1.?$2'), 'i').test(x.asset ?? '')));
    if (r.read) story = r.read;
    else if (t) story = clipS(t.is, 170);
    else if (r.why) story = r.why;
    else if (m && strMap[m[1]] != null && strMap[m[2]] != null) story = `${m[1]} ${sg(strMap[m[1]])}% and ${m[2]} ${sg(strMap[m[2]])}% against the other currencies today.`;
    if (!story && (r.d1 != null || r.d20 != null)) story = `${r.label} ${r.d1 != null ? 'moved ' + sg(r.d1) + '% ' + moveWords(r) : ''}${r.d1 != null && r.d20 != null ? ' and ' : ''}${r.d20 != null ? sg(r.d20, 1) + '% over 20 days' : ''}${r.used != null ? ', and has used ' + Math.round(r.used * 100) + '% of a normal day\'s range' : ''}.`;
    const ev = key ? evAll.find(e => (e.impact === 'high' || e.impact === 'medium') && (e.note?.pairs ?? []).includes(key)) : null;
    const stretch = r.used == null ? '' : r.hl75Ratio != null && r.used >= r.hl75Ratio ? 'bigger than about 3 in 4 days' : Math.round(r.used * 100) > 100 ? 'past a typical day' : Math.round(r.used * 100) === 100 ? 'a typical day so far' : 'within a typical day';
    const chips = [r.watch ? 'watch: ' + r.watch : null, ...(r.chips ?? []), ev && !r.watch ? `next: ${ev.event}, ${ukTime(ev.ms)}` : null].filter(Boolean).slice(0, 3);
    // Market state: the daily model's read (all editions), and for the daily issue the hourly model's read plus the last 48 hours as a strip. Quiet and active only.
    const hm = n.hmm?.[key], statePill = (kind, st) => `<span class="sp"><i style="background:${STATE_COLOUR[st.state] ?? STATE_COLOUR.none}"></i>${esc(pillWords(kind, st.state, st.prob))}</span>`;
    // Positioning on the card: where speculators sit in their own history (weekly CFTC report). Context for who must act, never a direction call.
    // Currency rows are named by currency, so they read "long the currency" (ccyState: JPY/CAD/CHF arrive in USD-pair terms).
    const COT_FOR = { NQ: ['NQ'], SPX500: ['ES'], US30: ['YM'], US2000: ['RTY'], GOLD: ['GOLD'], BTCUSD: ['BTC'], EURUSD: ['EUR'], GBPUSD: ['GBP'], USDJPY: ['JPY'], AUDUSD: ['AUD'], USDCAD: ['CAD'], USDCHF: ['CHF'], NZDUSD: ['NZD'] };
    const cotRow = (COT_FOR[key] ?? []).map(sy => crMap[sy]).filter(Boolean).map(c => /^[A-Z]{3}$/.test(c.sym) ? { ...c, state: c.ccyState ?? c.state, pct: c.ccyPct ?? c.pct } : c).map(c => `<div class="cot2"><span><b>${/^[A-Z]{3}$/.test(c.sym) ? c.sym + ' speculators' : 'Speculators'}:</b> ${esc(c.state === 'mid-range' ? 'mid-range' : POS_WORD[c.state] ?? c.state)}${c.cot ? ` · ${esc(c.cot.label.toLowerCase())}` : ''}<small>${ord(c.pct)} percentile of their history</small></span>${posGaugeSm(c)}</div>`).join('');
    const stRow = hm ? `<div class="st">${hm.daily ? statePill('Daily', hm.daily) : ''}${!weekly && hm.hourly ? statePill('Hourly', hm.hourly) : ''}</div>${!weekly && hm.hourlyStrip ? `<div class="stl">Hourly, last 48 hours</div>${hourlyStripWithAxis(hm.hourlyStrip, 48, { bw: 4.5, titles: false, legend: false })}` : ''}${weekly && hm.dailyStrip && /[qa]/.test(hm.dailyStrip) ? `<div class="stl">Daily, last 30 days</div>${dailyStripSvg(hm.dailyStrip, { bw: 6.5 })}` : ''}` : '';
    const zn = r.zone ? `<div class="zn"><b>Option zone</b> ${esc(r.zone.words)} <span class="muted">· ${esc(r.zone.placeWords)}</span>${r.zone.dealerWords ? `<small>${esc(r.zone.dealerWords)}${r.zone.dte != null ? ` Options here run out in ${r.zone.dte} days.` : ''}${r.zone.validated ? '' : ' Untested on this market.'}</small>` : ''}</div>` : '';
    if (v2) {
      const strip = hm ? (!weekly && hm.hourlyStrip ? hourlyStripSvg(hm.hourlyStrip, 48, { bw: 9, bh: 12, gap: 1.5, titles: false }) : weekly && hm.dailyStrip && /[qa]/.test(hm.dailyStrip) ? dailyStripSvg(hm.dailyStrip, { bw: 16, gap: 3 }) : '') : '';
      const sayState = hm ? [hm.daily && `weeks ${hm.daily.state}`, !weekly && hm.hourly && `hours ${hm.hourly.state}`].filter(Boolean).join(', ') : '';
      const imp = r.implied ? `${esc(r.implied.words)}<small>${esc(String(r.implied.sub ?? '').replace(/\.?\s*A size read.*$/s, ''))}</small>` : '<span class="muted">not available</span>';
      const zon = r.zone ? `${esc(r.zone.words)}, ${esc(r.zone.placeWords)}.${r.zone.validated && r.zone.dealerWords ? ' ' + esc(r.zone.dealerWords) : '<small>Dealer effect untested on this market.</small>'}` : '<span class="muted">no option zone loaded</span>';
      const isStory = storyAssets.has(key);
      boardRows.push({ story: isStory, active: hm?.daily?.state === 'active' ? r.label : null, html: `<div class="bk2"><div class="h"><div class="nm">${assetIcon(key, r.label)}<span><b>${esc(r.label)}</b>${isStory ? '<span class="tg">in the story</span>' : ''}<small>${esc(r.price ?? '')}</small></span></div>${(r.spark ?? []).length > 2 ? sparkSvg(r.spark, (r.d20 ?? 0) >= 0 ? COLORS.green : COLORS.orange, 110, 30) : '<span></span>'}<div class="mv">${tapeHtml(r) || (r.d1 != null ? `<b class="${r.d1 >= 0 ? 'up' : 'dn'}">${sg(r.d1)}%</b> ${moveWords(r)}` : '')}${r.d20 != null ? ` · <b class="${r.d20 >= 0 ? 'up' : 'dn'}">${sg(r.d20, 1)}%</b> in 20 days` : ''}<small>${esc(sayState)}${r.used != null ? ` · ${Math.round(r.used * 100)}% of a normal day's range used` : ''}</small></div></div>${strip ? `<div class="s">${strip}</div>` : ''}${marketNarrative(pairNarrative(r, NARR), { esc })}${(() => { const b = betaOf(key, r.label); return b ? `<p class="shb"><b>Shifting beta.</b> ${b.sentences.map(esc).join(' ')}<small>As of ${esc(b.asof)}. What moves together lately, not what happens next.</small></p>` : ''; })()}<div class="facts"><div><b>Options imply</b>${imp}</div><div><b>Option zone</b>${zon}</div><div><b>Speculators</b>${cotRow || '<span class="muted">not tracked</span>'}</div></div>${story && !/against the other currencies today\.?$/.test(story) && !/ moved [-+−]?[\d.]+% today and /.test(story) ? `<p class="sy">${esc(clipS(story, 200))}</p>` : ''}</div>` });
    }
    const bt1 = !v2 ? betaOf(key, r.label) : null, btRow = bt1 ? `<div class="zn"><b>Shifting beta</b> ${bt1.sentences.map(esc).join(' ')}<small>As of ${esc(bt1.asof)}. What moves together lately, not what happens next.</small></div>` : '';
    const ivRow = r.implied ? `<div class="zn"><b>Options imply</b> ${esc(r.implied.words)}<small>${esc(r.implied.sub)}</small></div>` : '';
    return `<div class="pc"><div class="h">${assetIcon(key, r.label)}<div class="t"><b>${esc(r.label)}</b><small>${esc(r.groupLabel ?? (m ? 'FX' : ''))}${r.price ? ' · ' + esc(r.price) : ''}</small></div>${(r.spark ?? []).length > 2 ? sparkSvg(r.spark, (r.d20 ?? 0) >= 0 ? COLORS.green : COLORS.orange, 96, 32) : ''}</div>${r.d1 != null || r.d20 != null ? `<div class="bkm">${r.d1 != null ? `${r.d1Basis === 'live' ? 'Since ' + r.d1Label.slice(6) : r.d1Basis === 'bars' && r.d1Label !== 'today' ? r.d1Label : 'Today'} <b class="${r.d1 >= 0 ? 'up' : 'dn'}">${sg(r.d1)}%</b>` : ''}${r.d1 != null && r.d20 != null ? ' · ' : ''}${r.d20 != null ? `20 days <b class="${r.d20 >= 0 ? 'up' : 'dn'}">${sg(r.d20, 1)}%</b>` : ''}</div>` : ''}${stRow}${cotRow}${zn}${ivRow}${btRow}${r.used != null ? `<div class="rb"><i style="width:${Math.min(100, r.used * 100 / 1.5)}%"></i><u></u></div><small class="muted">${Math.round(r.used * 100)}% of a normal day's range · ${stretch}</small>` : ''}${story ? `<p>${esc(story)}</p>` : ''}${chips.length ? `<div class="chips">${chips.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>`;
  }).join('');
  // After a 20-day S&P fall the shipped range lines have run too narrow (drawdown-forecast-error, validated 2020-2026):
  // one sentence, only on days the shadow is active. The lines themselves are never adjusted (side-by-side rule).
  const dd = n.drawdownShadow;
  const ddNote = dd?.trigger ? `<p class="small muted"><b>After the S&amp;P's ${esc(Math.abs(dd.spx20).toFixed(1))}% fall over 20 days:</b> in this state ranges have run about 7% beyond the FX lines and 3% beyond the index lines (measured 2020-2026). The lines here are not adjusted.</p>` : '';
  const dirNote = n.reads ? `<p class="small muted"><b>Direction evidence.</b> ${esc(directionNote(n.reads))}</p>` : '';
  const ranges = pairCards ? sec('Each market at a glance', 'Part 3 · Pair by pair', `<div class="pcg">${pairCards}</div>${ddNote}${dirNote}<p class="small muted">Bar: how much of a normal day's range is used. ${weekly ? `Strips: one block per day over the last 30 days, newest on the right, <b style="color:${STATE_COLOUR.quiet}">blue quiet</b>, <b style="color:${STATE_COLOUR.active}">amber active</b>, grey no reading. They describe how big the moves were, not which way. ` : `Strips: one block per hour, newest on the right, <b style="color:${STATE_COLOUR.quiet}">blue choppy or quiet</b>, <b style="color:${STATE_COLOUR.up}">green a bullish hour</b>, <b style="color:${STATE_COLOUR.down}">red a bearish hour</b>, grey no reading. They describe the hour that passed, not what comes next. `}Positioning: where speculators sit in their own history, from the weekly CFTC report. Option zone: where the biggest option positions sit, a place and not a magnet; the dealer note is tested on the S&P 500 only.</p>`) : '';

  // the rest, kept short
  const reg = n.regimeCard && typeof n.regimeCard === 'object' ? n.regimeCard : null, fp = n.fedPath;
  const nc = n.nowcast, MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ncQ = nc?.gdpQuarter ? `Q${Math.floor((+String(nc.gdpQuarter).slice(5, 7) - 1) / 3) + 1} ${String(nc.gdpQuarter).slice(0, 4)}` : null, ncM = nc?.month ? MON[+String(nc.month).slice(5, 7) - 1] : null;
  const ncHtml = nc && (nc.gdpnow != null || nc.cpi != null) ? `<p><b>Nowcasts:</b> ${nc.gdpnow != null ? `the Atlanta Fed's GDPNow puts ${ncQ ?? 'this quarter'} US growth at ${(+nc.gdpnow).toFixed(1)}%` : ''}${nc.gdpnow != null && nc.cpi != null ? '; ' : ''}${nc.cpi != null ? `the Cleveland Fed has ${ncM ?? 'this month'} consumer prices running ${(+nc.cpi).toFixed(2)}% on the month${nc.core != null ? `, core ${(+nc.core).toFixed(2)}%` : ''}` : ''}. <span class="muted">Model estimates shown as context, not a forecast of the print.</span></p>` : '';
  const big = [ncHtml, reg ? `<p><b>Backdrop:</b> ${esc(reg.label)} conditions, month ${reg.months}${reg.previous ? `, after ${reg.previous.months} months of ${esc(reg.previous.regime)}` : ''}. <span class="muted">Textbook: ${esc(reg.usual)}.</span></p>` : '', fp ? `<p><b>The Fed:</b> markets put the odds of a higher rate by ${esc(fp.ref)} at ${fp.hike}%${fp.current ? ` (rates now ${esc(fp.current)})` : ''}.</p>${(fp.dist ?? []).length ? pctBars(fp.dist.map(d => ({ label: d.band, p: d.p, color: COLORS.amber }))) : ''}` : '', n.eod?.hook ? `<p><b>Yesterday:</b> ${esc(n.eod.hook)}</p>` : ''].filter(Boolean).join('');
  // Funding and leverage backdrop, weekly only (feed register item 6): one sentence of where each funding number sits in
  // its own history, plus the quarterly BIS bank-credit regime. None of it is tested as a forecast, so it is marked context.
  const fund = n.funding, bc = n.bankCredit;
  const fundTxt = weekly && (fund?.line || bc) ? [fund?.line ? fund.line.replace(/^Funding & leverage:\s*/, '').replace(/\s*Context, untested as a forecast\.\s*$/, '').replace(/\.$/, '') : null,
    bc ? `cross-border bank lending (BIS, ${bc.latest}) ${bc.usdG >= 0 ? '+' : ''}${(+bc.usdG).toFixed(1)}% a year in dollars, ${bc.regime}` : null].filter(Boolean).join('; ') : '';
  const fundHtml = fundTxt ? `<p><b>Funding:</b> ${esc(fundTxt)}. <span class="muted">Context only; none of these is tested as a forecast.</span></p>` : '';
  const behind = (big || fundHtml) ? sec('The bigger picture', 'Context', big + fundHtml) : '';

  const li = arr => (arr ?? []).slice(0, 3).map(c => `<li>${esc(c.check)} <span class="muted">— ${esc(c.level)}</span></li>`).join('');
  const trig = ((a.confirm ?? []).length || (a.invalidate ?? []).length) ? sec('What would change the story', 'Watch for', `<div class="two"><div><h3 style="margin-top:0;color:${COLORS.green}">Backs it up</h3><ul class="t">${li(a.confirm)}</ul></div><div><h3 style="margin-top:0;color:${COLORS.orange}">Breaks it</h3><ul class="t">${li(a.invalidate)}</ul></div></div>${a.sizing ? `<p class="small muted" style="margin-top:8px"><b>Sizing:</b> ${esc(clipS(a.sizing, 260))}</p>` : ''}`) : '';
  const lesson = a.lesson?.concept ? `<div class="lesson" style="margin-top:14px"><b>Today's lesson: ${esc(a.lesson.concept)}</b><p style="margin:6px 0 0">${esc(a.lesson.today)}</p></div>` : '';
  // ── Sources and freshness: every feed the issue leans on, with its own as-of date; a one-line check under the masthead only when something is old or missing ──
  const fresh = freshness(n.sources ?? [], n.isoDate ?? n.date), healthTxt = healthLine(fresh);
  const healthHtml = healthTxt ? `<div class="hc"><b>Data check.</b> ${esc(healthTxt.replace(/^Data check: /, ''))}</div>` : '';
  const refDay = d => { const t = Date.parse(d + 'T00:00:00Z'); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : d; };
  const refsHtml = fresh.length ? `<div class="refs"><h4>Where this comes from</h4>${healthHtml}${fresh.map(r => `<div class="rf ${r.status}"><i></i><span><b>${esc(r.label)}</b> · ${esc(r.source)}</span><span>${r.asOf ? 'as of ' + esc(refDay(r.asOf)) : 'not loaded'}</span></div>`).join('')}</div>` : '';
  const noEdge = sec('What this can and cannot tell you', 'How to read it', `<ul class="t small">${LIMITS.slice(0, v2 ? 4 : LIMITS.length).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`);

  const foot = `<div class="foot"><h4>NOT FINANCIAL ADVICE</h4>${DISCLAIMER.map(d => `<p>${esc(d.replace(/^NOT FINANCIAL ADVICE\.\s*/, ''))}</p>`).join('')}<div class="meta">The Chain · issue ${esc(n.date)}</div></div>`;


  // ══ V2: the magazine edition (js/newsletterMag.js). The same research, composed as a feature, a signature chain spread, competing explanations, an accountability page and a Data Desk. ══
  let v2Body = '', v2Month = '';
  if (v2) {
    const basket = dollarBasket(n.assets ?? n.ranges ?? []), dxyOv = basket.n >= 4 ? { dxy: { delta: basket.avg, moved: Math.abs(basket.avg) >= CHAIN_NODES.dxy.floor, dir: basket.avg > 0 ? 'up' : basket.avg < 0 ? 'down' : null, text: `${basket.avg > 0 ? '+' : basket.avg < 0 ? '−' : ''}${Math.abs(basket.avg).toFixed(1)}%`, label: 'Dollar (seven daily majors)' } } : {};
    const th = buildTheories(n.links ?? [], dxyOv), ins = buildInsight(n.links ?? [], idea?.storyId ?? null), S = n.nodeSeries ?? {}, Hh = { esc, COLORS, CHAIN_NODES };
    const sents = t => String(t ?? '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z“"'‘(])/).map(s => s.trim()).filter(Boolean);
    const v2Today0 = withBrief(todayOpening({ events: withToday(n, weekly), nowMs: n.nowMs ?? Date.now(), since, regimeWord, riskFlags: n.riskFlags, assets: weekly ? [] : n.assets ?? n.ranges, weekly, fedPath: n.fedPath, cb: n.cb, board: openBoard(n, weekly), changes: n.changes, asia: n.asia, eventDay: n.eventDay, evening: n.evening }), n, weekly);
    // The desk edition (plans/DESK_ANALYST_PIPELINE.md §9h): the desk writer's headline and opening on the cover. Without n.desk this is v2Today0 unchanged.
    const v2Today = n.desk ? deskCover(v2Today0, n.desk, n.deskMode) : v2Today0;
    const evd = evidenceFor({ links: n.links, ys: n.yieldStack, assets: n.assets ?? n.ranges }), claimNotes = [];
    const scrub = t => { const r = scrubText(t, evd); for (const x of r.removed) claimNotes.push(x); return r.text; };
    const openText = scrub(letter.opening || opening || ''), openS = sents(openText), pullRaw = openS.length >= 2 ? openS[openS.length - 1] : '', pull = (pullRaw.split(/,\s+and\s+/)[0] || pullRaw).replace(/[.,;:\s]+$/, '');
    const drv = (a.driver ?? []).map(d => scrub([d.what, d.explain].filter(Boolean).join(' '))).filter(Boolean);
    const subjectLine0 = letter.subject || headline, longHead0 = n.headline ?? a.headline ?? '';
    // a headline or standfirst with any claim the figures do not verify is replaced by one built from the verified figures
    const hClaims = [...checkClaims(subjectLine0, evd), ...checkClaims(longHead0, evd)], headlineOk = hClaims.every(c => c.status === 'verified'), dh = headlineOk ? null : dataHeadline({ ys: n.yieldStack, links: n.links, assets: n.assets ?? n.ranges });
    if (!headlineOk) for (const c of hClaims.filter(x => x.status !== 'verified')) claimNotes.push({ sentence: c.sentence, what: c.what, evidence: c.evidence, headline: true });
    const wk5 = weekly ? weekStory(n.changes) : null, subjectLine = wk5?.headline ?? dh?.headline ?? subjectLine0, longHead = wk5 ? wk5.standfirst : dh ? dh.standfirst : longHead0;
    v2Month = subjectLine;
    const feature = { headline: subjectLine, standfirst: longHead && longHead !== subjectLine ? clipS(longHead, 280) : '', opening: [openText].filter(Boolean), pull: clipS(pull, 210), continued: drv.slice(0, 1), evidence: drv.slice(1) };
    const ys2 = n.yieldStack, pad = d => { const t = Date.parse(d + 'T00:00:00Z'); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : d; };
    const partsSum = ys2 && Number.isFinite(ys2.dReal) && Number.isFinite(ys2.dBei) ? ys2.dReal + ys2.dBei : null;
    const yieldCaption = ys2 && Number.isFinite(ys2.dNom) ? `Measured on ${ys2.asOf ? pad(ys2.asOf) : 'the latest day all three printed'}${ys2.from ? `, against ${pad(ys2.from)}` : ''}: the 10-year moved ${sg(ys2.dNom, 0)}bp, made of ${sg(ys2.dReal ?? 0, 0)}bp real yield and ${sg(ys2.dBei ?? 0, 0)}bp expected inflation${partsSum != null ? `, which add to ${sg(partsSum, 0)}bp${Math.abs(partsSum - ys2.dNom) <= 0.6 ? ', the same as the 10-year' : `, ${Math.abs(Math.round(ys2.dNom - partsSum))}bp short of it`}` : ''}. They add up only on a shared date.${ys2.later ? ` Expected inflation printed again on ${pad(ys2.later.date)} (${sg(ys2.later.d, 0)}bp from the start) and is left out.` : ''}` : '';
    const textbook = (a.transmission ?? []).length ? `<table class="tx"><tr><th style="width:22%">Market</th><th>What the textbook says</th><th>What happened</th></tr>${a.transmission.slice(0, 5).map(t => `<tr><td><b>${esc(clipS(t.asset ?? '', 40))}</b></td><td>${esc(clipS(t.should ?? '', 150))}</td><td>${esc(clipS(t.is ?? '', 170))}</td></tr>`).join('')}</table>` : '';
    const lessonBox = ins ? `<p><b>${esc(ins.title)}</b></p><p>${esc(ins.mechanism)}</p><p>${esc(ins.today)}</p>${ins.alternatives ? `<p><b>What can overwhelm it.</b> ${esc(ins.alternatives)}</p>` : ''}` : '';
    const brokenL = (n.links ?? []).filter(l => l.verdict === 'broken').sort((x, y) => (x.id === idea?.storyId ? -1 : 0) - (y.id === idea?.storyId ? -1 : 0)).slice(0, 4);
    const checks = dataChecks({ links: n.links, assets: n.assets ?? n.ranges }), lagging = laggingSeries(n.links ?? []).lagging, mv = nodeMoves(n.links ?? []);
    { const strip = s => clipS(s, 140).replace(/[.!?…]+$/, ''), hn = claimNotes.filter(c => c.headline), sn = claimNotes.filter(c => !c.headline);
      if (hn.length) checks.push({ id: 'claim', title: 'Headline replaced', body: `The brief's headline and standfirst said: ${hn.map(c => `"${strip(c.sentence)}"`).join(' and ')}. The figures do not verify that ${[...new Set(hn.map(c => c.what))].join(' or ')}: ${hn[0].evidence}. The headline was rebuilt from verified figures.` });
      for (const c of sn) checks.push({ id: 'claim', title: 'Sentence left out', body: `The desk's written reading said: "${strip(c.sentence)}". The figures do not verify that ${c.what}: ${c.evidence}. The sentence was left out.` }); }
    const intro = storyIntro({ ys: n.yieldStack, links: n.links ?? [], checks, gdpnow: Number.isFinite(+n.nowcast?.gdpnow) ? +n.nowcast.gdpnow : null });
    const nodeFloors = [...new Set(brokenL.flatMap(l => [l.a, l.b]).map(e => `${e.label} ${e.floorText ?? ''}`.trim()))].join(' · ');
    const chainMethod = `<p><b>Selection and noise floors.</b> The ${(n.links ?? []).length} links are a fixed list, the same every day, not picked after seeing today's moves. The noise floors are fixed in the code and not tuned to today: ${esc(nodeFloors)}. A broken link describes one window and is not a signal. Seven markets were added on 23 Oct 2026 after a five-year screen of history, not this week's moves.</p>`;
    const chainNotes = brokenL.map((l, i) => { const def = CHAIN_LINKS.find(x => x.id === l.id); return `<div class="note4"><span class="no">${i + 1}</span><div><b>${esc(l.a.label)} to ${esc(l.b.label)}</b>${esc(l.a.label)} ${esc(l.a.text)}, ${esc(l.b.label)} ${esc(l.b.text)}. ${esc(clipS(plainText(def?.broken?.[l.a.dir] ?? l.read ?? ''), 230))}${l.id === idea?.storyId ? ' <i>This is the link the story turns on.</i>' : ''}</div></div>`; }).join('');
    const relationFigs = brokenL.map((l, i) => { const svg = relationChart(l, S, Hh), def = CHAIN_LINKS.find(x => x.id === l.id), rn = relationNote(l, def, lagging); return svg ? `<div class="rl">${svg}<div class="in"><span class="chip ${rn.status === 'timing' ? 't' : 'd'}">${i + 1}. ${rn.status === 'timing' ? 'Diverging, timing unconfirmed' : 'Diverging from the textbook'}</span>${l.id === idea?.storyId ? ' <i>The story turns on this link.</i>' : ''}<p><b class="k">Normally</b><br>${esc(rn.normal)}</p><p><b class="k">What we observed</b><br>${esc(rn.observed)}</p>${rn.why ? `<p><b class="k">Why it may matter</b><br>${esc(clipS(plainText(rn.why), 240))}</p>` : ''}${rn.caveat ? `<p><b class="k" style="color:#9a6200">Caveat</b><br>${esc(rn.caveat)}</p>` : ''}</div></div>` : ''; }).join('');
    const stress = stressRead(n.riskFlags, n.watching, n.links);
    const cmNote = commodityNote(cm), dolChk = checks.find(c => c.id === 'dollar');
    const notFit = [
      ...(dolChk?.facts ? [`The story says the dollar was bought. On daily data it is stronger against only ${dolChk.facts.stronger} of ${dolChk.facts.n} major currencies, and the broad index stops ${dolChk.facts.days} days early. The dollar leg is unconfirmed.`] : []),
      ...uncoveredBreaks(n.links, th).map(l => `${l.a.label} ${l.a.text} while ${l.b.label} ${l.b.text}. None of the four stories speaks to this link, so it is unexplained.`),
      ...(Number.isFinite(+n.nowcast?.gdpnow) && +n.nowcast.gdpnow >= 2 && th.some(t => t.id === 'growth-scare') ? [`The Atlanta Fed's estimate of current growth is ${(+n.nowcast.gdpnow).toFixed(1)}%. A growth scare is a worry about later, so this is not a contradiction, but it is the main reading of the economy here that shows no slowdown.`] : []),
      ...(cmNote?.split ? [cmNote.tells] : []),
    ];
    const watchLi = arr => (arr ?? []).slice(0, 4).map(c => `<li><b>${esc(clipS(c.check ?? '', 170))}</b><small>${esc(clipS(c.level ?? '', 150))}${c.when ? ' · ' + esc(clipS(c.when, 60)) : ''}</small></li>`).join('');
    const watch = ((a.confirm ?? []).length || (a.invalidate ?? []).length) ? `<div><h3 class="ss" style="color:#0f9f6e">Would back the reading</h3><ul class="lst">${watchLi(a.confirm)}</ul></div><div><h3 class="ss" style="color:#d98a00">Would break it</h3><ul class="lst">${watchLi(a.invalidate)}</ul></div>` : '';
    const wch = n.watching ?? [], chainBreaks = wch.filter(w => /^chain link broken/i.test(w.label)).length, otherW = wch.filter(w => !/^chain link broken/i.test(w.label));
    const rfl = n.riskFlags ? (n.riskFlags.flags ?? []).map(f => f.label).slice(0, 5) : [];
    const oth = otherW.map(w => w.label).filter(l => !/^setup watch/i.test(l)).slice(0, 2).map(l => clipS(l.replace(/\s*\(.*\)\s*$/, ''), 46));
    const alarms = `<div class="al">${n.riskFlags ? `<div><b class="n2">${n.riskFlags.active} of ${n.riskFlags.total}</b><b class="lb2">Broad stress warnings</b>Five system-wide triggers; they trip only when the whole market is under strain.</div>` : ''}${wch.length ? `<div class="w"><b class="n2">${wch.length}</b><b class="lb2">Watched conditions firing</b>Narrower tripwires on one market or link.${chainBreaks ? ` ${chainBreaks} are the broken links in Figure 2.` : ''} Several can fire while the broad five stay off.</div>` : ''}</div>`;
    const thProse = th.map(t => { const yes = t.checks.filter(c => c.ok === true).map(c => c.text), no = t.checks.filter(c => c.ok === false).map(c => c.text), nm = t.checks.filter(c => c.ok === null).map(c => c.text);
      return `<div class="th2"><h3>${esc(t.name)}<span class="chipx">${esc(t.labelText)}</span></h3><p>${esc(t.blurb)}</p>${yes.length ? `<p><b>What fits:</b> ${esc(yes.join('; '))}.</p>` : ''}${no.length ? `<p><b>What does not fit:</b> ${esc(no.join('; '))}.</p>` : ''}${nm.length ? `<p><b>Not measured today:</b> ${esc(nm.join('; '))}.</p>` : ''}<p class="lim">${esc(t.limit)}</p></div>`; }).join('');
    const topT = th.filter(t => t.label === 'supported'), uniq = topT.length > 1 ? topT.map(t => `${t.name}: ${t.checks.filter(c => !topT.some(o => o !== t && o.checks.some(x => x.text === c.text))).map(c => c.text.charAt(0).toLowerCase() + c.text.slice(1)).join(', ')}`).filter(s => !/: $/.test(s)) : [];
    const sepText = topT.length > 1 ? `${topT.length} of the ${th.length} stories fit every check they can be tested on, so the count cannot choose between them. What would separate them is what only one of them needs: ${uniq.map(u => u.replace(/^([^:]+): (.*)$/, (m0, nm, cs) => `${nm.charAt(0).toLowerCase() + nm.slice(1)} (${cs})`)).join('; ')}. ` : '';
    // the released V3 daily: the email subject and preview are today's headline and first sentences, not the 20-day story
    // the weekly (2026-11-08): its own pages, the strategist's week ahead (GET /api/desk-weekly) and the Saturday market review (pack.json), and a cover
    // built from the week's figures. The brief behind the regular exhibits is the last weekday's, so its reading and its watch list give way to the strategist's.
    const wkDesk = weekly ? weekDeskState(n.weekDesk, n.weekFor ?? null) : null, wkRev = weekly ? reviewDigest(n.reviewPack, { nowMs: n.nowMs ?? Date.now() }) : null;
    if (weekly && n.release && v2Today?.headline) { subject = clip(wk5?.headline ?? v2Today.headline, 78); preheader = clip([wk5 ? v2Today.headline : null, wkRev ? reviewLine(wkRev) : null].filter(Boolean).join('. ') || preheader, 140); }
    if (n.v3 && n.release && !weekly && v2Today?.headline) { subject = clip(v2Today.headline, 78); preheader = clip(v2Today.yesterday?.numbers ? `${v2Today.yesterday.numbers}. ${v2Today.lede || preheader}` : v2Today.lede || preheader, 140); }
    const v3t = n.v3 && !weekly ? todayTables({ reads: n.reads, world: n.world, intl: n.intl, changes: n.changes, core: n.core, strengthLine: n.strengthLine, creditSpreads: n.creditSpreads, fedPath: n.fedPath, strengths: n.strengths, cb: n.cb, surprise: n.surprise, assets: n.assets ?? n.ranges, asia: n.asia, events: n.events, nowMs: n.nowMs ?? Date.now(), isoDate: n.isoDate }, esc) : null;
    v2Body = composeMagazine({
      v3: !!v3t, v3t,
      meta: { edition: weekly ? 'Weekly' : 'Daily', tag: n.desk ? (n.deskMode === 'brief' ? 'Desk brief' : n.deskMode === 'magazine' ? 'Desk magazine' : 'Desk edition') : n.v3 || (weekly && n.release) ? (n.release ? '' : 'V3 draft') : 'V2 draft', date: n.date, regime: String(regimeWord).charAt(0) + String(regimeWord).slice(1).toLowerCase() },
      // the tape (js/morningTape.js): biggest first by the larger of the full day and the overnight in normal-day units, both carried
      weekPages: weekly ? [...weekDeskPages(wkDesk, Hh), ...reviewPages(wkRev, Hh)] : null, reviewLine: wkRev ? reviewLine(wkRev) : '', weekDeskOn: !!wkDesk,
      ticker: weekly && n.reviewPack ? weekTicker(n.reviewPack) : (() => { const by = Object.fromEntries(tapeRows(n.assets ?? n.ranges ?? []).map((t, i) => [t.label, i])); return (n.assets ?? n.ranges ?? []).filter(r => r.price != null && Number.isFinite(r.d1)).map(r => ({ r, t: tapeRow(r) })).sort((x, y) => (by[x.r.label] ?? 99) - (by[y.r.label] ?? 99)).slice(0, 14).map(({ r, t }) => ({ label: r.label, price: String(r.price), chg: r.d1, day: r.d1Basis && t.day ? { pct: t.day.pct, mult: t.day.mult, word: tDay(t.day.date) } : null, night: t.night ? { pct: t.night.pct, mult: t.night.mult } : null })); })(),
      deskPages: n.desk ? deskPages(n.desk, Hh, { flag: c => flagSvg(c, 22, 15) }) : null,
      // n.deskMode: 'magazine' (an issue built around the desk) or 'brief' (the cover and one read); unset keeps the regular issue with the desk's pages added.
      deskMode: n.desk ? n.deskMode ?? null : null,
      deskGroups: n.desk && n.deskMode === 'magazine' ? groupPages(n.desk, Hh) : null,
      deskBrief: n.desk && n.deskMode === 'brief' ? deskBrief(n.desk, Hh, { flag: c => flagSvg(c, 16, 11) }) : null,
      // last night's score and evening review (n.deskReview: /api/desk-score + /record), in both desk formats
      deskReview: n.desk && n.deskMode && n.deskReview ? reviewPage(n.deskReview, Hh, { compact: true }) : null,
      deskEconomist: n.desk && n.deskMode ? economistPage(n.desk, Hh) : null,   // Phases 6 and 15, for readers
      mapText: n.desk && n.deskMode === 'magazine' ? (n.deskReview ? 'Yesterday, reviewed · then top down: ' : 'Top down: ') + 'the global ruling · the backdrop · the currencies, ranked · each asset group, market by market · the book · the risk desk · releases to come' : n.desk && n.deskMode === 'brief' ? 'The desk brief: the global ruling, the currencies, the clearest ideas and what could break the day' : null,
      today: v2Today, feature, glance: { broken: String(_bk), testable: String(_tl.length), stress: n.riskFlags ? `${n.riskFlags.active}/${n.riskFlags.total}` : 'n/a', next: _evTop ? `${_evTop.event}, ${ukTime(_evTop.ms)}` : '' }, alarms,
      yieldFig: yieldDecompChart(n.yieldSeries ?? S, Hh), yieldCaption, textbook, lessonBox, qod: qodHtml, intro, yieldGuide: yieldGuide(ys2, n.links), stress, theoriesData: th, notFit,
      chainFig: chainSvg(n.links, { marks: brokenL.map(l => l.id), noKey: true }), checks, chainMethod, chainGuide: chainGuide(n.links, lagging.map(x => x.key)), chainLead: `${_bk} of ${_tl.length} testable links did not hold over the last 20 days. Read every arrow as cause to effect, left to right. The numbered orange arrows are the broken ones; everything green behaved the way the textbook says.`, relationFigs, relationLead: 'Each chart shows two markets over the same 20 days, each scaled by its own usual wobble so a yield and a share index can share one axis. If the textbook link held, the lines would travel together, or apart for an inverse link. Where they do not, something other than the usual transmission is at work. That is an observation, and it only becomes evidence for a story once other checks agree.', relationFoot: '',
      theories: th.length ? thProse : '', matrix: th.length ? evidenceMatrix(th, Hh) : '', theoryLead: 'The same moves can be read several ways. These are four stories the desk tests against its own data, set side by side so the evidence for each can be compared. Counting agreeing checks is a way to compare how well each fits. It is not a probability, and none of them can be proved from prices.',
      theoryCaution: `${sepText}No explanation here is established, and the desk's own tests found direction calls from price patterns like these are close to a coin flip. This explains what is happening and what would settle it, not where prices go next.`,
      watch: weekly && wkDesk ? '' : watch, aheadHtml: ahead, weekRanges: weekly ? wkRanges : '',
      accountability: accountabilityPage(n.record ? { ...n.record, date: n.record.date ?? null } : null, n.eod, Hh, auditGuide(n.record)),
      desk: (() => { const k = s => String(s ?? '').replace(/Part \d · /g, ''), g = (l, t) => `<div class="dgh"><b>${l}</b>${t}</div>`;
        const tag = (s, kind, extra = '') => String(s ?? '').replace('</h2>', `</h2><p class="evl">${[].concat(kind).map(evBadge).join('')}${extra ? `<span style="font:11px var(--sans);color:#5b6b82">${extra}</span>` : ''}</p>`);
        // ---- Group A as tables: what changed, the signal panel, the calendar, positioning, the bigger picture ----
        const KT = { 'link-broke': ['Link broke', 'r'], 'link-healed': ['Link healed', 'g'], 'flag-on': ['Stress warning on', 'r'], 'flag-off': ['Stress warning off', 'g'], regime: ['Backdrop', 'b'], cb: ['Central bank', 'b'], 'crowd-change': ['Positioning', 'a'], 'idea-followup': ["Last issue's idea", 'b'] };
        const sinceBody = since ? (since.first ? '<p class="small muted">Changes are measured against the previous day\'s saved issue, and there is not one yet. From the next day this lists new broken links, stress warnings switching on or off, backdrop changes and central-bank tone moves.</p>' : (since.items ?? []).length ? flatTable(['Type', 'What changed'], since.items.slice(0, 8).map(i => [`<span class="kt ${(KT[i.kind] ?? ['Change', 'b'])[1]}">${esc((KT[i.kind] ?? ['Change'])[0])}</span>`, esc(i.text)]), ['l', 'l']) : '<p class="small muted">Nothing on the checklist changed: the same broken links, the same stress warnings, the same backdrop.</p>') : '';
        const sinceTitle = since ? (since.first ? 'No earlier issue to compare with yet' : `What changed since ${esc(since.from ?? 'the last issue')}`) : '';
        const rpBody = rp?.n ? `<div class="rpn"><span><b style="font-family:var(--sans);font-size:13px">${esc(pressureWords(rp))}</b></span></div>${flatTable(['Signal', 'Reading today', 'Status'], rp.rows.map(r => [`<b>${esc(RP_SHORT[r.key] ?? r.label)}</b>`, esc(r.value ?? ''), r.on === true ? '<span class="lit on"></span><b>lit</b>' : r.on === false ? '<span class="lit"></span>not lit' : 'no data']), ['l', 'l', 'l'])}<p class="small muted">A lit signal went with a bigger-than-usual range in the desk's tests. None says which way. No lit signals means no tested reason to expect more than usual, not a quiet day.</p>` : '';
        const calBody = (() => { const e = ex; if (!e) return ''; const out2 = []; const sub = t => `<div class="dsub">${t}</div>`;
          if (e.closures?.length) out2.push(sub('Markets shut or closing early') + flatTable(['Date', 'Market', 'Closure', 'Type'], e.closures.map(c => [esc(dShort(c.date)), esc(c.market), esc(c.name), esc(c.kind)]), ['l', 'l', 'l', 'l']));
          if (e.earnings?.length) out2.push(sub('Big companies reporting') + flatTable(['Date', 'Company', 'Reports', 'Earnings per share expected'], e.earnings.slice(0, 24).map(r => [esc(dShort(r.date)), r.tracked ? `<b>${esc(r.name)}</b>` : esc(r.name), esc(r.when ?? ''), esc(r.epsForecast ? '$' + String(r.epsForecast).replace(/^\$/, '') : 'n/a')]), ['l', 'l', 'l', 'l']) + `<p class="small muted">Companies worth over $150bn, plus the nine that move the Nasdaq (in bold). These are dates. Nobody can say in advance how the market will take the numbers.${e.earnings.length > 24 ? ` ${e.earnings.length - 24} more not shown.` : ''}</p>`);
          if (e.auctions?.length) { const coupons = e.auctions.filter(a => a.type !== 'Bill'), bills = e.auctions.filter(a => a.type === 'Bill');
            const rows = [...coupons.map(a => [esc(dShort(a.date)), `${esc(a.term)} ${esc(a.type)}${a.reopening ? ' (reopening)' : ''}`, `$${a.amountB}bn`, a.ms ? esc(ukClock(a.ms)) + ' UK' : '']), ...(bills.length ? [[esc(dShort(bills[0].date)), 'Bills', esc(bills.map(b => b.term.replace('-Week', 'wk') + ' $' + b.amountB + 'bn').join(', ')), '']] : [])];
            out2.push(sub('The Treasury comes to borrow') + flatTable(['Date', 'Auction', 'Size', 'Bids close'], rows, ['l', 'l', 'l', 'l']) + '<p class="small muted">An auction is how the US government borrows. A bigger sale means more bonds for the market to absorb. The sizes are announced in advance.</p>'); }
          if (e.fed?.length) out2.push(sub('Federal Reserve diary') + flatTable(['Date', 'UK time', 'Event', 'Where'], e.fed.map(f => [esc(dShort(f.date)), f.ms ? esc(ukClock(f.ms)) : '', esc(f.what), esc(f.where ?? '')]), ['l', 'l', 'l', 'l']) + '<p class="small muted">Shown by role. Central banks often avoid speaking in the days before a policy meeting. Other central banks are not covered.</p>');
          return out2.join(''); })();
        const EXPO = { 'crowded long': 'Longs, if prices fall', 'crowded short': 'Shorts, if prices rise', 'smallest long in years': 'Few longs left to unwind', 'smallest short in years': 'Few shorts left to cover' };
        const posBody = posList.length ? `${n.cotDate ? `<p class="small muted" style="margin:0 0 4px">From the CFTC report for ${esc(n.cotDate)}${posAge != null && posAge > 10 ? `, which is ${posAge} days old: a newer report may not have loaded yet` : ', published two days after it (the CFTC now reports twice a week). It stays the backdrop until the next one'}.</p>` : ''}${flatTable(['Market', 'Position', 'Percentile', 'Where in its own history', 'Most exposed'], posList.map(c => [`<b>${esc(POS_NAME[c.sym] ?? c.sym)}</b>`, esc(POS_WORD[c.state]), `${ord(c.pct)}`, `<div class="g">${posGaugeSm(c)}</div>`, `<span class="m">${esc(EXPO[c.state] ?? '')}</span>`]), ['l', 'l', 'l', 'l', 'l'])}<p class="small muted">Each bar is the position's own history. The shaded ends are crowded or cut right back. This shows who is exposed, not which way price will go.</p>${posChanges.length ? `<div class="dsub">New this week</div>${posChanges.map(i => `<p class="small" style="margin:3px 0">${esc(i.text)}</p>`).join('')}` : ''}${relToday.length ? `<p class="small" style="margin:8px 0 0"><b>Worth knowing today:</b> ${relToday.map(e => `${esc(e.ccy)} speculators are ${esc(POS_WORD[posList.find(c => c.sym === e.ccy).state])} and ${esc(e.event)} is due, so a surprise would hit hardest where they are caught.`).join(' ')}</p>` : ''}` : '';
        const bigTiles = [nc?.gdpnow != null ? { name: `GDPNow ${ncQ ?? ''}`, value: `${(+nc.gdpnow).toFixed(1)}%`, sub: 'Atlanta Fed model estimate of US growth', tone: '' } : null, nc?.cpi != null ? { name: `Cleveland Fed CPI ${ncM ?? ''}`, value: `${(+nc.cpi).toFixed(2)}% m/m`, sub: nc.core != null ? `core ${(+nc.core).toFixed(2)}% m/m, model estimate` : 'model estimate', tone: '' } : null, fp ? { name: `Fed rate higher by ${fp.ref}`, value: `${fp.hike}%`, sub: fp.current ? `market-implied, rates now ${fp.current}` : 'market-implied', tone: '' } : null].filter(Boolean);
        const behindBody = (bigTiles.length || reg || fp) ? `${bigTiles.length ? tileRow(bigTiles, Hh) : ''}${reg ? flatTable(['Backdrop', 'How long', 'Before that', 'What the textbook says'], [[`<b>${esc(reg.label)}</b>`, `month ${reg.months}`, reg.previous ? `${reg.previous.months} months of ${esc(reg.previous.regime)}` : 'n/a', esc(reg.usual ?? '')]], ['l', 'l', 'l', 'l']) : ''}${(fp?.dist ?? []).length ? `<div class="dsub">Where markets see the Fed rate by ${esc(fp.ref)}</div>${pctBars(fp.dist.map(d => ({ label: d.band, p: d.p, color: COLORS.amber })))}` : ''}<p class="small muted">Nowcasts are model estimates shown as context, not forecasts of the print. The backdrop is a label for the recent mix of growth and inflation, and the textbook column is what has usually held, not a promise.</p>` : '';
        const gd = o => (o ? { looking: o.look, matters: o.matters, tells: o.tells } : null), G = (o, c2 = 'sm') => guide(o, Hh, c2);
        const dsec = (title, kinds, extra, body, gdo, keep) => body ? `<div class="dsec${keep ? ' k' : ''}"><h3>${title}</h3><p class="evl">${[].concat(kinds).map(evBadge).join('')}${extra ? `<span style="font:11px var(--sans);color:#5b6b82">${extra}</span>` : ''}</p>${gdo ? G(gd(gdo)) : ''}${body}</div>` : '';
        const sc = v => Number.isFinite(v) ? v : null, sgn = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`, cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : ''), clsFear = v => (v > 0 ? 'dn' : v < 0 ? 'up' : '');
        // B. the world: sectors and the big companies as dark bar figures, commodities as tiles, fear and credit as flat tables
        const SECNOTE = { Energy: 'follows oil', Technology: 'where the Nasdaq sits', Semiconductors: "the Nasdaq's engine", Utilities: 'defensive', 'Consumer staples': 'defensive', 'Health care': 'defensive' };
        const sect = barFigure('Sectors, last 20 days', [...(stk?.sectors ?? [])].filter(x => x.d20 != null).sort((a, b) => b.d20 - a.d20).map(x => ({ label: x.label, v: x.d20, sub: sc(x.d1), note: SECNOTE[x.label] ?? '' })), Hh, { note: 'Each bar is the 20-day move of a sector fund, with today\'s move beside it.' });
        const mega = barFigure('The big companies that carry the Nasdaq', [...(stk?.mega ?? [])].filter(x => x.d20 != null).sort((a, b) => b.d20 - a.d20).map(x => ({ label: x.label, v: x.d20, sub: sc(x.d1) })), Hh, { note: 'A handful of very large technology companies explain much of the Nasdaq\'s day.' });
        const fearT = vo.length ? flatTable(['Fear gauge', 'Level', dayHead(n), '20 days'], vo.map(x => [esc(x.label), x.v.toFixed(1), `<span class="${clsFear(x.d1)}">${x.d1 != null ? sgn(x.d1) : ''}</span>`, `<span class="${clsFear(x.d20)}">${x.d20 != null ? sgn(x.d20) : ''}</span>`])) : '';
        const credT = cr2.length ? flatTable(['Borrowing cost over government bonds', 'Level', dayHead(n), '20 days'], cr2.map(x => [esc(x.label), `${Math.round(x.bp)}bp`, `<span class="${clsFear(x.d1)}">${x.d1 != null ? sgn(x.d1, 0) + 'bp' : ''}</span>`, `<span class="${clsFear(x.d20)}">${x.d20 != null ? sgn(x.d20, 0) + 'bp' : ''}</span>`])) : '';
        const worldHtml = `${dsec('Stocks under the hood', 'observed', '', `${sect}${mega}`, sectorNote(stk?.sectors, stk?.mega, mv), true)}${dsec('Commodities, fear and credit', 'observed', 'For fear gauges and credit a rise is shown in red: higher means more worry.', `${G(gd(cmNote))}${cm.length ? tileRow(cm, Hh) : ''}${G(gd(fearNote(vo, cr2, n.riskFlags)))}<div class="two"><div>${fearT}</div><div>${credT}</div></div>`, null, true)}`;
        // C. the currencies: one league figure and one table, not eight cards
        const ccyRows = [...(n.strengths ?? [])].sort((a, b) => b.score - a.score).map(s0 => { const ccy = s0.ccy, c = cbMap[ccy], su = surFull[ccy], cr = crMap[ccy], stance = c?.regime ? c.regime.charAt(0) + c.regime.slice(1).toLowerCase() : null;
          return [`${flagSvg(ccy, 22, 15)} <b>${esc(ccy)}</b>`, `<span class="${cls(s0.score)}">${sgn(s0.score, 2)}%</span>`, c ? `${esc(CCY_BANK[ccy] ?? c.bank ?? '')}${stance ? ` <i style="font-style:normal;color:#9a6200">${esc(stance)}</i>` : ''}` : `<span style="color:#9aa8bb">tone not tracked</span>`, su ? `<span class="${cls(su.score)}">${sgn(su.score, 2)}</span>` : '', cr ? esc(cr.ccyState ?? cr.state) : '', c ? esc(clipS(c.headline ?? '', 120)) : '']; });
        const ccyCards = [...(n.strengths ?? [])].sort((x, y) => y.score - x.score).map(s0 => currencyCard(currencyNarrative(s0.ccy, NARR), Hh, flagSvg(s0.ccy, 30, 21))).join('');
        const ccyHtml = ccyRows.length ? `${barFigure('Currency league table, today', [...(n.strengths ?? [])].sort((a, b) => b.score - a.score).map(s0 => ({ label: s0.ccy, v: s0.score, note: s0.ccy === 'USD' ? 'the dollar' : '' })), Hh, { note: `${n.strengthLine ? `${n.strengthLine} The move since midnight London against the other seven, from the core currency board.` : 'Average one-day move against the other currencies tracked.'} Green is stronger, red is weaker.` })}${ccyCards}<p class="small muted" style="margin:2px 0 8px">The cards describe what each currency's inputs say today. None of them is a view on direction: the desk's tests found direction calls from these inputs close to a coin flip.</p>${flatTable(['Currency', 'Today', 'Central bank', 'Data surprises', 'Speculators'], ccyRows.map(r => r.slice(0, 5)), ['l', 'r', 'l', 'r', 'l'])}` : '';
        // D. every market, one row each
        const bkeyTxt = `<div class="bkey"><b>How to read a market block.</b> The strip is one block per ${weekly ? 'day over 30 days. Blue is quiet and amber is active' : 'hour for 48 hours, newest on the right. Blue is choppy or quiet, green a bullish hour and red a bearish hour'}. <b>Options imply</b> is the size of a typical day priced by the options market: a size, never a direction. <b>Option zone</b> is where the biggest option positions sit: a place, not a magnet. The idea that dealer hedging amplifies moves near those levels is tested on the S&P 500 only, so it is marked untested elsewhere. <b>Speculators</b> shows where funds sit against their own history from the weekly CFTC report: context, not a signal.${betaShown ? ' <b>Shifting beta</b> appears only where a market\'s link to the Nasdaq, the 10-year yield, the dollar or oil has flipped or changed over the last 20 sessions against the 60 before. It says what moves together now, so which hedges are working, not what happens next.' : ''}${!weekly && tapeRows(n.assets ?? []).length ? ` <b>The move.</b> ${esc(tapeNote(tapeRows(n.assets ?? [])))}` : ''}</div>`;
        const stR = boardRows.filter(b => b.story), otR = boardRows.filter(b => !b.story), actN = boardRows.map(b => b.active).filter(Boolean);
        const boardHtml = boardRows.length ? `${bkeyTxt}<p class="bkey" style="background:none;padding:0 0 4px"><b>What stands out.</b> ${actN.length ? `Over recent weeks ${actN.join(', ')} ${actN.length === 1 ? 'is' : 'are'} in an active state and the other ${boardRows.length - actN.length} markets are quiet. Active means bigger moves than usual, not a direction.` : 'All markets are quiet over recent weeks.'}${betaTopLine ? ' ' + esc(betaTopLine.text) : ''}</p>${stR.length ? `<div class="sdiv">In today's story</div>${stR.map(b => b.html).join('')}<div class="sdiv">Everything else</div>` : ''}${otR.map(b => b.html).join('')}` : '';
        return `${g('A', 'Signals')}${dsec(sinceTitle, 'observed', 'Compared with the previous issue.', sinceBody)}${dsec('Is today set up for a bigger day than usual?', 'tested', "Each signal went with bigger-than-usual ranges in the desk's tests; none says which way.", rpBody, { look: "Five conditions the desk tested against history, for example the VIX against its three-month level. A lit signal is a condition that went with a bigger-than-usual range.", matters: 'It sets how big a move is plausible today. It never says which way prices will go.', tells: 'Few lit signals means there is no tested reason to expect more than a usual day, which is not the same as a quiet day.' })}${dsec('Beyond the calendar', 'observed', 'Schedules, not forecasts.', calBody)}${dsec(weekly ? 'Positioning: who is crowded' : 'Positioning backdrop', 'context', 'Shows who is exposed if they are wrong, not a direction.', G(positioningGuide(posList, posAge), '') + posBody, null, true)}${dsec('The bigger picture', 'observed', 'Nowcasts are model estimates, shown as context.', behindBody, null, true)}<div>${g('B', 'The world')}${worldHtml}${noEdge}</div><div class="pgbreak">${g('C', 'Currencies')}${dsec('League table and central banks', ['observed'], 'Central-bank tone is a language score of the last statement, not a forecast.', ccyHtml, currencyNote(n.strengths, n.cb, n.strengthLine), true)}${weekly && n.world ? dsec('The economies behind the scores', ['observed'], 'The latest print for each economy and the month it describes.', `<div class="pg">${worldEconomiesHtml(n.world, esc, qIso)}</div>`, null, true) : ''}${weekly && n.policy ? dsec('Central banks, the Beige Book and the treasuries', ['observed'], 'Documents the desk has read. Descriptions, not forecasts.', `<div class="pg">${policyWeekHtml(n.policy, esc)}</div>`, null, true) : ''}</div><div class="pgbreak">${g('D', 'Every market')}${dsec('Market board', ['model', 'untested'], 'Strips are model output. The dealer note on option zones is tested on the S&P 500 only; the implied-move row is tested on the markets the ledger lists and says so where it is not.', boardHtml)}</div>`; })(), refs: refsHtml,
    }, Hh) + foot;
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title><style>${CSS}${v2 ? MAG_CSS : ''}</style></head><body><div class="wrap${v2 ? ' mgw' : ''}">${v2 ? v2Body : `${mast}${glance}${sinceHtml}${letterSec}${tiles}${rpHtml}${driving}${posHtml}${ideaHtml}${ahead}${beyond}${stockHtml}${marketsHtml}${people}${weekly ? wkRanges : ''}${ranges}${recHtml}${behind}${trig}${qodHtml}${lesson}${noEdge}${refsHtml}${foot}`}</div></body></html>`;

  const T = [];
  const tOpen = v2 ? withBrief(todayOpening({ events: withToday(n, weekly), nowMs: n.nowMs ?? Date.now(), since, regimeWord, riskFlags: n.riskFlags, assets: weekly ? [] : n.assets ?? n.ranges, weekly, fedPath: n.fedPath, cb: n.cb, board: openBoard(n, weekly), changes: n.changes, asia: n.asia, eventDay: n.eventDay, evening: n.evening }), n, weekly) : null;
  T.push(`THE CHAIN · ${weekly ? 'WEEKLY' : 'DAILY'} · ${n.date}`, '', ...(tOpen ? [tOpen.kicker.toUpperCase(), tOpen.headline, '', `REGIME  ${tOpen.regime}`, `CHANGED ${tOpen.changed}`, `WATCH   ${tOpen.watch}`, '', `${tOpen.story.toUpperCase()}: ${v2Month || headline}`, ''] : [headline, '']));
  if (tOpen?.fromDesk) T.push(`FROM THE DESK: ${tOpen.fromDesk.title}`, '', ...tOpen.fromDesk.paras.flatMap(p => [p, '']), `(Written by AI from the data in this issue, ${tOpen.fromDesk.writtenAt} UK. A view on what is going on, not advice: make up your own mind.)`, '');
  if (tOpen?.yesterday) T.push(`YESTERDAY: ${tOpen.yesterday.text}`, ...(tOpen.yesterday.source === 'evening' && tOpen.yesterday.numbers ? [tOpen.yesterday.numbers] : []), '');
  { const tp = weekly ? [] : tapeRows(n.assets ?? []).slice(0, 8); if (tp.length) T.push(`MOVES (${tDay(tp.find(x => x.day)?.day.date) || 'last full day'} close to close · since that close; × a normal day)`, ...tp.map(r => { const x = rowText(r); return `- ${r.label}: ${[x.day, x.night, x.pos].filter(Boolean).join(' · ')}`; }), tapeNote(tp), ''); }
  if (since && !since.first && (since.items ?? []).length) { T.push(`CHANGED SINCE ${since.from ?? 'LAST ISSUE'}`, ...since.items.slice(0, 8).map(i => '- ' + i.text), ''); }
  if (weekly) {   // the weekly's own pages in plain text: the strategist's week ahead and the market review
    const wd = weekDeskState(n.weekDesk, n.weekFor ?? null), rv = reviewDigest(n.reviewPack, { nowMs: n.nowMs ?? Date.now() });
    if (wd) { const v = wd.rec.view; T.push(`THE DESK'S WEEK AHEAD (${wd.rec.week}${wd.fresh ? '' : ', written for an earlier week'}; a view, not a forecast)`, v.headline, ...(v.lastWeek ? ['', `Last week: ${v.lastWeek}`] : []), '', ...v.themes.map(t => `- ${t.title}: ${t.body}`), '', `Ranking: ${v.ranking.map(c => `${c} ${sg(v.currencies[c]?.bias ?? 0, 0)}`).join(' > ')}`, ...v.scenarios.map(x => `- If ${x.if.replace(/^if\s+/i, '')}: ${x.then}`), ''); }
    if (rv) T.push(`THE MARKET REVIEW (${rv.asof ?? ''}${rv.stale ? `, ${rv.ageDays} days old` : ''})`, reviewLine(rv), ...rv.unusual.slice(0, 6).map(u => `- ${u.name}: ${u.w4} over 4 weeks (${Math.min(99, Math.round(u.pct))}th percentile of two years), ${u.w1} on the week`), ...rv.crowded.slice(0, 4).map(c => `- ${c.name} ${c.group}: net ${c.side}, ${Math.round(c.pct)}th percentile of three years`), '');
  }
  if (opening && !(weekly && n.weekDesk?.ok)) T.push(opening, '');
  if (n.position) { T.push('YESTERDAY AND BEFORE', ...(n.position.behind ?? []), '', 'TODAY', ...(n.position.right ?? []), '', 'COMING UP', ...(n.position.ahead ?? []), ''); }
  if (n.events?.length) { T.push('NEXT RELEASES (UK time)'); for (const e of n.events) T.push(`- ${ukTime(e.ms)} ${e.ccy ?? ''} ${e.event} (${e.impact})${e.estimate ? ', expected ' + e.estimate : ''}${e.note?.measured ? ' | measured size effect: ' + [e.note.book, e.note.range].filter(Boolean).join(' · ') : ''}`); T.push(''); }
  if (n.strengths?.length) { T.push('CURRENCIES (move today)'); for (const c of n.strengths) T.push(`- ${c.ccy}: ${sg(c.score)}% against the others today`); T.push(''); }
  if (n.drawdownShadow?.trigger) T.push(`AFTER THE S&P'S ${Math.abs(n.drawdownShadow.spx20).toFixed(1)}% 20-DAY FALL: ranges have run about 7% beyond the FX lines and 3% beyond the index lines (2020-2026); lines not adjusted.`, '');
  if (weekly && (n.funding?.line || n.bankCredit)) T.push(`FUNDING (context only): ${(n.funding?.line ?? '').replace(/^Funding & leverage:\s*/, '').replace(/\s*Context, untested as a forecast\.\s*$/, '')}${n.bankCredit ? ` Cross-border bank lending (BIS, ${n.bankCredit.latest}) ${(+n.bankCredit.usdG).toFixed(1)}% a year in dollars, ${n.bankCredit.regime}.` : ''}`, '');
  if (n.ranges?.length) { T.push('PAIRS (share of a normal day range used)'); for (const r of n.ranges) T.push(`- ${r.label} ${r.price ?? ''}${r.used != null ? ': ' + Math.round(r.used * 100) + '%' : ''}`); T.push(''); }
  if (a.confirm?.length) { T.push('BACKS IT UP'); for (const c of a.confirm) T.push(`- ${c.check}: ${c.level} (${c.when})`); T.push(''); }
  if (a.invalidate?.length) { T.push('BREAKS IT'); for (const c of a.invalidate) T.push(`- ${c.check}: ${c.level} (${c.when})`); T.push(''); }
  if (n.extras) { const x = n.extras, L = [];
    for (const c of x.closures ?? []) L.push(`- ${c.date} ${c.market}: ${c.name} (${c.kind})`);
    for (const e of (x.earnings ?? []).slice(0, 12)) L.push(`- ${e.date} earnings: ${e.name}, ${e.when}`);
    for (const a of (x.auctions ?? []).filter(a => a.type !== 'Bill')) L.push(`- ${a.date} Treasury auction: ${a.term} ${a.type} $${a.amountB}bn`);
    for (const f of x.fed ?? []) L.push(`- ${f.date} Fed: ${f.what}`);
    if (L.length) T.push('BEYOND THE CALENDAR', ...L, ''); }
  if (idea) { T.push('THE IDEA OF THE DAY (reasoning, not a trade)', idea.headline, `${idea.q0.t} ${idea.q0.body}`); for (const p of idea.patterns) T.push(`Pattern: ${p.name}. ${p.why}`); for (const x of idea.q) T.push(`${x.n}. ${x.t} ${x.body}`); T.push('Ways it could go (no chances attached):'); for (const s of idea.scenarios) T.push(`- ${s.name}: ${s.what}`); T.push(''); }
  if (posList.length) { T.push(`POSITIONING (CFTC report for ${n.cotDate ?? 'latest'}; who is crowded, not a direction call)`, ...posList.map(c => `- ${POS_NAME[c.sym] ?? c.sym}: ${POS_WORD[c.state]}, ${ord(c.pct)} percentile${c.cot ? `; ${c.cot.label.toLowerCase()} (${c.cot.ev ?? 'descriptive'})` : ''}`), ...posChanges.map(i => '- ' + i.text), ''); }
  if (rec) T.push('TRACK RECORD', rec.line, '');
  T.push('HOW TO READ THIS', ...LIMITS.map(x => '- ' + x), '');
  if (qod) { T.push(`QUESTION OF THE ${qWord.toUpperCase()}`, qod.today.question, qod.today.clue, ''); if (qod.previous) T.push(`ANSWER TO ${prevWord.toUpperCase()}'S QUESTION`, qod.previous.question, qod.previous.answer, ''); }
  if (a.lesson?.concept) T.push(`TODAY'S LESSON: ${a.lesson.concept}`, a.lesson.today, '');
  if (fresh.length) { T.push('SOURCES (as of)', ...(healthTxt ? [healthTxt] : []), ...fresh.map(r => `- ${r.label}, ${r.source}: ${r.asOf ?? 'not loaded'}${r.status === 'ok' ? '' : ' (' + r.note + ')'}`), ''); }
  T.push('---', 'NOT FINANCIAL ADVICE.', ...DISCLAIMER.map(d => d.replace(/^NOT FINANCIAL ADVICE\.\s*/, '')));
  return { subject, preheader, html, text: T.join('\n') };
}

export { CSS as BASE_CSS };   // the issue's base styles, for editions composed elsewhere (js/newsletterEvening.js)
