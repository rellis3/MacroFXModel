// Live view of the yield-spread paper book: what is open, what closed, and how near each pair is to a new entry.
// Reads three existing routes (/api/yield-spread/plan, /api/signal-journal, /api/ohlc-range) and draws one card per
// pair. It computes no signal of its own: z comes from the plan, trades from the Signal Journal. Pure helpers are
// exported for js/yieldSpreadLive.test.mjs; mount(el) does the I/O.
import { directionFromZ, stopHit } from './yieldSpreadCore.js';

const DAY = 86_400_000;
const noon = d => Date.parse(`${d}T12:00:00Z`);
const addDays = (d, n) => new Date(noon(d) + n * DAY).toISOString().slice(0, 10);

/** Weekdays from `from` (inclusive) to `to` (exclusive), counted as the journal counts holding days. */
export function weekdaysHeld(from, to) {
  let n = 0;
  for (let d = from; d < to; d = addDays(d, 1)) { const w = new Date(noon(d)).getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}

/** Date the spread took its present value, from history rows { date, spread }. null when the plan has no spreads. */
export function spreadSince(history) {
  const h = history ?? [];
  if (!h.length || h.some(x => !Number.isFinite(x.spread))) return null;
  let i = h.length - 1;
  while (i > 0 && h[i - 1].spread === h[h.length - 1].spread) i--;
  return { date: h[i].date, atLeast: i === 0 };
}

/** The next date a monthly foreign rate starts to count: observation month + publication lag. */
export function nextForeignDate(quoteObsDate, lagDays, today) {
  if (!quoteObsDate) return null;
  let d = quoteObsDate;
  for (let i = 0; i < 24; i++) {
    const eff = addDays(d, lagDays);
    if (eff > today) return eff;
    const [y, m] = d.split('-').map(Number);
    d = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  }
  return null;
}

/** One row per pair: open trades first, then nearest to the entry line. */
export function buildRows(plan, journal, today) {
  const rules = { entry: 2, exit: 1.5, maxHold: 20, ...(journal?.rules ?? {}) };
  const rows = Object.entries(plan?.signals ?? {}).map(([key, s]) => {
    const pos = journal?.positions?.[s.label] ?? null, stopped = journal?.stopped?.[s.label] ?? null;
    const abs = Math.abs(s.z), prev = s.history?.at(-2)?.z;
    const state = !Number.isFinite(s.z) ? 'none' : pos ? 'open' : stopped ? 'stopped' : abs >= rules.entry ? 'trigger' : abs >= rules.exit ? 'near' : 'quiet';
    return { key, label: s.label, z: s.z, spread: s.spread, history: s.history ?? [], pos, stopped, state,
      dir: pos?.dir ?? (Number.isFinite(s.z) ? directionFromZ(s.z, !!s.inverted) : null),
      toEntry: Number.isFinite(s.z) ? Math.max(0, rules.entry - abs) : null,
      moving: Number.isFinite(prev) ? (abs > Math.abs(prev) ? 'rising' : abs < Math.abs(prev) ? 'fading' : 'flat') : null,
      since: spreadSince(s.history), nextForeign: nextForeignDate(s.quoteObsDate, plan.pubLagForeignDays ?? 45, today),
      held: pos ? weekdaysHeld(pos.entryDate, today) : null,
      closed: (journal?.closed ?? []).filter(c => c.label === s.label) };
  });
  const rank = r => (r.state === 'open' ? 2 : r.state === 'stopped' ? 1 : 0);
  rows.sort((a, b) => rank(b) - rank(a) || Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0));
  return { rules, rows };
}

export const returnPct = (dir, entry, price) => (dir === 'LONG' ? 1 : -1) * (price - entry) / entry * 100;

// ── drawing ──────────────────────────────────────────────────────────────────────────────────────────────────────
const W = 520, L = 66, R = 12, HP = 170, HZ = 120;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const digits = label => (/JPY/.test(label) ? 3 : 5);
const signed = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;
const dayTxt = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const STATE = { open: 'Open', stopped: 'Stopped out', trigger: 'Past entry line', near: 'Near', quiet: 'Quiet', none: 'No data' };

