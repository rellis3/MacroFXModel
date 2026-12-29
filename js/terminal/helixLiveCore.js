// js/terminal/helixLiveCore.js: the pure half of HELIX LIVE, the Desk Terminal's rolling news-channel view (owner, 2026-12-22: "like a Bloomberg
// YouTube news channel ... commentating on news as it arrives and the changes of the day to events", "flipping between charts as big moves happen").
//
// It READS two things the terminal already polls and turns what CHANGED between two polls into broadcast items:
//   /api/market-live   every market against the open in u (the day's p50 distance), forecast lines touched, the live risk tape, currency strength,
//                      release reactions (js/marketLive.js)
//   /api/desk-news     the wire with its tiers (js/newsImpact.js)
// Each item is { kind, pri, at, focus (the market the screen cuts to), kicker, headline, sub, say (the line the voice reads) }.
// Words are TEMPLATES OVER NUMBERS, as in broadcastCore.js: no model call, so the channel costs nothing to run. A headline is read as written.
// DESCRIPTION ONLY (the rules every Helix output keeps, plans/HELIX_PROGRAMME_MAP.md): where a market is and what just happened; never which way
// next, never a level to act on, never advice. helixLiveCore.test.mjs holds every template line to that.
// Pure: no DOM, no fetch, no clock (pass `now`).
import { spokenName, plainCurrency, marketName, capStarts } from './jarvisNames.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const LEVELS = [1, 1.5, 2, 3];
export const PRI = { release: 100, news1: 90, cross2: 80, tape: 70, follow: 65, line: 60, cross1: 55, news2: 50, ccy: 40, back: 30, idle: 0 };
/** What each forecast line means, from its own definition: the share of days the morning forecast gives of the move reaching it. */
const LINE_ODDS = { p50: 'one day in two', p75: 'one day in four', p90: 'one day in ten' };
const SIDE = { up: 'above', down: 'below' };

const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
/** A signed number for the voice: "plus 1.2", "minus 0.4". */
const spk = (v, d = 1) => (fin(v) ? `${v < 0 ? 'minus' : 'plus'} ${Math.abs(v).toFixed(d)}` : 'not available');
const units = v => (Math.abs(v) === 1 ? 'unit' : 'units');
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const levelOf = u => { let l = 0; if (fin(u)) for (const L of LEVELS) if (Math.abs(u) >= L) l = L; return l; };
const sideOf = u => (u > 0 ? 'up' : 'down');
const mk = snap => (snap?.markets && typeof snap.markets === 'object' ? snap.markets : {});
const relKey = r => `${r.ccy}|${r.event}|${r.ms}`;
const hhmm = (ms, tz = 'Europe/London') => { try { return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }); } catch { return ''; } };
export { hhmm as londonTime };

/** The stable id of a wire headline. */
export const newsId = h => `news|${h?.id ?? h?.link ?? h?.title ?? ''}|${h?.ms ?? ''}`;
export const newsTier = h => { const t = +(h?.read?.tier ?? h?.tier); return t >= 1 && t <= 3 ? t : 3; };
const newsKeys = h => [...new Set([...(h?.touches ?? []), ...Object.keys(h?.read?.impact ?? {})])];

/**
 * What changed between two /api/market-live payloads. seen: { key: ms } of what has already been said (returned updated, never mutated).
 * The FIRST poll (prev == null) says nothing: it marks the day so far as seen, so the channel opens on the present, not on a replay of the morning.
 */
