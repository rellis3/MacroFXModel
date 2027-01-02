// js/terminal/stateEnginesView.js: draws "The state of the market": one line per state engine on the core (/api/core/state-*, plans/STATE_ENGINES_SPEC.md).
// Owner, 2026-12-26: an engine panel that shows all the outputs, with Signal or noise as one of them. Nothing is worked out here and NOTHING IS ADDED UP: engines
// agreeing has not been shown to mean more (coherence-conviction, underpowered), so there is no combined score. Description only.
import { get as getHorizon, day } from './signalNoiseView.js';
import { breakLine } from '../jarvis/chainMap.js';
import { sayShock, sayWithout } from '../core/dayShock.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), fin = Number.isFinite;
const cap = s => { const t = String(s ?? ''); return t.charAt(0).toUpperCase() + t.slice(1); }, low = s => String(s ?? '').toLowerCase();
const iso = v => (/^\d{4}-\d{2}-\d{2}/.test(String(v ?? '')) ? String(v).slice(0, 10) : null);
const sg = (v, u = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}${u}`;
const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const ENGINES = ['state-risk', 'state-policy', 'state-liquidity', 'state-catalyst', 'state-vol', 'state-horizon', 'chain'];
/** The chain is not a state engine yet (state-flow-chain is planned): the State page's own verdicts, the same rules and links as the Chain tab. */
// read beside the engines, never a row of its own: the 20-session S&P figure printed under the risk score's equity input
// day-drivers: a link whose move came mostly from one dated event is tagged with it (js/core/dayShock.js)
const BESIDE = ['range-pressure', 'day-drivers'];
const urlOf = id => (id === 'chain' ? '/api/state?part=chain' : `/api/core/${id}`);

const partsOf = comps => (comps ?? []).map(c => ({ name: c.name, val: c.held === false ? `not held: ${c.why}` : c.reading ?? c.line ?? c.read ?? (fin(c.value) ? (c.unit === '$bn' ? `$${c.value}bn` : `${c.value}${c.unit ? ` ${c.unit}` : ''}`) : ''), state: c.state, asOf: iso(c.asOf), window: c.window }));
// 2026-12-29: "since 24 Dec" beside "to 23 Dec" read as a change dated after its own data. The date is the day the engine first gave this reading; its inputs are older.
const since = ch => (ch ? `first read ${day(ch.on)}, was ${low(ch.from).replace(/-/g, ' ')}` : '');
// a part measured well before the newest part of its row is marked, so a mixed-date list cannot pass as one day's reading
const markOld = (parts, days = 7) => { const n = parts.map(p => iso(p.asOf)).filter(Boolean).sort().at(-1); return parts.map(p => (n && iso(p.asOf) && Date.parse(n) - Date.parse(p.asOf) >= days * 864e5 ? { ...p, old: true } : p)); };

const SB = {
  'growth-fear': ['Growth fear', 'shares fell while bonds rose, the usual pattern when the worry is a weaker economy'],
  'growth-relief': ['Growth relief', 'shares rose while bonds fell, the usual pattern when worry about the economy eases'],
  opposite: ['Opposite ways', 'on most days one rose as the other fell, but the moves over the window do not point to a fear'],
  'inflation-fear': ['Inflation fear', 'shares and bonds fell together, the usual pattern when the worry is inflation or higher rates'],
  'inflation-relief': ['Inflation relief', 'shares and bonds rose together, the usual pattern when worry about inflation or rates eases'],
  together: ['Moving together', 'shares and bonds went the same way on most days, but the moves over the window do not point to a fear'],
  'no-link': ['No clear link', 'the daily moves of shares and bonds were not clearly linked'],
};
export function stockBondRow(sb) {
  const q = 'Shares against bonds, 20 days';   // a market pattern, not the macro regime word (site review 2026-12-28)
  if (!sb?.held || !SB[sb.state]) return { id: 'stock-bond', q, off: sb?.why ?? 'not served yet' };
  const [word, why] = SB[sb.state], L = sb.lasts, moves = fin(sb.stocksPct) && fin(sb.bondsPct) ? `Shares (the SPY fund) ${sg(sb.stocksPct)}, long US bonds (the TLT fund) ${sg(sb.bondsPct)} over 20 sessions: ` : '';
  return { id: 'stock-bond', q, word, say: cap(`${moves}${why}.`), asOf: sb.asOf,
    parts: [{ name: 'How closely they moved', val: `${sb.corr > 0 ? '+' : '−'}${Math.abs(sb.corr).toFixed(2)} (+1 always together, −1 always opposite)`, asOf: sb.asOf, window: sb.window }],
    // 2026-12-29: the row is measured on the two funds, so its share figure is SPY's, not the S&P 500 index's 20-session change printed on the Chain and
    // Bigger-day signals (+1.4% here beside +1.7% there): the fund's own closes and dividends make a small difference, and the row now says which it is
    note: `Measured on two exchange-traded funds, SPY for shares and TLT for long US bonds, so the share figure can differ a little from the S&P 500 index's own 20-session change printed on the Chain. Counted as together at +${sb.flag} or more and opposite at −${sb.flag} or less; anything between is too weak to call. A move under ${sb.move}% is too small to name a fear. It is the usual reading of the pattern, not proof of the cause.${L ? ` Since ${L.since}, spells of the two moving the same way (any such reading, not only strong ones) usually lasted about ${L.medianSessions} sessions, and one in four lasted ${L.p75Sessions} or more. What comes after them is not known: too few cases to say.` : ''}` };
}

