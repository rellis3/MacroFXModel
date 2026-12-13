// Research hub views (research.html Home and Drop in tabs): pure HTML builders, tested in js/research/hubView.test.mjs.
// Data: GET /api/research-hub (js/researchHub.js hubMap). A null value means the source could not be read: the tile says so.
import { esc, verdictChip, statusChip } from './roomView.js';

const val = v => (v == null ? '<span class="tv na" title="could not read this source">–</span>' : `<span class="tv">${esc(v)}</span>`);
const tile = t => `<a class="tile${t.warn && t.value ? ' warn' : ''}" href="${esc(t.href)}">${t.link ? '<span class="tv go">→</span>' : val(t.value)}<span class="tl">${esc(t.label)}${t.lock ? ' 🔒' : ''}</span>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}</a>`;

/** The loop: steps 1-5 in a row with arrows, the shelf underneath feeding every step. */
export function loopHtml(map) {
  const steps = (map ?? []).filter(s => s.id !== 'shelf'), shelf = (map ?? []).find(s => s.id === 'shelf');
  const step = s => `<section class="step st-${esc(s.id)}" aria-label="${esc(s.title)}"><header><b class="sn">${esc(s.n)}</b><span><h3>${esc(s.title)}</h3><small>${esc(s.sub)}</small></span></header>${s.tiles.map(tile).join('')}</section>`;
  return `<div class="loop">${steps.map((s, i) => `${step(s)}${i < steps.length - 1 ? '<span class="arr" aria-hidden="true">›</span>' : ''}`).join('')}</div>`
    + `<div class="back" aria-hidden="true"><span>results go back to the rooms and the Director</span></div>`
    + (shelf ? `<section class="step shelf" aria-label="Shelf"><header><b class="sn">${esc(shelf.n)}</b><span><h3>${esc(shelf.title)}</h3><small>${esc(shelf.sub)}: every step reads from here</small></span></header><div class="shelfrow">${shelf.tiles.map(tile).join('')}`
      + `<a class="tile" href="theory-lab/index.html"><span class="tv go">→</span><span class="tl">Theory Lab</span><small>lessons and visual guides</small></a>`
      + `<a class="tile" href="cog/hub.html"><span class="tv go">→</span><span class="tl">C.OG education</span><small>his course notes and lessons</small></a></div></section>` : '');
}

// Card status: from the heading (open, gated, parked, run) or, when a register row cites the card, from the row (js/researchHub.js joinAgendas, 2026-12-13).
const STATUS_CHIP = { open: ['open', 'pur'], gated: ['gated', 'gold'], parked: ['parked', 'nul'], run: ['run', 'up'], claimed: ['claimed', 'gold'], running: ['running', 'up'], results: ['results', 'pur'], forward: ['forward record', 'pur'], banked: ['banked', ''], explored: ['explored', ''] };
const LIVE = new Set(['open', 'gated']);
/** The Director's agendas: each open card with an "Open a room" button. Cards the register has answered fold away with their row and verdict. */
export function agendasHtml(agendas) {
  if (agendas == null) return '<p class="bad">Could not read the Director\'s agendas.</p>';
  if (!agendas.length) return '<p class="muted">No agendas yet. In a Claude session: "research director, set me the questions on …".</p>';
  return agendas.map(a => {
    const live = a.cards.filter(c => LIVE.has(c.status)), done = a.cards.filter(c => !live.includes(c));
    const rows = c => ((c.rows ?? []).length ? `<p class="rows">${c.rows.map(r => `${statusChip(r.status)} ${r.verdict ? verdictChip(r.verdict) : ''} <b>${esc(r.id)}</b> <span class="muted">${esc(r.updated)}</span>${r.next ? `<br><small class="muted">${esc(r.next.slice(0, 200))}</small>` : ''}`).join('<br>')}</p>` : '');
    const card = c => `<article class="qcard"><div class="qh"><span class="chip ${STATUS_CHIP[c.status]?.[1] ?? ''}">${esc(STATUS_CHIP[c.status]?.[0] ?? c.status)}</span>${c.verdict ? verdictChip(c.verdict) : ''}${c.score != null ? `<span class="score">${esc(c.score)}<small>/15</small></span>` : ''}<b>Q${esc(c.n)}. ${esc(c.title)}</b></div>`
      + `${c.text ? `<p>${esc(c.text)}</p>` : ''}${c.statusText ? `<p class="muted">${esc(c.statusText)}</p>` : ''}${rows(c)}`
      + (LIVE.has(c.status) ? `<button type="button" class="btn" data-card="${esc(c.key)}">Open a room on this →</button>` : '') + '</article>';
    return `<details class="agenda"${live.length ? ' open' : ''}><summary><span class="at">${esc(a.title)}</span><span class="muted">${live.length} open · ${a.cards.length} in all</span></summary>`
      + `<div class="qgrid">${live.map(card).join('')}</div>${done.length ? `<details class="done"><summary>${done.length} run, answered or parked</summary><div class="qgrid">${done.map(card).join('')}</div></details>` : ''}</details>`;
  }).join('');
}

