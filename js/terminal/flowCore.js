// js/terminal/flowCore.js: the pure half of the terminal's FLOW features (plans/TERMINAL_FLOW_REVIEW.md, items F7 to F10, the slim "What drives this", dense mode).
// No DOM, no fetch. js/terminal/flowView.js is the DOM half, js/terminal/analyticsSplit.js the Analytics tab's pills. Tested by flowCore.test.mjs.
//
//   F7  the Overview "at a glance" block: what the market is doing now in one screen (regime, stress lights, strength, the most unusual reading, the next release, the ruling)
//   F8  one home for currency strength: the other places link to it and say which measure they show (desk read or price)
//   F9  the Analytics tab split into "Market behaviour" and "The desk's record"
//   F10 the Insight boards promoted to where they belong, as links (no board is drawn twice)
//   the slim "What drives this" on the Pair page, and the comfortable / dense setting
// Context only: nothing here is a trade signal and no number is invented; a missing feed shows as "not available".

import { riskLead } from '../core/riskLead.js';                     // the one risk lead: the core risk state, its components beneath it (2026-12-22)
import { endsOf, fmt as fmtStrength, firstAvailable, HEADLINE, UNIT, windowOf } from './ccyStrengthRead.js';   // the one strength read: the core dataset

export const SURFACES = {
  glance: 'panel.ov.glance',
  promos: 'panel.flow.promos',
  slim: 'panel.pair.driveshort',
  density: 'widget.density',
  anaPills: 'panel.ana.pills',
};

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v);
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD'];

