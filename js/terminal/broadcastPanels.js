// js/terminal/broadcastPanels.js: the WIDE broadcast's market-wide panels (owner, 25 Nov 2026: "the full brief wider in a professional setting", "my worry is always the data is
// about 1 asset, not the market-wide impacts", "bias based on the v2 engine ... then end of day how they progressed, in a candle chart view from morning to night").
// Each is a show scene (registerShowScene) whose picture is a full-screen broadcast PANEL drawn by the broadcast overlay (jarvisModBroadcast.js O.panel), over a dimmed globe:
//   tone      MARKET TONE: the CORE's risk state (/api/core/risk-state: the word, the score and the date of its closes; owner 2026-12-22, one true analysis), then,
//             named as today so far, the live tape's legs (/api/market-live), the six stress flags (/api/risk-flags), geopolitical risk (/api/gpr), and the core's own
//             currency board for today (/api/core/ccy-strength: a strongest or weakest is named only past its noise floor; 2026-12-23)
//   wire      HEADLINES IN THE WINDOW: the headlines /api/moved-why matched to a market's move by timing, each with the move in the 30 minutes after it. A record of
//             timing, never a cause (before 2026-12-22 this panel was "What drove it" and read the wire's own text out as the reason)
//   curve     THE CURVE: the picture is Treasury yields now, a week and a month ago (/api/rates-board, chart history); the 2-year, the 2s10s slope, their changes and the
//             percentile are the core rates-read's (/api/core/rates-read), each with its date and window (2026-12-23)
//   biasboard THE DESK'S READING (morning): the desk book's current calls (the morning desk run with the session updates applied, js/terminal/callOfRecord.js), labelled untested
//   biasday   THE DESK AGAINST THE DAY (evening): each of the desk's called markets' 15-minute candles from 07:00 London, the call, its session updates, and how it went
// The text builders are pure (tested in broadcastPanels.test.mjs). ONE VOICE (owner, 2026-11-29: "Jarvis should only show the direction of the desk"): the only direction said or drawn
// is the desk's. The bias engine appears only as evidence under the desk's calls ("the bias engine agrees with the desk on 3 of 5"); with no desk run there is no direction scene at all.
import './callOfRecord.js';
import { registerShowScene } from './showCore.js';
import { intradayAsset } from './jarvisSessionCore.js';
import { marketName, spokenName } from './jarvisNames.js';
import { closuresOn } from './dayAheadCore.js';
import { clsOf } from '../core/riskLead.js';
import { marketsClosed } from './weekProgrammeCore.js';
import { riskFact, toneSentence, liveColour, strengthFact, ratesFacts } from '../jarvis/helixConsistency.js';
import { storyLineClaims, storyLineSafe, creditFact, dayWords } from '../jarvis/helixStoryCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const numWord = n => NUMW[n] ?? String(n);
/** Zero as a count: "zero of one", "none against" (never "no of one", "no against": Helix evening 27 Nov 2026). */
const ofWord = n => (n === 0 ? 'zero' : numWord(n)), noneWord = n => (n === 0 ? 'none' : numWord(n));
const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const CCY = { USD: 'the US dollar', EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', CHF: 'the Swiss franc', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar' };
const label = k => { try { return marketName(k, { short: true }) || k; } catch (e) { return k; } };
const say = k => { try { return spokenName(k) || k; } catch (e) { return k; } };
const londonHM = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
const londonDate = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(ms));
/** A theme colour for canvas drawing, read from the page's CSS custom properties (the desk's palette rule: nothing hard-coded). */
const tc = (el, name) => { try { const cs = getComputedStyle(el); return cs.getPropertyValue(name).trim() || cs.color; } catch (e) { return 'currentColor'; } };
const ok = async p => { try { const j = await p; return j && j.ok !== false ? j : null; } catch (e) { return null; } };
const closedNow = () => { try { return marketsClosed(Date.now()); } catch (e) { return false; } };
const isEvening = ms => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }).format(new Date(ms)) >= 18;

// ───────────────────────── MARKET TONE ─────────────────────────
/**
 * { risk (the core's: word, score, closes, line), label (= the core's word, or null), tape (the live tape's own label, shown on the panel as "today so far", never said
 * as the tone), score, legs, flagsOn: [{label, detail}], flagsTotal, ccy: [{ccy, score}], gpr } from the feeds, or null. core = the /api/core/risk-state envelope.
 * THE RISK WORD IS THE CORE'S (owner 2026-12-22): on 22 Dec the desk book said "risk-on tilt" at 06:51, this scene said "Risk-off, led by gold down and the havens up"
 * at 07:01 from the live tape, and the core read neutral. The tape still informs the scene, named as the session so far in typical moves.
 */
export function toneData(ml, flags, gpr, core = null, board = null) {
  const tape = ml?.tape, risk = riskFact(core); if (!tape?.label && !flags?.flags && !risk?.line) return null;
  const on = (flags?.flags ?? []).filter(f => f?.on).map(f => ({ label: f.label, detail: f.detail ?? '' }));
  const strength = strengthFact(board), ccy = strength?.rows ?? [];      // the core board's today window; the live layer's copy of it is no longer read here
  return { risk, label: risk?.word ?? null, tape: String(tape?.label ?? '').toLowerCase() || null, score: fin(tape?.score) ? tape.score : null, legs: tape?.legs ?? {}, flags: flags?.flags ?? [], flagsOn: on, flagsTotal: flags?.total ?? (flags?.flags ?? []).length,
    level: flags?.level ?? null, ccy, strength, gpr: fin(gpr?.level) ? { level: gpr.level, z: gpr.z, trend: gpr.trend, asOf: gpr.asOfDate } : null };
}
export function toneText(d) {
  if (!d) return '';
  const t = [];
  // the word, the score and the date are the core's (js/jarvis/helixConsistency.js toneSentence); the live tape follows, named as today so far in typical moves
  const tone = toneSentence(d.risk, d.legs);
  t.push(tone ? `Market tone. ${tone}` : 'Market tone.');
  if (d.flagsTotal && !d.flagsOn.length && liveColour(d.legs)) t.push(`None of the ${numWord(d.flagsTotal)} stress flags is on, so today's moves are prices moving, not stress building.`);
  else if (d.flagsTotal) t.push(d.flagsOn.length ? `${cap1(numWord(d.flagsOn.length))} of ${numWord(d.flagsTotal)} stress flag${d.flagsTotal === 1 ? '' : 's'} ${d.flagsOn.length === 1 ? 'is' : 'are'} on: ${list(d.flagsOn.slice(0, 3).map(f => (/^[A-Z]{2,}/.test(f.label) ? f.label : f.label[0].toLowerCase() + f.label.slice(1))))}.` : `None of the ${numWord(d.flagsTotal)} stress flags is on.`);
  if (d.strength?.line) t.push(d.strength.line);
  return t.join(' ');
}
function toneHtml(d) {
  // the big word and the meter are the core's risk state (score -2..+2); the live tape's legs sit beneath, headed TODAY SO FAR
  const sc = fin(d.risk?.score) ? Math.max(-1, Math.min(1, d.risk.score / 2)) : 0, tone = clsOf(d.label).replace('fl', 'tx');
  const mx = Math.max(0.5, ...d.ccy.map(c => Math.abs(c.score)));
  const legs = Object.entries(d.legs ?? {}).filter(([, v]) => fin(v));
  return `<div class="bp-grid ${d.ccy.length ? 'bp-g3' : 'bp-g2'}">
  <section class="bp-box bp-gauge"><h3>CORE RISK STATE${d.risk?.closes ? ` · CLOSES OF ${esc(d.risk.closes)}` : ''}</h3><div class="bp-big bp-${tone}">${esc((d.label ?? 'NOT AVAILABLE').toUpperCase())}</div>
    <div class="bp-meter"><i style="left:${((sc + 1) / 2 * 100).toFixed(1)}%"></i><span>RISK-OFF</span><span>RISK-ON</span></div>
    <div class="bp-foot">TODAY SO FAR · typical moves since the open</div>
    <div class="bp-legs">${legs.map(([k, v], i) => `<div class="bp-row" style="--i:${i}"><span>${esc(k.replace(/([A-Z])/g, ' $1').toUpperCase())}</span><b class="bp-${v > 0.05 ? 'up' : v < -0.05 ? 'dn' : 'tx'}">${v > 0 ? '+' : ''}${v.toFixed(2)}</b></div>`).join('')}</div></section>
  <section class="bp-box"><h3>STRESS FLAGS · ${d.flagsOn.length} OF ${d.flagsTotal} ON</h3>${d.flags.map((f, i) => `<div class="bp-flag ${f.on ? 'on' : ''}" style="--i:${i}"><i></i><div><b>${esc(f.label)}</b><small>${esc(f.detail ?? (f.on ? 'on' : 'off'))}</small></div></div>`).join('')}
    ${d.gpr ? `<div class="bp-foot">Geopolitical risk ${d.gpr.level.toFixed(0)} · z ${fin(d.gpr.z) ? d.gpr.z.toFixed(2) : '—'} · ${esc(d.gpr.trend ?? '')} · as of ${esc(d.gpr.asOf ?? '')}</div>` : ''}</section>
  ${d.ccy.length ? `<section class="bp-box"><h3>CURRENCY STRENGTH · ${closedNow() ? 'LAST PRICED' : 'TODAY'}</h3>${d.ccy.map((c, i) => `<div class="bp-bar" style="--i:${i}"><span>${esc(c.ccy)}</span><div class="bp-track"><i class="${c.score >= 0 ? 'up' : 'dn'}" style="${c.score >= 0 ? 'left:50%' : `left:${(50 - Math.abs(c.score) / mx * 50).toFixed(1)}%`};width:${(Math.abs(c.score) / mx * 50).toFixed(1)}%"></i></div><b class="bp-${c.score >= 0 ? 'up' : 'dn'}">${c.score > 0 ? '+' : ''}${c.score.toFixed(2)}</b></div>`).join('')}</section>` : ''}
</div>`;
}

