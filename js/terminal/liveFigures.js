// js/terminal/liveFigures.js: a sentence of desk text beside the site's own figure for the same thing.
//
// WHY (site review 2026-12-29): the desk run is written once each morning by a language model, and its sentences sit on cards beside live panels. On one morning they
// said "USD_JPY 99.4% long" (65.6% is long; 99% is the share of shorts under water), a Cleveland nowcast of "CPI 2.2%" (it is 0.02% month on month, scaled by a hundred),
// "BoE hawkish score 0.35, HAWKISH" beside a chip reading NEUTRAL, UK GDP 0.74% beside the official 0.6%, and a factor composite of +0.24 beside a live 0.0.
//
// TWO ANSWERS, and only these two:
//   WITHHELD  a clause whose figure cannot be true of what it names (a wrong field, a scaled number) is left out and counted, by the same note as textFacts.js.
//   DATED     a sentence that was true of its own source or hour stays word for word, and one line under it gives the site's figure, with its date.
// Plus three changes of FORM that leave the meaning alone: the Fed midpoint is written as the target range it is the midpoint of, a 4.14 called the policy rate is named as the
// effective rate, and a text the run stored cut off in mid-word ends on its last whole phrase with an ellipsis.
//
// PURE: no DOM and no fetch. facts comes from liveFacts() below, which only reads payloads the page already holds. A figure the page does not hold is not judged.
import { countryRows } from './ccyMacroStrip.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = s => parseFloat(String(s).replace(/−/g, '-').replace(/,/g, ''));
const sg = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
export const BANK_OF = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', AUD: 'RBA', NZD: 'RBNZ', CAD: 'BoC', CHF: 'SNB' };
const BANK_RE = { USD: /\bFed\b|\bFOMC\b|Federal Reserve/g, EUR: /\bECB\b/g, GBP: /\bBoE\b|Bank of England/g, JPY: /\bBoJ\b|Bank of Japan/g, AUD: /\bRBA\b/g, NZD: /\bRBNZ\b/g, CAD: /\bBoC\b|Bank of Canada/g, CHF: /\bSNB\b/g };
/** The bank or currency named last before position i, else the card's own currency. */
function subject(text, i, dflt) {
  let best = null, at = -1;
  for (const c of CCYS) for (const re of [new RegExp(BANK_RE[c].source, 'g'), new RegExp(`\\b${c}\\b`, 'g')]) for (const m of text.slice(0, i).matchAll(re)) if (m.index > at) { at = m.index; best = c; }
  return best ?? dflt;
}
const stance = s => (s >= 0.5 ? 'HAWKISH' : s <= -0.5 ? 'DOVISH' : 'NEUTRAL');

/**
 * The site's figures, from payloads the page holds (any may be missing):
 *   policy   {USD: {rate, lower, upper, asOf}}     GET /api/policy-rates, by currency          effr   {value, date}   /api/rates fedfunds (the effective rate)
 *   sc       /api/macro-scorecard                  fx     /api/fx-factors                       retail /api/oanda-book/history
 *   mb       /api/macro-engines-board              st     /api/state part=countries data        rr     /api/core/rates-read data
 *   nowcast  /api/nowcast                          rb     /api/regime-board                     ws     /api/world-stress
 */