// ONE S&P 20-DAY FIGURE (2026-12-29). The risk score's equity input is the bias engine's own: 20 OANDA daily bars, and OANDA prints a short bar for each
// Sunday evening, so its 20 bars reach back about 17 trading days ("+0.7%"). The site's 20-session figure is the one on Bigger-day signals and the Wider
// market board ("+1.7%"). The score is frozen (js/biasEngine.test.mjs pins it), so the row names its input as the score's own and prints the site's figure under it.
export function spxParts(parts, rp) {
  const row = (rp?.data?.rows ?? []).find(r => r.key === 'spxFall'), i = (parts ?? []).findIndex(p => /^Equities \(S&P 500\)/.test(p.name ?? ''));
  if (i < 0) return parts;
  const out = parts.slice(); out[i] = { ...out[i], name: 'Equities (S&P 500): the risk score\'s own input' };
  if (row?.value) out.splice(i + 1, 0, { name: 'S&P 500 over 20 trading sessions: the site\'s figure', val: String(row.value).replace(/^S&P 500 /, ''), asOf: row.asOfTo ?? row.asOf ?? '',
    window: 'the figure on Bigger-day signals and the Wider market board. The score\'s input above differs because its 20 bars include Sunday evenings' });
  return out;
}
// A figure quoted in the folded line carries its own date (2026-12-29: the line's "to 28 Dec" is the engine's newest input, while the VIX it quoted closed on
// 24 Dec and the high-yield spread printed on 23 Dec: "355bp, -22bp" beside the Credit page's newer 353bp, -24bp looked like two answers).
const dated = (c, word) => { const t = day(iso(c?.asOf)); return t ? ` (${word} ${t})` : ''; };
const riskRow = (e, now, envs) => { const d = e.data, C = Object.fromEntries((d.components ?? []).map(c => [c.id, c]));
  const by = w => (d.components ?? []).filter(c => c.held && c.state === w).map(c => ({ vixLevel: 'the VIX', vixTerm: 'the VIX curve', credit: 'credit', spxTrend: 'shares' }[c.id] ?? c.name));
  const bits = ['calm', 'neutral', 'worried'].map((t, i) => [by(d.words?.[i]), t])   // the engine's own word list, in its order
    .filter(([a]) => a.length).map(([a, t]) => `${list(a)} ${t}`);
  return { word: d.state ? cap(d.state) : 'Withheld', say: `${cap(bits.join('; '))}.${C.vixLevel?.held ? ` ${C.vixLevel.reading}${dated(C.vixLevel, 'close of')}.` : ''}${C.credit?.held && C.credit.reading ? ` ${C.credit.reading}${dated(C.credit, 'print of')}.` : ''}`, changed: since(d.changed), parts: spxParts(partsOf(d.components), envs?.['range-pressure']) }; };