// ───────────────────────── HEADLINES IN THE WINDOW (was: WHAT DROVE IT) ─────────────────────────
// CAUSES (the 22 Dec review): this panel read the news wire out as the reason ("Red Sea shipping attacks pressure crude lower ... softness tied to waiting on US
// PCE") with no check. It now reads /api/moved-why (js/terminal/movedWhyCore.js): for each of the session's largest moves, the headline or release matched to it BY
// TIMING, with the market's move in the 30 minutes after. An item the market did not react to (noReact) or moved against (against) is skipped, a headline that itself
// asserts a cause is skipped (the story's causal check, plus the wire's own verbs), and what is said is the record: what printed, when, and what the market did next.
const HEADLINE_CAUSE = /\b(?:weigh(?:s|ed|ing)? on|buoy(?:s|ed|ing)?|lift(?:s|ed|ing)?|boost(?:s|ed|ing)?|fuel(?:s|led|ed|ling|ing)?|hit by|hammered by|rattled by|spooked by|supports?|underpins?|as (?:[\w'’-]+ ){1,4}(?:fears?|worries|concerns|hopes|bets|jitters|optimism)\b)/i;
/** null when a headline may be read out as a record of timing, else why not ('cause' | 'unsafe'). */
export const headlineClaims = t => (storyLineClaims(t) || HEADLINE_CAUSE.test(String(t ?? '')) ? 'cause' : !storyLineSafe(t) ? 'unsafe' : null);
const cleanHead = t => String(t ?? '').replace(/\s*\([^)]*tier \d\)\s*$/, '').replace(/\s+-\s+(?:Reuters|Bloomberg|FXStreet|CNBC|WSJ|FT|MarketWatch)\s*$/i, '').replace(/\s+/g, ' ').trim();
/**
 * The matched items from /api/moved-why: one per mover (its first usable cause), largest move first. [{ key, label, move, unit, z, time, timing, text, source, react, kind }].
 * skipped counts what was held back and why ({ noReact, against, cause, unsafe }), shown on the panel's foot.
 */
export function windowItems(mw, n = 3) {
  const out = [], skipped = { noReact: 0, against: 0, cause: 0, unsafe: 0 }, said = new Set();      // a headline is read once (WTI and Brent are often matched to the same one)
  for (const m of (mw?.movers ?? [])) {
    if (!m?.label || !fin(+m.move) || m.group === 'yield') continue;
    let hit = null;
    for (const c of (m.causes ?? [])) {
      if (!c?.text || !c.time) continue;
      if (c.noReact) { skipped.noReact++; continue; }
      if (c.against) { skipped.against++; continue; }
      const text = cleanHead(c.text), why = headlineClaims(text);
      if (why) { skipped[why]++; continue; }
      if (said.has(text.toLowerCase())) continue;
      said.add(text.toLowerCase());
      hit = { key: m.id, label: m.label, move: +m.move, unit: m.unit === 'bp' ? 'bp' : 'pct', z: fin(+m.z) ? +m.z : null, time: c.time, timing: c.timing ?? '', text, source: (/\(([^,()]+)(?:, tier \d)?\)\s*$/.exec(String(c.text)) ?? [])[1] ?? '', react: fin(+c.react) ? +c.react : null, kind: c.kind ?? 'news' };
      break;
    }
    if (hit) out.push(hit);
    if (out.length >= n) break;
  }
  return { items: out, skipped, at: mw?.at ?? null };
}
const moveSay = (v, unit) => `${Math.abs(v) >= 1 || unit === 'bp' ? Math.abs(v).toFixed(1).replace(/\.0$/, '') : String(+Math.abs(v).toFixed(2))} ${unit === 'bp' ? 'basis points' : 'percent'}`;
/** The spoken record: what printed, when, and what the market did in the half hour after. No cause is asserted. */
export function windowText(w) {
  const items = w?.items ?? []; if (!items.length) return '';
  const lines = items.map(x => {
    const after = x.react != null && Math.abs(x.react) >= 0.005 ? ` In the 30 minutes after, ${x.label} moved ${x.react > 0 ? 'up' : 'down'} ${moveSay(x.react, x.unit)}.` : '';
    return `At ${x.time} London, the wire carried: ${x.text.replace(/[.!?]?$/, '.')}${after} On the session ${x.label} is ${x.move > 0 ? 'up' : 'down'} ${moveSay(x.move, x.unit)}.`;
  });
  return `Headlines in the window. These are what printed around the session's largest moves, a record of timing, not a tested cause. ${lines.join(' ')}`;
}
function windowHtml(w) {
  const sk = w.skipped ?? {}, held = (sk.noReact ?? 0) + (sk.against ?? 0) + (sk.cause ?? 0) + (sk.unsafe ?? 0);
  return `<div class="bp-wire">${w.items.map((x, i) => `<article class="bp-news" style="--i:${i}"><div class="bp-nt"><b>${esc(x.time)}</b><span>${esc(x.source)}</span><em>${esc(String(x.timing).toUpperCase())}</em></div>
    <h4>${esc(x.text)}</h4><div class="bp-chips"><span class="bp-${x.move > 0 ? 'up' : 'dn'}">${esc(x.label)} ${x.move > 0 ? '+' : '−'}${esc(moveSay(x.move, x.unit).replace(' percent', '%').replace(' basis points', ' bp'))} on the session</span>${x.react != null ? `<span class="bp-${x.react > 0 ? 'up' : 'dn'}">${x.react > 0 ? '+' : '−'}${esc(moveSay(x.react, x.unit).replace(' percent', '%').replace(' basis points', ' bp'))} in the 30 min after</span>` : ''}</div></article>`).join('')}</div>
  <div class="bp-foot">Matched to each move by timing only: a record of what printed in the window, not a tested cause.${held ? ` ${held} matched item${held === 1 ? ' was' : 's were'} left out (no reaction, a move the other way, or a headline that asserts a cause).` : ''}</div>`;
}

// ── the old wire panel's builders (kept for the terminal's own use and their tests; no programme reads the wire as a cause any more) ──
/** The top headlines: tier 1-2, the newest first within tier, from `sinceMs`. [{ t, source, title, why, impact: [[name, dir]] }] */
export function wireItems(news, sinceMs, n = 4) {
  const items = (Array.isArray(news?.items) ? news.items : []).filter(x => x?.title && (x.tier ?? 9) <= 2 && Date.parse(x.t) >= sinceMs);
  const seen = new Set(), out = [];
  for (const x of items.sort((a, b) => (a.tier - b.tier) || (Date.parse(b.t) - Date.parse(a.t)))) {
    const k = String(x.why || x.title).toLowerCase().slice(0, 40); if (seen.has(k)) continue; seen.add(k);
    out.push({ t: Date.parse(x.t), source: x.source ?? '', title: String(x.title).trim(), why: String(x.why ?? '').trim(), tier: x.tier, impact: Object.entries(x.impact ?? {}).filter(([, v]) => fin(v) && v !== 0) });
    if (out.length >= n) break;
  }
  return out;
}
// THE STORY LINKED TO THE MOVE (7 Dec 2026: the wire named a BoJ hike and Gulf tanker strikes with no yen or oil number): after each story, the measured move so far of the
// market it touched (the board's row: the move and its multiple of a usual day), said once per market. rows = the board (candleRows); none = the words alone, as before.
const WIRE_KEY = { JPY: 'USDJPY', EUR: 'EURUSD', GBP: 'GBPUSD', AUD: 'AUDUSD', NZD: 'NZDUSD', CAD: 'USDCAD', CHF: 'USDCHF', GOLD: 'GOLD', OIL: 'BRENT', EQUITIES: 'NQ' };
const pctSay = v => { const a = Math.abs(v); return `${a >= 1 ? a.toFixed(1) : String(+a.toFixed(2))} percent`; };
const xSay = r => { const a = Math.abs(r); return a < 1.15 && a > 0.85 ? 'about its usual move' : `${a >= 1.95 && a < 2.05 ? 'twice' : `${a.toFixed(1)} times`} its usual move`; };
export function wireText(items, rows = []) {
  if (!items.length) return '';
  const byKey = Object.fromEntries((rows ?? []).filter(r => r?.key && fin(r.oc) && fin(r.ratio)).map(r => [r.key, r])), said = new Set();
  const lines = items.filter(x => x.why || x.title).slice(0, 3).map(x => {
    let s = String(x.why || x.title).replace(/\s+/g, ' ').replace(/[.!?]?$/, '.');
    const r = (x.impact ?? []).map(([k]) => byKey[WIRE_KEY[k]]).find(r => r && !said.has(r.key) && Math.abs(r.ratio) >= 0.5);
    if (r) { said.add(r.key); s += ` ${spokenName(r.key).replace(/^./, c => c.toUpperCase())} is ${r.oc > 0 ? 'up' : 'down'} ${pctSay(r.oc)} so far, ${xSay(r.ratio)}.`; }
    return s;
  });
  return `What drove it, from the news wire. ${lines.join(' ')}`;
}
function wireHtml(items) {
  return `<div class="bp-wire">${items.map((x, i) => `<article class="bp-news" style="--i:${i}"><div class="bp-nt"><b>${londonHM(x.t)}</b><span>${esc(x.source)}</span><em>TIER ${x.tier}</em></div>
    <h4>${esc(x.title)}</h4>${x.why ? `<p>${esc(x.why)}</p>` : ''}<div class="bp-chips">${x.impact.map(([k, v]) => `<span class="bp-${v > 0 ? 'up' : 'dn'}">${esc(k)} ${v > 0 ? '▲' : '▼'}</span>`).join('')}</div></article>`).join('')}</div>
  <div class="bp-foot">Headlines are context for what moved, never a signal.</div>`;
}

// ───────────────────────── THE CURVE ─────────────────────────
const wkday = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
const addIso = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/**
 * How old the close is, said: '' when it is the last close due; " as of Monday's close" when a day old; two or more business days old, the latest published close and why
 * (" at the latest published close, Wednesday's, since Thursday was Thanksgiving, a US holiday"). now: the broadcast's clock (default: asOf + ageDays, the feed's own count).
 */
export function closeAge(asOf, ageDays, now = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asOf ?? ''))) return '';
  const today = fin(now) ? londonDate(now) : fin(ageDays) ? addIso(asOf, Math.round(ageDays)) : null; if (!today || today <= asOf) return '';
  const gap = []; for (let d = addIso(asOf, 1); d < today; d = addIso(d, 1)) { const w = new Date(`${d}T12:00:00Z`).getUTCDay(); if (w !== 0 && w !== 6) gap.push(d); }
  const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${asOf}T12:00:00Z`)) / 864e5);
  if (!gap.length) return days > 1 ? ` as of ${wkday(asOf)}'s close` : '';      // a weekend in between, or the day just traded (its close prints tomorrow)
  const why = gap.map(d => { const c = closuresOn(d).find(x => /^US/.test(x.market) && !/early/.test(x.kind)); return c ? `${wkday(d)} was ${c.name.replace(/^Day after/, 'the day after')}, a US holiday` : null; });
  const said = why.filter(Boolean);
  return ` at the latest published close, ${wkday(asOf)}'s${said.length === gap.length ? `, since ${list(said)}` : ''}`;
}
export function curveText(rb, now = null) {
  const U = rb?.core?.us, T = rb?.core?.ccys?.USD;
  if (rb?.core) {      // the core's figures, each with its own date; the percentile names its window
    if (!fin(U?.slope)) return '';
    const mv = (v, a, b) => (fin(v) && Math.abs(v) >= 0.05 ? `, ${v > 0 ? a : b} ${Math.abs(v)}` : ''), t = [`The Treasury curve: the two-to-ten year spread is ${U.slope} basis points on ${dayWords(U.slopeDate)}${mv(U.slopeC5, 'steeper by', 'flatter by')}${fin(U.slopeC5) && Math.abs(U.slopeC5) >= 0.05 ? ' over five sessions' : ''}.`];
    if (fin(U.slopePct)) t.push(`That is the ${ordinal(U.slopePct)} percentile of the last ${U.slopeN} sessions.`);
    if (T?.y2 != null) t.push(`The two-year yield is ${T.y2.toFixed(2)} percent on ${dayWords(T.y2Date)}${mv(T.y2C5, 'up', 'down')}${fin(T.y2C5) && Math.abs(T.y2C5) >= 0.05 ? ' basis points over five sessions' : ''}.`);
    return t.join(' ');
  }
  const s = (rb?.slopes ?? []).find(x => x.k === '2s10s'), two = (rb?.tenors ?? []).find(x => x.k === '2y'); if (!s || !fin(s.bp)) return '';
  const old = closeAge(s.asOf, s.ageDays, now);
  const t = [`The Treasury curve${old}: the two-to-ten year spread is ${s.bp} basis points`];
  if (fin(s.chg5d) && s.chg5d !== 0) t[0] += `, ${s.chg5d > 0 ? 'steeper' : 'flatter'} by ${Math.abs(s.chg5d)} over the week`;
  t[0] += '.';
  if (fin(s.pct1y)) t.push(`That is the ${ordinal(s.pct1y)} percentile of the past year.`);
  if (two && fin(two.level)) t.push(`The two-year yield is ${two.level.toFixed(2)} percent${fin(two.chg5d) && two.chg5d ? `, ${two.chg5d > 0 ? 'up' : 'down'} ${Math.abs(two.chg5d)} basis points on the week` : ''}.`);
  return t.join(' ');
}
/** FACT CHECK (helixFactCheckCore.js): the numbers curveText speaks, each with the words that carry it (its cue). */
export function curveFacts(rb) {
  if (rb?.core) {
    const U = rb.core.us, T = rb.core.ccys?.USD, src = '/api/core/rates-read';
    return [fin(U?.slope) ? { kind: 'us_curve', key: '2s10s', value: U.slope, date: U.slopeDate ?? null, cue: `spread is ${U.slope} basis points`, src } : null, T?.y2 != null ? { kind: 'us_yield', key: '2y', value: T.y2, date: T.y2Date ?? null, cue: `two-year yield is ${T.y2.toFixed(2)} percent`, src } : null].filter(Boolean);
  }
  const s = (rb?.slopes ?? []).find(x => x.k === '2s10s'), two = (rb?.tenors ?? []).find(x => x.k === '2y'), out = []; if (!s || !fin(s.bp)) return out;
  out.push({ kind: 'us_curve', key: '2s10s', value: s.bp, date: s.asOf ?? null, cue: `spread is ${s.bp} basis points`, src: '/api/rates-board (FRED)' });
  if (two && fin(two.level)) out.push({ kind: 'us_yield', key: '2y', value: two.level, date: two.asOf ?? null, cue: `two-year yield is ${two.level.toFixed(2)} percent`, src: '/api/rates-board (FRED)' });
  return out;
}
const ordinal = n => { const v = Math.round(n), s = ['th', 'st', 'nd', 'rd'], m = v % 100; return `${v}${s[(m - 20) % 10] || s[m] || s[0]}`; };
function curveHtml(rb) {
  return `<div class="bp-grid bp-g2"><section class="bp-box"><h3>US TREASURY CURVE · NOW vs 1 WEEK vs 1 MONTH</h3><canvas class="bp-cv" data-draw="curve" width="1000" height="520"></canvas>
    <div class="bp-key"><span class="k0">NOW ${esc(rb.curve?.now?.date ?? '')}</span><span class="k1">1W ${esc(rb.curve?.w1?.date ?? '')}</span><span class="k2">1M ${esc(rb.curve?.m1?.date ?? '')}</span></div></section>
  <section class="bp-box"><h3>SLOPES</h3>${curveRows(rb).map((s, i) => `<div class="bp-slope" style="--i:${i}"><div><b>${esc(s.label ?? s.k)}</b><small>${fin(s.chg5d) ? `${s.chg5d > 0 ? '+' : ''}${s.chg5d} bp over five sessions` : ''}</small></div><strong>${fin(s.bp) ? `${s.bp} bp` : '—'}</strong>
    ${fin(s.pct) ? `<div class="bp-pct"><i style="left:${s.pct}%"></i></div><em>${ordinal(s.pct)} pct of ${s.n} sessions</em>` : '<div></div><em></em>'}</div>`).join('')}
    ${fin(rb.core?.ccys?.USD?.policy) ? `<div class="bp-foot">Fed policy rate ${rb.core.ccys.USD.policy}% (${esc(rb.core.ccys.USD.policyAsOf ?? '')})${rb.core.ccys.USD.y2 != null ? ` · 2y ${rb.core.ccys.USD.y2}% (${esc(rb.core.ccys.USD.y2Date ?? '')})` : ''}</div>` : ''}</section></div>`;
}
// the panel's slope rows: the 2s10s is the core's, with the window its rank is in; the other two slopes are not on the core, so they show the size and no percentile
const curveRows = rb => (rb.slopes ?? []).map(s => { const U = rb.core?.us; return s.k === '2s10s' && fin(U?.slope) ? { ...s, bp: U.slope, chg5d: U.slopeC5 ?? null, pct: U.slopePct, n: U.slopeN } : { ...s, pct: null }; });
function drawCurve(cv, rb) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, P = { l: 70, r: 30, t: 30, b: 50 };
  const sets = [['now', tc(cv, '--bca'), 3.5, 1], ['w1', tc(cv, '--gold'), 2, 0.85], ['m1', tc(cv, '--tx2'), 2, 0.55]].map(([k, c, w, a]) => ({ c, w, a, pts: (rb.curve?.[k]?.pts ?? []).filter(p => fin(p.v) && fin(p.y)) })).filter(s => s.pts.length >= 2);
  if (!sets.length) return;
  const all = sets.flatMap(s => s.pts), xs = all.map(p => p.y), vs = all.map(p => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), v0 = Math.min(...vs) - 0.08, v1 = Math.max(...vs) + 0.08;
  const X = y => P.l + (Math.log(y) - Math.log(x0)) / (Math.log(x1) - Math.log(x0) || 1) * (W - P.l - P.r), Y = v => P.t + (1 - (v - v0) / (v1 - v0 || 1)) * (H - P.t - P.b);
  const tx2 = tc(cv, '--tx2'); g.clearRect(0, 0, W, H); g.font = '20px ui-monospace,monospace'; g.fillStyle = tx2; g.strokeStyle = tx2; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = v0 + (v1 - v0) * k / 4, y = Y(v); g.globalAlpha = 0.2; g.beginPath(); g.moveTo(P.l, y); g.lineTo(W - P.r, y); g.stroke(); g.globalAlpha = 0.8; g.fillText(`${v.toFixed(2)}%`, 0, y + 6); }
  for (const p of sets[0].pts) g.fillText(p.k, X(p.y) - 14, H - 14);
  for (const s of [...sets].reverse()) { g.globalAlpha = s.a; g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath(); s.pts.forEach((p, i) => (i ? g.lineTo(X(p.y), Y(p.v)) : g.moveTo(X(p.y), Y(p.v)))); g.stroke(); for (const p of s.pts) { g.fillStyle = s.c; g.beginPath(); g.arc(X(p.y), Y(p.v), s.w + 2, 0, 7); g.fill(); } }
  g.globalAlpha = 1; g.fillStyle = sets[0].c; for (const p of sets[0].pts) g.fillText(`${p.v.toFixed(2)}`, X(p.y) - 22, Y(p.v) - 14);
}