// PASS is never shown as a tick: it means the six checks found nothing, not that the result is sound (owner, 2026-12-13).
// A chip is red only where the outcome blocks the bank; a heuristic outcome (a keyword search) is gold and asks a question; an exempted one is muted.
const QA_LABEL = { PASS: 'no check fired', UNDERPOWERED: 'underpowered', MISALIGNED: 'misaligned', WRONG_TEST: 'wrong test', MISSING_CONTROL: 'control not found', NOT_REPLICATED: 'no split shown' };
const qaCls = (qa, c) => (qa.exempt?.includes(c) ? 'nul' : c === 'PASS' ? '' : qa.asks?.includes(c) ? 'gold' : qa.blocksBanking ? 'bad' : 'gold');
const qaChips = qa => (qa?.codes?.length ? ` <span class="qa" title="Research QA (scripts/research_qa.mjs), ${esc(qa.at ?? '')}${qa.blocksBanking ? ': blocks banking until answered' : qa.asks?.length ? ': asks a question, does not block (a keyword search, so it can misfire)' : ''}">${qa.codes.map(c => `<span class="chip ${qaCls(qa, c)}">QA ${esc(QA_LABEL[c] ?? c.toLowerCase().replace(/_/g, ' '))}${qa.exempt?.includes(c) ? ' (exempt)' : ''}</span>`).join(' ')}</span>` : '');
/** The register's live rows (claimed, registered, running, results) and, below them, the forward records with the date each is scored. */
/** The theory desk's latest proposals (Saturday run): each with its benchmark and placebo, what it sits near, and an "Open a room" button. Never a result. */
export function theoryHtml(theory) {
  if (theory === null || theory === undefined) return '<p class="muted">The theory desk has not written yet (it runs Saturday 09:00 London; the Desk Office can run it now).</p>';
  const pri = { high: 'gold', medium: '', low: 'nul' };
  const near = t => (t.near.length ? `<small class="near">near: ${t.near.map(x => `${esc(x.kind === 'evidence' ? 'banked' : 'register')} <b>${esc(x.id)}</b>${x.status ? ` (${esc(x.status)})` : ''}`).join(' · ')}</small>` : '');
  return `<p class="muted">${esc(theory.week ?? theory.date ?? '')} · <b>${esc(theory.headline ?? '')}</b> · ${esc(theory.label ?? 'proposals to pre-register, not results')}</p>`
    + theory.theories.map(t => `<article class="qcard th"><header><b>${esc(t.n)}. ${esc(t.title)}</b><span class="chip ${pri[t.priority] ?? ''}">${esc(t.priority)}</span></header>`
      + `<p><b>Variable</b> ${esc(t.variable)}${t.condition ? ` · <b>Condition</b> ${esc(t.condition)}` : ''}${t.horizons ? ` · <b>Horizons</b> ${esc(t.horizons)}` : ''}</p>`
      + `<p><b>Beats</b> ${esc(t.benchmark)} · <b>Placebo</b> ${esc(t.placebo)}${t.power ? ` · <b>Power</b> ${esc(t.power)}` : ''}</p>`
      + (t.source || t.whyNew ? `<p class="muted">${t.source ? `Source: ${esc(t.source)}` : ''}${t.source && t.whyNew ? ' · ' : ''}${t.whyNew ? `Why new: ${esc(t.whyNew)}` : ''}</p>` : '')
      + near(t) + `<button type="button" class="btn" data-theory="${esc(t.n)}">Open a room on this →</button></article>`).join('');
}

