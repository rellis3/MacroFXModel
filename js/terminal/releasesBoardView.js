/**
 * Desk Terminal, Macro tab: "Releases and who is positioned" (HTML). Numbers from js/releasesBoardCore.js (/api/releases-board); drawings from
 * boardViz.js. Tokens only.
 *
 * Wording is fixed by the Evidence Book: say who is positioned and which side would have to act on a surprise against it; do not say which way
 * price goes. The one registered finding (price drifted a little against a crowded book on release days, 2018-2025) is stated with its size and
 * its status (a hypothesis awaiting held-out years), next to the null that a crowded book does not make the day wider.
 */
import { ordinal } from './ordinal.js';
import { describeReleases, londonTime, ord, CROWD_HI, CROWD_LO, SITE_CROWD_HI, SITE_CROWD_LO, crowdWord } from '../releasesBoardCore.js';
import { pctRails, esc, fin } from './boardViz.js';
import { chipFor } from './corrEvidence.js';
import { ownerLink, ownerOnly } from './links.js';
import { nextCotRelease } from '../cotState.js';
import { cardFold } from './macroSubtabs.js';

const sg = (v, d = 0) => (!fin(v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);
const FLAG = { US: 'US', EU: 'EU', DE: 'DE', GB: 'UK', JP: 'JP', AU: 'AU', NZ: 'NZ', CA: 'CA', CH: 'CH', CN: 'CN' };
/** The home pair of each country and whether the reaction layer measures it (js/releaseScorecard.js COUNTRY_INSTRUMENTS holds gold, the S&P, EUR/USD and USD/JPY only). */
const HOME = { CA: 'USD/CAD', AU: 'AUD/USD', NZ: 'NZD/USD', GB: 'GBP/USD', CH: 'USD/CHF', CN: 'USD/CNH' };
/** The label in words: "in line" beside gold −0.69% read as "gold did not move" (2026-12-29); it means usual for a surprise of that size. */
const WORDS = { 'in line': 'usual for its size', 'priced in': 'smaller, priced in', underreaction: 'smaller than usual', overreaction: 'bigger than usual', opposite: 'the other way' };
const LAB = { 'in line': '', 'priced in': 'pur', underreaction: 'gold', overreaction: 'gold', opposite: 'dn' };

function positionCard(rb) {
  if (!rb.positions?.length) return '';
  const rows = rb.positions.map(p => ({ label: p.ccy, value: p.side ? `${crowdWord(p)} ${p.side}` : 'mid-range', pct: p.pct }));
  return `<div class="card"><div class="ch"><span class="lbl">Who is positioned · leveraged funds, long the currency</span><span class="r muted">COT ${esc(String(rb.cotDate ?? '').slice(0, 10))}${(n => (n?.release ? ` · next report ${n.release < new Date().toISOString().slice(0, 10) ? `was due ${esc(n.release)}, not in yet` : `due ${esc(n.release)}`}` : ''))(nextCotRelease(String(rb.cotDate ?? '').slice(0, 10)))}</span></div>
${pctRails(rows, { w: 560, marks: [CROWD_LO, 50, CROWD_HI], rightW: 150 })}
<p class="muted bv-note">Each marker is the currency's net position as a share of open interest, ranked against its own history (100 = the most long it has been). "Crowded" is the site's one rule, the same as the Today tile and the Trader's read: past the ${ordinal(SITE_CROWD_LO)} or ${ordinal(SITE_CROWD_HI)} percentile with the position on that side. A book past the ${ordinal(CROWD_LO)} or ${ordinal(CROWD_HI)} but not that far is "leaning": that wider line is the one the registered release-day study used. The tick marks are the ${ordinal(CROWD_LO)}, the middle and the ${ordinal(CROWD_HI)}. This panel ranks leveraged funds only, so its percentile can differ from the Positioning tab's. "Long" always means long the currency (the yen, Canadian dollar and Swiss franc futures are quoted the other way round). There is no dollar row: these seven are all held against the dollar, and the dollar index future is on Chain, Global read.</p></div>`;
}

function relRow(r) {
  const p = r.pos;
  const prints = r.prints.slice(0, 3).map(x => `${esc(x.event)}${x.actual != null ? ` <b class="mono">${esc(x.actual)}</b>` : ''} <span class="muted mono" style="font-size:11px">${x.estimate != null ? `est ${esc(x.estimate)}` : ''}${x.prev != null ? ` prev ${esc(x.prev)}` : ''}</span>`).join('<br>');
  const crowd = p?.crowded ? `<span class="chip gold" title="${crowdWord(p) === 'crowded' ? 'a crowded book (past the 10th or 90th percentile)' : 'a leaning book (past the 20th or 80th percentile, not past the 10th or 90th the site calls crowded)'}: the side that has to act on a surprise against it">${esc(r.ccy)} ${crowdWord(p)} ${esc(p.side)} · ${ord(p.pct)}</span>` : p ? `<span class="chip" title="not crowded">${esc(r.ccy)} ${ord(p.pct)} pct</span>` : `<span class="muted" style="font-size:11px">${r.ccy === 'USD' ? 'no dollar row in this study: its seven currencies are all held against the dollar' : 'no position data for this currency'}</span>`;
  const t = r.typical?.spike ? `<span class="mono">${r.typical.spike.toFixed(1)}×</span> <span class="muted" style="font-size:11px">a normal half-hour${r.typical.events ? `, ${r.typical.events} events` : ''}</span>` : '<span class="muted" style="font-size:11px">not measured for this release</span>';
  return `<tr class="${r.done ? 'bv-done' : ''}"><td class="mono">${esc(londonTime(r.ms))}${r.done ? ' <span class="chip">out</span>' : ''}${r.about ? ` <span class="chip" title="no published list carries this date yet: worked out from the release's own past dates or rule${r.marginDays ? `, give or take ${r.marginDays} day${r.marginDays === 1 ? '' : 's'}` : ''}">about</span>` : ''}</td><td><b>${esc(FLAG[r.country] ?? r.country)}</b></td><td>${prints}</td><td>${crowd}</td><td>${t}</td></tr>`;
}
function releasesCard(rb) {
  const rows = rb.releases.map(relRow).join('');
  return `<div class="card"><div class="ch"><span class="lbl">High-impact releases · the next ten days, with who is positioned and the usual size</span><span class="r muted">times London</span></div>
${rows ? `<div class="scroll"><table><thead><tr><th>When</th><th></th><th>Release</th><th>Positioning</th><th>Typical 30-minute move</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No high-impact release is on the calendar for the next ten days.</p>'}
<p class="muted bv-note">"Typical 30-minute move" is the Event Book's median for that release, in multiples of an ordinary half-hour at the same clock (size is what the desk has shown is learnable). A crowded currency is the side that would have to act if the print surprises against it: this says who is exposed, not which way price will go. On 2018-2025 release days price drifted slightly against a crowded book (about 6% of a day's range, before costs); that is a hypothesis awaiting held-out years, and the day was not wider.</p></div>`;
}

function mk(m) {
  return `<span style="display:flex;gap:6px;align-items:center;flex-basis:100%;min-width:0"><span class="chip ${LAB[m.label30] ?? ''}" style="white-space:nowrap" title="${esc(m.label)} 30 minutes after: ${sg(m.m30, 2)}${esc(m.unit)}${m.label240 ? `; 4 hours: ${sg(m.m240, 2)}${esc(m.unit)} (${esc(m.label240)})` : ''}">${esc(m.label)} ${sg(m.m30, 2)}${esc(m.unit)}</span><span class="muted" style="font-size:11px">${m.label30 ? `${esc(WORDS[m.label30] ?? m.label30)}${fin(m.m240) ? ' · ' : ''}` : ''}${fin(m.m240) ? `4h ${sg(m.m240, 2)}${esc(m.unit)}${m.label240 ? `, ${esc(WORDS[m.label240] ?? m.label240)}` : ''}` : ''}</span></span>`;
}
function recentCard(rb) {
  if (!rb.recent?.length) return '';
  // what a row was judged on, said on the row: the home pair is not measured for these countries, and two countries that printed in the same minute share one move
  const on = x => { const h = HOME[x.country], ms = x.markets ?? [], twin = rb.recent.filter(y => y !== x && y.ms === x.ms).map(y => FLAG[y.country] ?? y.country);
    return [h ? (ms.length ? `Judged on ${ms.map(m => m.label).join(', ')}: ${h} is not measured here` : `No market measured: ${h} is not held here`) : '', twin.length ? `same minute as the ${twin.join(' and ')} release, so this move belongs to both` : ''].filter(Boolean).join('; '); };
  const rows = rb.recent.map(x => `<tr><td class="mono" style="white-space:nowrap">${esc(londonTime(x.ms))}</td><td><b>${esc(FLAG[x.country] ?? x.country)}</b></td><td>${esc(x.event)}<br><span class="muted mono" style="font-size:11px">${x.actual != null ? `${esc(x.actual)} vs ${esc(x.estimate ?? '?')}` : ''}</span></td><td class="mono ${x.direction === 'above' ? 'gold' : x.direction === 'below' ? 'pur' : ''}" style="white-space:nowrap">${esc(x.direction ?? '–')}${x.z != null ? ` <span class="muted" title="the site's one surprise z: + = stronger economy, against this release's earlier prints only">z ${sg(x.z, 1)}</span>` : ''}</td><td><div class="bv-chips">${x.markets.map(mk).join('')}</div>${on(x) ? `<div class="muted" style="font-size:11px;margin-top:3px">${esc(on(x))}.</div>` : ''}</td></tr>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">What the last releases did</span><span class="r muted">30 minutes after the print</span></div>
<div class="scroll"><table><thead><tr><th>When</th><th></th><th>Release</th><th>Against consensus</th><th>Markets, 30 min after</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted bv-note">Each reaction is judged only against earlier releases of its own kind for a surprise of that sign and size ("usual for its size", "smaller, priced in", "bigger than usual", "smaller than usual", "the other way"); no label means too few earlier ones. A label describes that one move, it is not a forecast.</p></div>`;
}