// ───────────────────────── THE BIAS (morning board) ─────────────────────────
const GROUP = k => (/^[A-Z]{6}$/.test(k) ? 'FX' : ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'].includes(k) ? 'INDICES' : ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM'].includes(k) ? 'METALS' : 'ENERGY');
/** The spoken desk reading. source must be 'desk': nothing else is said as a direction (a non-desk source returns ''). */
export function biasText(calls, issuedAt, source = 'desk') {
  if (!calls.length || source !== 'desk') return '';
  const up = calls.filter(c => c.dir === 'up'), dn = calls.filter(c => c.dir === 'dn');
  const names = a => list(a.slice(0, 5).map(c => say(c.key))) + (a.length > 5 ? `, and ${numWord(a.length - 5)} more` : '');
  // description, never a call (Helix review 0.1, 27 Nov 2026): the engine's reading said as a reading; no long/short words, no scoring line in a public render
  const who = "The desk run's reading";
  const t = [`The desk's reading, from this morning's desk run, which is untested.`];
  const parts = [dn.length ? `negative on ${names(dn)}` : '', up.length ? `positive on ${names(up)}` : ''].filter(Boolean);
  if (parts.length) t.push(`${who} is ${parts.join('; ')}. A reading, not a call.`);
  t.push(`${cap1(numWord(calls.length))} markets have a reading; the rest are neutral.`);
  return t.join(' ');
}
function biasHtml(calls, issuedAt, source = 'desk') {
  const col = (dir, title) => { const a = calls.filter(c => c.dir === dir); return `<section class="bp-box"><h3 class="bp-${dir}">${title} · ${a.length}</h3>${a.map((c, i) => `<div class="bp-call" style="--i:${i}"><span class="g">${c.group}</span><b>${esc(label(c.key))}</b><span class="pips">${Array.from({ length: source === 'desk' ? 3 : 6 }, (_, k) => `<i class="${k < c.strength ? `on ${dir}` : ''}"></i>`).join('')}</span><small>${esc(c.driver)}</small></div>`).join('') || '<div class="bp-foot">none</div>'}</section>`; };
  return `<div class="bp-grid bp-g2">${col('up', '▲ READING POSITIVE')}${col('dn', '▼ READING NEGATIVE')}</div>
  <div class="bp-foot">Desk run · ${issuedAt ? londonHM(Date.parse(issuedAt)) : ''} London · session updates applied · conviction 1–3 · main reason shown · a reading, not a call · untested, not advice</div>`;
}