const policyRow = e => { const its = e.data.items ?? [], G = [['priced-to-hike', 'Hike priced'], ['live-hike', 'Hike possible'], ['priced-to-hold', 'Hold priced'], ['live-cut', 'Cut possible'], ['priced-to-cut', 'Cut priced']];
  const old = its.map(i => ({ n: i.name, d: iso(i.components?.[0]?.asOf) })).filter(x => x.d).sort((a, b) => (a.d < b.d ? -1 : 1));
  return { word: 'Bank by bank', say: `Next meeting. ${G.map(([w, t]) => [its.filter(i => i.state === w).map(i => i.name), t]).filter(([a]) => a.length).map(([a, t]) => `${t}: ${a.join(', ')}`).join('. ')}.`,
    asOf: old.at(-1)?.d, warn: old.length && old[0].d < old.at(-1).d ? `${old.filter(x => x.d < old.at(-1).d).map(x => `${x.n} from ${day(x.d)}`).join(', ')}` : '',
    parts: its.map(i => { const c = i.components?.[0]; return { name: i.name, val: c?.held === false || !c ? `not held${c?.why ? `: ${c.why}` : ''}` : `${c.read}${c.date ? `, meets ${day(c.date)}` : ''}`, asOf: iso(c?.asOf), window: '' }; }) }; };
const liqSay = d => { const b = (d.components ?? []).find(c => c.id === 'banking'), T = { TIGHT: 'Dollar cash in the system is tighter than usual', NEUTRAL: 'Dollar cash in the system is about normal', EASY: 'Dollar cash in the system is easier than usual' }, R = { STEADY: 'holding steady', EASING: 'easing', TIGHTENING: 'tightening' };
  return `${T[d.state] ?? 'No reading'}${R[d.trend] ? ` and ${R[d.trend]}` : ''}. That is how much there is; what it costs to borrow overnight is on Credit & liquidity, and the two can differ, as at a year end.${b?.held && b.state ? ` Banks and dollars held abroad: ${low(b.state)} (its own score, not the currency basis the plumbing read colours).` : ''}`; };
const liqRow = e => ({ word: cap(low(e.data.state ?? 'not held')), say: liqSay(e.data), changed: since(e.data.changed), parts: partsOf(e.data.components).map(p => ({ ...p, window: /cut-offs/.test(p.window ?? '') ? 'each figure against its own history' : p.window })),
  note: 'Macro > Credit & liquidity draws each of these with its date: the plumbing read, Dollar plumbing and Fed liquidity. The Treasury\'s cash appears there twice on purpose: the weekly average the Fed prints on Wednesdays, and the Treasury\'s own daily close.' });
