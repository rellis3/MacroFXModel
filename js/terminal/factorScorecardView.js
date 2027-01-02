// js/terminal/factorScorecardView.js: the G10 factor scorecard at the top of the Currencies tab (after the bias record line, before the cards).
// Reads GET /api/fx-factors once a page load (the route is cached 15 minutes; js/terminal/factorScorecardCore.js builds it) and draws a compact
// heatmap: one row per currency, one column per factor z, the composite with its coverage, and LAST the desk's current bias (the Head's book,
// callOfRecord.callOfCcy) with a chip saying whether the factors agree with it. The factors are descriptive: each column carries its Evidence
// Book verdict as a small tag; the chip is a flag, never a call. A missing (404), refused or failing route draws nothing.
// The pure half (tableHtml) is tested in factorScorecardView.test.mjs; fill() is the DOM half.
import { factorRelation, zScores } from './factorScorecardCore.js';
import { shownAll } from '../core/surpriseShown.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = v => (!fin(v) ? '–' : Math.abs(v) < 0.05 ? '0.0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`);
/** What each relation says on the pill and in its hover (2026-12-29: "Factors agrees with the book", and "leans with the book" where the desk is neutral and only the factors lean). */
const REL = { agrees: ['agree', 'The factors point the same way as the desk'], disagrees: ['disagree', 'The factors point the other way to the desk'], 'stands aside': ['desk leans, factors do not', 'The desk leans; the factors do not'], leans: ['only factors lean', 'The desk is neutral; the factors lean on their own'], 'no read': ['no read', 'Too few factors, or no desk read'] };
const VERDICT_SHORT = { validated: 'validated', null: 'no effect', underpowered: 'too few', context: 'context' };
const usable = p => !!(p && p.ok && Array.isArray(p.rows) && Array.isArray(p.columns));

function evTag(list) {
  if (!list?.length) return '<span class="fxf-ev fxf-ev-none" title="No Evidence Book test of this factor: untested here.">untested</span>';
  const e = list[0], more = list.length > 1 ? ` +${list.length - 1}` : '';
  const t = list.map(x => `${x.id} (${x.verdict}, ${x.date}): ${x.claim ?? ''} ${x.use ? `Use: ${x.use}` : ''}`).join('\n\n');
  return `<span class="fxf-ev fxf-ev-${E(e.verdict)}" title="${E(`Evidence Book:\n${t}`)}">${E(VERDICT_SHORT[e.verdict] ?? e.verdict)}${more}</span>`;
}
/** The factor's own figure in the units a reader knows; the z is the small print (panel review, 1 Jan 2027: "32% cheap" says more than "+1.6"). sur = js/core/surpriseShown.js for the currency. */
export function rawText(k, f, sur = null) {
  const v = f?.value, s1 = (x, u = '', d = 0) => `${Number(Math.abs(x).toFixed(d)) === 0 ? '' : x > 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}${u}`; if (k === 'surprise') return sur ? `${s1(sur.score, '', 1)}` : ''; if (!fin(v)) return '';
  return { carry: () => `${s1(v / 100, ' pts', 2)}`, ratesMom: () => `${s1(v / 100, ' pts', 2)}`, value: () => `${Math.abs(v).toFixed(0)}% ${v > 0 ? 'cheap' : 'dear'}`, priceMom: () => s1(v, '%', 1), positioning: () => `${Math.round(v)}/100`, risk: () => s1(v, '', 2), tot: () => v.toFixed(0) }[k]?.() ?? '';
}
const HEAD = { carry: 'against the average rate', ratesMom: '2-year yield, 3 months, against the others', value: 'against its 20-year average', priceMom: '3 months, against the others', positioning: 'funds: 0 most short of it, 100 most long', surprise: 'beat and missed, 120 days', risk: 'per 1% in US shares', tot: 'export price index' };
/** The one thing about a currency furthest from normal, in words, for its card. Data surprise is left to the card's own count, and the risk beta is a trait, not a state. '' when nothing stands out. */
export function standoutSay(payload, ccy) {
  const r = usable(payload) ? payload.rows.find(x => x.ccy === ccy) : null; if (!r) return '';
  const dM = d => (/^\d{4}-\d{2}/.test(d ?? '') ? new Date(`${d.slice(0, 10).padEnd(10, '-01')}T12:00:00Z`).toLocaleDateString('en-GB', { ...(d.length > 7 ? { day: 'numeric' } : {}), month: 'short', timeZone: 'UTC' }) : ''), W = { carry: v => `its bank pays ${(Math.abs(v) / 100).toFixed(2)} points ${v > 0 ? 'more' : 'less'} than the average of the eight`, ratesMom: v => `its 2-year yield has ${v > 0 ? 'gained' : 'lost'} ${(Math.abs(v) / 100).toFixed(2)} points on the others in three months`, value: v => `it is ${Math.abs(v).toFixed(0)}% ${v > 0 ? 'cheaper' : 'dearer'} than its 20-year average after inflation`, priceMom: v => `it has ${v > 0 ? 'gained' : 'lost'} ${Math.abs(v).toFixed(1)}% against the others in three months`, positioning: v => v <= 0 || v >= 100 ? `funds are the most ${v >= 50 ? 'long' : 'short'} ${ccy} in three years` : `funds are more ${v >= 50 ? 'long' : 'short'} ${ccy} than in ${Math.round(v >= 50 ? v : 100 - v)}% of the last three years`, tot: (v, z) => `the prices of what it exports are ${z > 0 ? 'high' : 'low'} against the last three years` };
  const top = Object.entries(r.factors).filter(([k, f]) => W[k] && fin(f?.z) && fin(f.value)).sort((a, b) => Math.abs(b[1].z) - Math.abs(a[1].z))[0]; if (!top || Math.abs(top[1].z) < 1) return 'Nothing in its slow background is far from normal.';
  const t = W[top[0]](top[1].value, top[1].z); return `Furthest from normal: ${t}${top[1].asOf ? ` (${dM(top[1].asOf)})` : ''}.`;
}
function cell(z, title, raw = '', sub = '') {
  if (!fin(z)) return `<td class="fxf-c fxf-na" title="${E(title || 'no input')}">–</td>`;
  const a = Math.min(1, Math.abs(z) / 2.5) * 0.55;
  return `<td class="fxf-c ${z > 0 ? 'up' : z < 0 ? 'dn' : ''}" style="--a:${a.toFixed(2)}" title="${E(title)}">${raw ? `${E(raw)}<small>${E(sub || `z ${sg(z)}`)}</small>` : sg(z)}</td>`;
}
// the desk's currency read in bias words (it is desk commentary, untested, and never the call on a pair: owner 2026-12-22, one bias system)
const BIAS_WORD = { 2: 'strongly bullish', 1: 'bullish', 0: 'neutral', '-1': 'bearish', '-2': 'strongly bearish' };

/**
 * The board as HTML. payload = /api/fx-factors; bias = { CCY: number (−2..+2) } from the Head's book (the page's D.ccy[c].bias); '' when
 * the payload is unusable.
 */
export function tableHtml(payload, bias = {}, sur = null) {
  if (!usable(payload)) return '';
  // shown only: each surprise capped at three usual misses and dropped after 120 days; the composite keeps the registered, uncapped index
  const sz = sur ? zScores(Object.fromEntries(Object.entries(sur).map(([c, x]) => [c, x?.score ?? null]))) : null;
  const cols = payload.columns;
  const head = `<tr><th class="fxf-ccy">Ccy</th>${cols.map(c => `<th title="${E(`${c.def}\nz against: ${c.zVs}. Coverage ${c.coverage}/${c.of ?? 8}${c.missing?.length ? ` (none for ${c.missing.join(', ')})` : ''}. As of ${c.asOfFrom ?? '–'}${c.asOfTo && c.asOfTo !== c.asOfFrom ? ` to ${c.asOfTo}` : ''}.${c.inComposite ? (c.orient < 0 ? ' In the composite contrarian (sign turned).' : ' In the composite.') : ' Not in the composite.'}`)}">${E(c.label)}<small>${E(HEAD[c.key] ?? c.zVs)}</small>${evTag(c.evidence)}</th>`).join('')}<th class="fxf-comp" title="${E('Equal-weight mean of the available composite factors (oriented: positioning contrarian; risk beta left out). n/of = how many it rests on, of the composite factors that apply to the currency: 7 for AUD, NZD and CAD (terms of trade), 6 for the rest.')}">Composite<small>n/of</small>${evTag(payload.compositeEvidence)}</th><th class="fxf-bias" title="The desk run's read of the currency (desk commentary, untested; not the call on any pair), and whether the composite agrees. The factors are an input, never the call.">Desk read<small>commentary · vs factors</small></th></tr>`;
  const rows = payload.rows.map(r => {
    const comp = r.composite ?? {}, b = fin(bias?.[r.ccy]) ? bias[r.ccy] : null, rel = factorRelation(comp.z, b);
    const cells = cols.map(c => { const f = r.factors?.[c.key] ?? {}; if (c.appliesTo && !c.appliesTo.includes(r.ccy)) return `<td class="fxf-c fxf-na fxf-nap" title="${E(`${r.ccy} ${c.label}: ${f.detail || 'does not apply'}`)}">–</td>`; if (c.key === 'surprise' && sz) { const x = sur[r.ccy]; return cell(sz[r.ccy], `${r.ccy}: ${x ? `${x.beat} figures beat forecasts, ${x.miss} missed, ${x.inline} in line, since ${x.from}. Score ${x.score}: the average surprise in usual misses, newer ones counting more, none counting for more than 3.${x.mixed ? ' The count and the score point different ways: mixed.' : ''}` : 'fewer than four scored figures'}`, rawText('surprise', f, x), x ? `${x.beat} beat, ${x.miss} missed${x.mixed ? ': mixed' : ''}` : ''); } return cell(f.z, `${r.ccy} ${c.label}: ${f.detail || 'no input'}${f.asOf ? ` (as of ${f.asOf})` : ''}${fin(f.z) ? `. z ${sg(f.z)} vs ${c.zVs}.` : ''}`, rawText(c.key, f)); }).join('');
    const compCell = fin(comp.z) ? cell(comp.z, `${r.ccy} composite ${sg(comp.z)} from ${comp.n} of ${comp.of} factors`).replace('fxf-c', 'fxf-c fxf-cz').replace(/<\/td>$/, `<small> ${comp.n}/${comp.of}</small></td>`) : `<td class="fxf-c fxf-na fxf-cz" title="fewer than 3 factors">–<small> ${comp.n ?? 0}/${comp.of ?? 6}</small></td>`;
    const bw = b == null ? 'no call' : BIAS_WORD[Math.max(-2, Math.min(2, Math.round(b)))] ?? sg(b);
    const chip = `<span class="chip ev-row ev-${rel.replace(' ', '-')}${rel === 'disagrees' ? ' gold' : ''}" data-ev="${E(rel)}" title="${E(`${REL[rel]?.[1] ?? rel} (composite ${sg(comp.z)}; under ${payload.deadband ?? 0.25} either way reads as no lean). Reference, not a call.`)}">${E(REL[rel]?.[0] ?? rel)}</span>`;
    return `<tr><th scope="row" class="fxf-ccy">${E(r.ccy)}</th>${cells}${compCell}<td class="fxf-b"><span class="fxf-bw">${E(bw)}</span><br>${chip}</td></tr>`;
  }).join('');
  // a bracket of Evidence Book ids in a note ("(g10-2y-gap-l20h5, rate-diff-xsmom)") is a count to hover, not a list of ids to read (site review 2026-12-29)
  const hov = globalThis.deskIdsToHover ?? (x => x);
  const notes = (payload.notes ?? []).map(n => hov(E(n))).join(' ');
  return `<div class="card fxf" data-fxf-board><div class="hhead"><span class="lbl">G10 factor scorecard · each factor in its own units, descriptive</span><span class="muted fxf-at">${E(payload.at ? `reference, not a lean · built ${new Date(payload.at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London` : '')}</span></div>