/** The text a room starts from when opened on a theory desk proposal (the New idea box). */
export function theoryRoomText(t, theory) {
  return `From the theory desk (${theory?.week ?? 'latest'}), proposal ${t.n}: ${t.title}.\n\nVariable: ${t.variable}\nCondition: ${t.condition ?? '(not given)'}\nHorizons: ${t.horizons ?? '(not given)'}\nBenchmark: ${t.benchmark}\nPlacebo: ${t.placebo}${t.data ? `\nData: ${t.data}` : ''}${t.power ? `\nPower: ${t.power}` : ''}${t.source ? `\nSource: ${t.source}` : ''}${t.whyNew ? `\nWhy new: ${t.whyNew}` : ''}\n\nA proposal to pre-register, not a result.`;
}

export function registerHtml(rows, { forward = [], today = new Date().toISOString().slice(0, 10) } = {}) {
  const row = r => `<li>${statusChip(r.status)}${r.verdict ? ` ${verdictChip(r.verdict)}` : ''} <b>${esc(r.id)}</b> <span class="muted">${esc(r.updated)}</span>${qaChips(r.qa)}<br><small>${esc(r.question)}</small>${r.next ? `<br><small class="muted">Next: ${esc(r.next.slice(0, 260))}</small>` : ''}</li>`;
  const live = rows?.length ? `<ul class="reg">${rows.map(row).join('')}</ul>` : '<p class="muted">Nothing claimed or running.</p>';
  if (!forward?.length) return live;
  const fw = r => `<li>${statusChip(r.status)} <b>${esc(r.id)}</b> ${r.due ? `<span class="chip ${r.due <= today ? 'gold' : ''}">${r.due <= today ? 'due to score' : 'score by'} ${esc(r.due)}</span>` : '<span class="muted">no score date in its Next column</span>'}<br><small>${esc(r.question)}</small></li>`;
  return `${live}<details class="done"${forward.some(r => r.due && r.due <= today) ? ' open' : ''}><summary>${forward.length} forward records (frozen rules waiting for data)</summary><ul class="reg">${forward.map(fw).join('')}</ul></details>`;
}

/** The latest Evidence Book verdicts. */
export function latestHtml(list) {
  if (!list?.length) return '<p class="muted">Could not read the Evidence Book.</p>';
  return `<ul class="ef">${list.map(e => `<li>${verdictChip(e.verdict)} <b>${esc(e.id)}</b> <span class="muted">${esc(e.date)}</span> ${esc(e.claim)}</li>`).join('')}</ul>`;
}

