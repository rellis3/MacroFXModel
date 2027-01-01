// js/terminal/storyChangeCard.js: WHAT WOULD CHANGE THE STORY as the page prints it (owner, 2026-12-30). Pure: takes /api/core/macro-bias `ahead` (js/core/storyChange.js) and returns
// the card for Today (one row per release, the pairs it would turn) and the rows for Pair (that pair only). Nothing is worked out here. No forecast of the release or the price.
// Tested in storyChangeCard.test.mjs.
import { esc } from './worldStoryCore.js';

const L = { timeZone: 'Europe/London' };
export const whenOf = ms => `${new Date(ms).toLocaleDateString('en-GB', { ...L, weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}, ${new Date(ms).toLocaleTimeString('en-GB', { ...L, hour: '2-digit', minute: '2-digit' })}`;
const pairOf = id => `${id.slice(0, 3)}/${id.slice(3)}`, HOT = /inflation|prices/i;
/** The two outcomes in the words of the event: tougher or softer for a bank, higher or lower for inflation, better or worse for the rest. */
export const sidesOf = e => (e.bank ? ['Tougher than expected, enough to lift its yields', 'Softer than expected, enough to pull its yields down'] : HOT.test(e.name) ? ['Higher than forecast', 'Lower than forecast'] : ['Better than forecast', 'Worse than forecast']);
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** One row per release, soonest first: which pairs change under each outcome. Only a change of the lean itself makes the list; a lean that merely firms up stays on that pair's own page. */
export function byEvent(ahead, max = 5) {
  const by = new Map();
  for (const [id, c] of Object.entries(ahead ?? {})) for (const i of c?.items ?? []) {
    const k = `${i.ccy}|${i.ms}`, h = by.get(k) ?? { ms: i.ms, ccy: i.ccy, name: i.name, bank: i.bank, sure: i.sure, good: new Map(), bad: new Map() };
    for (const s of ['good', 'bad']) { if (i[s].moves && GROUP[i[s].text]) h[s].set(i[s].text, [...(h[s].get(i[s].text) ?? []), pairOf(id)]); else if (i[s].moves) (h.firm ??= { good: [], bad: [] })[s].push(`<b>${esc(pairOf(id))}</b> ${esc(i[s].text)}`); }
    by.set(k, h);
  }
  const all = [...by.values()].filter(h => h.good.size || h.bad.size).sort((a, b) => a.ms - b.ms); return { rows: all.slice(0, max), more: Math.max(0, all.length - max) };
}
const NOW = { up: 'leans up', down: 'leans down', mixed: 'is mixed', none: 'has no lean' };
/** One outcome as printed: the pairs whose lean would change, else the one that only firms up or softens, in the Pair page's own words (1 Jan 2027: Pair said "more clearly than now", this card "stays the same"). */
const GROUP = { 'turns to a lean up': 'would lean up', 'turns to a lean down': 'would lean down', 'turns mixed': 'would no longer lean either way', 'has no lean left': 'would have nothing left to lean on' };
export const sideText = (m, firm = []) => [...m].map(([t, ps]) => `<b>${esc(list(ps))}</b> ${GROUP[t] ?? esc(t)}`).join('; ') || firm.slice(0, 3).join('; ') || '<span class="muted">the picture stays the same</span>';
export function changeHtml(env) {
  const a = env?.ok ? env.data?.ahead : null; if (!a || !Object.keys(a).length) return '';
  const { rows, more } = byEvent(a), n = Object.keys(a).length;
  // releases of one country that would change the same pairs the same way are one row (31 Dec 2026: three US rows were word for word the same)
  const same = new Map(); for (const e of rows) { const k = `${e.ccy}|${sidesOf(e).join()}|${sideText(e.good, e.firm?.good)}|${sideText(e.bad, e.firm?.bad)}`; if (same.has(k)) same.get(k).also.push(e); else same.set(k, { ...e, also: [] }); }
  const body = [...same.values()].map(e => { const [g, b] = sidesOf(e); return `<div class="stc-r"><div class="stc-w"><b>${esc(e.name)}</b><small>${esc(whenOf(e.ms))}${e.sure ? '' : ' (expected date)'}</small>${e.also.map(x => `<b>${esc(x.name)}</b><small>${esc(whenOf(x.ms))}${x.sure ? '' : ' (expected date)'}</small>`).join('')}</div><div><span class="stc-k">${esc(g)}</span>${sideText(e.good, e.firm?.good)}</div><div><span class="stc-k">${esc(b)}</span>${sideText(e.bad, e.firm?.bad)}</div></div>`; }).join('');
  return `<div class="card fxm stc"><div class="fxm-h"><span class="lbl">What would change the story</span><span class="r muted">next 10 days, London time</span></div>
${body || `<p class="muted">No big release in the next 10 days would, on its own, turn any of the ${n} currency pairs.</p>`}${more ? `<p class="muted fxm-foot">And ${more} more after these; each pair's own page lists its own.</p>` : ''}
<p class="muted fxm-foot">The macro lean above, asked again with one fact changed: a clear surprise in that release. It says what the facts would then say, not what the release will be or where price would go.</p></div>`;
}
/** The rows of one pair, or '' when the pair is not on the list. */
export function changeRows(env, id) {
  const c = env?.ok ? env.data?.ahead?.[id] : null; if (!c) return '';
  // the lean printed above it may be the 08:00 one: when the facts have moved since, say what they say now, so the two lines cannot seem to disagree
  const held = env.data.rows?.find(r => r.id === id)?.lean, now = held && c.from?.lean && held !== c.from.lean ? `<div class="stc-p">The facts have moved since 08:00: on this minute's figures it ${NOW[c.from.lean]}.</div>` : '';
  // releases that would leave the facts saying the same thing are said once, by name (31 Dec 2026: one outcome was printed three times)
  const key = i => `${i.ccy}|${i.good.text}|${i.bad.text}`, one = c.items[0];
  if (c.items.length > 1 && c.items.every(i => key(i) === key(one))) return `${now}<div class="stc-p">${c.items.map(x => `<b>${esc(x.name)}</b>, ${esc(whenOf(x.ms))}${x.sure ? '' : ' (expected date)'}`).join('; ')}. For each, a stronger number: ${esc(one.good.text)}. A weaker one: ${esc(one.bad.text)}.</div>${c.still.length ? `<div class="stc-p muted">Would not change it alone: ${esc(c.still.join(', '))}.</div>` : ''}`;
  const out = now + c.items.slice(0, 3).map(i => { const [g, b] = sidesOf(i); return `<div class="stc-p"><b>${esc(i.name)}</b>, ${esc(whenOf(i.ms))}${i.sure ? '' : ' (expected date)'}. ${esc(g)}: ${esc(i.good.text)}. ${esc(b)}: ${esc(i.bad.text)}.</div>`; }).join('') + (c.items.length > 3 ? `<div class="stc-p muted">After those: ${esc(c.items.slice(3).map(i => `${i.name}, ${whenOf(i.ms)}`).join('; '))}.</div>` : '');
  if (!out && !c.still.length) return '<span class="muted">No big release for either currency in the next 10 days.</span>';
  return `${out}${c.still.length ? `<div class="stc-p muted">Would not change it alone: ${esc(c.still.join(', '))}.</div>` : ''}`;
}
export const CSS = `
.stc { margin-bottom: 14px; }
.stc-r { display: grid; grid-template-columns: 190px minmax(0, 1fr) minmax(0, 1fr); gap: 4px 18px; padding: 10px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx2); } .stc-r:first-of-type { margin-top: 10px; }
.stc-r b { color: var(--tx); } .stc-w b { display: block; font-size: 14px; } .stc-w small { font-size: 11.5px; color: var(--tx3); } .stc-k { display: block; font-size: 11.5px; color: var(--gold); }
.stc-p + .stc-p { margin-top: 5px; }
@media (max-width: 700px) { .stc-r { grid-template-columns: minmax(0, 1fr); } }
`;