const SEG = ['in line', 'priced in', 'underreaction', 'overreaction', 'opposite'];
const SEGC = { 'in line': 'var(--line3)', 'priced in': 'var(--pur2)', underreaction: 'var(--gold2)', overreaction: 'var(--gold)', opposite: 'var(--dn)' };
function regimeCard(rb) {
  if (!rb.regimes?.length) return '';
  const rows = rb.regimes.map(r => {
    const L = r.m30.labels, tot = SEG.reduce((s, k) => s + (L[k] ?? 0), 0) || 1;
    return `<div class="bv-reg"><span class="bv-zl"><b>${esc(r.regime)}</b> <span class="muted">${r.n} releases</span></span><div class="bv-stack" title="${esc(SEG.map(k => `${k} ${L[k] ?? 0}`).join(' · '))}">${SEG.map(k => `<i style="width:${((L[k] ?? 0) / tot * 100).toFixed(1)}%;background:${SEGC[k]}"></i>`).join('')}</div><span class="mono muted bv-zv" style="white-space:nowrap;font-size:11px" title="releases with enough earlier ones of their kind to be judged">${tot}</span></div>`;
  }).join('');
  const N = rb.regimes.reduce((s, r) => s + (r.n ?? 0), 0), J = rb.regimes.reduce((s, r) => s + SEG.reduce((a, k) => a + (r.m30.labels[k] ?? 0), 0), 0);
  const sh = rb.regimes.filter(r => fin(r.m30.asExpected)).map(r => ({ w: r.regime, v: Math.round(r.m30.asExpected * 100), n: r.m30.nDirectional })), lo = Math.min(...sh.map(x => x.v)), hi = Math.max(...sh.map(x => x.v));
  const finding = sh.length >= 2 ? `<p style="font-size:13px;margin:8px 0 0">${hi - lo <= 5 ? 'The regime makes little difference' : 'The share differs by regime'}: ${sh.map(x => `${x.v}%${fin(x.n) ? ` of ${x.n}` : ''} as expected when ${x.w}`).join(', ')}.</p>` : '';
  return `<div class="card"><div class="ch"><span class="lbl">How releases ran, by volatility regime</span><span class="r muted">30 minutes after · ${N} releases, ${J} with enough history to judge (the count at the right of each bar)</span></div>${rows}${finding}
<div class="bv-legend">${SEG.map(k => `<span><i class="bv-dot" style="background:${SEGC[k]}"></i>${esc(WORDS[k] ?? k)}</span>`).join('')}</div>
<p class="muted bv-note">The VIX close before the release sets the regime (calm under 16, stressed from 24). "As expected" counts only the releases with a clear direction to expect, a smaller set than the bars, so it cannot be read off them. Most reactions are the usual size for the surprise. History with its count, not a forecast.</p></div>`;
}

