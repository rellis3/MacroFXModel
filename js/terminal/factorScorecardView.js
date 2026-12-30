// js/terminal/factorScorecardView.js: the G10 factor scorecard at the top of the Currencies tab (after the bias record line, before the cards).
// Reads GET /api/fx-factors once a page load (the route is cached 15 minutes; js/terminal/factorScorecardCore.js builds it) and draws a compact
// heatmap: one row per currency, one column per factor z, the composite with its coverage, and LAST the desk's current bias (the Head's book,
// callOfRecord.callOfCcy) with a chip saying whether the factors agree with it. The factors are descriptive: each column carries its Evidence
// Book verdict as a small tag; the chip is a flag, never a call. A missing (404), refused or failing route draws nothing.
// The pure half (tableHtml) is tested in factorScorecardView.test.mjs; fill() is the DOM half.
import { factorRelation } from './factorScorecardCore.js';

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
function cell(z, title) {
  if (!fin(z)) return `<td class="fxf-c fxf-na" title="${E(title || 'no input')}">–</td>`;
  const a = Math.min(1, Math.abs(z) / 2.5) * 0.55;
  return `<td class="fxf-c ${z > 0 ? 'up' : z < 0 ? 'dn' : ''}" style="--a:${a.toFixed(2)}" title="${E(title)}">${sg(z)}</td>`;
}
// the desk's currency read in bias words (it is desk commentary, untested, and never the call on a pair: owner 2026-12-22, one bias system)
const BIAS_WORD = { 2: 'strongly bullish', 1: 'bullish', 0: 'neutral', '-1': 'bearish', '-2': 'strongly bearish' };

/**
 * The board as HTML. payload = /api/fx-factors; bias = { CCY: number (−2..+2) } from the Head's book (the page's D.ccy[c].bias); '' when
 * the payload is unusable.
 */
