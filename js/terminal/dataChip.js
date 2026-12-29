// js/terminal/dataChip.js: the header's Data chip, driven by the core's LIVE health as well as the morning pack (owner 2026-12-22, after the site
// review: the chip read green "data 132/139" while /api/core/quality said FAIL, five laptop data jobs were failing and IB Gateway was down. It was a
// 06:46 snapshot that counted stale feeds as usable and was never read again that day).
// Now the colour is the WORST of three reads, re-read every five minutes:
//   the morning pack   hold = red, run-with-gaps = amber
//   the core           any dataset or engine failing its quality check = red, any warning = amber        (/api/core/quality)
//   the laptop         a failing data job or IB Gateway down = red, no report or a warning = amber        (/api/core/laptop-jobs)
// The text says what is wrong in counts; the tooltip names the first few. Green means all three are clean, nothing less.

import { readDataStatus } from './dataStatusView.js';

const RANK = { up: 0, gold: 1, dn: 2 };
const worst = (...c) => c.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'up');
const fin = Number.isFinite;

/** Count the statuses in a { key: { status, issues } } map and name the failing and warning keys. */
function tally(map) {
  const out = { fail: [], warn: [] };
  for (const [k, v] of Object.entries(map ?? {})) { const s = v?.status; if (s === 'fail' || s === 'warn') out[s].push({ key: k, why: v?.issues?.[0]?.why ?? '' }); }
  return out;
}

/**
 * ONE ANSWER to "is the data all right?" (owner yes, 2026-12-28): the Data status page's own counts. Today used to show three (the pack's "134/140", "core 3 failing"
 * and the alerts' "12 feeds stopped"), each right for what it counted and together no answer. status = dataStatus()'s result, or null while it loads.
 */
export function statusText(status) {
  const c = status?.counts; if (!c) return null;
  // a check that did not answer leaves its rows out, so the counts would be too low: say so instead of printing a smaller number
  if (status.missing?.length) return 'data \u00b7 counting';
  const bits = [c.ours ? `${c.ours} to fix` : '', c.publisher ? `${c.publisher} waiting on a publisher` : '', c.ended ? `${c.ended} ended at the source` : ''].filter(Boolean);
  return `data \u00b7 ${bits.length ? bits.join(' \u00b7 ') : 'all on time'}`;
}

/** PURE. dq = /api/desk-quality (the pack), quality = /api/core/quality, jobs = /api/core/laptop-jobs, status = the Data status counts. Returns { cls, text, title }. */
export function dataChipState({ dq = null, quality = null, jobs = null, status = null } = {}) {
  const lines = []; let cls = 'up'; const bits = [];
  if (dq?.ok) {
    const h = dq.health ?? {}, usable = h.usable ?? h.ok, stale = fin(h.stale) ? h.stale : null;
    bits.push(`data ${usable ?? '?'}/${h.total ?? '?'}`);
    cls = worst(cls, dq.decision === 'hold' ? 'dn' : dq.decision === 'run-with-gaps' ? 'gold' : 'up');
    if (stale) { cls = worst(cls, 'gold'); lines.push(`Morning pack: ${stale} of the usable feeds are stale.`); }
    if (dq.decision && dq.decision !== 'run') lines.push(`Morning pack verdict: ${dq.decision}.`);
  } else bits.push('data \u2013');
  if (quality?.ok) {
    const d = tally(quality.datasets), e = tally(quality.engines), nf = d.fail.length + e.fail.length, nw = d.warn.length + e.warn.length;
    if (nf) { cls = worst(cls, 'dn'); bits.push(`core ${nf} failing`); } else if (nw) { cls = worst(cls, 'gold'); bits.push(`core ${nw} warn`); }
    for (const x of [...d.fail, ...e.fail].slice(0, 5)) lines.push(`FAIL ${x.key}${x.why ? `: ${x.why}` : ''}`);
    for (const x of [...d.warn, ...e.warn].slice(0, 5)) lines.push(`warn ${x.key}${x.why ? `: ${x.why}` : ''}`);
    if (nf + nw > 10) lines.push(`and ${nf + nw - 10} more (Core Brain page).`);
  } else if (quality !== null) { cls = worst(cls, 'gold'); bits.push('core ?'); lines.push('The core health check did not answer.'); }
  if (jobs?.ok) {
    const c = jobs.data?.counts ?? {}, gw = jobs.data?.ibGateway;
    const down = gw && (gw.process === false || gw.port4002 === false);
    if (c.fail > 0 || down) { cls = worst(cls, 'dn'); bits.push(`laptop ${c.fail > 0 ? `${c.fail} failing` : 'gateway down'}`); }
    else if (jobs.stale || c.warn > 0) { cls = worst(cls, 'gold'); bits.push(jobs.stale ? 'laptop silent' : `laptop ${c.warn} warn`); }
    if (down) lines.push('IB Gateway is down on the laptop: options, futures and rates captures stop.');
    for (const j of (jobs.data?.jobs ?? []).filter(j => j.status === 'fail').slice(0, 5)) lines.push(`FAIL laptop job ${j.name ?? j.id ?? ''}${j.why ? `: ${j.why}` : ''}`);
    if (jobs.stale) lines.push(`Laptop: ${jobs.staleWhy ?? 'no report'}.`);
  }
  const one = statusText(status);   // the colour stays the worst of the three reads; the words are the Data status page's counts once they are in
  return { cls, text: one ?? bits.join(' \u00b7 '), title: `${lines.length ? lines.join('\n') : 'Morning pack, core health and laptop jobs are all clean.'}${one ? '\nClick for the Data status page: what has stopped, what is late, and who has to act.' : ''}` };
}