function legsCard(rb) {
  const f = rb.frontEnds; if (!f?.rows?.length) return '';
  const chg = (v, r) => `<td class="n mono">${fin(v) ? `${sg(v, r.unit === 'bp' ? 1 : 2)}${esc(r.unit ?? '')}` : '<span class="muted" title="the change would reach back into the contract before this one, so it is left out">new contract</span>'}</td>`;
  return `<div class="card"><div class="ch"><span class="lbl">Front-end rate legs · event-day context</span><span class="r muted">${f.asOf ? `newest bar ${esc(londonTime(Date.parse(f.asOf)))} London, each leg's own at the right` : ''}${f.stale ? ' <span class="chip gold">stale</span>' : ''}</span></div>
<div class="scroll"><table><thead><tr><th>Leg</th><th>Area</th><th>Figure is</th><th class="n">1 day</th><th class="n">5 days</th><th class="n">Last bar</th></tr></thead><tbody>${f.rows.map(r => `<tr><td>${esc(r.label)}</td><td class="muted">${esc(r.area)}</td><td class="muted" style="font-size:11px">${r.unit === 'bp' ? 'implied rate' : 'price'}</td>${chg(r.d1, r)}${chg(r.d5, r)}<td class="n mono muted" style="font-size:11px;white-space:nowrap">${r.asOf ? esc(londonTime(r.asOf)) : '–'}${r.stale ? ' <span class="chip gold" title="its newest bar is from an earlier day than the rest: the exchange was shut or the feed has not delivered one. The change shown is that day\'s">earlier day</span>' : ''}</td></tr>`).join('')}</tbody></table></div>
<p class="muted bv-note">Rate futures are the change in the implied rate in basis points (up = higher rates priced); bond futures are the change in price in percent (down = higher yields). Each contract is the one trading now and changes by the exchange's roll dates; "1 day" is from the previous session's last bar to the time at the right. They show where the front end and the bonds sit against one and five days ago: the backdrop going into the next data. Context for the releases, not a lean.</p></div>`;
}

/** The whole board. rb = /api/releases-board. extra.sayAbove: the sentence is printed at the top of the section; extra.lines = the fold bars' previews. */
export function boardHtml(rb, extra = {}) {
  const lines = extra.lines ?? {};
  const head = `<div class="sec"><h2>Releases and who is positioned</h2><span class="lbl">the week's high-impact data against the crowd in each currency, the usual size of the move and what the last releases did · context, not a signal</span></div>`;
  if (!rb?.ok) return `<div class="sfc" data-surface="panel.macro.releases">${head}<div class="card"><p class="muted">${esc(rb?.error ?? 'not loaded yet')}.</p></div></div>`;
  const say = describeReleases(rb);
  const ev = [
    chipFor('positioning-into-release-direction', 'Price drifted slightly against a crowded book on release days: passed as registered, awaiting held-out years.', undefined, { name: 'price against a crowded book on release days', word: 'PASSED ONCE, NOT YET CONFIRMED', cls: 'gold' }),
    chipFor('positioning-into-release-range', 'A crowded book does not make a release day wider.', undefined, { name: 'a crowded book does not make the day wider' }),
    chipFor('event-impact-map', 'The size of the 30-minute move per release.', undefined, { word: 'DESCRIPTIVE, NOT AUDITED', cls: '', name: 'the size of the 30-minute move per release' }),
    chipFor('surprise-size', 'Whether a bigger surprise gives a bigger move is not settled: do not scale the range by the size of the surprise.', undefined, { word: 'TOO FEW CASES', cls: 'gold', name: 'does a bigger surprise give a bigger move?' }),
  ].filter(Boolean).join('');
  const stamp = `<div class="bv-stamp"><span class="lbl">Evidence Book</span>${ev}<span class="muted">How big a release usually is can be measured; which way it goes has not been shown: the board shows who is exposed and how big the move usually is, never which way.</span></div>`;
  const links = ownerOnly(` ${ownerLink('event-response.html', 'Event Response page')} · ${ownerLink('release-reaction.html', 'Release Reaction page')} · ${ownerLink('cot-extremes.html', 'COT page')}.`);
  return `<div class="sfc" data-surface="panel.macro.releases">${head}
${stamp}${say && !extra.sayAbove ? `<div class="card bv-say"><p>${esc(say)}</p></div>` : ''}
<div class="grid g2" style="margin-top:14px;align-items:start">${releasesCard(rb)}${positionCard(rb)}</div>
${cardFold('lastreleases', 'What the last releases did', recentCard(rb), lines.lastreleases ?? '')}${cardFold('ratelegs', 'Front-end rate legs: what rate futures and bonds did going into the data', legsCard(rb), lines.ratelegs ?? '')}${cardFold('releaseregimes', 'How releases ran, by volatility regime (study background)', regimeCard(rb), lines.releaseregimes ?? '')}
<p class="muted bv-note" style="margin-top:8px">${links}</p></div>`;
}