// ── F7 at a glance ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** "2h 15m", "35m", "now" for a time in the future (ms); a time up to 30 minutes in the past reads "now". */
export function countdown(ms, now = Date.now()) {
  if (!fin(ms) || !fin(now)) return null;
  const d = ms - now;
  if (d <= 0) return 'now';
  const m = Math.round(d / 60000);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 48) return r ? `${h}h ${r}m` : `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** THE DESK'S WORD (commentary, an LLM ruling): tone word, conviction, and one line, from the Global Manager's ruling (run.debate.global.view or
 *  run.head.book.global). Since 2026-12-22 it is NOT the Regime tile's word: the tile reads the core risk state (riskOf below) and carries this as the desk's word. */
export function regimeOf(run) {
  const v = run?.debate?.global?.view ?? run?.head?.book?.global ?? null;
  if (!v) return null;
  const tone = String(v.tone ?? '').replace('_', '-').toLowerCase();
  const word = /off/.test(tone) ? 'Risk-off' : /on/.test(tone) ? 'Risk-on' : tone ? cap(tone) : '';
  return { word, cls: /off/.test(tone) ? 'dn' : /on/.test(tone) ? 'up' : 'fl', conviction: v.conviction ? String(v.conviction) : null, summary: v.summary ? String(v.summary) : null };
}

/** The world-stress strip's counts: { overall, ok, watch, stress, worst:[{label, level, detail}] }. */
export function stressOf(ws) {
  if (!ws?.ok || !Array.isArray(ws.tiles) || !ws.tiles.length) return null;
  const c = { ok: 0, watch: 0, stress: 0 };
  for (const t of ws.tiles) if (c[t.level] != null) c[t.level]++;
  const rank = { stress: 2, watch: 1, ok: 0 };
  const worst = ws.tiles.filter(t => rank[t.level] > 0).sort((a, b) => rank[b.level] - rank[a.level]).slice(0, 3).map(t => ({ label: String(t.label ?? ''), level: t.level, detail: t.detail ? String(t.detail) : '' }));
  return { overall: String(ws.overall ?? ''), ok: c.ok, watch: c.watch, stress: c.stress, n: ws.tiles.length, worst };
}

const andList = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/**
 * The two ends of the desk's ranking, with ties said as ties (review 2026-11-27: "USD strongest, NZD weakest" while EUR, GBP, JPY, AUD, NZD and
 * CAD all sat at -1 in the ruling). biases: { CCY: { bias } } (optional); without them the ranking's ends are used as they are.
 * { top, bottom, topTied: [ccy], bottomTied: [ccy] } where top / bottom are the words to show ("USD", "EUR, GBP and JPY").
 */
export function deskEnds(ranking, biases = null) {
  if (!Array.isArray(ranking) || ranking.length < 2) return null;
  const b = c => Number(biases?.[c]?.bias), have = biases && ranking.every(c => fin(b(c)));
  if (!have) return { top: ranking[0], bottom: ranking.at(-1), topTied: [ranking[0]], bottomTied: [ranking.at(-1)] };
  const hi = Math.max(...ranking.map(b)), lo = Math.min(...ranking.map(b));
  const topTied = ranking.filter(c => b(c) === hi), bottomTied = hi === lo ? [] : ranking.filter(c => b(c) === lo);
  return { top: andList(topTied), bottom: andList(bottomTied), topTied, bottomTied };
}
/** The words for the ends: "USD strongest, NZD weakest" or "USD strongest; EUR, GBP and JPY tie as weakest". */
export function endsText(e) {
  if (!e) return '';
  if (!e.bottomTied.length) return `${e.top} level: no currency ranked above another`;
  const t = e.topTied.length > 1 ? `${e.top} tie as strongest` : `${e.top} strongest`, w = e.bottomTied.length > 1 ? `${e.bottom} tie as weakest` : `${e.bottom} weakest`;
  return e.topTied.length > 1 || e.bottomTied.length > 1 ? `${t}; ${w}` : `${t}, ${w}`;
}
/** The desk's own ranking (strongest first) and the price read's ends on the headline window (today; else 1D, 4H, 1W, 1H), by the board's own noise-floor
 *  rule: { desk:{top,bottom,...}, price:{ window, pill, words, top|null, bottom|null, text, floor, flat } }. strength = js/terminal/ccyStrengthRead.js fromCore(...). */
export const STRENGTH_ORDER = [HEADLINE, '1D', '4H', '1W', '1H'];
export function strengthOf(ranking, strength, biases = null) {
  const out = { desk: null, price: null };
  out.desk = deskEnds(ranking, biases);
  const hz = strength?.ok ? firstAvailable(strength, STRENGTH_ORDER) : null;
  if (hz) {
    const h0 = strength.horizons[hz], rows = (h0.scores ?? []).filter(s => CCYS.includes(s.ccy) && fin(s.score)).sort((a, b) => b.score - a.score);
    if (rows.length >= 2) {
      // a payload without the core's lead block (an older shape) names its two ends as they stand; the core's answer always carries it
      const h = { ...h0, scores: rows, lead: h0.lead ?? { leader: rows[0].ccy, laggard: rows.at(-1).ccy } }, e = endsOf(h);
      out.price = { window: hz, pill: windowOf(hz)?.pill ?? hz, words: windowOf(hz)?.words ?? hz, top: e.leader ? { ccy: e.leader.ccy, score: e.leader.score } : null, bottom: e.laggard ? { ccy: e.laggard.ccy, score: e.laggard.score } : null,
        text: e.text, floor: h0.noise?.floor ?? null, flat: !!h0.flat, from: h0.from ?? null };
    }
  }
  return out;
}
/** The Regime tile's lead: the core risk state with its components (js/core/riskLead.js), and the desk's word beside it as commentary. */
export function riskOf({ risk = null, flags = null, ws = null, tape = null, run = null } = {}) {
  // a run whose public tone is already the core's (js/deskPublic.js, 2026-12-23) has no second word to show; only an older run still carries the desk's own
  const d = run && run.head?.book?.global?.toneFrom !== 'core risk state' ? regimeOf(run) : null;
  return riskLead({ risk, flags, ws, tape, deskWord: d?.word ? { word: d.word, conviction: d.conviction } : null });
}

/** The next high-impact release from the page's events (each { ms|time, event, country, impact }): { event, country, ms, in } or null. */
export function nextRelease(events, now = Date.now()) {
  const list = (Array.isArray(events) ? events : []).map(e => ({ e, ms: Number(e.ms ?? Date.parse(e.time)) })).filter(x => fin(x.ms) && x.ms > now - 30 * 60_000 && /high/i.test(String(x.e.impact ?? ''))).sort((a, b) => a.ms - b.ms);
  const x = list[0]; if (!x) return null;
  return { event: String(x.e.event ?? ''), country: String(x.e.country ?? ''), ms: x.ms, in: countdown(x.ms, now) };
}

/** The most unusual reading in the Insight ranking (rankBundle rows, most extreme first): { label, group, text, count, usual, lo, hi } or null (usual = this board's own past days). */
export function unusualOf(rank, expected = null) {
  const r = rank?.rows?.[0]; if (!r) return null;
  return { key: r.key, label: String(r.label ?? r.key), group: r.group ?? null, text: String(r.driver?.text ?? ''), count: expected?.hot ?? null, usual: expected?.usual ?? null, lo: expected?.lo ?? null, hi: expected?.hi ?? null };
}

/** A short "how fresh" phrase from the run's date and the data-quality chip's text ("DATA 129/134"). */
export function freshness(run, dqText = '', now = Date.now()) {
  const parts = [];
  if (run?.date) parts.push(`desk run ${run.date}`);
  // the chip's words are the Data status page's counts once they are in ("data · 2 to fix · 5 waiting on a publisher"): passed on as they are; the older "DATA 129/134" reads "feeds 129/134"
  const t = String(dqText ?? '').trim(); if (t) parts.push(/^data\s*\u00b7/i.test(t) ? t.replace(/^data\s*\u00b7\s*/i, 'data: ') : t.replace(/^data\s*/i, 'feeds '));
  if (run?.finishedAt) { const m = Math.round((now - Date.parse(run.finishedAt)) / 60000); if (fin(m) && m >= 0) parts.push(m < 90 ? `book ${m}m old` : `book ${Math.round(m / 60)}h old`); }
  return parts.join(' · ') || null;
}

/** The whole model from what the page holds. Every part is null when its feed is missing (the view then says "not available"). */
export function buildGlance({ run = null, ws = null, ranking = null, biases = null, strength = null, rank = null, expected = null, events = null, dqText = '', now = Date.now(), risk = null, flags = null, tape = null } = {}) {
  const ok = !!(run?.ok && run.head?.ok !== false);
  return {
    regime: ok ? regimeOf(run) : null,                                  // the desk's word (commentary)
    risk: riskOf({ risk, flags, ws, tape, run: ok ? run : null }),      // the lead: the core risk state and its components
    ruling: ok ? (run?.head?.book?.headline ? String(run.head.book.headline) : null) : null,
    stress: stressOf(ws),
    strength: strengthOf(ok ? ranking : null, strength, biases),
    unusual: unusualOf(rank, expected),
    next: nextRelease(events, now),
    fresh: freshness(ok ? run : null, dqText, now),
  };
}

const tile = (label, body, { go = '', cls = '', title = '' } = {}) =>
  `<${go ? 'button type="button"' : 'div'} class="fl-tile ${cls}"${go ? ` data-go="${esc(go)}"` : ''}${title ? ` title="${esc(title)}"` : ''}><span class="fl-lbl">${esc(label)}</span>${body}</${go ? 'button' : 'div'}>`;
const na = '<span class="fl-na">not available</span>';

/** The glance block's HTML (every string escaped). Tiles with a data-go open the board that holds the detail. */
export function glanceHtml(m) {
  const t = [];
  // REGIME: the core risk state leads (word, R, the issue and closes behind it); its components sit beneath it, each named for what it is and dated;
  // the desk's own word is carried as commentary. One risk word on the page: the header chip prints the same one (js/terminal/liveLayer.js tapeChip).
  const L = m.risk;
  if (L?.ok) {
    const comp = c => `<span class="fl-sub fl-comp" data-risk-comp="${esc(c.id)}">${esc(c.name)}: <b class="${c.level === 'stress' ? 'dn' : c.level === 'watch' ? 'gold' : c.id === 'equity' ? (c.word === 'up' ? 'up' : c.word === 'down' ? 'dn' : '') : ''}">${esc(c.word)}</b>${c.detail ? ` <span class="fl-dim">${esc(c.id === 'equity' ? c.detail.split(',')[0] : c.detail.split(';')[0])}</span>` : ''}</span>`;
    t.push(tile('Regime', `<b class="fl-big ${L.cls}" data-risk-word="${esc(L.key)}">${esc(L.word)}</b><span class="fl-sub">core risk state · <b>${esc(L.scoreText)}</b> · ${esc(L.inputs)}</span>${L.note ? `<span class="fl-sub fl-warn" data-risk-note>${esc(L.note)}</span>` : ''}${L.stale ? `<span class="fl-sub fl-warn">stale: ${esc(L.staleWhy ?? '')}</span>` : ''}${L.components.map(comp).join('')}${L.desk ? `<span class="fl-sub fl-comp" data-risk-desk>the desk's word (commentary): <b>${esc(L.desk.word)}</b>${L.desk.conviction ? `, ${esc(L.desk.conviction)} conviction` : ''}</span>` : ''}`,
      { go: 'ov.regime', cls: 'fl-wide', title: `The site's one risk word: the core risk state (${L.scale}). Beneath it, its components, each by its own rule and date: the daily stress flags, the world stress tiles, the equity leg of the live price tape. The desk's regime word is commentary.` }));
  } else t.push(tile('Regime', `${na}<span class="fl-sub">${esc(L?.missing ?? 'the core risk state is not available')}</span>${m.regime ? `<span class="fl-sub fl-comp" data-risk-desk>the desk's word (commentary): <b>${esc(m.regime.word)}</b></span>` : ''}`, { go: 'ov.regime', title: 'The core risk state is not available; no other risk word is shown in its place' }));
  const s = m.strength;
  if (s?.price || s?.desk) {
    const end = (x, word) => (x ? `<b class="${word === 'strongest' ? 'up' : 'dn'}">${esc(x.ccy)}</b> ${esc(fmtStrength(x.score))}` : `no clear ${word === 'strongest' ? 'leader' : 'laggard'}`);
    const price = s.price ? `<span class="fl-sub">price (${esc(s.price.pill)}): ${s.price.flat ? 'no currency has moved' : `${end(s.price.top, 'strongest')} · ${end(s.price.bottom, 'weakest')}`}</span>` : '';
    const desk = s.desk ? `<span class="fl-sub">desk read: ${s.desk.bottomTied?.length === 0 ? esc(endsText(s.desk)) : `<b class="up">${esc(s.desk.top)}</b> ${s.desk.topTied?.length > 1 ? 'tie as strongest' : 'strongest'} · <b class="dn">${esc(s.desk.bottom)}</b> ${s.desk.bottomTied?.length > 1 ? 'tie as weakest' : 'weakest'}`}</span>` : '';
    t.push(tile('Currency strength', `${price}${desk}`, { go: 'ccy.strength', title: `Two different measures: what price did (the core dataset, ${s.price?.words ?? 'today'}, in ${UNIT.name}: ${UNIT.short}; a leader is named only past the noise floor) and what the desk rules. Open the currency strength board for all eight` }));
  } else t.push(tile('Currency strength', na));
  t.push(tile('Most unusual', m.unusual ? `<b class="fl-med">${esc(m.unusual.label)}</b><span class="fl-sub">${esc(m.unusual.text)}</span>${m.unusual.count != null && m.unusual.usual != null ? `<span class="fl-sub">${esc(m.unusual.count)} readings hot; ${esc(Math.round(m.unusual.usual))} is usual, ${esc(Math.round(m.unusual.lo))} to ${esc(Math.round(m.unusual.hi))} is ordinary</span>` : ''}` : na, { go: 'insight.unusual', title: 'Ranked against its own history, not by size' }));
  t.push(tile('Next release', m.next ? `<b class="fl-med">${esc(m.next.country)} ${esc(m.next.event)}</b><span class="fl-sub">in ${esc(m.next.in)}</span>` : '<span class="fl-sub">no high-impact release in sight</span>', { go: 'tab.cal', title: 'The calendar, with what each release did before' }));
  return `<div class="fl-glance" data-surface="panel.ov.glance" role="region" aria-label="The market at a glance"><div class="fl-head"><span class="fl-title">At a glance</span>${m.fresh ? `<span class="fl-age">${esc(m.fresh)}</span>` : ''}</div>`
    // the book's one-liner is not repeated here: "Today's book" prints it just below (review 2026-11-27: the same line twice in a row)
    + `<div class="fl-tiles">${t.join('')}</div><p class="fl-note">Context for the day, not a trade signal. Each tile opens the board behind it.</p></div>`;
}

// ── F9 Analytics split ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The Analytics tab's blocks in two groups. Every panel.ana.* surface is in exactly one (flowCore.test.mjs checks the registry). */
export const ANA_GROUPS = [
  { id: 'market', alias: 'market', label: 'Market behaviour', blurb: 'how the market behaves: the book as it is held, strength over time, vol forecast against what happened, release reactions, factor risk and scenarios',
    blocks: ['panel.ana.web', 'panel.ana.strength', 'panel.ana.volfc', 'panel.ana.fans', 'panel.ana.risk', 'panel.ana.scenmap'] },
  { id: 'desk', alias: 'desk', label: "The desk's record", blurb: "how the desk itself did: its track record, which layer earned it, each scored day and each analyst's scorecard",
    blocks: ['panel.ana.track', 'panel.ana.fall', 'panel.ana.days', 'panel.ana.analysts'] },
];
export const ANA_BLOCKS = ANA_GROUPS.flatMap(g => g.blocks);
export const anaGroupOf = id => ANA_GROUPS.find(g => g.blocks.includes(id))?.id ?? null;
/** "#ana/desk" -> 'desk'; anything else -> null. */
export const anaFromHash = h => { const m = /^#?ana\/([a-z]+)$/i.exec(String(h ?? '').trim()); return m && ANA_GROUPS.some(g => g.alias === m[1].toLowerCase()) ? m[1].toLowerCase() : null; };
/** Which group opens: the hash, else the remembered one, else the first with a visible block. isOn(surface) -> bool. */
export function pickAnaGroup({ hash = '', saved = '', isOn = () => true } = {}) {
  const vis = ANA_GROUPS.filter(g => g.blocks.some(b => isOn(b))).map(g => g.id);
  const h = anaFromHash(hash);
  return vis.includes(h) ? h : vis.includes(saved) ? saved : (vis[0] ?? null);
}
export function anaPillsHtml(active, isOn = () => true) {
  const vis = ANA_GROUPS.filter(g => g.blocks.some(b => isOn(b)));
  if (vis.length < 2) return '';
  return `<div class="filters msub-pills fl-anapills" role="tablist" aria-label="Analytics sections" data-surface="panel.ana.pills">${vis.map(g => `<button type="button" role="tab" data-ana="${g.id}" aria-selected="${g.id === active}" aria-pressed="${g.id === active}" title="${esc(cap(g.blurb))}">${esc(g.label)}</button>`).join('')}</div>`;
}

// ── F10 promoted Insight boards (links, never a second drawing) ─────────────────────────────────────────────────────────────────────────

/** Where an Insight board is linked from. `where` names the host; `target` is the registry surface of the board that is opened. */
export const PROMOS = [
  { id: 'gold', host: 'assets', label: 'Gold board', text: 'Gold against the real yield, the dollar, its own vol, positioning and the ETF holdings', target: 'panel.insight.gold' },
  { id: 'reach', host: 'pair', label: 'Level engine', text: 'The chance price touches a level today or this week, which of two levels comes first, and how far it may go the other way, each with its evidence', target: 'panel.insight.reach' },
  { id: 'flags', host: 'stress', label: 'Risk flags with their evidence', text: 'Each stress light beside what the tests found for it', target: 'panel.insight.flags' },
  // (2026-11-29) no promo on the Overview strength line any more: the line itself is the link to the one board (Currencies tab), so a second button would repeat it
  { id: 'unusual', host: 'overview', label: 'What is unusual right now', text: 'Every series ranked by how extreme it is against its own history', target: 'panel.insight.unusual' },
  { id: 'economies', host: 'macro', label: 'World economies', text: 'Growth, prices, jobs and spending for the eight economies', target: 'panel.insight.economies' },
];
export const promosFor = host => PROMOS.filter(p => p.host === host);
export function promoHtml(p) {
  return `<button type="button" class="fl-promo" data-surface="panel.flow.promos" data-promo="${esc(p.target)}" title="${esc(p.text)}"><span class="fl-pl">${esc(p.label)}</span><span class="fl-pt">${esc(p.text)}</span><span class="fl-pa" aria-hidden="true">open ›</span></button>`;
}

// ── the slim "What drives this" ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** From cardDrivers(): the net chip, and the two strongest tailwinds and two strongest headwinds across every analyst (each point once, with who made it). A read-out of
 *  several countries' figures (p.list, humanDrivers.js directional) gives no reason, so it is not offered as one of the strongest. */
export function slimDrivers(x, { analystLabel = id => id, take = 2 } = {}) {
  if (!x?.analysts) return null;
  const pts = x.analysts.flatMap(a => a.points.map(p => ({ ...p, by: analystLabel(a.id) })));
  const up = pts.filter(p => p.push > 0 && !p.list).sort((a, b) => b.push - a.push).slice(0, take);
  const dn = pts.filter(p => p.push < 0 && !p.list).sort((a, b) => a.push - b.push).slice(0, take);
  return { net: x.net ?? 0, tailwinds: up, headwinds: dn, analysts: x.analysts.length, points: pts.length };
}

/** First sentence, ended on a word boundary under `max` characters (never mid-number). */
export function firstLine(text, max = 190, whole = false) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (whole && t.length <= max) return t;   // the reason often sits in the second half ("the Fed hiked, but its speakers are more dovish"), so a cut point can read as its opposite
  const m = /^(.{6,}?[.!?])(\s|$)/.exec(t);
  let s = m ? m[1] : t;
  if (s.length <= max) return s;
  s = s.slice(0, max);
  const k = Math.max(s.lastIndexOf(' '), s.lastIndexOf(','), s.lastIndexOf(';'));
  return `${s.slice(0, k > 60 ? k : max).replace(/[,;:\s]+$/, '')}…`;
}

export function slimHtml(m, { market = '', summary = '', note = '', stanceFn = null } = {}) {
  if (!m) return '';
  const st = stanceFn ? stanceFn(m.net) : { word: m.net > 0 ? 'Tailwind' : m.net < 0 ? 'Headwind' : 'Neutral', cls: m.net > 0 ? 'up' : m.net < 0 ? 'dn' : 'flat' };
  const li = (p, cls, word) => `<li class="fl-sp ${cls}"><span class="fl-sw">${word}</span><span class="fl-st">${esc(firstLine(p.claim, 520, true))}<i class="fl-by"> · ${esc(p.by)}</i></span></li>`;
  return `<div class="fl-slim-body" data-surface="panel.pair.driveshort"><p class="fl-sl"><span class="hd-chip ${esc(st.cls)}">${esc(st.word)}</span> ${esc(summary || `${m.points} points from ${m.analysts} analysts on ${market}.`)}</p>`
    + `<div class="fl-cols"><div><span class="fl-colh up">Strongest tailwinds</span><ul>${m.tailwinds.map(p => li(p, 'up', 'Tailwind')).join('') || '<li class="fl-none">None this morning.</li>'}</ul></div>`
    + `<div><span class="fl-colh dn">Strongest headwinds</span><ul>${m.headwinds.map(p => li(p, 'dn', 'Headwind')).join('') || '<li class="fl-none">None this morning.</li>'}</ul></div></div>`
    + `<p class="fl-note">${note ? `${esc(note)} ` : ''}It is not a tested signal: these are marks the desk's AI analysts gave, and they do not set the call.</p></div>`;
}

// ── dense mode ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const DENSITY_KEY = 'deskDensity:v1';
export const DENSITIES = ['comfortable', 'dense'];
export const normaliseDensity = v => (DENSITIES.includes(String(v ?? '').toLowerCase()) ? String(v).toLowerCase() : 'comfortable');
export const nextDensity = v => (normaliseDensity(v) === 'dense' ? 'comfortable' : 'dense');
/** DENSE / DENSE ON / DENSE OFF / DENSE TOGGLE / COMFORTABLE -> the density to set, or null for an unknown word. */
export function densityFromWord(word, current = 'comfortable') {
  const w = String(word ?? '').trim().toLowerCase();
  if (!w || w === 'toggle') return nextDensity(current);
  if (w === 'on' || w === 'dense' || w === 'compact') return 'dense';
  if (w === 'off' || w === 'comfortable' || w === 'normal' || w === 'roomy') return 'comfortable';
  return null;
}