// ───────────────────────── THE BIAS AGAINST THE DAY (evening) ─────────────────────────
/** One market's day from 07:00 London: { key, dir, bars, open, last, moveU, verdict 'with'|'against'|'flat', changes: [[slot, dir]] }. u = the market's usual daily move (price units). */
export function biasDay(call, bars, u, intraMarket, fromMs) {
  const b = (bars ?? []).filter(x => x.t >= fromMs); if (b.length < 3) return null;
  const open = b[0].o, last = b[b.length - 1].c, move = last - open, moveU = fin(u) && u > 0 ? move / u : null;
  const s = call.dir === 'up' ? 1 : -1, big = moveU != null ? Math.abs(moveU) >= 0.25 : Math.abs(move / open) >= 0.001;
  const verdict = !big ? 'flat' : Math.sign(move) === s ? 'with' : 'against';
  const v2 = intraMarket?.calls?.v1r ?? intraMarket?.calls?.v2 ?? [], changes = []; let prev = v2[0]?.[1];      // V1's intraday track (v1r) when the engine is V1
  for (const p of v2.slice(1)) { if (p[1] !== prev) changes.push([p[0], p[1] === 'BULLISH' ? 'up' : p[1] === 'BEARISH' ? 'dn' : 'flat']); prev = p[1]; }
  return { ...call, bars: b, open, last, movePct: move / open * 100, moveU, verdict, changes };
}
/** A call's verdict on a day already measured by biasDay: 'with' | 'against' | 'flat'. */
export const verdictOf = (dir, d) => { const big = d.moveU != null ? Math.abs(d.moveU) >= 0.25 : Math.abs(d.movePct) >= 0.1; if (!big) return 'flat'; return Math.sign(d.last - d.open) === (dir === 'up' ? 1 : -1) ? 'with' : 'against'; };
/** The desk's calls against the day. Every day is a DESK call (biasDay over deskCalls). */
export function biasDayText(days) {
  if (!days.length) return '';
  const w = days.filter(d => d.verdict === 'with'), a = days.filter(d => d.verdict === 'against'), f = days.filter(d => d.verdict === 'flat');
  const t = [`The desk's calls against the day, from seven this morning. The desk run: ${ofWord(w.length)} of ${numWord(days.length)} went the called way, ${noneWord(a.length)} against${f.length ? `, and ${numWord(f.length)} barely moved` : ''}.`];
  const best = [...w].sort((x, y) => Math.abs(y.moveU ?? 0) - Math.abs(x.moveU ?? 0))[0], worst = [...a].sort((x, y) => Math.abs(y.moveU ?? 0) - Math.abs(x.moveU ?? 0))[0];
  const u = d => (d.moveU != null ? `${Math.abs(d.moveU).toFixed(1)} times its usual move` : `${Math.abs(d.movePct).toFixed(2)} percent`);
  if (best) t.push(`Best: ${say(best.key)}, called ${best.dir === 'up' ? 'higher' : 'lower'}, ${best.dir === 'up' ? 'rose' : 'fell'} ${u(best)}.`);
  if (worst) t.push(`Worst: ${say(worst.key)}, called ${worst.dir === 'up' ? 'higher' : 'lower'}, ${worst.dir === 'up' ? 'fell' : 'rose'} ${u(worst)}.`);
  const flipped = days.filter(d => d.changes.length).length; if (flipped) t.push(`${cap1(numWord(flipped))} of the calls changed at a session update.`);
  return t.join(' ');
}
function biasDayHtml(days) {
  const V = { with: ['✓', 'WITH THE CALL', 'up'], against: ['✗', 'AGAINST', 'dn'], flat: ['–', 'FLAT', 'tx'] };
  return `<div class="bp-mini">${days.map((d, i) => `<section class="bp-box bp-mc" style="--i:${i}"><div class="bp-mh"><b>${esc(label(d.key))}</b><span class="bp-${d.dir}">DESK ${d.dir === 'up' ? '▲ HIGHER' : '▼ LOWER'}</span></div>
    <canvas class="bp-cv" data-draw="day" data-i="${i}" width="420" height="230"></canvas>
    <div class="bp-mv"><strong class="bp-${V[d.verdict][2]}">${V[d.verdict][0]} ${V[d.verdict][1]}</strong><span>${d.movePct >= 0 ? '+' : ''}${d.movePct.toFixed(2)}%${d.moveU != null ? ` · ${d.moveU >= 0 ? '+' : ''}${d.moveU.toFixed(1)}× usual` : ''}</span></div>
    ${d.changes.length ? `<small class="bp-ch">changed: ${d.changes.slice(0, 3).map(([s, x]) => `${esc(s)} ${x === 'up' ? '▲' : x === 'dn' ? '▼' : '–'}`).join(' · ')}</small>` : '<small class="bp-ch">held all day</small>'}</section>`).join('')}</div>
  <div class="bp-foot">15-minute candles from 07:00 London · dashed line = the 07:00 price · DESK = the desk book's call (session updates applied) · engine = the bias engine against it, evidence only · ✓ moved the called way by at least a quarter of its usual daily move · untested, not advice</div>`;
}
function drawDay(cv, d) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, P = 10, b = d.bars;
  const lo = Math.min(...b.map(x => x.l)), hi = Math.max(...b.map(x => x.h)), r = hi - lo || 1, cw = (W - 2 * P) / b.length;
  const Y = v => P + (1 - (v - lo) / r) * (H - 2 * P);
  g.clearRect(0, 0, W, H);
  const UP = tc(cv, '--up'), DN = tc(cv, '--dn'); g.globalAlpha = 0.5; g.strokeStyle = tc(cv, '--tx2'); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(P, Y(d.open)); g.lineTo(W - P, Y(d.open)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  b.forEach((x, i) => {
    const up = x.c >= x.o, c = up ? UP : DN, cx = P + (i + 0.5) * cw;
    g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, Y(x.h)); g.lineTo(cx, Y(x.l)); g.stroke();
    g.fillStyle = c; const y0 = Y(Math.max(x.o, x.c)), y1 = Y(Math.min(x.o, x.c)); g.fillRect(cx - cw * 0.34, y0, cw * 0.68, Math.max(1.2, y1 - y0));
  });
}