<div class="fxf-box"><table class="fxf-t"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<p class="muted fxf-foot">${E(payload.label ?? '')} The large figure is the factor itself; the shading and the small z say how far that is from normal. ${sur ? 'Data surprise here caps each figure at 3 usual misses and drops those older than 120 days; the composite still uses the uncapped index it was registered with. ' : ''}Hover a cell for its input and as-of date, a header for the definition and the evidence. ${notes}</p></div>`;
}

/** The capped score from the surprise store the page's stories already hold; null before it is in, and the board then prints the index as it came. */
const surNow = () => { const r = globalThis.deskStoryInputs?.()?.sz?.data?.releases; return r ? shownAll(r, Date.now()) : null; };
let P = null, asked = false, lastRoot = null, lastBias = {};
export function fill(root = document, ccy = null) {
  if (ccy) lastBias = Object.fromEntries(Object.entries(ccy).map(([k, v]) => [k, v?.bias == null || !Number.isFinite(+v.bias) ? null : +v.bias]));
  if (root) lastRoot = root;
  if (!P) return;
  (lastRoot ?? document).querySelectorAll?.('[data-fxf]').forEach(el => { el.innerHTML = tableHtml(P, lastBias, surNow()); });
  (lastRoot ?? document).querySelectorAll?.('[data-ccy-standout]').forEach(el => { el.textContent = standoutSay(P, el.dataset.ccyStandout); });
}
async function load() {
  if (asked) return; asked = true;
  const A = globalThis.deskAccessState;
  if (A && A.role === 'viewer' && typeof A.mayCall === 'function' && !A.mayCall('GET', '/api/fx-factors')) return;
  try { const r = await fetch('/api/fx-factors', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (usable(j)) { P = j; fill(); globalThis.ccyWhyFill?.(); } } catch { /* no board */ }
}
if (typeof document !== 'undefined') {
  if (!document.getElementById('fxfCss')) { const l = document.createElement('link'); l.id = 'fxfCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/factor-scorecard.css'; document.head.appendChild(l); }
  globalThis.fxFactorsFill = (root, ccy) => { fill(root, ccy); load(); if (!surNow()) globalThis.deskStoryLoad?.().then?.(() => fill()).catch?.(() => {}); };
  /** the payload, for the live-figures check on the desk's sentences (js/terminal/liveFigures.js) */
  globalThis.fxFactorsData = () => P;
  /** for a render check from fixed data (no route): draw this payload. */
  globalThis.fxFactorsSet = p => { if (usable(p)) { P = p; fill(); } };
}
