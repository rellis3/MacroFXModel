// js/terminal/macroBiasCard.js: THE MACRO BIAS as the page prints it (owner, 2026-12-30: "Yes, build the macro bias"). Pure: takes /api/core/macro-bias (js/core/macroBias.js) and
// returns the card for Today and the one line for Pair. Nothing is worked out here: the lean, its facts and how much macro has driven the market are the core's.
// A description the owner weighs, not a signal: no entry, no size, and the word is "leans", never long or short. Tested in macroBiasCard.test.mjs.
import { esc } from './worldStoryCore.js';
import { leansOn } from './leansOff.js';
import { plainLean } from './todayPlain.js';

const asOfDay = d => (/^\d{4}-\d{2}-\d{2}/.test(String(d ?? '')) ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'an older day');
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), hm = t => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
const WORD = { up: '\u25B2 leans up', down: '\u25BC leans down', mixed: 'mixed', none: 'no lean' }, rank = r => (r.lean === 'up' || r.lean === 'down' ? (r.clear ? 0 : 1) : r.lean === 'mixed' ? 2 : 3);
const join = xs => xs.map((x, i) => (i ? x : cap(x))).join('; ') + '.';
/** The facts in one or two sentences: what points the way of the lean first, then what points the other way. */
export function factsOf(r) {
  const a = r.lean === 'down' ? r.against : r.for, b = r.lean === 'down' ? r.for : r.against;
  if (r.lean === 'mixed') return `Up: ${r.for.join('; ')}. Down: ${r.against.join('; ')}.`;
  if (r.lean === 'none') return r.neither?.length ? join(r.neither.slice(0, 1)) : 'No fact here points either way.';
  return `${join(a)}${b.length ? ` Against it: ${b.join('; ')}.` : ''}`;
}
const chip = r => `<span class="chip ${r.lean === 'up' ? 'up' : r.lean === 'down' ? 'dn' : ''}">${WORD[r.lean]}</span>`;
export const stampOf = d => (d?.frozenAt ? `set at ${hm(d.frozenAt)} London` : 'working version, set at 08:00 London on weekdays');
/** Is the market going the way of the lean today? Under 0.3 of its usual reach it has hardly moved. */
const todayOf = (r, live) => { const m = live?.[r.id], up = r.lean === 'up' ? 1 : r.lean === 'down' ? -1 : 0; if (!up || !Number.isFinite(m?.chgPct)) return ''; const still = Number.isFinite(m.nowU) ? Math.abs(m.nowU) < 0.3 : Math.abs(m.chgPct) < 0.05; return still ? 'today: hardly moved' : Math.sign(m.chgPct) === up ? 'today: going that way' : 'today: going the other way'; };
/** How much macro has driven it, in words that say which part of macro (31 Dec 2026: "a lot" on EUR/USD was mostly the dollar, which is half of the pair). */
export const mattersSay = m => { const dol = /mostly the dollar/.test(m.text ?? ''), pct = m.pct == null ? '' : ` (${m.pct}% of its daily moves over three months went with the dollar, yields and mood)`; return m.word === 'a lot' || m.word === 'some' ? `Lately ${m.word === 'a lot' ? 'it has mostly moved' : 'some of its moves have gone'} with ${dol ? 'the dollar in general' : /mostly risk mood/.test(m.text ?? '') ? 'the mood in markets' : /mostly yields/.test(m.text ?? '') ? 'yields' : 'these forces'}${pct}.` : m.word === 'little' ? `Lately little of its movement has gone with these forces${pct}.` : ''; };
const NOYLD = m => (/no steady link/.test(m.text ?? '') ? ' It has not followed yields steadily, so when yields fit a day\u2019s move, treat them as a likely reason, not a proven one.' : '');
const nowChip = (r, c, d) => (c ? `<span class="chip ${c.now === 'up' ? 'up' : c.now === 'down' ? 'dn' : ''}">now ${WORD[c.now].replace(/^\W+/, '')}</span><small>${WORD[c.was].replace(/^\W+/, '').replace(/^leans/, 'leaned')}${d.frozenAt ? ` at ${hm(d.frozenAt)}` : ' this morning'}</small>` : `${chip(r)}${r.clear ? '<small>facts agree</small>' : ''}`);
const line = (r, live, c = null, d = {}) => `<div class="mbi-r" data-fxm-open="${esc(r.id)}" tabindex="0" title="Open ${esc(r.name)} on the Pair page"><div class="mbi-m"><b>${esc(r.name)}</b>${nowChip(r, c, d)}${c ? '' : (t => (t ? `<small>${t}</small>` : ''))(todayOf(r, live))}</div>
<div class="mbi-t">${esc(plainLean(r) ?? factsOf(r))}${r.crowd ? ` <b>${esc(String(r.crowd.text).split('. ')[0].replace(/\.$/, ''))}.</b>` : ''}</div><div class="mbi-d" title="${esc(r.matters.text)}"><b>${esc(r.matters.word)}</b>${/mostly the dollar/.test(r.matters.text ?? '') ? '<small>mostly the dollar</small>' : ''}${r.matters.pct == null ? '' : `<span class="mono"> ${r.matters.pct}%</span>`}${r.matters.stale ? `<small>as of ${esc(asOfDay(r.matters.asOf))}</small>` : ''}</div></div>`;
export function biasHtml(env, live = null) {
  const d = env?.data, rows = d?.rows; if (!env?.ok || !rows?.length) return '';
  const s = [...rows].sort((a, b) => rank(a) - rank(b)), yes = s.filter(r => rank(r) < 2), no = s.filter(r => rank(r) >= 2);
  const by = new Map((d.changed ?? []).map(c => [c.name, c])), one = r => line(r, live, by.get(r.name), d), moved = by.size ? '<p class="mbi-c">Where a lean says \u201Cnow\u201D, newer facts have changed it since the morning. The morning\u2019s lean is the one kept in Record.</p>' : '';
  return `<div class="card fxm mbi"><div class="fxm-h"><span class="lbl">Which way the macro facts lean</span><span class="chip">a guide to weigh, not a signal</span><span class="r muted">${esc(stampOf(d))}</span></div>
<div class="mbi-r mbi-h"><span>Market</span><span>Why</span><span title="How much of its daily moves over about three months went with yields, the dollar and risk mood">Macro drives it</span></div>
${yes.map(one).join('') || '<p class="muted">No market has a lean this morning.</p>'}
${no.length ? `<details class="mbi-n" data-keep="nolean"><summary>No clear lean: ${esc(no.map(r => `${r.name}${r.lean === 'mixed' ? ' (mixed)' : ''}`).join(', '))}</summary>${no.map(one).join('')}</details>` : ''}${moved}
<details class="tdy-n" data-keep="lean"><summary>The facts and figures behind each lean</summary>${s.map(r => `<p class="fxm-foot"><b>${esc(r.name)}</b> ${esc(factsOf(r))}</p>`).join('')}<p class="muted fxm-foot">Each kind of fact has one vote: rates over a month, the last data surprise, the mood, and oil or metals. We tested this lean on 2,074 past mornings (2018 to 2026) in the seven dollar pairs: taking its side lost money after costs, held for the day or for a week. It says where the facts point, not where price goes.${d.missing?.length ? ` Not loaded: ${esc(d.missing.join(', '))}.` : ''} Its score is kept in Record.</p></details></div>`;
}
/** The one line on the Pair page, or '' when the market is not on the list. */
export function biasLine(env, id) {
  const r = env?.ok ? env.data?.rows?.find(x => x.id === id) : null; if (!r) return '';
  // off the main pages (owner, 2027-01-01): what has driven the pair, and a crowd into a release, are facts and stay; which way it leans is in Record
  if (!leansOn()) return `${esc((mattersSay(r.matters) + NOYLD(r.matters)).trim())}${r.matters.stale ? ` (Measured to ${esc(asOfDay(r.matters.asOf))}.)` : ''}${r.crowd ? ` <b>${esc(r.crowd.text)}</b>` : ''}`.trim();
  return `${chip(r)} <span class="muted">(${esc(stampOf(env.data))})</span> ${esc(plainLean(r) ?? factsOf(r))} ${esc(mattersSay(r.matters) + NOYLD(r.matters))}${r.matters.stale ? ` (Measured to ${esc(asOfDay(r.matters.asOf))}.)` : ''}${r.crowd ? ` <b>${esc(r.crowd.text)}</b>` : ''}`;
}
export const CSS = `
.mbi { margin-bottom: 14px; }
.mbi-r { display: grid; grid-template-columns: 116px minmax(0, 1fr) 92px; gap: 4px 14px; align-items: start; padding: 9px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx2); cursor: pointer; }
.mbi-r:hover { background: var(--bg2); } .mbi-r:focus-visible { outline: 2px solid var(--pur2); outline-offset: -2px; }
.mbi-h, .mbi-h:hover { margin-top: 10px; padding: 6px 0; border-top: 0; cursor: default; background: none; font: 600 10px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--tx3); }
.mbi-m b { display: block; font-size: 14px; color: var(--tx); } .mbi-r small { display: block; font-size: 11px; color: var(--tx3); } .mbi-t b { color: var(--gold); font-weight: 600; } .mbi-d b { color: var(--tx); }
.mbi-n { border-top: 1px solid var(--line); } .mbi-n summary { padding: 10px 0; cursor: pointer; font: 400 13.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; color: var(--tx2); } .mbi-c { margin: 10px 0 0; font-size: 13.5px; color: var(--gold); }
@media (max-width: 700px) { .mbi-r { grid-template-columns: minmax(0, 1fr) auto; } .mbi-t { grid-column: 1 / -1; grid-row: 2; } .mbi-r.mbi-h { display: none; } .mbi-d::before { content: 'macro: '; color: var(--tx3); font-size: 11px; } .mbi-m b { display: inline; margin-right: 8px; } }
`;
