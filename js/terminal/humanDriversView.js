/**
 * The "What drives this" panel body, written for people (the Pair page and each card's modal).
 * Input is cardDrivers() from cardExplain.js (the stored run, signed onto the market); output is HTML.
 * Presentation only: a plain name per analyst, a one-line takeaway first, the supporting points as readable
 * sentences with the key figures picked out, sources tucked into a quiet "Where this comes from" line, feed gaps
 * in words. Every stored string goes through `esc`; claims are shown in full (never cut at a character limit).
 * Tested in js/terminal/humanDrivers.test.mjs.
 */
import { analystLabel, stance, takeaway, summaryLine, channelsPhrase, parseEvidence, staleWords, gapPhrase, gapCount, gapVerb, endWhole, splitLead, emphasise, directional, dollarLine, AS_OF_NOTE } from './humanDrivers.js';

const tidy = t => (globalThis.deskTidy ? globalThis.deskTidy(t) : t);   // the feeds' own names in words (js/terminal/cardTidy.js)
const SHOW = 3;                                            // points shown before "more"
const DOTS = n => { const k = Math.max(1, Math.min(3, Math.ceil(Math.abs(n)))); return '●'.repeat(k) + '○'.repeat(3 - k); };

// a point the analyst wrote once and the run attached to several markets (js/terminal/terminalTabs.js deskSharedClaim): the reader is told the words are not this market's alone
export const SHARED_CHIP = '<span class="hd-note hd-shared" title="The analyst wrote this point once, about the world. The run attaches it to every market it touches, so the same words stand on those markets\' pages too.">shared across markets</span>';
function pointHtml(p, esc, refYear) {
  const cls = p.push > 0 ? 'up' : 'dn', word = p.push > 0 ? 'Tailwind' : 'Headwind';
  // the sentence against the site's own figures (js/terminal/liveFigures.js, when the page has loaded it): a wrong field is left out and counted, an older figure is followed by the live one
  const lf = globalThis.deskLiveText?.(endWhole(p.claim), { esc }) ?? { text: endWhole(p.claim), after: '' };
  const { lead, rest } = splitLead(tidy(lf.text));
  const old = (p.staleFeeds ?? []).map(staleWords);
  return `<li class="hd-pt ${cls}"><span class="hd-dir ${cls}" title="${esc(`${word}: pushes this market ${p.push > 0 ? 'up' : 'down'} (weight ${Math.abs(p.push)})`)}"><i class="hd-dots" aria-hidden="true">${DOTS(p.push)}</i> ${word}</span>`
    + `<span class="hd-txt"><span class="hd-lead1">${emphasise(lead, esc, { refYear })}</span>${rest ? ` <span class="hd-rest">${emphasise(rest, esc, { refYear })}</span>` : ''}`
    + `${p.list ? ' <span class="hd-note" title="Figures for several countries, which the analyst marked without saying what they do to this market.">several countries</span>' : p.noLean ? ' <span class="hd-note" title="The analyst marked this up or down, but the words themselves say it gives no direction. Read it as background.">its own words say no direction</span>' : ''}`
    + `${typeof globalThis.deskSharedClaim === 'function' && globalThis.deskSharedClaim(p.claim) ? ` ${SHARED_CHIP}` : ''}`
    + `${old.length ? ` <span class="hd-old" title="This point leans on a feed that was not fresh this morning">older data: ${esc(old.join(', '))}</span>` : ''}${lf.after}</span></li>`;
}

function sourcesHtml(a, esc) {
  const seen = new Map();
  for (const p of a.points) for (const e of parseEvidence(p.evidence)) if (!seen.has(e.label)) seen.set(e.label, e.note);
  const src = [...seen].map(([lab, note]) => `${esc(lab)}${note ? ` <span class="hd-note">(${esc(note)})</span>` : ''}`).join(' · ');
  const gaps = (a.gaps ?? []).map(gapPhrase);
  if (!src && !gaps.length) return '';
  return `<details class="hd-src"><summary>Where this comes from</summary>${src ? `<p class="hd-srcl">${src}</p>` : ''}${gaps.length ? `<p class="hd-gap"><b>${gapCount(gaps.length)} ${gapVerb(gaps.length)} available or ${gaps.length === 1 ? 'was' : 'were'} out of date this morning:</b> ${esc(gaps.join(', '))}.</p>` : ''}</details>`;
}

