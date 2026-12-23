// js/terminal/helixLiveShow.js: the SHOW half of Helix Live (pure). Owner, 2026-12-23: "it's gone from a Bloomberg live news show which informs and tells and has info and
// analysis flashing up with the markets, to just showing panels". So the programme is led by STORIES: every other screen follows one market that is moving, and short FACTS flash up
// under the picture while it is on: how unusual the move is, what moved with it, what is on the wire, what happened earlier, what is next.
//   stories(x)        the markets worth telling, most interesting first (size of move, distance from VWAP, how rare, alerts in the last hour, a headline on file)
//   facts(inst, x)    up to six { k, label, text, tone } about one market, each read from data the page already holds
//   segment(id, x)    a screen: 'story' here, everything else from helixLiveDesk.js. x adds { day: the day log, told: markets the last stories were about }
//   next(slot, x, turns, step)   the next screen in LINEUP that has something to say, with its place in `slot`
//   cutsIn(item, sinceMs)        does an alert take the screen, or flash up under it?
// DESCRIPTION ONLY. A headline is the latest on file about that market, never given as the reason it moved.
import * as D from './helixLiveDesk.js';
import { unusual } from './helixLiveProducer.js';
import { fmtPx, inWords, londonTime, newsTier } from './helixLiveCore.js';
import { capStarts, marketName, plainCurrency, spokenName } from './jarvisNames.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), H1 = 3600e3, cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s), lower = s => (s ? s[0].toLowerCase() + s.slice(1) : s), stop = s => String(s).replace(/[.!?]*$/, '');
const CCY = /^(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)$/, INDEX = ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'], US = new Set(['NQ', 'SPX500', 'US30', 'US2000']), OIL = new Set(['WTI', 'BRENT']);
const LAND = { US: 'USD', USA: 'USD', EU: 'EUR', EMU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF' }, ccyOf = c => { const u = String(c ?? '').toUpperCase(); return LAND[u] ?? u; };
export const homes = inst => { const m = CCY.exec(inst ?? ''); return m ? [m[1], m[2]] : inst === 'DE30' ? ['EUR'] : inst === 'UK100' ? ['GBP'] : ['USD']; };
const wireKeys = inst => { const m = CCY.exec(inst ?? ''); return m ? [m[1], m[2]] : INDEX.includes(inst) ? [inst, 'EQUITIES', ...(US.has(inst) ? [] : homes(inst))] : OIL.has(inst) ? [inst, 'OIL'] : [inst]; };
/** The latest headline on file about it. For a dollar pair the other currency's news comes first; general US news only when there is none and it is top tier. */
const wire = (inst, x) => { const k = wireKeys(inst), own = k.length > 1 && k.includes('USD') && CCY.test(inst) ? k.filter(c => c !== 'USD') : k; return wireOn(own, x) ?? (own === k ? null : wireOn(['USD'], x, 1)); };
const wireOn = (ks, x, tier = 2) => (x.news ?? []).filter(h => h?.title && fin(h.ms) && x.now - h.ms < 12 * H1 && h.ms <= x.now && newsTier(h) <= tier && (h.touches ?? []).some(k => ks.includes(k))).sort((a, b) => b.ms - a.ms)[0] ?? null;
const pct = v => `${Math.abs(v).toFixed(2)}%`, way = v => (v > 0 ? 'up' : 'down');

/** What the other markets it belongs with are doing. */
function together(inst, x) {
  const M = x.snap?.markets ?? {}, d = Math.sign(M[inst]?.chgPct ?? 0), c = (x.snap?.ccy ?? []).filter(r => fin(+r?.score)).sort((a, b) => b.score - a.score), m = CCY.exec(inst);
  if (m && c.length >= 6) for (const k of [m[1], m[2]]) { if (c[0].ccy === k) return `The ${plainCurrency(k)} is the strongest of ${c.length} currencies today`; if (c.at(-1).ccy === k) return `The ${plainCurrency(k)} is the weakest of ${c.length} currencies today`; }
  if (INDEX.includes(inst) && d) { const r = INDEX.filter(k => fin(M[k]?.chgPct)), n = r.filter(k => Math.sign(M[k].chgPct) === d).length; if (r.length >= 4) return n >= r.length - 1 ? `${n} of ${r.length} stock indices are ${way(d)} too` : n <= 2 ? `Out of step: only ${n} of ${r.length} stock indices ${n === 1 ? 'is' : 'are'} ${way(d)}` : null; }
  if (OIL.has(inst) && d) { const o = inst === 'WTI' ? 'BRENT' : 'WTI', v = M[o]?.chgPct; if (fin(v)) return `${marketName(o)} is ${way(v)} ${pct(v)}`; }
  return null;
}
/** The most telling thing that already happened to it today, with how the hour after went once that is known. */
function earlier(inst, x) {
  const d = (x.day ?? []).filter(i => (i.inst ?? i.focus) === inst && !['news', 'story', 'segment'].includes(i.kind) && x.now - i.at > 10 * 60e3 && (i.pri ?? 0) >= 50).sort((a, b) => (b.o ? 20 : 0) + b.pri - (a.o ? 20 : 0) - a.pri)[0]; if (!d) return null;
  const o = d.o, after = !o ? '' : o.cont > 0 ? '. It carried on over the next hour' : o.cont < 0 ? '. It turned back within the hour' : o.sz >= 1.5 ? '. A big hour followed' : '';
  return `${londonTime(d.at)}: ${d.headline}${after}`;
}
export function facts(inst, x, n = 6) {
  const m = x.snap?.markets?.[inst], q = x.scan?.markets?.[inst], out = [], add = (k, label, text, tone = '') => { if (text) out.push({ k, label, text, tone }); }; if (!inst || (!m && !q)) return out;
  if (fin(m?.chgPct)) add('move', 'THE MOVE', `${cap(way(m.chgPct))} ${pct(m.chgPct)} since midnight${fin(m.nowU) && Math.abs(m.nowU) >= 1 ? `, ${Math.abs(m.nowU).toFixed(1)}× its usual distance` : ''}`, way(m.chgPct));
  add('rare', 'HOW UNUSUAL', unusual(q)?.text, 'hot');
  add('with', 'MOVING WITH IT', together(inst, x));
  const h = wire(inst, x); if (h) add('wire', 'ON THE WIRE', `${londonTime(h.ms)}: ${stop(h.title)}`, 'news');
  add('then', 'EARLIER TODAY', earlier(inst, x));
  const c = x.calls?.[inst]?.find(r => !r.late && r.checkBy); if (c) add('call', 'SOMEONE’S CALL', `${c.who}: “${stop(c.call.length > 110 ? `${c.call.slice(0, 110).replace(/\s+\S*$/, '')}…` : c.call)}”${c.checkBy ? `, check by ${c.checkBy.split('-').reverse().join('/')}` : ''}`);
  const L = D.levelsFor(inst, x.scan, x.oi), l = L.find(r => Math.abs(r.dist) <= 0.35); if (l) add('level', 'NEAREST LEVEL', `${cap(D.levelName(l))} at ${fmtPx(l.price)}, ${Math.max(1, Math.round(Math.abs(l.dist) * 100))}% of a usual day away`, 'lvl');
  const w = L.find(r => ['call_wall', 'put_wall'].includes(r.kind) && r !== l); if (w) add('oi', 'IN THE OPTIONS', `${cap(w.label)} at ${fmtPx(w.price)}, ${w.dist > 0 ? 'above' : 'below'} price`, 'lvl');
  if (fin(q?.z) && Math.abs(q.z) >= 1) add('vwap', 'AGAINST VWAP', `${Math.abs(q.z).toFixed(1)}σ ${q.z > 0 ? 'above' : 'below'} the day’s average price`);
  if (fin(q?.used)) add('range', 'THE DAY SO FAR', `${Math.round(q.used * 100)}% of a usual day’s range used`);
  const e = (Array.isArray(x.events) ? x.events : []).filter(v => +v?.ms > x.now && +v.ms - x.now < 18 * H1 && /high|medium/i.test(v.impact ?? '') && homes(inst).includes(ccyOf(v.country))).sort((a, b) => /high/i.test(b.impact) - /high/i.test(a.impact) || a.ms - b.ms)[0];
  const next = e ? { k: 'next', label: 'NEXT FOR IT', text: `${ccyOf(e.country)} ${e.event} at ${londonTime(+e.ms)}, ${inWords(Math.round((+e.ms - x.now) / 60e3))}`, tone: 'next' } : null;
  return next ? [...out.slice(0, n - 1), next] : out.slice(0, n);
}

/** How much there is to tell about a market. */
function interest(k, x) {
  const m = x.snap?.markets?.[k], q = x.scan?.markets?.[k], recent = (x.day ?? []).filter(i => (i.inst ?? i.focus) === k && x.now - i.at < H1 && i.kind !== 'news'), h = wire(k, x);
  return Math.abs(m?.nowU ?? 0) + Math.min(3, Math.abs(q?.z ?? 0)) * 0.5 + (unusual(q)?.rare ?? 0) * 0.8 + Math.min(1.2, Math.max(0, ...recent.map(i => (i.pri ?? 0) / 70))) + (h ? (x.now - h.ms < 2 * H1 ? 0.8 : 0.3) : 0);
}
/** The running order: at most two markets for any one currency, so one busy currency is not the whole show. */
export function stories(x, n = 6) {
  const used = {}, out = []; const M = Object.keys(x.scan?.markets ?? {}).filter(k => fin(x.snap?.markets?.[k]?.chgPct)).map(k => [k, interest(k, x)]).filter(([, s]) => s >= 0.8).sort((a, b) => b[1] - a[1]);
  for (const [k] of M) { const g = CCY.test(k) ? homes(k).filter(c => c !== 'USD') : OIL.has(k) ? ['OIL'] : INDEX.includes(k) ? ['INDEX'] : [k]; const lim = OIL.has(k) ? 1 : 2; if (g.some(c => (used[c] ?? 0) >= lim)) continue; for (const c of g) used[c] = (used[c] ?? 0) + 1; out.push(k); if (out.length >= n) break; }
  return out;
}
/** One market told as a story: its chart, a headline that says what is notable, and the facts. */
export function storyOf(k, x, { kicker = 'TOP STORY' } = {}) {
  const m = x.snap?.markets?.[k]; if (!m || !fin(m.chgPct)) return null;
  const all = facts(k, x, 7), f = all.filter(q => q.k !== 'move' || /×/.test(q.text)).slice(-6), of = id => all.find(q => q.k === id)?.text ?? null, h = wire(k, x), lead = of('rare') ?? (of('with') && !/^\d|^Out/.test(of('with')) ? of('with') : null), u = fin(m.nowU) && Math.abs(m.nowU) >= 1 ? `, ${Math.abs(m.nowU).toFixed(1)} times its usual distance` : '';
  return { id: `seg|story|${k}|${x.now}`, kind: 'segment', seg: 'story', scene: 'chart', pri: 0, at: x.now, focus: k, story: k, kicker, headline: `${marketName(k)} ${way(m.chgPct)} ${pct(m.chgPct)}${lead ? `: ${lower(lead)}` : ' since midnight'}`, sub: of('with') && lead !== of('with') ? of('with') : of('then') ? `earlier, ${of('then')}` : of('level') ? `nearest level: ${lower(of('level'))}` : '', record: h ? 'The headline is the latest on file about this market, not a reason we have tested.' : null, beats: f, hold: Math.min(19_000, 2500 + 3300 * Math.max(2, f.length)),
    say: capStarts(`${cap(spokenName(k))} is ${way(m.chgPct)} ${Math.abs(m.chgPct).toFixed(2)} percent since midnight${u}.${of('rare') ? ` That is ${lower(of('rare'))}.` : ''}${of('with') ? ` ${of('with')}.` : ''}${h ? ` The latest on the wire: ${stop(h.title)}.` : ''}${of('next') ? ` Next for it, ${of('next')}.` : ''}`) };
}
export function segment(id, x) {
  if (id !== 'story') return id === 'score' && x.pinned !== 'score' && !(x.score ?? []).some(r => !r.thin) ? null : D.segment(id, x);   // a scorecard with nothing to say yet is never put on air
  const all = stories(x); if (!all.length) return null; const told = new Set((x.told ?? []).slice(-Math.min(3, all.length - 1) || Infinity)), k = all.find(q => !told.has(q)) ?? all[0];
  return storyOf(k, x, { kicker: k === all[0] ? 'TOP STORY' : 'ALSO MOVING' });
}
export const LINEUP = ['now', 'story', 'news', 'story', 'fx', 'story', 'calendar', 'indices', 'story', 'stocks', 'story', 'now', 'vwap', 'story', 'strength', 'news', 'story', 'cmd', 'oi', 'story', 'sectors', 'levels', 'release', 'score'];
export function next(slot, x, turns = {}, step = 1) {
  const N = LINEUP.length, from = fin(slot) ? slot : step < 0 ? 0 : -1;
  for (let i = 1; i <= N; i++) { const at = (((from + step * i) % N) + N) % N, id = LINEUP[at], s = segment(id, { ...x, turn: turns[id] ?? 0 }); if (s) return { ...s, slot: at }; }
  return null;
}
/** The market a screen or an alert is about, so its facts can flash up under it. */
export function subjectOf(it, x) {
  if (it?.rel || ['news', 'calendar', 'score', 'stocks', 'sectors', 'release'].includes(it?.seg) || ['news', 'stock', 'release'].includes(it?.kind)) return null; if (it?.focus) return it.focus;
  const r = it?.scene === 'board' ? [...(it.data?.rows ?? [])].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0]?.key : null; return r ?? (it?.seg === 'now' || it?.seg === 'strength' ? stories(x, 1)[0] ?? null : null);
}
export function beatsFor(it, x) {
  if (!it || it.rel) return []; if (it.beats) return it.beats; const k = subjectOf(it, x); if (!k) return [];
  return facts(k, x, 5).map(f => ({ ...f, who: marketName(k, { short: true }) }));
}
export const CUT_PRI = 60, CUT_GAP = 25_000;
/** An alert takes the screen when it matters and the last one is not still fresh; big ones (78 and up) always do. The rest flash up under the picture and stay on the timeline. */
export const cutsIn = (it, sinceMs = Infinity) => (it?.pri ?? 0) >= 78 || ((it?.pri ?? 0) >= CUT_PRI && sinceMs >= CUT_GAP);
