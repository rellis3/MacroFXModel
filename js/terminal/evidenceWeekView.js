// js/terminal/evidenceWeekView.js: the Evidence week board (Insight tab): what the desk's Evidence Book banked in the last 7 and 30 days, each entry with its
// verdict word, a plain line and how to use it (/api/evidence-week); the Evidence Book's own wording is in a fold. Validated first, the rest counted by theme (2026-12-29). Pure helpers + a small mount.
import { esc } from './boardViz.js';

const WORD = { validated: 'Validated', null: 'Null: nothing found', underpowered: 'Underpowered', context: 'Context only' };
const ORDER = ['validated', 'null', 'underpowered', 'context'];
// one plain line per verdict (the study's own wording, with its statistics, is one click away under it)
const PLAIN = { validated: 'Held up: it passed the rule written down before the test was run.', null: 'Tested, and nothing was found.', underpowered: 'Too few past cases to say either way, so nothing is leaned on it.', context: 'A description of past cases, not something to act on.' };
const OUTCOME = { null: 'nothing found', underpowered: 'too little data to say', context: 'background only' };
const THEME = { price: 'price levels and patterns', positioning: 'options and futures positioning', macro: 'economic data and interest rates', volatility: 'volatility and daily range', execution: 'costs and order handling', events: 'news releases and events', misc: 'other questions' };
const day = d => { const t = Date.parse(String(d) + 'T12:00:00Z'); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : String(d); };

/** The question a study asked, as its title: the claim up to its first full stop, with a long one cut at a word. The whole claim and the study's id are in the fold. */
export function plainTitle(claim, max = 220) {
  let t = String(claim ?? '').split(/(?<=[a-z)])\. /)[0].trim();
  if (t.length > max) t = t.replace(/\s*\([^()]*\)/g, '');
  if (t.length <= max) return t;
  return t.slice(0, max + 1).replace(/[\s,;:]+\S*$/, '') + '…';
}

/** The board's HTML from two /api/evidence-week replies (7 and 30 days): what held up first, then the rest folded by theme and outcome with a count. */
export function weekHtml(w7, w30) {
  if (!w7?.ok) return `<div class="in-empty">${esc(w7?.error ?? 'The Evidence Book week is not available')}.</div>`;
  const counts = w => ORDER.filter(v => w.counts?.[v]).map(v => `<span class="in-vd ${esc(v)}">${esc(w.counts[v])} ${esc(v)}</span>`).join(' ') || '<span class="in-cap">none</span>';
  const own = e => `<details class="in-fold"><summary>The study's own wording</summary><p class="in-cap"><b>Tested:</b> ${esc(e.claim)}</p>${e.result ? `<p class="in-cap">${esc(e.result)}</p>` : ''}${e.use && e.verdict !== 'validated' ? `<p class="in-cap"><b>How to use it:</b> ${esc(e.use)}</p>` : ''}<p class="in-cap muted">Evidence Book id: ${esc(e.id)}</p></details>`;
  const foot = e => `<p class="in-cap muted">${esc(day(e.date))} · ${esc(THEME[e.domain] ?? e.domain)}${e.instruments?.length ? ` · ${esc(e.instruments.join(', '))}` : ''}</p>`;
  // a pass on the data it was found in is not a pass on new data, and the card's first line says which (2026-12-30: "Held up" stood over "validated in sample")
  const plainOf = e => (e.verdict === 'validated' && /in[- ]sample/i.test(`${e.claim} ${e.result ?? ''} ${e.use ?? ''}`) && !/out[- ]of[- ]sample|\bOOS\b|unseen/i.test(`${e.claim} ${e.result ?? ''} ${e.use ?? ''}`) ? 'It passed its rule on the data it was found in. It has not been checked on new data yet.' : PLAIN[e.verdict] ?? '');
  const card = e => `<div class="in-gcard"><p><span class="in-vd ${esc(e.verdict)}">${esc(WORD[e.verdict] ?? e.verdict)}</span> <b title="${esc(e.id)}">${esc(plainTitle(e.claim))}</b></p><p class="in-cap">${esc(plainOf(e))}</p>${e.use ? `<p class="in-cap"><b>How to use it:</b> ${esc(e.use)}</p>` : ''}${own(e)}${foot(e)}</div>`;
  const item = e => `<li><b title="${esc(e.id)}">${esc(plainTitle(e.claim))}</b> <span class="muted">${esc(day(e.date))}</span>${own(e)}</li>`;
  const folds = list => {
    const g = new Map();
    for (const v of ORDER.slice(1)) for (const e of list.filter(x => x.verdict === v)) { const k = `${v}|${e.domain}`; if (!g.has(k)) g.set(k, []); g.get(k).push(e); }
    return [...g].sort((x, y) => ORDER.indexOf(x[0].split('|')[0]) - ORDER.indexOf(y[0].split('|')[0]) || y[1].length - x[1].length)
      .map(([k, es]) => { const [v, d] = k.split('|'); return `<details class="in-evg"><summary><span class="in-vd ${esc(v)}">${esc(v)}</span> <b>${es.length}</b> ${es.length === 1 ? 'test' : 'tests'} of ${esc(THEME[d] ?? d)}: ${esc(OUTCOME[v])}</summary><ul>${es.map(item).join('')}</ul></details>`; }).join('');
  };
  const block = (title, list) => { const good = list.filter(e => e.verdict === 'validated'), rest = list.filter(e => e.verdict !== 'validated');
    return `<h3 class="in-h">${esc(title)}</h3>${good.length ? `<div class="in-ggrid">${good.map(card).join('')}</div>` : '<p class="in-cap">Nothing held up in this stretch.</p>'}${folds(rest)}`; };
  const head = `<p class="in-chance ${w7.n ? 'busy' : 'quiet'}"><b>${esc(w7.n)}</b> ${w7.n === 1 ? 'study' : 'studies'} banked ${esc(w7.from)} to ${esc(w7.to)}: ${counts(w7)}. ${w30?.ok ? `Over 30 days: <b>${esc(w30.n)}</b> (${counts(w30)}).` : ''}</p>`;
  const older = w30?.ok ? w30.entries.filter(e => e.date < w7.from) : [];
  return `${head}${w7.entries.length ? block('This week', w7.entries) : '<h3 class="in-h">This week</h3><p class="in-cap">No study was banked this week. The register shows what is running.</p>'}`
    + (older.length ? block('Earlier in the last 30 days', older) : '')
    + `<p class="in-foot muted">What held up comes first; every other study is counted by theme and opens on a click. Validated means it passed a rule written before the test; null means tested and nothing found, which closes a question; underpowered means too little data to settle it; context is a description of past cases, not a prediction. Nothing here is a trade signal.</p>`;
}

export function mountEvidenceWeek(host, ctx) {
  let alive = true;
  host.innerHTML = '<div class="in-empty">Reading the Evidence Book…</div>';
  Promise.all([ctx.fetchJson('/api/evidence-week?days=7'), ctx.fetchJson('/api/evidence-week?days=30').catch(() => null)])
    .then(([w7, w30]) => { if (alive) host.innerHTML = weekHtml(w7, w30); })
    .catch(e => { if (alive) host.innerHTML = `<div class="in-empty">Could not load the Evidence Book week (${esc(e?.message ?? e)}).</div>`; });
  return { destroy() { alive = false; } };
}