export function analystHtml(a, { market, esc, refYear, maxAbs }) {
  const s = stance(a.net), pct = s.cls === 'flat' ? 0 : Math.max(8, Math.round(100 * Math.abs(a.net) / (maxAbs || 1)));
  const shown = a.points.slice(0, SHOW), more = a.points.slice(SHOW);
  const gapN = (a.gaps ?? []).length;
  return `<section class="hd-an" data-an="${esc(a.id)}"><header class="hd-h"><h3 class="hd-name">${esc(analystLabel(a.id))}</h3>`
    + `<span class="hd-chip ${s.cls}" title="${esc(`Net push on ${market}: ${a.net > 0 ? '+' : a.net < 0 ? '−' : ''}${Math.abs(a.net)}. A tailwind pushes it up, a headwind pushes it down.`)}">${s.word}</span>`
    + `<span class="hd-bar ${s.cls}" role="img" aria-label="${esc(`${s.word}, weight ${Math.abs(a.net)}`)}"><i style="width:${pct}%"></i></span></header>`
    + `<p class="hd-take">${esc(takeaway(a, market))}<span class="hd-sub">${a.points.length} point${a.points.length === 1 ? '' : 's'}${gapN ? ` · <span class="hd-gapn">${gapCount(gapN)} missing</span>` : ''}</span></p>`
    + `<ul class="hd-pts">${shown.map(p => pointHtml(p, esc, refYear)).join('')}</ul>`
    + (more.length ? `<details class="hd-more"><summary>${more.length} more point${more.length === 1 ? '' : 's'}</summary><ul class="hd-pts">${more.map(p => pointHtml(p, esc, refYear)).join('')}</ul></details>` : '')
    + sourcesHtml(a, esc) + `</section>`;
}

/** The whole body: summary, then one card per analyst, strongest first. */
export function humanDriversHtml(raw, { market, esc, refYear = new Date().getUTCFullYear() }) {
  const x = directional(raw), dl = dollarLine(x, market), size = x.size ?? [];
  const maxAbs = Math.max(1, ...x.analysts.map(a => Math.abs(a.net)));
  const sum = summaryLine(x.analysts, market);
  return `<div class="hd-sum"><p class="hd-lead">${esc(dl || sum)}</p><p class="hd-ch">${esc(dl ? sum : channelsPhrase(x.channels, market))}</p><p class="hd-ch">Tailwind and headwind are the marks the desk's AI analysts gave each point. They are opinions, not measured effects, and they do not set the call. ${AS_OF_NOTE}</p></div>`
    + x.analysts.map(a => analystHtml(a, { market, esc, refYear, maxAbs })).join('')
    + (size.length ? `<section class="hd-an" data-an="size"><header class="hd-h"><h3 class="hd-name">How far, not which way</h3></header><p class="hd-take">Options, volatility and range facts. They say how big a move may be, so they carry no direction.</p><ul class="hd-pts">${size.map(p => { const s = splitLead(tidy(endWhole(p.claim))); return `<li class="hd-pt"><span class="hd-dir">${esc(analystLabel(p.by))}</span><span class="hd-txt">${emphasise(s.lead, esc, { refYear })}${s.rest ? ` <span class="hd-rest">${emphasise(s.rest, esc, { refYear })}</span>` : ''}</span></li>`; }).join('')}</ul></section>` : '')
    + (x.more ? `<p class="hd-ch">${x.more} more analyst${x.more === 1 ? '' : 's'} had a smaller say and ${x.more === 1 ? 'is' : 'are'} not shown.</p>` : '');
}

/** Load the panel's stylesheet once (a new file, so the main page's CSS is untouched). */
export function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('hd-css')) return;
  const l = document.createElement('link'); l.id = 'hd-css'; l.rel = 'stylesheet'; l.href = 'js/terminal/humanDrivers.css';
  document.head.appendChild(l);
}