export function detect(prev, next, seen = {}, now = 0) {
  const S = { ...seen }, ev = [], P = mk(prev), N = mk(next), first = !prev;
  const fire = (key, e) => { if (key in S) return; S[key] = now; if (!first) ev.push({ id: key, at: now, ...e }); };
  for (const [n, m] of Object.entries(N)) {
    const u = m?.nowU, p = P[n];
    if (fin(u)) {
      const side = sideOf(u), lvl = levelOf(u);
      // a move back inside half a unit clears that side, so a second excursion is news again
      for (const sd of ['up', 'down']) {
        const was = LEVELS.filter(L => `cross|${n}|${sd}|${L}` in S);
        if (was.length && Math.abs(u) < 0.5) {
          for (const L of was) delete S[`cross|${n}|${sd}|${L}`];
          if (!first) ev.push({ id: `back|${n}|${sd}|${now}`, at: now, kind: 'back', pri: PRI.back, inst: n, data: { side: sd, peak: Math.max(...was), nowU: u, chgPct: m.chgPct ?? null } });
        }
      }
      if (lvl) {
        const fresh = !(`cross|${n}|${side}|${lvl}` in S);
        for (const L of LEVELS) if (L <= lvl) S[`cross|${n}|${side}|${L}`] ??= now;   // the lower rungs are passed with it: one item, the highest rung
        if (fresh && !first) ev.push({ id: `cross|${n}|${side}|${lvl}|${now}`, at: now, kind: 'cross', pri: lvl >= 2 ? PRI.cross2 : PRI.cross1, inst: n, data: { side, level: lvl, nowU: u, chgPct: m.chgPct ?? null, was: fin(p?.nowU) ? p.nowU : null } });
      }
    }
    for (const t of m?.touched ?? []) fire(`line|${n}|${t}`, { kind: 'line', pri: PRI.line, inst: n, data: { line: t, nowU: fin(u) ? u : null, chgPct: m.chgPct ?? null } });
  }
  for (const r of next?.reactions ?? []) {
    const k = relKey(r);
    fire(`rel|${k}`, { kind: 'release', pri: PRI.release, ccy: r.ccy, data: { ...r } });
    if (fin(r.m15)) fire(`rel15|${k}`, { kind: 'follow', pri: PRI.follow, ccy: r.ccy, data: { ...r, mins: 15, move: r.m15 } });
    if (fin(r.m60)) fire(`rel60|${k}`, { kind: 'follow', pri: PRI.follow - 5, ccy: r.ccy, data: { ...r, mins: 60, move: r.m60 } });
  }
  const tp = prev?.tape?.label, tn = next?.tape?.label;
  if (tn && tp && tn !== tp) ev.push({ id: `tape|${tn}|${now}`, at: now, kind: 'tape', pri: PRI.tape, data: { from: tp, to: tn, legs: next.tape.legs ?? {}, score: next.tape.score ?? null } });
  // the strongest and the weakest currency: said when either changes, at most once in twenty minutes
  const rank = s => { const r = (s?.ccy ?? []).filter(x => fin(+x?.score)); return r.length >= 4 ? { ...ccyEnds(r), rows: r } : null; };
  const a = rank(prev), b = rank(next);
  if (a && b && (a.top !== b.top || a.bot !== b.bot) && now - (S.ccyAt ?? -Infinity) >= 20 * 60_000) {
    S.ccyAt = now;
    ev.push({ id: `ccy|${b.top}|${b.bot}|${now}`, at: now, kind: 'ccy', pri: PRI.ccy, data: { top: b.top, bot: b.bot, text: b.text, wasTop: a.top, wasBot: a.bot, rows: b.rows.map(x => ({ ccy: x.ccy, score: +x.score })) } });
  }
  return { events: ev, seen: S };
}

/** New tier 1 and tier 2 headlines since the last poll. The first poll marks the wire as seen; only a headline under `freshMin` old is still said. */
export function detectNews(items, seen = {}, now = 0, { first = false, freshMin = 10, maxTier = 2 } = {}) {
  const S = { ...seen }, ev = [];
  for (const h of [...(items ?? [])].sort((x, y) => (x?.ms ?? 0) - (y?.ms ?? 0))) {
    const id = newsId(h), tier = newsTier(h);
    if (!h?.title || id in S) continue;
    S[id] = now;
    if (tier > maxTier) continue;
    if (first && !(fin(h.ms) && now - h.ms <= freshMin * 60_000)) continue;
    ev.push({ id, at: fin(h.ms) ? h.ms : now, kind: 'news', pri: tier === 1 ? PRI.news1 : PRI.news2, data: { title: String(h.title), source: h.source ?? null, link: h.link ?? null, tier, keys: newsKeys(h), why: h.read?.why ?? null } });
  }
  return { events: ev, seen: S };
}

/** Highest priority first; the same priority, oldest first. */
export const rankEvents = evs => [...(evs ?? [])].sort((a, b) => (b.pri - a.pri) || (a.at - b.at));