export function liveFacts({ policy = null, effr = null, sc = null, fx = null, retail = null, mb = null, st = null, lab = null, el = null, rr = null, nowcast = null, rb = null, ws = null } = {}) {
  const F = { policy: {}, effr: fin(effr?.value) ? effr : null, tone: {}, macro: {}, factors: {}, composite: {}, retail: {}, gdp: {}, cpi: {}, basis: {} };
  for (const c of CCYS) {
    const p = policy?.[c]; if (fin(p?.rate)) F.policy[c] = p;
    const t = sc?.cbSentiment?.[c]; if (fin(t?.score)) F.tone[c] = { score: t.score, word: stance(t.score), date: t.meetingDate ?? null };
    const m = (sc?.ranked ?? []).find(r => r.ccy === c); if (fin(m?.composite)) F.macro[c] = m.composite;
    const f = (fx?.rows ?? []).find(r => r.ccy === c);
    if (f) { F.factors[c] = f.factors ?? {}; if (fin(f.composite?.z)) F.composite[c] = f.composite.z; }
  }
  for (const [k, x] of Object.entries(retail?.instruments ?? {})) { const [ms, , longPct, , , shortsUW] = x?.latest ?? []; if (fin(longPct)) F.retail[k.replace('_', '')] = { long: longPct, shortsUW, date: fin(ms) ? new Date(ms).toISOString().slice(0, 10) : null }; }
  let rows = []; try { rows = countryRows({ st, lab, mb, el }); } catch { /* a board of another shape: no official print to compare with */ }
  // GDP: only a figure for the newest quarter any row holds. Before the Economy tab's feeds land, a currency whose latest print is not a quarter on quarter one falls back to an older quarter's
  const lastQ = rows.map(r => r.gdp?.date).filter(Boolean).sort().at(-1);
  for (const r of rows) { if (r.gdp && r.gdp.date === lastQ) F.gdp[r.ccy] = r.gdp; if (r.cpi) F.cpi[r.ccy] = r.cpi; }
  const y2 = rr?.ccys?.USD?.y2?.chg?.d20; if (fin(y2?.bp)) F.us2y20 = { bp: y2.bp, from: y2.fromDate, to: y2.toDate };
  // the 2-year gap to the US over 20 sessions, by currency (2026-12-30: a card said the euro's moved 18.7bp while the line above it said 11.0)
  F.gap20 = {}; for (const c of CCYS) { const g = rr?.ccys?.[c]?.gap, d = g?.chg?.d20; if (fin(d?.bp)) F.gap20[c] = { bp: d.bp, from: d.fromDate, to: d.toDate, estimated: !!g.estimated }; }
  const nc = nowcast?.cleveland; if (fin(nc?.cpi)) F.nowcast = { month: nc.month, cpi: nc.cpi, core: nc.core };
  const q = (rb?.frames ?? []).find(f => f.id === 'quadrant'); if (q?.state) F.quadrant = { state: q.state, basis: q.basis ?? null };
  const b = (ws?.tiles ?? []).find(t => t.id === 'basis'); for (const m of String(b?.detail ?? '').matchAll(/\b(EUR|GBP|JPY|CHF) ([+\-−]?\d+(?:\.\d+)?)bp/g)) F.basis[m[1]] = num(m[2]);
  return F;
}