function drawCard(r, rules, bars, x0, x1) {
  const X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
  const dg = digits(r.label);
  const trades = [...r.closed.map(c => ({ ...c, closed: true })), ...(r.pos ? [r.pos] : [])]
    .map(t => ({ ...t, t0: t.entryAt ?? noon(t.entryDate), t1: t.closed ? (t.exitAt ?? noon(t.exitDate)) : x1 }))
    .filter(t => t.t1 >= x0);
  const dates = [0, 1, 2, 3].map(i => x0 + (x1 - x0) * (i + 0.5) / 4);
  const xAxis = h => dates.map(t => `<text x="${X(t)}" y="${h - 4}" text-anchor="middle">${dayTxt(t)}</text>`).join('');

  let price = `<text x="${W / 2}" y="${HP / 2}" text-anchor="middle">Price unavailable</text>`;
  if (bars.length) {
    const vals = bars.flatMap(b => [b.low, b.high]).concat(trades.flatMap(t => [t.entry, t.exit, t.stop].filter(Number.isFinite)));
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08 || 1e-4;
    const Y = v => 10 + (hi + pad - v) / (hi - lo + 2 * pad) * (HP - 34);
    const grid = [lo, (lo + hi) / 2, hi].map(v => `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(dg)}</text>`).join('');
    const line = `<polyline class="ln" points="${bars.map(b => `${X(b.t * 1000).toFixed(1)},${Y(b.close).toFixed(1)}`).join(' ')}"/>`;
    const marks = trades.map(t => {
      const a = Math.max(L, X(t.t0)), b = X(t.t1), up = t.dir === 'LONG', ya = Y(t.entry);
      return `<rect class="held" x="${a}" y="10" width="${Math.max(1, b - a)}" height="${HP - 34}"/>`
        + `<line class="en" x1="${a}" x2="${b}" y1="${ya}" y2="${ya}"/>`
        + (Number.isFinite(t.stop) ? `<line class="st" x1="${a}" x2="${b}" y1="${Y(t.stop)}" y2="${Y(t.stop)}"/><text x="${b - 3}" y="${Y(t.stop) + (up ? 13 : -5)}" text-anchor="end">stop</text>` : '')
        + (t.t0 >= x0 ? `<path class="mk" d="${up ? `M${a} ${ya - 7}l7 12h-14z` : `M${a} ${ya + 7}l7 -12h-14z`}"/>` : '')
        + (t.closed ? `<rect class="mk" x="${b - 5}" y="${Y(t.exit) - 5}" width="10" height="10" rx="2"/>` : '');
    }).join('');
    price = grid + line + marks;
  }

  const zs = r.history.filter(h => Number.isFinite(h.z));
  const zlo = Math.min(-rules.entry - 0.6, ...zs.map(h => h.z - 0.2)), zhi = Math.max(rules.entry + 0.6, ...zs.map(h => h.z + 0.2));
  const Z = v => 6 + (zhi - v) / (zhi - zlo) * (HZ - 28);
  const zone = (a, b) => `<rect class="zone" x="${L}" y="${Z(a)}" width="${W - L - R}" height="${Math.max(0, Z(b) - Z(a))}"/>`;
  const lab = v => `<text x="${L - 6}" y="${Z(v) + 4}" text-anchor="end">${signed(v, 0)}</text>`;
  const z = zone(zhi, rules.entry) + zone(-rules.entry, zlo)
    + [rules.exit, -rules.exit].map(v => `<line class="ex" x1="${L}" x2="${W - R}" y1="${Z(v)}" y2="${Z(v)}"/>`).join('')
    + `<line class="g" x1="${L}" x2="${W - R}" y1="${Z(0)}" y2="${Z(0)}"/>` + lab(rules.entry) + lab(0).replace('+', '') + lab(-rules.entry)
    + `<polyline class="ln" points="${zs.map(h => `${X(noon(h.date)).toFixed(1)},${Z(h.z).toFixed(1)}`).join(' ')}"/>`;
  const cross = h => `<line class="cx" x1="0" x2="0" y1="6" y2="${h - 22}" visibility="hidden"/>`;

  const last = bars.at(-1)?.close, touch = r.pos ? stopHit(r.pos, bars) : null;
  let text;
  if (r.pos) {
    text = `Paper ${r.pos.dir.toLowerCase()} from ${r.pos.entry.toFixed(dg)} on ${dayTxt(noon(r.pos.entryDate))}`
      + (last ? `, now <b>${signed(returnPct(r.pos.dir, r.pos.entry, last))}%</b> before costs` : '')
      + `. Closes at the stop, when z is within ±${rules.exit}, or after ${rules.maxHold} weekdays (${r.held} so far).`
      + (touch ? `<div class="ysl-warn">⚠ Price touched the stop (${r.pos.stop.toFixed(dg)}) on ${dayTxt(touch.t * 1000)}. The journal closes it at its next weekday check (07:00 to 21:00 London).</div>` : '');
  } else if (r.stopped) text = `Paper ${r.stopped.dir.toLowerCase()} stopped out on ${dayTxt(r.stopped.stoppedAt)} at ${r.stopped.stoppedPrice.toFixed(dg)}: <b>${signed(returnPct(r.stopped.dir, r.stopped.entry, r.stopped.stoppedPrice))}%</b> before costs. No new trade here until z is within ±${rules.exit}, or ${rules.maxHold} weekdays after entry.`;
  else if (r.state === 'trigger') text = `Past the entry line: the journal opens a paper ${r.dir.toLowerCase()} at its next weekday check.`;
  else if (r.state === 'none') text = 'No z-score in the latest plan.';
  else text = `${r.toEntry.toFixed(2)} short of the entry line, and ${r.moving ?? 'flat'}. It would be a <b>${r.dir.toLowerCase()}</b>.`;
  const data = [r.since ? `Spread ${r.spread.toFixed(2)}, unchanged since ${r.since.atLeast ? 'at least ' : ''}${dayTxt(noon(r.since.date))}` : Number.isFinite(r.spread) ? `Spread ${r.spread.toFixed(2)}` : '',
    r.nextForeign ? `next foreign rate counts from about ${dayTxt(noon(r.nextForeign))}` : ''].filter(Boolean).join(' · ');

  return `<section class="ysl-card" data-key="${esc(r.key)}">
    <div class="ysl-head"><b>${esc(r.label)}</b><span class="ysl-chip ${r.state}">${STATE[r.state]}${r.pos ? ` ${r.pos.dir.toLowerCase()}` : ''}</span><span class="ysl-z">z ${Number.isFinite(r.z) ? signed(r.z) : 'n/a'}</span></div>
    <div class="ysl-txt">${text}</div>
    <div class="ysl-cap">Price, hourly</div><svg viewBox="0 0 ${W} ${HP}" role="img" aria-label="${esc(r.label)} hourly price with paper trades">${price}${xAxis(HP)}${cross(HP)}</svg>
    <div class="ysl-cap">Spread z-score, daily</div><svg viewBox="0 0 ${W} ${HZ}" role="img" aria-label="${esc(r.label)} spread z-score">${z}${xAxis(HZ)}${cross(HZ)}</svg>
    <div class="ysl-read" aria-live="off">&nbsp;</div><div class="ysl-data">${data}</div></section>`;
}