/** The market the screen should cut to for a currency: its biggest mover on the board, the dollar pair first on a tie. */
/**
 * THE BOARD'S OWN WORDS for the two ends of the currency ranking (2026-12-29: the Currencies board said "AUD strongest, JPY weakest" while this page said
 * "USD strongest, JPY weakest on the day"). Both read the core's "today" window (since 00:00 London, on /api/market-live .ccy), but this page named
 * whoever sat first and last, and the board names an end only when it is past the window's noise floor (the core marks that on the row as `clear`).
 * Same rule and the same sentence as js/terminal/ccyStrengthRead.js endsOf. rows = strongest first.
 */
export function ccyEnds(rows) {
  const t = rows?.[0], b = rows?.at(-1), top = t && t.clear !== false ? t.ccy : null, bot = b && b.clear !== false ? b.ccy : null;
  return { top, bot, text: top && bot ? `${top} strongest, ${bot} weakest` : top ? `${top} strongest; no clear weakest` : bot ? `no clear leader; ${bot} weakest` : 'no clear leader or laggard' };
}
const ccySay = (top, bot) => (top && bot ? `Since midnight in London ${ccyWord(top)} is the strongest currency, and ${ccyWord(bot)} the weakest.`
  : top ? `Since midnight in London ${ccyWord(top)} is the strongest currency. None is clearly the weakest.`
  : bot ? `Since midnight in London no currency clearly leads. ${cap(ccyWord(bot))} is the weakest.`
  : 'Since midnight in London no currency is clearly the strongest or the weakest: the two ends of the board sit inside its noise.');
export function focusForCcy(ccy, snap) {
  const rows = Object.entries(mk(snap)).filter(([n, m]) => /^[A-Z]{6}$/.test(n) && n.includes(ccy) && fin(m?.nowU));
  rows.sort((x, y) => (Math.abs(y[1].nowU) - Math.abs(x[1].nowU)) || ((y[0].includes('USD') ? 1 : 0) - (x[0].includes('USD') ? 1 : 0)));
  return rows[0]?.[0] ?? null;
}
const KEY_MARKET = { GOLD: 'GOLD', OIL: 'WTI', EQUITIES: 'NQ', CRYPTO: 'BTCUSD' };
function focusForKeys(keys, snap) {
  const M = mk(snap);
  for (const k of keys ?? []) { const f = KEY_MARKET[k] && M[KEY_MARKET[k]] ? KEY_MARKET[k] : /^[A-Z]{3}$/.test(k) ? focusForCcy(k, snap) : null; if (f) return f; }
  return null;
}

const where = m => (fin(m?.nowU) ? `${sg(m.nowU)}u from the open${fin(m.chgPct) ? `, ${sg(m.chgPct)}%` : ''}` : fin(m?.chgPct) ? `${sg(m.chgPct)}% on the day` : '');
const sayWhere = m => (fin(m?.nowU) ? `${spk(m.nowU)} ${units(m.nowU)} from the open${fin(m.chgPct) ? `, ${spk(m.chgPct, 2)} percent on the day` : ''}` : fin(m?.chgPct) ? `${spk(m.chgPct, 2)} percent on the day` : '');
const ccyWord = c => `the ${plainCurrency(c)}`;
const num = v => (v == null || v === '' ? null : String(v));

