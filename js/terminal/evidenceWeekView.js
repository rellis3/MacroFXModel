// js/terminal/evidenceWeekView.js: the Evidence week board (Insight tab): what the desk's Evidence Book banked in the last 7 and 30 days, each entry with its
// verdict word, the claim as tested, the result and how to use it (/api/evidence-week). The Evidence Book's own wording; a null is a finding. Pure helpers + a small mount.
import { esc } from './boardViz.js';

const WORD = { validated: 'Validated', null: 'Null: nothing found', underpowered: 'Underpowered', context: 'Context only' };
const ORDER = ['validated', 'null', 'underpowered', 'context'];

/** The board's HTML from two /api/evidence-week replies (7 and 30 days). */
export function weekHtml(w7, w30) {
  if (!w7?.ok) return `<div class="in-empty">${esc(w7?.error ?? 'The Evidence Book week is not available')}.</div>`;
  const counts = w => ORDER.filter(v => w.counts?.[v]).map(v => `<span class="in-vd ${esc(v)}">${esc(w.counts[v])} ${esc(v)}</span>`).join(' ') || '<span class="in-cap">none</span>';
  const card = e => `<div class="in-gcard"><div class="in-gh"><span class="in-gl">${esc(e.id)}</span><span class="in-vd ${esc(e.verdict)}">${esc(WORD[e.verdict] ?? e.verdict)}</span></div>`
    + `<p class="in-cap"><b>Tested:</b> ${esc(e.claim)}</p>${e.result ? `<p class="in-cap">${esc(e.result)}</p>` : ''}${e.use ? `<p class="in-cap"><b>How to use it:</b> ${esc(e.use)}</p>` : ''}`
    + `<p class="in-cap muted">${esc(e.date)} · ${esc(e.domain)}${e.instruments?.length ? ` · ${esc(e.instruments.join(', '))}` : ''}</p></div>`;
  const head = `<p class="in-chance ${w7.n ? 'busy' : 'quiet'}"><b>${esc(w7.n)}</b> ${w7.n === 1 ? 'study' : 'studies'} banked ${esc(w7.from)} to ${esc(w7.to)}: ${counts(w7)}. ${w30?.ok ? `Over 30 days: <b>${esc(w30.n)}</b> (${counts(w30)}).` : ''}</p>`;
  const older = w30?.ok ? w30.entries.filter(e => e.date < w7.from) : [];
  return `${head}<h3 class="in-h">This week</h3><div class="in-ggrid">${w7.entries.map(card).join('') || '<p class="in-cap">No study was banked this week. The register shows what is running.</p>'}</div>`
    + (older.length ? `<h3 class="in-h">Earlier in the last 30 days</h3><div class="in-ggrid">${older.map(card).join('')}</div>` : '')
    + `<p class="in-foot muted">The verdict words are the Evidence Book's (js/deskEvidence.js): validated means the pre-registered gate held; null means tested and nothing found, which closes a question; underpowered means too little data to settle it; context is a description of past cases, not a prediction. Nothing here is a trade signal.</p>`;
}

export function mountEvidenceWeek(host, ctx) {
  let alive = true;
  host.innerHTML = '<div class="in-empty">Reading the Evidence Book…</div>';
  Promise.all([ctx.fetchJson('/api/evidence-week?days=7'), ctx.fetchJson('/api/evidence-week?days=30').catch(() => null)])
    .then(([w7, w30]) => { if (alive) host.innerHTML = weekHtml(w7, w30); })
    .catch(e => { if (alive) host.innerHTML = `<div class="in-empty">Could not load the Evidence Book week (${esc(e?.message ?? e)}).</div>`; });
  return { destroy() { alive = false; } };
}