function wireHover(card, r, bars, x0, x1) {
  const read = card.querySelector('.ysl-read'), cx = card.querySelectorAll('.cx');
  for (const svg of card.querySelectorAll('svg')) {
    svg.addEventListener('pointermove', e => {
      const b = svg.getBoundingClientRect(), x = Math.min(W - R, Math.max(L, (e.clientX - b.left) / b.width * W));
      const t = x0 + (x - L) / (W - L - R) * (x1 - x0);
      const near = (xs, f) => xs.reduce((m, v) => (m && Math.abs(f(m) - t) <= Math.abs(f(v) - t) ? m : v), null);
      const p = near(bars, v => v.t * 1000), h = near(r.history, v => noon(v.date));
      cx.forEach(l => { l.setAttribute('x1', x); l.setAttribute('x2', x); l.setAttribute('visibility', 'visible'); });
      read.textContent = [dayTxt(t), p ? `price ${p.close.toFixed(digits(r.label))}` : '', h ? `z ${signed(h.z)}` : ''].filter(Boolean).join(' · ');
    });
    svg.addEventListener('pointerleave', () => { cx.forEach(l => l.setAttribute('visibility', 'hidden')); read.innerHTML = '&nbsp;'; });
  }
}

const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export async function mount(el) {
  const get = async u => { const r = await fetch(u); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`); return j; };
  let plan, journal;
  try { [{ plan }, journal] = await Promise.all([get('/api/yield-spread/plan'), get('/api/signal-journal')]); }
  catch (e) { el.textContent = `Live view unavailable: ${e.message}`; return; }
  const today = new Date().toISOString().slice(0, 10);
  const { rules, rows } = buildRows(plan, journal, today);
  const firsts = rows.map(r => r.history[0]?.date).filter(Boolean).sort();
  const from = firsts[0] ?? addDays(today, -30), x0 = noon(from), x1 = Date.now();
  const bars = Object.fromEntries(await Promise.all(rows.map(async r => {
    try {
      const j = await get(`/api/ohlc-range?symbol=${r.label.slice(0, 3)}_${r.label.slice(3)}&granularity=H1&from=${from}&to=${today}`);
      return [r.key, j.values.map(v => ({ t: v.t, high: +v.high, low: +v.low, open: +v.open, close: +v.close })).filter(b => b.t * 1000 >= x0)];
    } catch { return [r.key, []]; }
  })));
  const names = f => rows.filter(f).map(r => r.label).join(', ') || 'none';
  const closed = [...(journal.closed ?? [])].reverse();
  el.innerHTML = `<div class="ysl-sum"><span>Open <b>${names(r => r.state === 'open')}</b></span><span>Stopped out, waiting for z to reset <b>${names(r => r.state === 'stopped')}</b></span><span>Past entry line, not open <b>${names(r => r.state === 'trigger')}</b></span><span>Near <b>${names(r => r.state === 'near')}</b></span><span>Closed so far <b>${journal.yieldBook?.trades ?? closed.length} of ${journal.yieldBook?.verdictAfter ?? 30}</b> needed to judge</span></div>
    <div class="muted">Opens when z is past ±${rules.entry} (shaded). Closes at the stop, inside ±${rules.exit} (dashed) or after ${rules.maxHold} weekdays. ▲ long entry, ▼ short entry, ■ exit. Plan updated ${new Date(plan.generatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. These rules are fixed in the journal; the <a href="bot-config.html">bot settings</a> do not change them, apart from the z window, lags and pairs.</div>
    <div class="ysl-grid">${rows.map(r => drawCard(r, rules, bars[r.key], x0, x1)).join('')}</div>
    <h3>All pairs</h3>${table(['Pair', 'State', 'Direction', 'z', 'To entry line', 'z is', 'Return now'], rows.map(r => {
      const last = bars[r.key].at(-1)?.close;
      return [esc(r.label), STATE[r.state], r.dir?.toLowerCase() ?? '–', Number.isFinite(r.z) ? signed(r.z) : '–', r.pos || r.stopped || r.toEntry == null ? '–' : r.toEntry.toFixed(2), r.moving ?? '–', r.pos && last ? `${signed(returnPct(r.pos.dir, r.pos.entry, last))}%` : '–'];
    }))}
    <h3>Closed paper trades</h3>${closed.length ? table(['Pair', 'Direction', 'Opened', 'Entry', 'Closed', 'Exit', 'Why', 'Before costs', 'Without the stop'], closed.map(c => [esc(c.label), c.dir.toLowerCase(), c.entryDate, c.entry.toFixed(digits(c.label)), c.exitDate, c.exit.toFixed(digits(c.label)), esc(c.reason), `${signed(c.ret * 100)}%`, c.noStop ? `${signed(c.noStop.ret * 100)}%` : c.reason === 'stop hit' ? 'still running' : 'same'])) : '<div class="muted">None yet.</div>'}`;
  for (const r of rows) wireHover(el.querySelector(`[data-key="${r.key}"]`), r, bars[r.key], x0, x1);
}