/** Each count as a sentence with the events named; a window that runs past the end of the calendar held says it cannot see the rest. */
function catParts(d, to) {
  const n5 = (d.items ?? []).flatMap(i => ((i.components ?? []).find(c => c.id === 'next5')?.top ?? []).map(t => { const m = /^(\d{2})-(\d{2}) (.+)$/.exec(t); return m ? { on: `${m[1]}-${m[2]}`, text: `${i.name} ${m[3]}, ${+m[2]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[1] - 1]}` } : { on: '', text: `${i.name} ${t}` }; }));
  return (d.components ?? []).map(c => { const p = partsOf([c])[0], n = c.value; if (c.held === false || !fin(n)) return p;
    const end = iso(/to (\d{4}-\d{2}-\d{2})/.exec(c.window ?? '')?.[1]), cut = to && end && end > to;
    const names = c.id === 'today' ? [] : n5.map(x => x.text);
    return { ...p, val: `${n} big event${n === 1 ? '' : 's'}${cut ? ' so far' : ''}${names.length && names.length <= 6 && names.length === n ? `: ${names.join('; ')}` : ''}${fin(c.decisions) && c.decisions ? `; ${c.decisions} rate decision${c.decisions === 1 ? '' : 's'}` : ''}`,
      window: cut ? `the calendar held ends on ${day(to)}: releases after that are not counted, so the true count may be higher` : c.window }; });
}
const catRow = (e, now) => { const d = e.data, C = Object.fromEntries((d.components ?? []).map(c => [c.id, c])), to = /held to (\d{4}-\d{2}-\d{2})/.exec(C.next20?.window ?? '')?.[1], today = d.today ?? new Date(now).toISOString().slice(0, 10);
  const blind = to && to < today, W = { quiet: 'Quiet today', 'release-today': 'Big release today', 'decision-today': 'Rate decision today' };
  return { word: blind ? 'Not listed yet' : W[d.state] ?? 'Not held', say: `${blind ? `The release calendar held ends on ${day(to)}, so an empty list says nothing yet.` : `${C.next5?.value ?? 0} big event${(C.next5?.value ?? 0) === 1 ? '' : 's'} by ${day(/to (\d{4}-\d{2}-\d{2})/.exec(C.next5?.window ?? '')?.[1]) || 'the fifth session'}.`} ${C.next20?.decisions ?? 0} central-bank decision${C.next20?.decisions === 1 ? '' : 's'} known in the next 20 sessions.`,
    parts: catParts(d, to), note: 'Scheduled events only. It says nothing about surprise headlines.' }; };