/** Wire it: the page keeps the pack read in globalThis.__dq and calls paintDataChip() on each render; this re-reads the two live checks every 5 minutes. */
export function mountDataChip({ doc = globalThis.document, win = globalThis, everyMs = 5 * 60_000 } = {}) {
  if (!doc || !win?.fetch) return;
  const live = { quality: null, jobs: null, status: null };
  const get = async u => { try { const r = await win.fetch(u, { cache: 'no-store' }); return r.ok ? await r.json() : { ok: false }; } catch { return { ok: false }; } };
  const paint = () => {
    const el = doc.getElementById('dqchip'); if (!el) return;
    const s = dataChipState({ dq: win.__dq ?? null, quality: live.quality, jobs: live.jobs, status: live.status });
    el.className = `chip ${s.cls}`; el.textContent = s.text; el.title = s.title;
    if (live.status && !el.dataset.go) { el.dataset.go = '1'; el.style.cursor = 'pointer'; el.setAttribute('role', 'button'); el.addEventListener('click', () => doc.querySelector('#tabs [data-t="datastatus"]')?.click()); }
    if (win.__dataStatusText !== s.text) { win.__dataStatusText = s.text; try { win.dispatchEvent?.(new win.CustomEvent('datastatus')); } catch { /* a test window without events */ } }   // the At a glance line repeats these words
  };
  win.paintDataChip = paint;
  // the Data status tab is the owner's: only a session that can open it gets its counts as the chip's words. The counts are the ONE shared read
  // (readDataStatus), so the chip and the tab can never print two numbers: when the tab re-reads, the chip repaints from that read, and the other way round.
  const take = rec => { live.quality = rec.quality; live.status = doc.querySelector('#tabs [data-t="datastatus"]:not([hidden])') && rec.quality?.ok && rec.health?.rows ? rec.status : null; };
  win.addEventListener?.('datastatus-read', () => { if (win.__dataStatusRead) { take(win.__dataStatusRead); paint(); } });
  const read = async () => {
    const [rec, jobs] = await Promise.all([readDataStatus({ getJson: get, win }), get('/api/core/laptop-jobs')]);
    live.jobs = jobs; take(rec);
    paint();
  };
  read(); win.setInterval(read, everyMs);
}

if (typeof document !== 'undefined' && !globalThis.__DATA_CHIP_TEST__) mountDataChip();