/** One detected event as a broadcast item. snap: the current /api/market-live payload. */
export function lineFor(ev, snap) {
  const M = mk(snap), d = ev?.data ?? {}, m = M[ev?.inst] ?? null, name = ev?.inst ? marketName(ev.inst) : null, said = ev?.inst ? spokenName(ev.inst) : null;
  const base = { id: ev.id, kind: ev.kind, pri: ev.pri, at: ev.at, focus: ev.inst ?? null };
  if (ev.kind === 'cross') {
    const w = SIDE[d.side];
    return { ...base, kicker: d.level >= 2 ? 'BIG MOVE' : 'MARKET MOVE', headline: `${name} more than ${d.level}u ${w} the open`, sub: where(m ?? d),
      say: capStarts(`${cap(said)} is now more than ${d.level} ${units(d.level)} ${w} the open. It stands at ${sayWhere(m ?? d)}.`) };
  }
  if (ev.kind === 'back') {
    const w = SIDE[d.side];
    return { ...base, kicker: 'MOVE GIVEN BACK', headline: `${name} back near the open`, sub: `was more than ${d.peak}u ${w} it · now ${where(m ?? d)}`,
      say: capStarts(`${cap(said)} is back within half a unit of the open, after being more than ${d.peak} ${units(d.peak)} ${w} it earlier.`) };
  }
  if (ev.kind === 'line') {
    const [sd, q] = String(d.line).split(' '), odds = LINE_ODDS[q];
    return { ...base, kicker: 'FORECAST LINE', headline: `${name} touches its ${sd === 'up' ? 'upper' : 'lower'} ${q} line`, sub: `${odds ? `the morning forecast gave about ${odds} of reaching it · ` : ''}${where(m ?? d)}`,
      say: capStarts(`${cap(said)} has touched its ${sd === 'up' ? 'upper' : 'lower'} ${q.replace('p', 'p ')} forecast line.${odds ? ` The morning forecast gave about ${odds} of a move that far.` : ''}`) };
  }
  if (ev.kind === 'release') {
    const a = num(d.actual), e = num(d.estimate), focus = focusForCcy(ev.ccy, snap);
    const nums = a && e ? `${a} against a consensus of ${e}` : a ? `${a}, with no estimate on file` : 'the figure is not on file yet';
    return { ...base, focus, kicker: 'DATA', headline: `${ev.ccy} ${d.event}`, sub: `${nums}${fin(d.z) ? ` · surprise ${sg(d.z, 1)}σ` : ''}`,
      say: `${d.event}, for ${ccyWord(ev.ccy)}: ${nums}.${fin(d.z) ? ` That is a surprise of ${spk(d.z)} standard deviations against its own history.` : ''}` };
  }
  if (ev.kind === 'follow') {
    const focus = focusForCcy(ev.ccy, snap), flat = Math.abs(d.move) < 0.1;
    const mins = d.mins === 60 ? 'An hour' : 'Fifteen minutes';
    return { ...base, focus, kicker: 'AFTER THE DATA', headline: `${ev.ccy} ${d.mins} minutes after ${d.event}`, sub: `${ev.ccy} ${sg(d.move)}u across its pairs since the print`,
      say: flat ? `${mins} after ${d.event}, ${ccyWord(ev.ccy)} is little changed across its pairs.`
        : `${mins} after ${d.event}, ${ccyWord(ev.ccy)} is ${Math.abs(d.move).toFixed(1)} ${units(d.move)} ${d.move > 0 ? 'stronger' : 'weaker'} across its pairs than just before the print.` };
  }
  if (ev.kind === 'tape') {
    const L = d.legs ?? {}, bits = [['equities', 'equity indices'], ['havens', 'yen and franc'], ['commodityFx', 'Aussie and kiwi'], ['gold', 'gold']].filter(([k]) => fin(L[k]));
    return { ...base, focus: M.NQ ? 'NQ' : M.SPX500 ? 'SPX500' : null, kicker: 'RISK TAPE', headline: `Live risk tape: ${d.from} → ${d.to}`, sub: bits.map(([k, w]) => `${w} ${sg(L[k])}u`).join(' · '),
      say: `The live risk tape has moved from ${d.from} to ${d.to}.${bits.length ? ` Since the open, ${bits.map(([k, w]) => `${w} ${spk(L[k])}`).join(', ')}, in units.` : ''}` };
  }
  if (ev.kind === 'ccy') {
    const words = d.text ?? (d.top && d.bot ? `${d.top} strongest, ${d.bot} weakest` : 'no clear leader or laggard');
    return { ...base, focus: focusForCcy(d.top ?? d.bot ?? d.rows?.[0]?.ccy, snap), kicker: 'CURRENCIES', headline: `${words}, since 00:00 London`, sub: (d.rows ?? []).map(r => `${r.ccy} ${sg(r.score)}`).join('  '),
      say: `${ccySay(d.top, d.bot)}${d.top && d.wasTop && d.wasTop !== d.top ? ` ${cap(ccyWord(d.wasTop))} led before.` : ''}` };
  }
  if (ev.kind === 'news') {
    const ks = (d.keys ?? []).slice(0, 4), words = ks.map(k => (/^[A-Z]{3}$/.test(k) && k !== 'OIL' ? ccyWord(k) : k.toLowerCase()));
    const bears = words.length ? ` It bears on ${words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]}.` : '';
    return { ...base, focus: focusForKeys(ks, snap), kicker: d.tier === 1 ? 'HEADLINE · TIER 1' : 'HEADLINE', headline: d.title, sub: [d.source, ks.join(' ')].filter(Boolean).join(' · '), link: d.link ?? null, why: d.why ?? null,
      say: `${d.title.replace(/\s+/g, ' ').replace(/[.!?]*$/, '')}.${d.source ? ` From ${d.source}.` : ''}${bears}` };
  }
  return null;
}