/** The agent scorecard (js/researchScorecard.js): the Head's next steps against the register, each seat's proposals, builds and peer-review flags. Counts, not a judgement. */
export function scorecardHtml(sc) {
  if (!sc) return '<p class="muted">Could not read the rooms.</p>';
  if (!sc.reviewed) return `<p class="muted">No room has a Head verdict yet (${esc(sc.rooms)} rooms).</p>`;
  const vs = v => Object.entries(v).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ');
  const steps = Object.entries(sc.head.byStep).filter(([, s]) => s.rooms).map(([step, s]) => `<tr><td>${esc(step)}</td><td>${esc(s.rooms)}</td><td>${esc(s.reachedRegister)}</td><td>${esc(s.banked)}</td><td>${esc(vs(s.verdicts)) || '–'}</td></tr>`).join('');
  const seats = Object.entries(sc.seats).filter(([, s]) => s.rooms || s.reviewed).map(([l, s]) => `<tr><td>${esc(l)}</td><td>${esc(s.rooms)}</td><td>${esc(s.proposals)}</td><td>${esc(s.built)}</td><td>${esc(s.errors)} / ${esc(s.overclaims)} / ${esc(s.contradictions)}<small> over ${esc(s.reviewed)}</small></td><td>${s.builtBanked ? `${esc(s.builtBanked)}: ${esc(vs(s.verdicts))}` : '–'}</td></tr>`).join('');
  const ag = sc.head.agreement, agLine = (ag.parkedThenValidated || ag.pushedThenNull) ? `<p class="muted">${ag.parkedThenValidated ? `Parked or dropped, later banked validated: <b>${esc(ag.parkedThenValidated)}</b>. ` : ''}${ag.pushedThenNull ? `Sent to preregister or architect, banked null: <b>${esc(ag.pushedThenNull)}</b>.` : ''}</p>` : '';
  const models = Object.entries(sc.modelSplit ?? {}); const modelLine = models.length > 1 ? `<p class="muted">Peer-review flags by the seats' model: ${models.map(([m, x]) => `${esc(m)} ${esc(x.errors + x.overclaims + x.contradictions)} over ${esc(x.reviewed)} reviews`).join(' · ')}.</p>` : '';
  return `<p class="muted">${esc(sc.reviewed)} of ${esc(sc.rooms)} rooms have a Head verdict. ${esc(sc.label)}.</p>`
    + `<table class="pw sc"><thead><tr><th>Head said</th><th>rooms</th><th>reached register</th><th>banked</th><th>verdicts</th></tr></thead><tbody>${steps}</tbody></table>${agLine}`
    + `<table class="pw sc"><thead><tr><th>seat</th><th>rooms</th><th>proposals</th><th>built into a plan</th><th>errors / overclaims / contradictions</th><th>built-into rooms banked</th></tr></thead><tbody>${seats}</tbody></table>${modelLine}`;
}

const KIND = { video: '🎬 video', link: '🔗 link', paper: '📄 paper link', image: '🖼 picture', text: '📝 text' };
const QCHIP = { queued: 'gold', done: 'up', failed: 'bad', dropped: 'nul' };
/** The drop-box queue. */
export function queueHtml(items, lanes = {}) {
  if (!items?.length) return '<p class="muted">Nothing dropped yet.</p>';
  return `<ul class="queue">${items.map(x => `<li><span class="chip ${QCHIP[x.status] ?? ''}">${esc(x.status)}</span> <span class="lbl">${esc(KIND[x.kind] ?? x.kind)}</span> <span class="muted">${esc(String(x.at).slice(0, 16).replace('T', ' '))} · ${esc(lanes[x.lane] ?? x.lane)}</span><br>`
    + `${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url.length > 90 ? `${x.url.slice(0, 89)}…` : x.url)}</a>` : x.image ? esc(x.image.name || x.image.id) : `<span>${esc(String(x.text ?? '').slice(0, 160))}${String(x.text ?? '').length > 160 ? '…' : ''}</span>`}`
    + `${x.note ? `<br><small class="muted">Your note: ${esc(x.note)}</small>` : ''}${x.result?.note || x.result?.path ? `<br><small>→ ${esc(x.result.note)} ${x.result.path ? `<code>${esc(x.result.path)}</code>` : ''}</small>` : ''}</li>`).join('')}</ul>`;
}

/** The intake ledger: what has been learned, newest first. */
export function intakeHtml(rows) {
  if (rows == null) return '<p class="bad">Could not read the intake ledger.</p>';
  if (!rows.length) return '<p class="muted">Nothing processed yet. Drop something in, then type /read-queue in any Claude session.</p>';
  return `<ul class="queue">${rows.map(r => `<li><span class="chip pur">${esc(r.lane)}</span> <b>${esc(r.title)}</b> <span class="muted">${esc(r.source)} · ${esc(r.processed)}</span>${r.routes?.length ? `<br>${r.routes.map(x => `<span class="chip">${esc(x)}</span>`).join(' ')}` : ''}${r.ideas ? `<br><small>Ideas carded: ${esc(r.ideas)}</small>` : ''}${r.lessons ? `<br><small class="muted">Method lessons: ${esc(r.lessons)}</small>` : ''}</li>`).join('')}</ul>`;
}