// ── withheld: the figure cannot be true of what the clause names ───────────────────────────────────────────────────────────────────────────────
/** "USD_JPY 99.4% long" against the retail book's own share long. More than ten points apart is not drift between the morning and now. */
export function retailFault(s, F) {
  for (const m of String(s).matchAll(/\b([A-Z]{3})[_/]?([A-Z]{3})\b[^%;.]{0,24}?(\d{1,3}(?:\.\d+)?)% (long|short)/g)) {
    const r = F?.retail?.[m[1] + m[2]]; if (!r) continue;
    const said = m[4] === 'long' ? num(m[3]) : 100 - num(m[3]);
    if (Math.abs(said - r.long) > 10) return `the retail book is ${r.long.toFixed(1)}% long ${m[1]}/${m[2]}${r.date ? ` on ${day(r.date)}` : ''}${fin(r.shortsUW) && Math.abs(num(m[3]) - r.shortsUW) < 3 ? `; ${m[3]}% is near the share of shorts under water (${r.shortsUW.toFixed(1)}%), another field` : ''}`;
  }
  return null;
}
/** The Cleveland Fed nowcast is month on month (0.02%, 0.24%). A figure of one per cent or more beside one far smaller in the same sentence, or ten times the board's, was scaled. */
export function nowcastFault(s, F) {
  if (!/Cleveland/i.test(s) || !/nowcast/i.test(s) || /year[- ]on[- ]year|y\/y/i.test(s)) return null;
  const cut = String(s).split(/GDPNow/i)[0], v = [...cut.matchAll(/([+\-−]?\d+(?:\.\d+)?)%/g)].map(m => num(m[1])); if (!v.length) return null;
  const live = F?.nowcast, big = v.filter(x => Math.abs(x) >= 1), small = v.filter(x => Math.abs(x) < 0.5);
  if (live ? big.length && Math.abs(live.cpi) < 1 && Math.abs(live.core ?? 0) < 1 : big.length && small.length) return `the nowcast is month on month${live ? ` (${live.month}: CPI ${live.cpi.toFixed(2)}%, core ${(live.core ?? 0).toFixed(2)}%)` : ''}; the sentence scaled some of its figures and not others`;
  return null;
}
const clauses = s => String(s).split(/(?<=;)\s+/);
// a stop ends a sentence only before a capital: "i.e. short yen", "4.125%" and "Michelle W. Bowman" do not
const sentencesOf = t => String(t ?? '').split(/(?<=[.!?])(?<!\b[A-Z]\.)\s+(?=[A-Z(“"'])/).filter(Boolean).map(s => `${s} `);

// ── dated: what the site shows for the same thing ──────────────────────────────────────────────────────────────────────────────────────────────
const FACTOR = { carry: 'carry', ratesMom: 'rates momentum', priceMom: 'price momentum', value: 'value', surprise: 'surprise', positioning: 'positioning' };
/** [{ key, text }] for the figures in `text` that differ from the site's. ccy = the card's own currency. */
export function liveNotes(text, F, { ccy = null } = {}) {
  const s = String(text ?? ''), out = new Map(), add = (k, t) => { if (!out.has(k)) out.set(k, t); };
  if (!F) return [];
  for (const m of s.matchAll(/(?:hawkish ?score|tone score)\s*(?:of\s*)?([+\-−]?\d\.\d+)(?:,\s*(HAWKISH|DOVISH|NEUTRAL|MIXED))?/gi)) {
    const c = subject(s, m.index, ccy), t = F.tone?.[c]; if (!t) continue;
    if (Math.abs(num(m[1]) - t.score) < 0.005 && (!m[2] || m[2].toUpperCase() === t.word)) continue;
    const mins = /\bminutes\b/i.test(s.slice(Math.max(0, m.index - 90), m.index));
    add(`tone.${c}`, `${BANK_OF[c]} statement tone ${t.word} ${t.score.toFixed(2)}${t.date ? ` (${day(t.date)})` : ''}${mins ? ', the text scores the minutes' : ''}`);
  }
  // "the BoC hawkish hike" beside a statement the site's own reader scores neutral
  for (const m of s.matchAll(/\b(Fed|FOMC|ECB|BoE|BoJ|RBA|RBNZ|BoC|SNB)(?:'s)? (hawkish|dovish) (?:hike|hold|cut|statement)/g)) {
    const c = subject(s, m.index + m[1].length, ccy), t = F.tone?.[c]; if (t && t.word !== m[2].toUpperCase()) add(`tone.${c}`, `${BANK_OF[c]} statement tone ${t.word} ${t.score.toFixed(2)}${t.date ? ` (${day(t.date)})` : ''}`);
  }
  if (/\bGDP\b/.test(s)) for (const m of s.matchAll(/\b(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF) ([+\-−]?\d+\.\d+)\b(?!\s*%? ?(?:y\/y|bp))/g)) {
    const g = F.gdp?.[m[1]]; if (!g || !fin(g.v) || Math.abs(num(m[2]) - g.v) <= 0.1 || Math.abs(num(m[2])) > 5) continue;
    add(`gdp.${m[1]}`, `${m[1]} GDP ${g.v.toFixed(g.dp ?? 2)}% on the quarter (the official print)`);
  }
  for (const m of s.matchAll(/\b(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF) (?:headline )?CPI (?:is |at |of )?(\d+\.\d+)%/g)) { const p = F.cpi?.[m[1]]; if (p && Math.abs(num(m[2]) - p.v) > 0.051) add(`cpi.${m[1]}`, `${m[1]} CPI ${p.v.toFixed(1)}% y/y (the official print)`); }
  // the factor scorecard, by the card's own currency; a reading that rounds to the same tenth is the same reading
  const row = F.factors?.[ccy];
  if (row) for (const [k, w] of Object.entries(FACTOR)) for (const m of s.matchAll(new RegExp(`\\b${k === 'ratesMom' ? '(?:ratesMom|rates momentum)' : k === 'priceMom' ? '(?:priceMom|price momentum)' : k} ([+\\-−]\\d+\\.\\d+)`, 'g'))) { const z = row[k]?.z; if (fin(z) && Math.abs(z - num(m[1])) >= 0.1) add(`f.${k}`, `${w} ${sg(z)}`); }
  const fc = /factor composite ([+\-−]?\d+\.\d+)/i.exec(s), cz = F.composite?.[ccy]; if (fc && fin(cz) && Math.abs(num(fc[1]) - cz) >= 0.05) add('f.comp', `factor composite ${sg(cz)}`);
  const ms = /macro scorecard ([+\-−]?\d+\.\d+)/i.exec(s), mz = F.macro?.[ccy]; if (ms && fin(mz) && Math.abs(num(ms[1]) - mz) >= 0.02) add('macro', `macro scorecard ${sg(mz)}`);
  const y = /20[- ]day change in (?:the )?US 2y(?:ear)?(?: yield)? is ([+\-−]?\d+) ?bp|over 20 days[^;.]{0,120}?\b2y \(([+\-−]\d+)bp\)/i.exec(s);
  if (y && F.us2y20 && Math.abs(num(y[1] ?? y[2]) - F.us2y20.bp) >= 2) add('us2y', `US 2-year ${sg(F.us2y20.bp, 0)}bp over 20 trading sessions (${day(F.us2y20.from)} to ${day(F.us2y20.to)}); the text counts calendar days`);
  // "The 2y gap moved 18.7bp further against EUR and EUR fell 2.43% in 20 days"
  for (const m of s.matchAll(/\b2(?:y|-year) gap (?:to (?:the )?US )?moved ([+\-−]?\d+(?:\.\d+)?) ?bp (?:further )?(against|for|towards|in favour of) (EUR|GBP|JPY|AUD|NZD|CAD|CHF)\b(?=(?:[^.;]|\.\d){0,80}?\b20[- ])/g)) {
    const g = F.gap20?.[m[3]], said = Math.abs(num(m[1])) * (m[2] === 'against' ? -1 : 1);
    if (g && Math.abs(said - g.bp) >= 2) add(`gap20.${m[3]}`, `${m[3]} 2-year gap to the US ${sg(g.bp, 1)}bp over 20 trading sessions (${day(g.from)} to ${day(g.to)}${g.estimated ? `; the ${day(g.to)} ${m[3]} yield is an estimate` : ''})`);
  }
  for (const [k, t] of rankNotes(s, F)) add(k, t);
  const rg = /\bRegime is (?:in )?(\w+)/i.exec(s); if (rg && F.quadrant && !F.quadrant.state.toLowerCase().startsWith(rg[1].toLowerCase())) add('quad', `the Economy headline's US quadrant is ${F.quadrant.state}${F.quadrant.basis === 'nowcasts' ? ', built on nowcasts; the text reads the published monthly data' : ''}`);
  if (/\bbasis\b/i.test(s)) for (const m of s.matchAll(/\b(EUR|GBP|JPY|CHF) ([+\-−]?\d+(?:\.\d+)?)bp/g)) { const b = F.basis?.[m[1]]; if (fin(b) && Math.sign(b) === Math.sign(num(m[2])) && Math.abs(b - num(m[2])) >= 0.5 && Math.abs(b - num(m[2])) < 15) add(`basis.${m[1]}`, `${m[1]} basis ${sg(b, 1)}bp`); }
  return [...out].map(([key, t]) => ({ key, text: t }));
}

/**
 * A claim of rank ("AUD/USD/CAD/EUR are the highest-yielding", "JPY carries the widest gap to USD (−262 bp)") worked out again from the policy rates the site holds.
 * Judged only with all eight rates held, and a gap only when the figure beside the claim is that currency's own policy gap (a claim about 2-year or real yields is another measure).
 */
export function rankNotes(text, F) {
  const s = String(text ?? ''), out = [], have = CCYS.filter(c => fin(F?.policy?.[c]?.rate)); if (have.length < CCYS.length) return out;
  const rate = c => F.policy[c].rate, C = '(?:USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)';
  for (const m of s.matchAll(new RegExp(`\\b(${C}(?:(?:/|, | and |, and )${C})+) (?:are|remain|stay) the (highest|lowest)[- ]yielding`, 'g'))) {
    const said = m[1].match(new RegExp(C, 'g')), order = [...CCYS].sort((a, b) => (m[2] === 'highest' ? rate(b) - rate(a) : rate(a) - rate(b))), n = said.length, cut = rate(order[n - 1]);
    // a tie at the edge of the list is not a fault
    if (said.every(c => (m[2] === 'highest' ? rate(c) >= cut : rate(c) <= cut))) continue;
    out.push([`rank.${m[2]}`, `by policy rate the ${n} ${m[2]} are ${order.slice(0, n).map(c => `${c} ${rate(c).toFixed(2)}%`).join(', ')}`]);
  }
  const gap = c => Math.round((rate(c) - rate('USD')) * 100), widest = CCYS.filter(c => c !== 'USD').sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)))[0];
  for (const m of s.matchAll(/\bwidest (?:policy |rate )?(?:gap|discount|differential)\b/g)) {
    const near = s.slice(Math.max(0, m.index - 90), m.index + 60), who = [...s.slice(Math.max(0, m.index - 90), m.index).matchAll(new RegExp(`\\b${C}\\b`, 'g'))].map(x => x[0]).filter(c => c !== 'USD').at(-1);
    if (!who || who === widest || Math.abs(gap(who)) === Math.abs(gap(widest))) continue;
    if (![...near.matchAll(/([+\-−]?\d+(?:\.\d+)?) ?bp/g)].some(x => Math.abs(Math.abs(num(x[1])) - Math.abs(gap(who))) <= 2)) continue;
    out.push(['rank.gap', `the widest policy gap to the US is ${widest}'s, ${sg(gap(widest), 0)}bp; ${who}'s is ${sg(gap(who), 0)}bp`]);
  }
  return out;
}

// ── form: one way to write the Fed's rate; a text stored cut off ends on a whole phrase ────────────────────────────────────────────────────────
export function fedForm(text, F) {
  const p = F?.policy?.USD; let s = String(text ?? ''); if (!p || !fin(p.lower) || !fin(p.upper)) return s;
  const rng = `${p.lower.toFixed(2)}–${p.upper.toFixed(2)}%`, mid = p.rate.toFixed(3).replace('.', '\\.');
  s = s.replace(new RegExp(`(?<![\\d.])${mid}%?(?!\\d)`, 'g'), `${rng} (midpoint ${p.rate.toFixed(3)}%)`);
  if (F.effr) s = s.replace(new RegExp(`policy rate of ${F.effr.value.toFixed(2).replace('.', '\\.')}%`, 'g'), m => `${m} [the effective rate; the target range is ${rng}]`);
  return s;
}
const CAP = 497;                               // js/deskSchemas.js stores a point's claim at 500 characters at most
export function trimCut(text) {
  const s = String(text ?? '').trim(); if (s.length < CAP || /[.!?)”"'…]$/.test(s)) return s;
  const cut = s.slice(0, s.lastIndexOf(' ')), at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '), cut.lastIndexOf('. '), cut.lastIndexOf(': '));
  return `${(at > s.length - 60 ? cut.slice(0, at) : cut).replace(/[\s,;:.–—-]+$/, '')} …`;
}
/** The run's fallback when the desk's own sentence failed its check: a line of figures, not a reason (js/deskPublic.js currencyLine). */
export const isDataLine = t => /^(?:Fed|ECB|BoE|BoJ|RBA|RBNZ|BoC|SNB) policy rate -?\d+(?:\.\d+)?%;/.test(String(t ?? '').trim());

/** text -> { text, removed: [{ sentence, why }], notes: [{ key, text }], dataLine }. Nothing is reworded beyond the three changes of form above. */
export function liveCheck(text, F, opts = {}) {
  const removed = [], kept = [];
  for (const s of sentencesOf(trimCut(text))) {
    const parts = clauses(s), keep = parts.filter(c => { const why = retailFault(c, F) ?? nowcastFault(c, F); if (why) removed.push({ sentence: c.trim().replace(/;$/, ''), why }); return !why; });
    if (!keep.length) continue;
    let t = keep.join(' '); if (keep.length < parts.length) t = `${t.trim().replace(/[;,]$/, '')}${/[.!?]$/.test(t.trim()) ? '' : '.'} `;
    kept.push(`${t.trim()} `);
  }
  const body = kept.join('').trim();
  return { text: fedForm(body, F), removed, notes: liveNotes(body, F, opts), dataLine: isDataLine(body) };
}
/** The line under a text whose figures the site now shows differently. at = "11:42" (London). */
export const notesHtml = (notes, esc = t => t, at = '') => (notes?.length ? `<div class="muted lf-now" data-live-figures="${notes.length}" style="font-size:11.5px;margin-top:3px"><b>On the site now${at ? `, ${esc(at)} London` : ''}:</b> ${notes.map(n => esc(n.text)).join(' · ')}.</div>` : '');

/** The page's facts (desk-terminal.html hands its payloads over through deskLiveInputs), at most once every two seconds. */
let memo = null, memoAt = 0;
export function pageFacts() {
  if (memo && Date.now() - memoAt < 2000) return memo;
  let inp = null; try { inp = globalThis.deskLiveInputs?.() ?? null; } catch { /* the page has not loaded its data */ }
  if (!inp) return null;
  memo = liveFacts(inp); memoAt = Date.now(); return memo;
}
/** For the renderers: { text, after } where after is the note lines, already HTML. tidy = the caller's own wording pass. */
export function liveText(text, { ccy = null, esc = t => t, tidy = t => t } = {}) {
  const F = pageFacts(); if (!F) return { text: tidy(trimCut(text)), after: '', dataLine: isDataLine(text) };
  const r = liveCheck(text, F, { ccy }), at = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
  return { text: tidy(r.text), after: notesHtml(r.notes, esc, at) + (globalThis.deskFactsNote?.(r.removed, esc) ?? ''), dataLine: r.dataLine };
}
try { globalThis.deskLiveText = liveText; } catch { /* no global object */ }