/** The rolling segments read when nothing is breaking: the board as it stands. Each is an item with kind 'idle'. Empty when there is no data. */
export function segments(snap, { news = [], now = 0 } = {}) {
  const M = mk(snap), rows = Object.entries(M).filter(([, m]) => fin(m?.nowU)), out = [];
  const idle = (key, o) => out.push({ id: `idle|${key}`, kind: 'idle', pri: PRI.idle, at: now, ...o });
  if (rows.length) {
    const mv = [...rows].sort((x, y) => Math.abs(y[1].nowU) - Math.abs(x[1].nowU)).slice(0, 3);
    idle('movers', { focus: mv[0][0], kicker: 'THE BOARD', headline: 'Furthest from the open', sub: mv.map(([n, m]) => `${marketName(n, { short: true })} ${sg(m.nowU)}u`).join(' · '),
      say: capStarts(`Furthest from the open right now: ${mv.map(([n, m]) => `${spokenName(n)}, ${spk(m.nowU)}`).join('; ')}. Those are in units of each market's own usual day.`) });
    const used = rows.filter(([, m]) => fin(m.spanUsed)).sort((x, y) => y[1].spanUsed - x[1].spanUsed);
    if (used.length >= 2) {
      const hi = used[0], lo = used.at(-1);
      idle('range', { focus: hi[0], kicker: 'RANGE USED', headline: 'Day ranges against the forecast', sub: `${marketName(hi[0], { short: true })} ${hi[1].spanUsed.toFixed(2)}× · ${marketName(lo[0], { short: true })} ${lo[1].spanUsed.toFixed(2)}× of the p50 span`,
        say: capStarts(`${cap(spokenName(hi[0]))} has used ${hi[1].spanUsed.toFixed(1)} times its forecast middle range so far, the most on the board. ${cap(spokenName(lo[0]))} has used the least, ${lo[1].spanUsed.toFixed(1)} times.`) });
    }
    const types = rows.reduce((a, [, m]) => { if (m.dayType) a[m.dayType] = (a[m.dayType] ?? 0) + 1; return a; }, {});
    const tk = Object.entries(types).sort((x, y) => y[1] - x[1]);
    if (tk.length) idle('shape', { focus: mv.at(-1)[0], kicker: 'DAY SHAPE', headline: 'The shape of the day so far', sub: tk.map(([k, n]) => `${k} ${n}`).join(' · '),
      say: `The shape of the day so far, by the desk's rule: ${tk.map(([k, n]) => `${n} ${n === 1 ? 'market' : 'markets'} ${k === 'quiet' ? 'still quiet' : k === 'range' ? 'in a range' : `a ${k}`}`).join(', ')}.` });
  }
  const cc = (snap?.ccy ?? []).filter(r => fin(+r?.score));
  const ce = cc.length >= 4 ? ccyEnds(cc) : null;
  if (ce) idle('ccy', { focus: focusForCcy(ce.top ?? ce.bot ?? cc[0].ccy, snap), kicker: 'CURRENCIES', headline: `${ce.text}, since 00:00 London`, sub: cc.map(r => `${r.ccy} ${sg(+r.score)}`).join('  '),
    say: ccySay(ce.top, ce.bot) });
  if (snap?.tape?.label) {
    const L = snap.tape.legs ?? {};
    idle('tape', { focus: M.NQ ? 'NQ' : M.SPX500 ? 'SPX500' : null, kicker: 'RISK TAPE', headline: `Live risk tape: ${snap.tape.label}`, sub: [['equities', 'equities'], ['havens', 'havens'], ['commodityFx', 'commodity FX'], ['gold', 'gold']].filter(([k]) => fin(L[k])).map(([k, w]) => `${w} ${sg(L[k])}u`).join(' · '),
      say: `The live risk tape reads ${snap.tape.label}${snap.tape.since ? `, and has since ${hhmm(Date.parse(snap.tape.since))} London time` : ''}.` });
  }
  const recent = (news ?? []).filter(h => newsTier(h) <= 2 && fin(h?.ms) && now - h.ms <= 3 * 3600e3).sort((x, y) => y.ms - x.ms).slice(0, 3);
  if (recent.length) idle('wire', { focus: null, kicker: 'THE WIRE', headline: 'Headlines from the last three hours', sub: recent.map(h => `${hhmm(h.ms)} ${h.title}`).join('  ·  '), list: recent.map(h => ({ t: hhmm(h.ms), title: h.title, link: h.link ?? null })),
    say: `On the wire in the last three hours. ${recent.map(h => `${String(h.title).replace(/[.!?]*$/, '')}.`).join(' ')}` });
  return out;
}

