// js/terminal/callRecordView.js: "Are these calls any good?" (2026-12-30): the record of the calls the pages show, after costs, from /api/core/bias-call/record
// (js/core/shownCalls.js, forge/SHOWN_CALL_FORWARD_PREREG.md). The full card sits in the Calls section ([data-callrec]); Assets carries its one line ([data-callrec-line]).
// Nothing is worked out here. No green or red: under the counts fixed beforehand a running average is not good or bad, and the card says "too few to judge".
import { memFold } from './memFold.js';
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v), sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–'), n1 = (n, w, p = `${w}s`) => `${n} ${n === 1 ? w : p}`;
const day = d => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : ''), short = d => day(d).replace(/ \d{4}$/, '');
const CHIP = { few: 'too few to judge', counting: 'no verdict yet', losing: 'losing after costs', good: 'made money after costs', bad: 'lost money after costs', null: 'no useful edge', open: 'cannot tell' };
/** One word for the two horizons together: the worse news first, "too few" while either is short. */
export function wordOf(r) { const w = Object.values(r?.horizons ?? {}).map(h => h.verdict.word); return ['losing', 'bad', 'few', 'counting', 'open', 'null', 'good'].find(x => w.includes(x)) ?? 'few'; }

/** "9 mornings kept since 4 Jan: 3 with a call, 6 without, 1 missed." */
export function countLine(r) {
  const m = r.mornings; if (!r.started) return 'The count starts with the first weekday 08:00 London read after this panel went live. Nothing before it is counted.';
  return `${n1(m.recorded, 'morning')} kept since ${day(r.started)}: ${m.withCall} with a call, ${m.noCall} with none${m.notRecorded ? `, and ${m.notRecorded} missed (never filled in later)` : ''}.${m.calls ? ` ${n1(m.calls, 'call')}, ${m.long} long and ${m.short} short.` : ''}`;
}
/** The one line for other pages. */
export function lineText(r) {
  if (!r?.ok) return ''; const d = r.horizons.day, f = r.horizons.five, say = h => (h.mornings ? `${h.name.toLowerCase()} ${sg(h.mean)} of a usual day's move a call on ${n1(h.mornings, 'morning')}` : '');
  const got = [say(d), say(f)].filter(Boolean).join('; ');
  return `${CHIP[wordOf(r)]}. ${got ? `After costs so far: ${got}. ` : 'No call has been scored after costs yet. '}${r.mornings.recorded ? `The record is taken at 08:00 each weekday. No call stood at that time on ${r.mornings.noCall} of ${n1(r.mornings.recorded, 'morning')}; one that appears later in the day joins it only if it still stands the next morning.` : ''}`.trim();
}