// ───────────────────────── scenes ─────────────────────────
const panel = (kind, kicker, title, html, draw = null) => ({ kind, kicker, title, html, draw });
const bars15 = async (api, key) => {
  const asset = intradayAsset(key); if (!asset) return null;
  const j = await ok(api.jf(`/api/cog-chart/candles?asset=${asset}&tf=15m&count=80`)); if (!Array.isArray(j?.candles)) return null;
  return j.candles.map(c => { let t = +c.t; if (t < 1e12) t *= 1000; return { t, o: +c.o, h: +c.h, l: +c.l, c: +c.c }; }).filter(x => fin(x.o) && fin(x.c)).sort((a, b) => a.t - b.t);
};
/** 07:00 London today, in ms. */
const sevenLondon = nowMs => { const d = londonDate(nowMs); for (const off of [0, -1]) { const t = Date.parse(`${d}T${String(7 + off).padStart(2, '0')}:00:00Z`); if (londonHM(t) === '07:00') return t; } return Date.parse(`${d}T07:00:00Z`); };

registerShowScene({
  id: 'tone', after: 'candles',
  async prepare(api) { const [ml, fl, gp, core, board] = await Promise.all([ok(api.jf('/api/market-live')), ok(api.jf('/api/risk-flags')), ok(api.jf('/api/gpr')), ok(api.jf('/api/core/risk-state')), ok(api.jf('/api/core/ccy-strength'))]); return toneData(ml, fl, gp, core, board); },
  build(inp, d) { const text = toneText(d); if (!d || !text) return null; return { title: 'Market tone', view: 'globe', cam: { region: 'world' }, text, figure: d.label ? { value: d.label.toUpperCase(), label: `core risk state${d.risk?.closes ? `, closes of ${dayWords(d.risk.closes)}` : ''}` } : null, panel: panel('tone', 'MARKET TONE', 'The core risk state, then today so far: stress flags and currencies', toneHtml(d)) }; },
});
registerShowScene({
  id: 'wire', after: 'tone',
  async prepare(api) { return windowItems(await ok(api.jf('/api/moved-why'))); },
  build(inp, w) { const text = windowText(w); if (!text) return null; return { title: 'Headlines in the window', view: 'globe', cam: { region: 'world' }, text, panel: panel('wire', 'HEADLINES IN THE WINDOW', "What printed around the session's largest moves: timing, not a tested cause", windowHtml(w)) }; },
});
registerShowScene({
  id: 'curve', after: 'yields',
  async prepare(api) { const [rb, rr] = await Promise.all([ok(api.jf('/api/rates-board')), ok(api.jf('/api/core/rates-read'))]), core = ratesFacts(rr); return rb && core?.us ? { ...rb, core } : null; },      // no core answer: no scene (never said from another copy)
  build(inp, rb) { const text = curveText(rb, +(inp?.now ?? Date.now())); if (!text) return null; const s = { bp: rb.core?.us?.slope ?? rb.slopes.find(x => x.k === '2s10s')?.bp }; return { title: 'The Treasury curve', view: 'globe', cam: { region: 'world' }, text, figure: { value: `${s.bp} bp`, label: '2s10s' }, facts: curveFacts(rb), panel: panel('curve', 'THE CURVE', 'US Treasury yields and slopes', curveHtml(rb), el => { const cv = el.querySelector('[data-draw="curve"]'); if (cv) drawCurve(cv, rb); }) }; },
});
registerShowScene({
  id: 'biasboard', after: 'ahead',
  // ONE VOICE (owner, 2026-11-29): the DESK's current calls (today's run, session updates applied) and nothing else as a direction. No desk run = no scene: nothing else stands in.
  async prepare(api) {
    const dr = deskToday(await ok(api.jf('/api/desk-run'))); if (!dr) return null;
    const upd = await ok(api.jf('/api/desk-update')), calls = deskCalls(dr, upd);
    return { calls, issuedAt: dr.finishedAt, source: 'desk' };
  },
  build(inp, d) { const text = biasText(d?.calls ?? [], d?.issuedAt, d?.source); if (!text) return null; return { title: "The desk's reading", view: 'globe', cam: { region: 'world' }, text, figure: { value: String(d.calls.length), label: 'markets with a reading' }, panel: panel('bias', "THE DESK'S READING", "The desk run's reading for today, session updates applied: untested, not a call", biasHtml(d.calls, d.issuedAt, d.source)) }; },
});
registerShowScene({
  id: 'biasday', after: 'biasboard',
  async prepare(api) {
    // ONE VOICE (owner, 2026-11-29): the DESK's calls only (today's run, session updates applied)
    const now = Date.now(), dr = deskToday(await ok(api.jf('/api/desk-run')), now); if (!dr) return null;
    const [upd, ml] = await Promise.all([ok(api.jf('/api/desk-update')), ok(api.jf('/api/market-live'))]), desk = deskCalls(dr, upd), from = sevenLondon(now);
    const days = await Promise.all(desk.filter(c => intradayAsset(c.key)).slice(0, 8).map(async call => {
      try {
        const d = biasDay(call, await bars15(api, call.key), ml?.markets?.[call.key]?.u, null, from); if (!d) return null;
        return { ...d, changes: call.update ? [[call.update.at ? londonHM(Date.parse(call.update.at)) : call.update.label, call.dir]] : [] };
      } catch (e) { return null; }
    }));
    return days.filter(Boolean);
  },
  build(inp, days) { const text = biasDayText(days ?? []); if (!text) return null; const w = days.filter(d => d.verdict === 'with').length;
    return { title: 'The desk against the day', view: 'globe', cam: { region: 'world' }, text, figure: { value: `${w} / ${days.length}`, label: 'went the called way' },
      panel: panel('biasday', 'THE DESK · HOW IT WENT', 'Each call against its market, 07:00 to now', biasDayHtml(days), el => el.querySelectorAll('[data-draw="day"]').forEach(cv => { const d = days[+cv.dataset.i]; if (d) drawDay(cv, d); })) }; },
});