/** What is already on the record today when the channel goes on air: lines touched, releases, tier 1 headlines. Shown in the rundown, not spoken. */
export function backlog(snap, news = [], now = 0) {
  const out = [];
  for (const [n, m] of Object.entries(mk(snap))) for (const t of m?.touched ?? []) { const [sd, q] = t.split(' '); out.push({ at: m.at ?? now, kicker: 'EARLIER', headline: `${marketName(n)} touched its ${sd === 'up' ? 'upper' : 'lower'} ${q} line`, focus: n, timed: false }); }
  for (const r of snap?.reactions ?? []) out.push({ at: r.ms, kicker: 'EARLIER · DATA', headline: `${r.ccy} ${r.event}${num(r.actual) ? `: ${r.actual}${num(r.estimate) ? ` vs ${r.estimate}` : ''}` : ''}`, focus: focusForCcy(r.ccy, snap), timed: true });
  for (const h of news ?? []) if (newsTier(h) === 1 && fin(h?.ms) && now - h.ms <= 12 * 3600e3) out.push({ at: h.ms, kicker: 'EARLIER · HEADLINE', headline: h.title, focus: focusForKeys(newsKeys(h), snap), link: h.link ?? null, timed: true });
  return out.sort((a, b) => b.at - a.at).slice(0, 40);
}

/** The crawl along the foot of the screen: every market's move from the open. */
export function ticker(snap) {
  return Object.entries(mk(snap)).filter(([, m]) => fin(m?.nowU) || fin(m?.chgPct)).map(([n, m]) => ({ key: n, label: marketName(n, { short: true }), u: fin(m.nowU) ? m.nowU : null, pct: fin(m.chgPct) ? m.chgPct : null, text: `${marketName(n, { short: true })} ${fin(m.nowU) ? `${sg(m.nowU)}u` : ''} ${fin(m.chgPct) ? `${sg(m.chgPct)}%` : ''}`.replace(/\s+/g, ' ').trim() }));
}

/**
 * The voice queue: what to say next. Breaking items go before idle ones, highest priority first; an item older than `staleMin` is dropped
 * unsaid (a channel that reads ten-minute-old crossings is behind the market), and the queue never holds more than `max`.
 */
export function nextUp(queue, now, { staleMin = 6, max = 8 } = {}) {
  const live = rankEvents((queue ?? []).filter(q => q && now - (q.queuedAt ?? q.at ?? now) <= staleMin * 60_000)).slice(0, max);
  return { item: live[0] ?? null, rest: live.slice(1) };
}

/** The chart for the screen: a market's day path against the open, in u. Returns { pts: [{ t, u }], hiU, loU, nowU, yMax } or null. */
export function chartOf(m) {
  if (!m || !fin(m.open) || !fin(m.u) || !(m.u > 0) || !Array.isArray(m.path) || m.path.length < 2) return null;
  const pts = m.path.map((p, i) => ({ t: m.pathT?.[i] ?? null, u: (p - m.open) / m.u })).filter(p => fin(p.u));
  if (pts.length < 2) return null;
  const hiU = fin(m.highU) ? m.highU : Math.max(...pts.map(p => p.u)), loU = fin(m.lowU) ? m.lowU : Math.min(...pts.map(p => p.u));
  return { pts, hiU, loU, nowU: fin(m.nowU) ? m.nowU : pts.at(-1).u, yMax: Math.max(1.25, Math.ceil(Math.max(Math.abs(hiU), Math.abs(loU)) * 4 + 0.5) / 4) };
}