function tile(h, R) {
  const p = v => Math.min(100, v / R.full * 100).toFixed(1), v = h.verdict, some = h.mornings > 0, rows = [];
  if (some) rows.push(['Won after costs', `${h.wins} of ${h.calls}`], ['Always long, same markets', sg(h.long)], ['No position', '0.00'], ['Costs took', fin(h.cost) ? h.cost.toFixed(2) : '–'], ['In percent', `${sg(h.meanPct)}%`]);
  const wait = [h.waiting ? `${n1(h.waiting, 'call')} still running` : '', h.notMarked ? `${h.notMarked} not marked (no price)` : ''].filter(Boolean).join(' · ');
  return `<div class="cr-t"><span class="lbl">${E(h.name)}</span><small class="muted">${E(h.says)}</small>
<div class="cr-big"><b class="mono">${some ? sg(h.mean) : '–'}</b><small>${some ? 'of a usual day\'s move, average morning, after costs' : 'nothing scored yet'}</small></div>
<div class="cr-bar" role="img" aria-label="${h.mornings} scored mornings of ${R.full}"><i style="width:${p(h.mornings)}%"></i><u style="left:${p(R.few)}%"></u></div><div class="cr-ax"><span class="zero">0</span><span class="mid" style="left:${p(R.few)}%">${R.few}</span><span class="end">${R.full} mornings</span></div>
<p><b>${E(v.text)}</b>${v.ci ? ` Likely range ${sg(v.ci[0])} to ${sg(v.ci[1])}.` : ''}</p>${rows.length ? `<dl>${rows.map(([k, x]) => `<div><dt>${E(k)}</dt><dd class="mono">${E(x)}</dd></div>`).join('')}</dl>` : ''}${wait ? `<small class="muted">${E(wait)}</small>` : ''}</div>`;
}
function strip(r) {
  if (!r.list.length) return '';
  const say = x => `${short(x.date)}: ${x.state === 'missing' ? 'not recorded' : x.state === 'none' ? 'no call' : `${n1(x.calls, 'call')}${fin(x.day) ? `, same day ${sg(x.day)}` : ''}${fin(x.five) ? `, five sessions ${sg(x.five)}` : ''}`}`;
  return `<div class="cr-strip" role="img" aria-label="${E(r.list.map(say).join('; '))}">${r.list.map(x => `<i class="${x.state}" title="${E(say(x))}">${x.state === 'calls' ? x.calls : ''}</i>`).join('')}</div><div class="cr-key"><span><i class="calls"></i>calls that morning</span><span><i class="none"></i>no call</span><span><i class="missing"></i>not recorded</span></div>`;
}
export function historyText(h) {
  if (!h) return ''; const w = Math.round(h.winShare * 100);
  return `The engine's own trades from ${short(h.from)} to ${day(h.to)}: ${h.closed} closed, ${w}% won, average ${sg(h.mean)} of a usual day's move <b>before</b> costs; ${h.open} still open.${h.watch?.n >= 30 ? ` Watch-only index trades, kept apart: ${h.watch.n} closed${Number.isFinite(h.watch.hit) ? `, ${Math.round(h.watch.hit * 100)}% won` : ''}, ${sg(h.watch.meanSigma)}.` : h.watch?.n ? ` Watch-only index trades, kept apart: ${h.watch.n} closed, too few to show a result.` : ''}`;
}
/** r: the answer; undefined = still loading; null = it did not answer. */
export function recordHtml(r) {
  const head = chip => `<div class="ch cr-h"><h3>Are these calls any good?</h3>${chip ? `<span class="chip gold">${E(chip)}</span>` : ''}<span class="r muted">the site\u2019s own call on each market, frozen at 08:00 London, scored after costs</span></div>`;
  if (r === undefined) return `${head('')}<p class="muted">Loading the record…</p>`;
  if (!r?.ok) return `${head('')}<p class="muted">The record did not answer. It is asked again every minute while this page is open.</p>`;
  const R = r.rules, L = r.latest, last = L ? (L.calls.length ? `At 08:00 on ${day(L.date)} the site had ${n1(L.calls.length, 'call')}: ${L.calls.slice(0, 8).map(c => `${c.market} ${c.call.toLowerCase()}`).join(', ')}${L.calls.length > 8 ? ` and ${L.calls.length - 8} more` : ''}.` : `At 08:00 on ${day(L.date)} the site had no call in any of ${L.markets} markets. A call that appears later in the day is not counted here.`) : '';
  const how = `<p>Each weekday at 08:00 London the call on every market is written down with the price you could have dealt at. A long pays the ask and sells at the bid, a short the reverse, and overnight financing is charged at the broker's own rate. It is marked at 21:00 the same day and at 08:00 five weekdays later. Every long and short counts the same, watch-only ones too.</p>
<p><b>Fixed before the first score:</b> under ${R.few} scored mornings it is too few to judge. At ${R.few} it can only say "losing". At ${R.full}, or on ${day(R.end)}, it says <b>good</b> if the average is above zero and above being long the same markets, both beyond chance; <b>bad</b> if the best plausible average is still under +${R.useful.toFixed(2)}; otherwise <b>cannot tell</b>.</p>
<p>It is mainly a check for harm. At ${R.full} mornings it can find an edge of about 0.1 of a usual day's move on the same day, but over five sessions only one of about 0.4 to 0.6, far more than our tests ever found.</p>`;
  const other = `<p>The engine's own trades (the history line above) are the same calls, but one trade a market from the midnight price, held to the engine's own stop or time limit, before costs. The Asset Bias page scores the bull or bear label, not the call, for one day before costs. The evening letter marks the day's calls before costs. The desk run's paper side below is a different set of calls, not the ones on the cards.</p>`;
  return `${head(CHIP[wordOf(r)])}<p class="cr-say">${E(countLine(r))} ${E(last)}</p>${strip(r)}<div class="cr-g">${Object.values(r.horizons).map(h => tile(h, R)).join('')}</div>
<div class="cr-hist"><span class="lbl">History, not part of the count</span><p>${historyText(r.history)}</p><p>Replayed over 2023 to 2026 after costs, an earlier version of the engine lost 0.06 of a usual day's move a trade on currencies, with a likely range of −0.25 to +0.18, and beat neither buying and holding nor a coin toss. No measured edge.</p></div>
${memFold({ id: 'ov.callrec.how', title: 'How it is judged', preview: `${R.few} mornings before a word, ${R.full} for a verdict`, body: how })}${memFold({ id: 'ov.callrec.other', title: 'Other records of calls on this site', preview: 'what each one scores', body: other })}${r.earlier?.length ? `<p class="muted">The engine changed, so the count restarted: ${r.earlier.map(e => `${n1(e.mornings, 'morning')} from ${day(e.from)} to ${day(e.to)} are kept apart`).join('; ')}.</p>` : ''}`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.callRecord) {
  const S = { at: 0, v: undefined, busy: false }, KEEP = 15 * 60_000, on = () => globalThis.deskSurfaceOn?.('panel.ov.callrecord') !== false, vis = e => e && e.offsetParent !== null;
  const hosts = () => [...document.querySelectorAll('[data-callrec],[data-callrec-line]')].filter(vis);
  const paint = () => { for (const h of hosts()) { const t = 'callrec' in h.dataset ? recordHtml(S.v) : S.v?.ok ? `<b>These calls' own record:</b> ${E(lineText(S.v))} <button type="button" class="btn" data-cr-open>open the record</button>` : S.v === undefined ? "These calls' own record: loading…" : "These calls' own record did not answer."; if (h.innerHTML !== t) h.innerHTML = t; h.classList.toggle('ready', S.v !== undefined); } };
  async function draw() {
    if (document.hidden || !on() || !hosts().length) return; paint();
    if (S.busy || Date.now() - S.at < (S.v?.ok ? KEEP : 60_000)) return; S.busy = true; S.at = Date.now();
    try { const r = await fetch('/api/core/bias-call/record', { credentials: 'same-origin' }), j = r.ok ? await r.json() : null; S.v = j?.ok ? j : S.v?.ok ? S.v : null; } catch { S.v = S.v?.ok ? S.v : null; } S.busy = false; paint();
  }
  globalThis.callRecord = { draw, held: () => S.v };
  document.addEventListener('click', e => { if (e.target.closest?.('[data-cr-open]')) { location.hash = '#overview/callrecord'; } });
  addEventListener('marketlive', draw);
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (hosts().some(h => !h.classList.contains('ready'))) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
}