// ───────────────────────── STRESS: credit, liquidity, positioning ─────────────────────────
/** { credit: [{label, oas, pct, chg}], liq: [{label, value, chg, pct, asOf}], cot: [{key, label, state, pct}] } or null. */
export function stressData(cr, lq, cot) {
  const credit = (cr?.rows ?? []).filter(r => fin(r.oas)).map(r => ({ label: r.label, oas: r.oas, pct: fin(r.pctile1y) ? r.pctile1y : null, chg: fin(r.chg20d) ? r.chg20d : null, asOf: r.asOf }));
  const liq = (lq?.items ?? []).filter(x => fin(x.value)).map(x => ({ label: x.label, value: x.value, chg: fin(x.chg4w) ? x.chg4w : null, pct: fin(x.pctile) ? x.pctile : null, asOf: x.asOf }));
  const RANK = { A: 0, trimmed: 1, leaningWith: 2, leaningAgainst: 3, neutral: 9 };
  const pos = Object.entries(cot?.instruments ?? {}).map(([key, x]) => ({ key, label: x.label ?? '', state: x.key ?? 'neutral', pct: x.pct })).filter(x => x.state !== 'neutral').sort((a, b) => (RANK[a.state] ?? 5) - (RANK[b.state] ?? 5));
  if (!credit.length && !liq.length && !pos.length) return null;
  return { credit, creditLine: creditFact(cr)?.line ?? null, liq, cot: pos, cotDate: cot?.reportDate ?? null };
}
export function stressText(d) {
  if (!d) return '';
  const t = [], hy = d.credit.find(r => /high yield/i.test(r.label) && /US/.test(r.label)) ?? d.credit[0];
  const top = d.credit.filter(r => r.pct != null && r.pct >= 95).length;
  if (d.creditLine) t.push(d.creditLine);      // the core's one credit sentence, as everywhere else (2026-12-23)
  else if (hy) t.push(`Credit. ${top >= 3 ? `${cap1(numWord(top))} of ${numWord(d.credit.length)} spread measures sit at the top of their one-year range. ` : ''}US high yield is ${hy.oas} basis points${hy.chg ? `, ${hy.chg > 0 ? 'wider' : 'tighter'} by ${Math.abs(hy.chg)} over the month` : ''}.`);
  const nl = d.liq.find(x => /net liquidity/i.test(x.label)); if (nl && nl.chg != null) t.push(`Net dollar liquidity is ${nl.chg >= 0 ? 'up' : 'down'} ${Math.abs(nl.chg).toFixed(0)} billion over four weeks.`);
  const crowded = d.cot.filter(x => x.state === 'A'), trimmed = d.cot.filter(x => x.state === 'trimmed');
  if (crowded.length) t.push(`Speculators are crowded, with the trend still running, in ${list(crowded.slice(0, 3).map(x => say(x.key)))}.`);
  if (trimmed.length) t.push(`In ${list(trimmed.slice(0, 2).map(x => say(x.key)))} they hold the smallest position in years.`);
  return t.join(' ');
}
/** FACT CHECK: the HY OAS figure stressText speaks (single-source: FRED only). */
export function stressFacts(d) {
  const hy = (d?.credit ?? []).find(r => /high yield/i.test(r.label) && /US/.test(r.label)) ?? d?.credit?.[0];
  return hy && fin(hy.oas) && /high yield/i.test(hy.label) ? [{ kind: 'hy_oas', key: 'US', value: hy.oas, date: hy.asOf ?? null, cue: d.creditLine ? `${hy.oas} basis points` : `US high yield is ${hy.oas} basis points`, src: '/api/credit-board (FRED)' }] : [];
}
function stressHtml(d) {
  const st = p => (p == null ? 'tx' : p >= 90 ? 'dn' : p <= 10 ? 'up' : 'tx');
  return `<div class="bp-grid bp-g3">
  <section class="bp-box"><h3>CREDIT SPREADS · vs PAST YEAR</h3>${d.credit.map((r, i) => `<div class="bp-slope" style="--i:${i}"><div><b>${esc(r.label)}</b><small>${r.chg != null ? `${r.chg > 0 ? '+' : ''}${r.chg} bp in 20 days` : ''}</small></div><strong class="bp-${st(r.pct)}">${r.oas}</strong><div class="bp-pct"><i style="left:${r.pct ?? 50}%"></i></div><em>${r.pct != null ? `${ordinal(r.pct)} pct` : ''}</em></div>`).join('')}</section>
  <section class="bp-box"><h3>DOLLAR LIQUIDITY · $BN</h3>${d.liq.map((x, i) => `<div class="bp-slope" style="--i:${i}"><div><b>${esc(x.label)}</b><small>${x.chg != null ? `${x.chg > 0 ? '+' : ''}${x.chg.toFixed(0)} in 4 weeks` : ''}</small></div><strong>${x.value >= 100 ? x.value.toFixed(0) : x.value.toFixed(1)}</strong><div class="bp-pct"><i style="left:${x.pct ?? 50}%"></i></div><em>${x.pct != null ? `${ordinal(x.pct)} pct` : ''}</em></div>`).join('')}</section>
  <section class="bp-box"><h3>SPECULATIVE POSITIONING · COT ${esc(d.cotDate ?? '')}</h3>${d.cot.map((x, i) => `<div class="bp-flag ${x.state === 'A' || x.state === 'trimmed' ? 'on' : ''}" style="--i:${i}"><i></i><div><b>${esc(label(x.key))}</b><small>${esc(x.label)}</small></div></div>`).join('') || '<div class="bp-foot">nothing at an extreme</div>'}</section>
</div><div class="bp-foot">Spreads: ICE BofA option-adjusted, bp · liquidity: Fed assets less the Treasury's cash and reverse repo, weekly · COT: CFTC, twice a week · context, not a signal</div>`;
}
registerShowScene({
  id: 'stress', after: 'net',
  async prepare(api) { const [cr, lq, cot] = await Promise.all([ok(api.jf('/api/credit-board')), ok(api.jf('/api/liquidity-board')), ok(api.jf('/api/cot-state'))]); return stressData(cr, lq, cot); },
  build(inp, d) { const text = stressText(d); if (!text) return null; const hy = d.credit.find(r => /high yield/i.test(r.label)); return { title: 'Credit, liquidity, positioning', view: 'globe', cam: { region: 'world' }, text, figure: hy ? { value: `${hy.oas} bp`, label: 'US high yield' } : null, facts: stressFacts(d), panel: panel('stress', 'STRESS & POSITIONING', 'Credit, dollar liquidity and where speculators sit', stressHtml(d)) }; },
});