/**
 * Real candles for the screen: the terminal's own bars ([{ time (s), open, high, low, close }], /api/desk-bars) for the day so far, re-based to the
 * open in u so every market shares one scale. fromMs: the start of the day shown (the first point of the live path). Null when there is too little.
 */
export function candlesOf(bars, m, fromMs = null) {
  if (!m || !fin(m.open) || !fin(m.u) || !(m.u > 0) || !Array.isArray(bars)) return null;
  const from = fin(fromMs) ? fromMs : (m.pathT?.[0] ?? -Infinity), U = v => (v - m.open) / m.u;
  const cs = bars.filter(b => b && [b.time, b.open, b.high, b.low, b.close].every(v => fin(+v)) && +b.time * 1000 >= from)
    .map(b => ({ t: +b.time * 1000, o: U(+b.open), h: U(+b.high), l: U(+b.low), c: U(+b.close) })).sort((x, y) => x.t - y.t);
  if (cs.length < 3) return null;
  const hiU = Math.max(...cs.map(c => c.h)), loU = Math.min(...cs.map(c => c.l));
  return { cs, hiU, loU, nowU: cs.at(-1).c, yMax: Math.max(0.75, Math.ceil(Math.max(Math.abs(hiU), Math.abs(loU)) * 1.2 * 4) / 4) };
}

/** A price as the screen writes it, by its size. */
export const fmtPx = v => (fin(v) ? v.toFixed(v >= 1000 ? 1 : v >= 100 ? 2 : v >= 10 ? 3 : 5) : '–');

const IMPACT = { high: 3, medium: 2, low: 1 };
/** The next releases on the calendar (/api/events rows: { ms, country, impact, event }): high impact first choice, then medium; soonest first. */
export function comingUp(events, now, n = 3) {
  const rows = (Array.isArray(events) ? events : []).filter(e => fin(+e?.ms) && +e.ms > now && +e.ms - now <= 36 * 3600e3 && e?.event)
    .map(e => ({ ms: +e.ms, who: String(e.country ?? e.ccy ?? '').trim(), name: String(e.event), rank: IMPACT[String(e.impact ?? '').toLowerCase()] ?? 0 }));
  const top = rows.filter(r => r.rank >= 3), pool = top.length ? top : rows.filter(r => r.rank >= 2);
  return pool.sort((a, b) => a.ms - b.ms).slice(0, n).map(r => ({ ...r, inMin: Math.round((r.ms - now) / 60_000), at: hhmm(r.ms) }));
}
/** "in 42 minutes", "in 3 hours". */
export const inWords = mins => (mins < 1 ? 'now' : mins < 90 ? `in ${mins} ${mins === 1 ? 'minute' : 'minutes'}` : `in ${Math.round(mins / 60)} hours`);
/** The calendar as an idle item: what is due next, and when. A timetable, nothing about the outcome. */
export function aheadSegment(events, now) {
  const up = comingUp(events, now, 3); if (!up.length) return null;
  return { id: 'idle|ahead', kind: 'idle', pri: PRI.idle, at: now, focus: null, kicker: 'COMING UP', headline: `Next: ${up[0].who} ${up[0].name}, ${up[0].at} London`, sub: up.map(e => `${e.at} ${e.who} ${e.name}`).join(' · '),
    say: `Coming up on the calendar. ${up.map(e => `${e.who} ${e.name} at ${e.at.replace(':', ' ')} London time, ${inWords(e.inMin)}`).join('. ')}.` };
}

/** Which session London time is in, for the on-air strip. */
export function sessionLabel(now) {
  let h = 0, wd = ''; try { const p = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', weekday: 'short', timeZone: 'Europe/London' }).formatToParts(new Date(now)); h = +p.find(x => x.type === 'hour').value; wd = p.find(x => x.type === 'weekday').value; } catch { /* no Intl */ }
  if (wd === 'Sat' || wd === 'Sun') return 'Weekend';
  return h < 6 ? 'Asia' : h < 7 ? 'Before London' : h < 12 ? 'London' : h < 21 ? 'New York' : 'After the close';
}