export function tableHtml(payload, bias = {}) {
  if (!usable(payload)) return '';
  const cols = payload.columns;
  const head = `<tr><th class="fxf-ccy">Ccy</th>${cols.map(c => `<th title="${E(`${c.def}\nz against: ${c.zVs}. Coverage ${c.coverage}/${c.of ?? 8}${c.missing?.length ? ` (none for ${c.missing.join(', ')})` : ''}. As of ${c.asOfFrom ?? '–'}${c.asOfTo && c.asOfTo !== c.asOfFrom ? ` to ${c.asOfTo}` : ''}.${c.inComposite ? (c.orient < 0 ? ' In the composite contrarian (sign turned).' : ' In the composite.') : ' Not in the composite.'}`)}">${E(c.label)}<small>${E(c.zVs)}</small>${evTag(c.evidence)}</th>`).join('')}<th class="fxf-comp" title="${E('Equal-weight mean of the available composite factors (oriented: positioning contrarian; risk beta left out). n/of = how many it rests on, of the composite factors that apply to the currency: 7 for AUD, NZD and CAD (terms of trade), 6 for the rest.')}">Composite<small>n/of</small>${evTag(payload.compositeEvidence)}</th><th class="fxf-bias" title="The desk run's read of the currency (desk commentary, untested; not the call on any pair), and whether the composite agrees. The factors are an input, never the call.">Desk read<small>commentary · vs factors</small></th></tr>`;
  const rows = payload.rows.map(r => {
    const comp = r.composite ?? {}, b = fin(bias?.[r.ccy]) ? bias[r.ccy] : null, rel = factorRelation(comp.z, b);
    const cells = cols.map(c => { const f = r.factors?.[c.key] ?? {}; if (c.appliesTo && !c.appliesTo.includes(r.ccy)) return `<td class="fxf-c fxf-na fxf-nap" title="${E(`${r.ccy} ${c.label}: ${f.detail || 'does not apply'}`)}">–</td>`; return cell(f.z, `${r.ccy} ${c.label}: ${f.detail || 'no input'}${f.asOf ? ` (as of ${f.asOf})` : ''}${fin(f.z) ? `. z ${sg(f.z)} vs ${c.zVs}.` : ''}`); }).join('');
    const compCell = fin(comp.z) ? cell(comp.z, `${r.ccy} composite ${sg(comp.z)} from ${comp.n} of ${comp.of} factors`).replace('fxf-c', 'fxf-c fxf-cz').replace(/<\/td>$/, `<small> ${comp.n}/${comp.of}</small></td>`) : `<td class="fxf-c fxf-na fxf-cz" title="fewer than 3 factors">–<small> ${comp.n ?? 0}/${comp.of ?? 6}</small></td>`;
    const bw = b == null ? 'no call' : BIAS_WORD[Math.max(-2, Math.min(2, Math.round(b)))] ?? sg(b);
    const chip = `<span class="chip ev-row ev-${rel.replace(' ', '-')}${rel === 'disagrees' ? ' gold' : ''}" data-ev="${E(rel)}" title="${E(`${REL[rel]?.[1] ?? rel} (composite ${sg(comp.z)}; under ${payload.deadband ?? 0.25} either way reads as no lean). Reference, not a call.`)}">${E(REL[rel]?.[0] ?? rel)}</span>`;
    return `<tr><th scope="row" class="fxf-ccy">${E(r.ccy)}</th>${cells}${compCell}<td class="fxf-b"><span class="fxf-bw">${E(bw)}</span><br>${chip}</td></tr>`;
  }).join('');
  // a bracket of Evidence Book ids in a note ("(g10-2y-gap-l20h5, rate-diff-xsmom)") is a count to hover, not a list of ids to read (site review 2026-12-29)
  const hov = globalThis.deskIdsToHover ?? (x => x);
  const notes = (payload.notes ?? []).map(n => hov(E(n))).join(' ');
  return `<div class="card fxf" data-fxf-board><div class="hhead"><span class="lbl">G10 factor scorecard · z-scores, descriptive</span><span class="muted fxf-at">${E(payload.at ? `reference, not a lean · built ${new Date(payload.at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London` : '')}</span></div>
<div class="fxf-box"><table class="fxf-t"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<p class="muted fxf-foot">${E(payload.label ?? '')} Hover a cell for its input and as-of date, a header for the definition and the evidence. ${notes}</p></div>`;
}

let P = null, asked = false, lastRoot = null, lastBias = {};
export function fill(root = document, ccy = null) {
  if (ccy) lastBias = Object.fromEntries(Object.entries(ccy).map(([k, v]) => [k, v?.bias == null || !Number.isFinite(+v.bias) ? null : +v.bias]));
  if (root) lastRoot = root;
  if (!P) return;
  (lastRoot ?? document).querySelectorAll?.('[data-fxf]').forEach(el => { el.innerHTML = tableHtml(P, lastBias); });
}
async function load() {
  if (asked) return; asked = true;
  const A = globalThis.deskAccessState;
  if (A && A.role === 'viewer' && typeof A.mayCall === 'function' && !A.mayCall('GET', '/api/fx-factors')) return;
  try { const r = await fetch('/api/fx-factors', { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (usable(j)) { P = j; fill(); globalThis.ccyWhyFill?.(); } } catch { /* no board */ }
}
if (typeof document !== 'undefined') {
  if (!document.getElementById('fxfCss')) { const l = document.createElement('link'); l.id = 'fxfCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/factor-scorecard.css'; document.head.appendChild(l); }
  globalThis.fxFactorsFill = (root, ccy) => { fill(root, ccy); load(); };
  /** the payload, for the live-figures check on the desk's sentences (js/terminal/liveFigures.js) */
  globalThis.fxFactorsData = () => P;
  /** for a render check from fixed data (no route): draw this payload. */
  globalThis.fxFactorsSet = p => { if (usable(p)) { P = p; fill(); } };
}