// a market as a reader names it, not the forecaster's code
const MKT = { NQ: 'Nasdaq 100', SPX500: 'S&P 500', US30: 'Dow', US2000: 'Russell 2000', DE30: 'DAX', UK100: 'FTSE 100', GOLD: 'Gold', SILVER: 'Silver', COPPER: 'Copper', SUGAR: 'Sugar', WHEAT: 'Wheat', CORN: 'Corn', SOYBEAN: 'Soybeans', PLATINUM: 'Platinum', PALLADIUM: 'Palladium', NATGAS: 'Natural gas', BRENT: 'Brent', WTI: 'WTI oil', BTCUSD: 'Bitcoin' };
const mkt = n => MKT[n] ?? String(n).replace(/^([A-Z]{3})([A-Z]{3})$/, '$1/$2');
// ONE SIZE OF DAY (site map section 3, 2026-12-30): the row printed the forecast table's own median beside the rank, a second size for the same market on one page.
// It now prints the QLIKE lines' median day (the page's one set, globalThis.deskQlike), and no size for a market those lines do not cover.
const qlikeMedian = n => { try { const L = globalThis.deskQlike?.board?.()?.levels ?? null, q = L?.[n] ?? L?.[{ GOLD: 'XAUUSD', NQ: 'NAS100', XAUUSD: 'GOLD', NAS100: 'NQ' }[n]]; return fin(q?.hl_p50) ? q.hl_p50 : null; } catch { return null; } };
const volRow = e => { const r = (e.data.items ?? []).map(i => ({ n: i.name, c: (i.components ?? []).find(c => c.id === 'richCheap'), m: (i.components ?? []).find(c => c.id === 'howMuch') })).filter(x => x.c?.held && fin(x.c.value)).sort((a, b) => b.c.value - a.c.value);
  if (r.length < 6) return { off: 'too few markets held' };
  const say = a => a.map(x => `${mkt(x.n)} (${Math.round(x.c.value)})`).join(', ');
  return { word: 'Market by market', say: `Against its own past year, the expected daily move is highest in ${say(r.slice(0, 3))} and lowest in ${say(r.slice(-3).reverse())}.`, asOf: iso(r[0].c.asOf),
    parts: r.slice(0, 8).concat(r.slice(-8)).filter((x, i, a) => a.indexOf(x) === i).map(x => ({ name: mkt(x.n), val: `${Math.round(x.c.value)} out of 100${(q => (fin(q) ? ` · median day, high to low, ${q.toFixed(2)}% (the QLIKE lines, the site's one size of day)` : ''))(qlikeMedian(x.n))}`, bar: x.c.value, asOf: iso(x.c.asOf), window: '' })), note: 'The number is the share of the last 252 days with a smaller expected move than today. The eight highest and eight lowest are listed. It is about size, not direction. The S&P 500 here can sit high while the VIX sits low: this is our own estimate, built from how far the market has actually been moving, and the VIX is what option buyers pay for the next 30 days.' }; };
const horRow = e => { const r = (e.data.items ?? []).filter(i => i.state).sort((a, b) => b.score - a.score), n = w => r.filter(i => i.state === w).length;
  if (!r.length) return { off: 'no market read' };
  const S = { yield: 'yields', dollar: 'the dollar', risk: 'risk mood' };
  // 2026-12-29: the row was headed "to 28 Dec" and led with GBP/USD, whose reading stops on 17 Dec with the gilt yield. "Clearest" now names markets read to date only.
  const newest = iso(r.map(i => i.asOf).sort().at(-1)), old = i => Date.parse(newest) - Date.parse(iso(i.asOf)) >= 7 * 864e5, late = r.filter(old);
  return { word: `${n('driver-led')} of ${r.length} driver-led`, say: `Clearest: ${r.filter(i => !old(i)).slice(0, 2).map(i => `${i.name}${S[i.lead] ? ` (${S[i.lead]})` : ''}`).join(', ')}. Mostly noise in ${n('noise')}. The full table is below.`, asOf: newest, warn: late.length ? `${late.map(i => `${i.name} from ${day(iso(i.asOf))}`).join(', ')}` : '',
    parts: markOld(r.map(i => ({ name: i.name, val: `${i.score.toFixed(1)}, ${Math.round(i.explainedPct)}% explained`, asOf: iso(i.asOf), window: '' }))) }; };

const VERD = { broken: 'Broken', holding: 'Holding', quiet: 'Quiet' };
const mv = n => `${n?.text ?? 'no data'}${n?.key === 'emdollar' ? ' (the dollar against them)' : ''}`;   // the Fed's index rises when emerging-market currencies fall
/** A link whose move is mostly one named event: "nearly all of copper's move was one day", with the figure without it. moves = /api/core/day-drivers data. */
export function shockNote(l, dd) {
  if (l?.verdict !== 'broken') return ''; const K = { copper: 'COPPER', gold: 'GOLD', oil: 'BRENT', spx: 'SPX500', us2y: 'US2Y', us10y: 'US10Y' };
  for (const e of [l.a, l.b]) { const k = K[e?.key], m = dd?.moves?.[k]?.d20, s = (dd?.shocks?.[k] ?? [])[0]; if (!m?.rests || !s || !m.hit?.includes(s.date)) continue; return `${sayShock(s, cap(e.label))}. ${sayWithout(m, { unit: s.unit })}, so the break is that event, not the usual link.`; }
  return '';
}
const chainRow = (e, now, envs) => { const L = e.data.links ?? [], of = v => L.filter(l => l.verdict === v), b = of('broken'), h = of('holding'), q = of('quiet'), off = L.length - b.length - h.length - q.length, older = l => [iso(l.a?.asOf), iso(l.b?.asOf)].filter(Boolean).sort()[0];
  const newest = L.map(older).filter(Boolean).sort().at(-1) ?? '';
  if (!b.length && !h.length) return { off: 'no link has moved enough to judge' };
  return { word: b.length ? `${b.length} of ${b.length + h.length} broken` : 'None broken', say: `${b.length ? `Broken: ${b.map(l => `${l.short}${shockNote(l, envs?.['day-drivers']?.data) ? ' (one event, see below)' : ''}`).join('; ')}. ` : ''}${h.length} holding, ${q.length} too quiet to judge${off ? `, ${off} not measured` : ''}.`,
    parts: [...b, ...h, ...L.filter(l => l.verdict !== 'broken' && l.verdict !== 'holding')].map(l => ({ name: l.short, val: l.verdict === 'broken' ? `Broken. ${breakLine(l)}${(t => (t ? ` ${t}` : ''))(shockNote(l, envs?.['day-drivers']?.data))}` : `${VERD[l.verdict] ?? 'Not measured'}: ${mv(l.a)} and ${mv(l.b)}`, asOf: older(l), cls: l.verdict === 'broken' ? 'ste-broke' : l.verdict === 'holding' ? '' : 'ste-quiet',
      window: older(l) && older(l) < newest ? `both ends measured to ${day(older(l))}, the last day the two share` : '' })),
    note: 'One market can show different changes here: each link is measured to the last day both its ends have, and the date beside the row is that day. The dollar is the Fed\'s broad index, 26 currencies and a day or two late, so it moves less than the euro or the pound alone. Each link is judged over about 20 sessions. Holding: both ends moved the usual way. Broken: both moved, but one went the wrong way. Quiet: at least one has not moved enough. A few breaks are ordinary. A break means something else is moving that market. It does not say which side gives way: when we tested real yields breaking from the dollar and from gold, there was no pattern. The Chain tab draws the whole picture.' }; };

const DEF = [['state-risk', 'Risk appetite', riskRow], ['stock-bond'], ['state-policy', 'Central banks', policyRow], ['state-liquidity', 'Dollar cash in the system', liqRow],
  ['state-catalyst', 'Scheduled events', catRow], ['state-vol', 'Volatility', volRow], ['chain', 'The chain of usual links', chainRow], ['state-horizon', 'Signal or noise', horRow]];
/** envs: { dataset: envelope }. One row per engine, in a fixed order; an engine that did not answer keeps its row and says so. */
export function rowsOf(envs, now = Date.now()) {
  return DEF.map(([id, q, f]) => {
    if (id === 'stock-bond') return stockBondRow(envs['state-risk']?.data?.stockBond);
    const e = envs[id]; if (!e) return { id, q, off: 'loading' };
    if (!e.data) return { id, q, off: e.error ?? 'did not answer' };
    try { const r = f(e, now, envs); return { id, q, asOf: iso(e.asOf), ...r, warn: r.warn || (e.stale && id !== 'state-policy' ? 'some inputs are old' : '') }; } catch { return { id, q, off: 'could not be read' }; }
  });
}
function rowHtml(r, open) {
  if (r.off) return `<div class="ste-row ste-off" data-e="${esc(r.id)}"><span class="ste-q">${esc(r.q)}</span><span class="ste-say">Not read: ${esc(r.off)}.</span></div>`;
  const parts = (r.parts ?? []).map(p => `<tr${p.cls ? ` class="${p.cls}"` : ''}><th scope="row">${esc(p.name)}</th><td>${fin(p.bar) ? `<i class="ste-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, p.bar)).toFixed(0)}%"></i></i>` : ''}${esc(p.val)}${p.window ? `<span class="ste-sub">${esc(p.window)}</span>` : ''}</td><td class="ste-d${p.old ? ' ste-old' : ''}">${p.old ? 'old: ' : ''}${esc(day(p.asOf))}</td></tr>`).join('');
  return `<details class="ste-row" data-e="${esc(r.id)}"${open?.has(r.id) ? ' open' : ''}><summary><span class="ste-q">${esc(r.q)}</span><span class="ste-w"><b>${esc(r.word)}</b>${r.changed ? `<span class="ste-sub">${esc(r.changed)}</span>` : ''}</span><span class="ste-say">${esc(r.say)}</span><span class="ste-d">to ${esc(day(r.asOf))}${r.warn ? `<span class="ste-sub ste-old">${esc(r.warn)}</span>` : ''}</span></summary>
<div class="ste-in"><table>${parts}</table>${r.note ? `<p>${esc(r.note)}</p>` : ''}</div></details>`;
}
export function panelHtml(envs, { now = Date.now(), open } = {}) {
  return `<div class="card ste-card"><div class="ch"><span class="lbl">The state of the market</span><span class="r muted">one line per engine</span></div>
<p class="ste-lead">Each line answers one question about the market. Tap a line to see its parts and their dates.</p>${rowsOf(envs ?? {}, now).map(r => rowHtml(r, open)).join('')}
<p class="muted ste-foot">The lines are not added into one score: we have not shown that the engines agreeing means anything more. They describe what has happened and do not say what comes next.</p></div>`;
}

// ── mount: one fetch per engine, shared by every host; signal or noise comes from its own panel's fetch ──
export const REFRESH_MS = 30 * 60_000;
let state = { at: 0, envs: {}, p: null };
const on = id => (typeof globalThis.deskSurfaceOn === 'function' ? globalThis.deskSurfaceOn(id) !== false : true);
async function getJson(url) { try { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : { ok: false, error: `the server answered ${r.status}` }; } catch { return { ok: false, error: 'the server did not answer' }; } }
export function get() {
  if (state.at && Date.now() - state.at < REFRESH_MS - 5_000) return Promise.resolve(state.envs);
  state.p ??= Promise.all([...ENGINES, ...BESIDE].map(async id => { const e = await (id === 'state-horizon' ? getHorizon() : getJson(urlOf(id))); state.envs = { ...state.envs, [id]: e?.data || !state.envs[id]?.data ? e : state.envs[id] }; fill(); }))
    .then(() => { state = { at: ENGINES.every(id => state.envs[id]?.data) ? Date.now() : 0, envs: state.envs, p: null }; return state.envs; });
  return state.p;
}
export const inner = (surface, open) => { if (!on(surface)) return ''; if (typeof document !== 'undefined' && !state.at && !state.p) get(); return panelHtml(state.envs, { open }); };
/** The one-line answer on the two Macro folds these engines feed. */
export function barLines(envs, now = Date.now()) {
  const r = Object.fromEntries(rowsOf(envs ?? {}, now).map(x => [x.id, x])), w = (id, t) => (r[id]?.word && !r[id].off ? `${t} ${low(r[id].word)}` : '');
  return { states: [w('state-risk', 'risk mood'), w('state-liquidity', 'dollar cash'), r.chain?.word ? `usual links: ${low(r.chain.word)}` : ''].filter(Boolean).join(' · '), signalnoise: r['state-horizon']?.word ? `${r['state-horizon'].word}. ${String(r['state-horizon'].say ?? '').split('. ')[0]}` : '' };
}
const bars = () => { const L = barLines(state.envs); for (const [id, t] of Object.entries(L)) { const s = t && document.querySelector(`details.mx-fold[data-fold="${id}"] > summary`); if (!s) continue; let p = s.querySelector('.mx-fold-p'); if (!p) { p = document.createElement('span'); p.className = 'mx-fold-p'; s.append(p); } if (p.textContent !== t) p.textContent = t; } };
export function fill() { bars(); try { dispatchEvent(new CustomEvent('stateengines')); } catch { /* an old browser */ } for (const h of document.querySelectorAll('[data-ste-host]')) h.innerHTML = inner(h.dataset.steHost, new Set([...h.querySelectorAll('details[open]')].map(d => d.dataset.e))); }
if (typeof document !== 'undefined') {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'js/terminal/state-engines.css'; document.head.appendChild(l);
  globalThis.stateEngines = { get, inner, fill, envs: () => state.envs, lines: () => barLines(state.envs) }; fill();
  setInterval(() => { if (!document.hidden && document.querySelector('[data-ste-host]')) get(); }, REFRESH_MS);
}