// ───────────────────────── THE DESK (the morning desk run: /api/desk-run) ─────────────────────────
// Owner, 25 Nov 2026: the desk run is the brief's main source (automated after the OI pull, ~06:50). Owner, 29 Nov 2026 (one voice): it is the ONLY direction source; with no run there is no
// direction scene (no engine fallback). The calls are the book's CURRENT cards: the session updates (/api/desk-update) applied on top (callOfRecord.currentCards).
const CORE_ORDER = ['NQ', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD'];
/** Today's desk run (London date) or null. */
export const deskToday = (dr, nowMs = Date.now()) => (dr?.ok !== false && dr?.head?.book && dr.date === londonDate(nowMs) ? dr : null);
/** The desk's calls with a direction: [{ key, dir, conviction, why, group, strength, update }], the markets the owner trades first, then by conviction. upd = /api/desk-update (optional). */
export function deskCalls(dr, upd = null) {
  const R = globalThis.callOfRecord, I0 = dr?.head?.book?.instruments ?? {}, CV = { high: 3, medium: 2, low: 1 };
  // Owner 2026-12-22 (one bias system): /api/desk-run now serves the PUBLIC book, whose direction per market is the kept bias system's call. The
  // recorded programme is description only and never carries a call, so it does not pick that direction up: with a public book there are no
  // per-market direction rows, and the scenes built on them (the desk's reading, the desk against the day) are left out. The desk's view scene
  // (headline, tone, the currency read as commentary, the risks) stays.
  if (Object.values(I0).some(x => x && x.call)) return [];
  const same = !!upd && upd.ok !== false && (!upd.date || !dr?.date || upd.date === dr.date), live = same ? (upd.live?.instruments ?? upd.live ?? null) : null, I = live ? R.currentCards(I0, live, upd.slots) : I0;
  return Object.entries(I).filter(([, x]) => x && R.dirOfRating(x.rating)).map(([key, x]) => ({ key, dir: R.dirOfRating(x.rating) > 0 ? 'up' : 'dn', conviction: x.conviction ?? '', strength: CV[x.conviction] ?? 1, update: x.update ?? null,
    why: String(x.why ?? '').split(/(?<=[.;])\s/)[0].slice(0, 140), driver: String(x.why ?? '').split(/[,.;(]/)[0].slice(0, 60), group: GROUP(key) }))
    .sort((a, b) => ((CORE_ORDER.indexOf(a.key) + 1 || 99) - (CORE_ORDER.indexOf(b.key) + 1 || 99)) || (b.strength - a.strength));
}
const CCYN = { USD: 'the dollar', EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', CHF: 'the franc', AUD: 'the Aussie', NZD: 'the Kiwi', CAD: 'the Loonie' };
export function deskViewText(dr) {
  const b = dr?.head?.book; if (!b?.headline) return '';
  const t = [`The desk's view, from this morning's desk run. ${String(b.headline).replace(/\s+/g, ' ').replace(/[.!?]?$/, '.')}`];
  const cc = Object.entries(b.currencies ?? {}).filter(([, v]) => fin(v?.bias) && v.bias !== 0).sort((a, b2) => b2[1].bias - a[1].bias);
  const up = cc.filter(([, v]) => v.bias > 0).map(([k]) => CCYN[k] ?? k), dn = cc.filter(([, v]) => v.bias < 0).map(([k]) => CCYN[k] ?? k);
  const cp = [up.length ? `positive on ${list(up.slice(0, 3))}` : '', dn.length ? `negative on ${list(dn.slice(0, 4))}` : ''].filter(Boolean);
  if (cp.length) t.push(`On currencies its reading is ${cp.join('; ')}.`);
  t.push('That is the desk run, untested: a reading, not a call.');
  return t.join(' ');
}
function deskViewHtml(dr) {
  const b = dr.head.book, tone = String(b.global?.tone ?? '').replace('_', '-');
  const cc = Object.entries(b.currencies ?? {}).filter(([, v]) => fin(v?.bias)).sort((a, b2) => b2[1].bias - a[1].bias);
  return `<div class="bp-grid bp-g2"><section class="bp-box"><h3>THE DESK'S BOOK · ITS OWN RULING, AS COMMENTARY: ${esc(tone.toUpperCase())}</h3><div class="bp-deskh">${esc(b.headline)}</div>
    ${(b.risks ?? []).slice(0, 2).map((r, i) => `<p class="bp-risk" style="--i:${i}">${esc(String(r).slice(0, 220))}</p>`).join('')}</section>
  <section class="bp-box"><h3>THE DESK'S CURRENCY READ · −2 TO +2 · COMMENTARY, UNTESTED</h3>${cc.map(([k, v], i) => `<div class="bp-bar" style="--i:${i}"><span>${esc(k)}</span><div class="bp-track"><i class="${v.bias >= 0 ? 'up' : 'dn'}" style="${v.bias >= 0 ? 'left:50%' : `left:${50 - Math.abs(v.bias) * 25}%`};width:${Math.abs(v.bias) * 25}%"></i></div><b class="bp-${v.bias > 0 ? 'up' : v.bias < 0 ? 'dn' : 'tx'}">${v.bias > 0 ? '+' : ''}${v.bias}</b></div><small class="bp-why">${esc(String(v.why ?? '').slice(0, 120))}</small>`).join('')}</section></div>
  <div class="bp-foot">Desk run ${dr.finishedAt ? `finished ${londonHM(Date.parse(dr.finishedAt))} London` : ''} · ${esc(dr.label ?? 'context, untested')} · not advice</div>`;
}
registerShowScene({
  id: 'deskview', after: 'ahead',
  async prepare(api) { return deskToday(await ok(api.jf('/api/desk-run'))); },
  build(inp, dr) { const text = deskViewText(dr); if (!text) return null; return { title: "The desk's view", view: 'globe', cam: { region: 'world' }, text, figure: null, panel: panel('deskview', "THE DESK'S VIEW", "This morning's desk run: the book, the currency views, the risks", deskViewHtml(dr)) }; },
});

// ───────────────────────── OPTIONS SKEW (/api/options-skew: the laptop's IBKR futures-options pull, 06:30 and 17:30) ─────────────────────────
/** The rows with a 25-delta risk reversal, the biggest lean first; null when the pull is older than 30 hours (never an old skew passed off as today's). */
export function skewData(j, maxAgeH = 30) {
  if (!j?.rows || !(fin(j.ageH) && j.ageH <= maxAgeH)) return null;
  const rows = j.rows.filter(r => fin(r.rr) && fin(r.atm)).map(r => ({ id: r.id, label: r.label, pair: r.pair ?? null, rr: r.rr, atm: r.atm, bf: r.bf, lean: r.lean ?? '' })).sort((a, b) => Math.abs(b.rr) - Math.abs(a.rr));
  return rows.length ? { rows, asOf: j.asOf, ageH: j.ageH } : null;
}
const SKN = { NQ: 'Nasdaq', ES: 'S&P', CL: 'crude', GOLD: 'gold', EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', AUD: 'the Aussie', CAD: 'the Loonie', CHF: 'the franc' };
export function skewText(d) {
  if (!d) return '';
  const eq = d.rows.filter(r => r.id === 'NQ' || r.id === 'ES'), fx = d.rows.filter(r => !['NQ', 'ES', 'CL', 'GOLD'].includes(r.id));
  const t = ['Options skew: where the hedging money leans.'];
  if (eq.length) t.push(`In stocks, traders are paying ${eq.every(r => r.rr < 0) ? 'up for downside protection' : 'for upside'}: ${list(eq.map(r => `${SKN[r.id] ?? r.label} ${Math.abs(r.rr).toFixed(1)} vol points`))}.`);
  const top = fx.slice(0, 2); if (top.length) t.push(`In currencies the biggest leans are ${list(top.map(r => `${r.lean.replace(/^paying for /, '')}`))}.`);
  return t.join(' ');
}
function skewHtml(d) {
  const mx = Math.max(1, ...d.rows.map(r => Math.abs(r.rr)));
  return `<div class="bp-grid bp-g2"><section class="bp-box"><h3>25-DELTA RISK REVERSAL · VOL POINTS · 1 MONTH</h3>${d.rows.map((r, i) => `<div class="bp-bar" style="--i:${i}"><span style="width:auto">${esc(r.id)}</span><div class="bp-track"><i class="${r.rr >= 0 ? 'up' : 'dn'}" style="${r.rr >= 0 ? 'left:50%' : `left:${(50 - Math.abs(r.rr) / mx * 50).toFixed(1)}%`};width:${(Math.abs(r.rr) / mx * 50).toFixed(1)}%"></i></div><b class="bp-${r.rr >= 0 ? 'up' : 'dn'}">${r.rr > 0 ? '+' : ''}${r.rr.toFixed(2)}</b></div>`).join('')}</section>
  <section class="bp-box"><h3>WHAT THE OPTIONS SAY</h3>${d.rows.map((r, i) => `<div class="bp-slope" style="--i:${i}"><div><b>${esc(r.label)}</b><small>${esc(r.lean)}</small></div><strong>${r.atm.toFixed(1)}</strong><div></div><em>ATM vol</em></div>`).join('')}</section></div>
  <div class="bp-foot">CME futures options via IBKR (delayed) · pulled ${esc(String(d.asOf ?? '').slice(0, 16).replace('T', ' '))} UTC · risk reversal = 25-delta call vol minus put vol, for the pair's base currency · context, not a signal</div>`;
}
registerShowScene({
  id: 'skew', after: 'stress',
  async prepare(api) { return skewData(await ok(api.jf('/api/options-skew'))); },
  build(inp, d) { const text = skewText(d); if (!text) return null; const nq = d.rows.find(r => r.id === 'NQ'); return { title: 'Options skew', view: 'globe', cam: { region: 'world' }, text, figure: nq ? { value: `${nq.rr.toFixed(1)}`, label: 'Nasdaq risk reversal' } : null, panel: panel('skew', 'OPTIONS SKEW', 'Where the hedging money leans, from the futures options', skewHtml(d)) }; },
});

/** The panel CSS (the broadcast overlay adds it; R = the overlay's id). Sized for the wide 1920x1080 page; the phone layout scales it down. */
export const PANEL_CSS = R => `
#${R} .bc-panel{background:radial-gradient(ellipse at 50% 40%,color-mix(in srgb,var(--bg) 96%,transparent),var(--bg))}
#${R} .bc-pw{position:absolute;left:clamp(16px,4vw,90px);right:clamp(16px,4vw,90px);top:clamp(50px,8vh,92px);bottom:calc(var(--l3h,110px) + 64px);display:flex;flex-direction:column;gap:14px}
#${R} .bc-pk{font:600 15px/1 var(--mono,monospace);letter-spacing:.34em;color:var(--bca)}#${R} .bc-pt{font:600 clamp(20px,2.2vw,34px)/1.15 Georgia,"Times New Roman",serif;color:var(--tx);margin-top:-4px}
#${R} .bc-pb{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px}
#${R} .bp-grid{display:grid;gap:18px;flex:1;min-height:0}#${R} .bp-g3{grid-template-columns:1fr 1.2fr 1fr}#${R} .bp-g2{grid-template-columns:1fr 1fr}
#${R} .bp-box{border:1px solid color-mix(in srgb,var(--bca) 35%,transparent);border-radius:14px;padding:16px 20px;background:color-mix(in srgb,var(--bg1,var(--bg)) 70%,transparent);overflow:hidden;min-height:0}
#${R} .bp-box h3{margin:0 0 12px;font:600 14px/1 var(--mono,monospace);letter-spacing:.24em;color:var(--tx2)}
#${R} .bp-up{color:var(--up)}#${R} .bp-dn{color:var(--dn)}#${R} .bp-tx{color:var(--tx)}
#${R} .bp-big{font-weight:200;font-size:clamp(40px,4.6vw,84px);letter-spacing:.04em;margin:8px 0 18px}
#${R} .bp-meter{position:relative;height:12px;border-radius:6px;background:linear-gradient(90deg,var(--dn),color-mix(in srgb,var(--tx2) 40%,transparent),var(--up));margin:0 0 30px;display:flex;justify-content:space-between}
#${R} .bp-meter i{position:absolute;top:-7px;width:4px;height:26px;margin-left:-2px;background:var(--tx);box-shadow:0 0 12px var(--tx)}#${R} .bp-meter span{position:relative;top:20px;font:500 12px var(--mono,monospace);letter-spacing:.18em;color:var(--tx2)}
#${R} .bp-row,#${R} .bp-bar,#${R} .bp-flag,#${R} .bp-call,#${R} .bp-slope,#${R} .bp-news,#${R} .bp-mc{opacity:0;animation:bp-in .6s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(.35s + var(--i,0) * .12s)}
@keyframes bp-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#${R} .bp-row{display:flex;justify-content:space-between;font:500 17px/2 var(--mono,monospace);color:var(--tx2);letter-spacing:.08em}
#${R} .bp-flag{display:flex;gap:14px;align-items:center;padding:7px 0;color:var(--tx2)}#${R} .bp-flag i{width:16px;height:16px;border-radius:50%;border:2px solid color-mix(in srgb,var(--tx2) 50%,transparent);flex:none}
#${R} .bp-flag.on i{background:var(--dn);border-color:var(--dn);box-shadow:0 0 14px var(--dn)}#${R} .bp-flag b{display:block;font-size:19px;color:var(--tx);font-weight:500}#${R} .bp-flag small{font-size:15px}
#${R} .bp-bar{display:grid;grid-template-columns:54px 1fr 70px;gap:12px;align-items:center;font:600 18px/2.1 var(--mono,monospace);color:var(--tx)}
#${R} .bp-track{position:relative;height:14px;background:color-mix(in srgb,var(--tx2) 12%,transparent);border-radius:7px}#${R} .bp-track i{position:absolute;top:0;bottom:0;border-radius:7px}#${R} .bp-track i.up{background:var(--up)}#${R} .bp-track i.dn{background:var(--dn)}
#${R} .bp-bar b{text-align:right;font-weight:500}
#${R} .bp-foot{font:500 14px/1.4 var(--mono,monospace);letter-spacing:.06em;color:var(--tx2);margin-top:auto;padding-top:8px}
#${R} .bp-wire{display:grid;grid-template-columns:1fr 1fr;gap:16px;flex:1;min-height:0}
#${R} .bp-news{border:1px solid color-mix(in srgb,var(--bca) 30%,transparent);border-left:4px solid var(--bca);border-radius:12px;padding:16px 20px;background:color-mix(in srgb,var(--bg1,var(--bg)) 72%,transparent);overflow:hidden}
#${R} .bp-nt{display:flex;gap:14px;font:500 14px var(--mono,monospace);letter-spacing:.12em;color:var(--tx2)}#${R} .bp-nt b{color:var(--bca)}#${R} .bp-nt em{font-style:normal;margin-left:auto}
#${R} .bp-news h4{margin:10px 0 8px;font:600 clamp(18px,1.6vw,26px)/1.25 Georgia,serif;color:var(--tx)}#${R} .bp-news p{margin:0 0 10px;font-size:clamp(15px,1.15vw,19px);line-height:1.4;color:var(--tx2)}
#${R} .bp-chips{display:flex;gap:8px;flex-wrap:wrap}#${R} .bp-chips span{font:600 13px var(--mono,monospace);letter-spacing:.1em;padding:4px 9px;border-radius:6px;border:1px solid currentColor}
#${R} .bp-cv{position:relative;inset:auto;width:100%;height:auto;max-height:100%;display:block;cursor:default}
#${R} .bp-key{display:flex;gap:22px;font:500 14px var(--mono,monospace);letter-spacing:.12em}#${R} .bp-key .k0{color:var(--bca)}#${R} .bp-key .k1{color:var(--gold)}#${R} .bp-key .k2{color:var(--tx2)}
#${R} .bp-slope{display:grid;grid-template-columns:1.3fr .8fr 1.4fr .7fr;gap:14px;align-items:center;padding:14px 0;border-bottom:1px solid color-mix(in srgb,var(--tx2) 15%,transparent)}
#${R} .bp-slope b{display:block;font-size:20px;color:var(--tx);font-weight:500}#${R} .bp-slope small{color:var(--tx2);font-size:14px}#${R} .bp-slope strong{font-weight:300;font-size:32px;color:var(--tx)}#${R} .bp-slope em{font:500 14px var(--mono,monospace);color:var(--tx2);font-style:normal}
#${R} .bp-pct{position:relative;height:8px;border-radius:4px;background:linear-gradient(90deg,color-mix(in srgb,var(--tx2) 25%,transparent),color-mix(in srgb,var(--bca) 60%,transparent))}#${R} .bp-pct i{position:absolute;top:-6px;width:4px;height:20px;margin-left:-2px;background:var(--tx)}
#${R} .bp-call{display:grid;grid-template-columns:84px 170px 120px 1fr;gap:12px;align-items:center;padding:7px 0;border-bottom:1px solid color-mix(in srgb,var(--tx2) 12%,transparent)}
#${R} .bp-call .g{font:500 12px var(--mono,monospace);letter-spacing:.16em;color:var(--tx2)}#${R} .bp-call b{font-size:20px;font-weight:500;color:var(--tx)}#${R} .bp-call small{color:var(--tx2);font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#${R} .pips{display:flex;gap:4px}#${R} .pips i{width:14px;height:14px;border-radius:3px;background:color-mix(in srgb,var(--tx2) 18%,transparent)}#${R} .pips i.on.up{background:var(--up)}#${R} .pips i.on.dn{background:var(--dn)}
#${R} .bp-mini{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:1fr;gap:14px;flex:1;min-height:0}
#${R} .bp-mc{display:flex;flex-direction:column;gap:6px;padding:12px 14px}#${R} .bp-mh{display:flex;justify-content:space-between;align-items:baseline}#${R} .bp-mh b{font-size:20px;font-weight:500;color:var(--tx)}#${R} .bp-mh span{font:600 13px var(--mono,monospace);letter-spacing:.12em}
#${R} .bp-mc .bp-cv{flex:1;min-height:0;object-fit:contain}#${R} .bp-mv{display:flex;justify-content:space-between;align-items:baseline;font:500 15px var(--mono,monospace);color:var(--tx2)}#${R} .bp-mv strong{font-size:16px;letter-spacing:.1em}
#${R} .bp-tag{font:600 13px var(--mono,monospace);letter-spacing:.08em;padding:3px 7px;border-radius:5px;border:1px solid currentColor;margin-left:6px}
#${R} .bp-deskh{font:600 clamp(22px,2vw,34px)/1.3 Georgia,serif;color:var(--tx);margin:6px 0 18px}#${R} .bp-risk{font-size:16px;line-height:1.45;color:var(--tx2);margin:0 0 10px;opacity:0;animation:bp-in .6s ease both;animation-delay:calc(1s + var(--i,0) * .3s)}
#${R} .bp-why{display:block;font-size:13px;color:var(--tx2);margin:-4px 0 6px 66px;line-height:1.3}
#${R} .bp-ch{font:500 12px var(--mono,monospace);letter-spacing:.08em;color:var(--tx2)}
#${R}.jv-compact .bp-g3,#${R}.jv-compact .bp-g2,#${R}.jv-compact .bp-wire{grid-template-columns:1fr}#${R}.jv-compact .bp-mini{grid-template-columns:1fr 1fr}
`;
