// js/terminal/unusualView.js: the "What is unusual right now" board (Insight tab). Draws js/terminal/unusualCore.js: a sky map of every series (brighter =
// more extreme against its own history), then a ranked list with the plain-words reason, a bar on the percentile scale, a glowing sparkline and the
// last close. Click a row for the working (every measure, the window, how far to trust it) and a link to the source board.
// Presentation only. Theme tokens only (insight.css), motion is the shared .bv-sweep / .in-fill CSS and is off under prefers-reduced-motion.
import { ordinal } from './ordinal.js';
import { rankBundle, expectedByChance, groupCounts, trustNote } from './unusualCore.js';
import { unusualPast, standing, standingText, togetherGroups } from './boardHistory.js';
import { GROUPS } from './insightSeries.js';
import { esc } from './boardViz.js';
import { memFold } from './memFold.js';
import { unusualSayHtml } from './tabsPlain.js';

const TOP = 20;
const nth = p => { const n = Math.round(p * 100), s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'); return `${n}${s}`; };
const niceDate = iso => { const d = new Date(`${iso}T00:00:00Z`); return Number.isNaN(+d) ? String(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };

/** A tiny line with a glowing end point. Normalised to its own range; no value is claimed by the axis. */
export function spark(vals, w = 96, h = 26) {
  const v = (vals ?? []).filter(x => Number.isFinite(x)); if (v.length < 3) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1, P = 3;
  const pts = v.map((a, i) => [P + (i / (v.length - 1)) * (w - 2 * P), P + (1 - (a - lo) / span) * (h - 2 * P)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [ex, ey] = pts[pts.length - 1];
  return `<svg class="in-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--tx3)" stroke-width="1.4" class="bv-sweep" pathLength="1"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="2.6" fill="var(--pur2)" class="in-dot"/></svg>`;
}

const bar = s => `<span class="in-bar" style="--s:${s.toFixed(3)}" role="img" aria-label="${nth(s)} percentile of extremeness"><i class="in-fill"></i><u style="left:90%"></u><u style="left:95%"></u><u style="left:99%"></u></span>`;

function detail(r) {
  const ms = Object.entries(r.moves).map(([k, m]) => `<li><b>${k === '1' ? '1-day' : `${k}-day`} move</b> ${esc(m.text)} <span class="muted">bigger than ${Math.round(m.pct * 100)}% of ${m.n.toLocaleString('en-GB')} such moves</span></li>`).join('');
  const lv = r.level ? `<li><b>Level</b> ${esc(r.lastFmt)} <span class="muted">${nth(r.level.pct)} percentile of its own history (${r.level.side === 'high' ? 'near the top' : 'near the bottom'})</span></li>` : '';
  const go = r.go ? `<button type="button" class="btn in-go" data-go="${esc(r.go)}">Open the source board</button>` : '<span class="muted">No separate board for this one.</span>';
  return `<div class="in-detail" role="region" aria-label="${esc(r.label)} working"><ul>${ms}${lv}</ul><p class="muted">${esc(trustNote(r))}.</p>${go}</div>`;
}

function rowHtml(r, open, refDate = null) {
  return `<li class="in-li"><button type="button" class="in-row" data-key="${esc(r.key)}" aria-expanded="${open ? 'true' : 'false'}">
<span class="in-rk">${r.rank}</span>
<span class="in-nm"><b>${esc(r.label)}</b><i class="in-gr">${esc(GROUPS[r.group] ?? r.group)}${r.short ? ' · short history' : ''}${r.stale ? ' · stale' : ''}${refDate && r.to && r.to !== refDate ? ` · to ${esc(niceDate(r.to).replace(/ \d{4}$/, ''))}` : ''}</i></span>
<span class="in-why">${esc(r.driver.text)}</span>
${bar(r.score)}<span class="in-pc" title="How unusual, whichever way: 99 = more unusual than 99% of its own past. Where the level itself sits is in the sentence.">${nth(r.score)}</span>
${spark(r.spark)}<span class="in-val">${esc(r.lastFmt)}</span></button>${open ? detail(r) : ''}</li>`;
}

/**
 * What "as at" honestly is: the series end on different days (OANDA's prices on one day, an ETF or index on the next), so the header names
 * the dates the series actually end on, not the newest date any one of them has (it said "the close of 27 Nov" over prices that end 26 Nov).
 */
export function asOfText(rows = [], refDate = null) {
  const by = new Map(); for (const r of rows) { const d = r?.to; if (d) by.set(d, (by.get(d) ?? 0) + 1); }
  const ds = [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  if (!ds.length) return refDate ? `As at the close of <b>${esc(niceDate(refDate))}</b>.` : '';
  if (ds.length === 1) return `As at the close of <b>${esc(niceDate(ds[0][0]))}</b>.`;
  const main = ds.slice(0, 2).map(([d, n]) => `<b>${esc(niceDate(d))}</b> (${n} series)`).join(', ');
  const rest = ds.slice(2).reduce((a, [, n]) => a + n, 0);
  return `Each series to its own last close: ${main}${rest ? `, ${rest} earlier` : ''}.`;
}

/** The whole board as HTML for a ranking (rankBundle) and view state { group, all, open }. Pure. */
export function unusualHtml(rank, { group = 'all', all = false, open = null, threshold = 0.95, past = null, groups = null, still = false } = {}) {
  const rows = rank.rows;
  if (!rows.length) return `<div class="in-empty">No series had enough history to rank (${rank.tooShort.length} too short).</div>`;
  const chance = expectedByChance(rows, threshold), gc = groupCounts(rows, GROUPS, threshold);
  const shown = (group === 'all' ? rows : rows.filter(r => r.group === group)), list = all ? shown : shown.slice(0, TOP);
  const sky = rows.map(r => `<button type="button" class="in-cell" data-key="${esc(r.key)}" style="--s:${r.score.toFixed(3)}" title="${esc(`${r.label}: ${r.driver.text}`)}" aria-label="${esc(`${r.label}, rank ${r.rank}`)}"></button>`).join('');
  const st = standing(chance.hits, past ?? []), label = k => rows.find(r => r.key === k)?.label ?? k, many = (groups ?? []).filter(g => g.length > 1);
  const lead = g => rows.find(r => g.includes(r.key));
  // the stories as headlines: the most unusual series of each group that moves together, in its own sentence, then the rest of the group by name
  const stories = (groups ?? []).map(g => [g, lead(g)]).filter(([, r]) => r).sort((a, b) => a[1].rank - b[1].rank).slice(0, 4).map(([g, r]) => `<li><b>${esc(r.label)}</b> ${esc(r.driver.text)}${g.length > 1 ? ` <span class="muted">· moving with ${g.filter(k => k !== r.key).slice(0, 3).map(k => esc(label(k))).join(', ')}${g.length > 4 ? ` and ${g.length - 4} more` : ''}</span>` : ''}</li>`).join('');
  const together = many.length ? ` The hot series are ${groups.length} separate ${groups.length === 1 ? 'story' : 'stories'}, not ${groups.flat().length}: ${many.map(g => `${g.slice(0, 3).map(k => esc(label(k))).join(', ')}${g.length > 3 ? ` and ${g.length - 3} more` : ''} have been moving together`).join('; ')}.` : '';
  const pills = [`<button type="button" class="in-pill" data-group="all" aria-pressed="${group === 'all'}">All <b>${rows.length}</b></button>`,
    ...gc.map(g => `<button type="button" class="in-pill" data-group="${esc(g.group)}" aria-pressed="${group === g.group}">${esc(g.label)} <b>${g.n}</b>${g.hot ? ` <span class="in-hot">${g.hot} hot</span>` : ''}</button>`)].join('');
  return `${group === 'all' ? unusualSayHtml(rank) : ''}${stories ? `<div class="in-stories"><span class="lbl">Today's stories</span><ol>${stories}</ol></div>` : ''}${memFold({ id: 'insight.unusual.count', title: 'Is that a lot?', cls: 'mf-lite', preview: `${chance.hits} of ${chance.measures} readings hot${st ? `: ${st.word === 'high' ? 'more than usual' : st.word === 'low' ? 'fewer than usual' : 'an ordinary count'} for this board` : ''} · newest close ${esc(niceDate(rank.refDate ?? rows[0]?.to))}`, body: `<div class="in-head"><div class="in-asof">${asOfText(rows, rank.refDate)} ${rows.length} series, each against its own history since ${esc(niceDate(rank.windowFrom))}. A reading is "hot" at the ${ordinal(Math.round(threshold * 100))} percentile or beyond.</div>
<div class="in-chance ${st?.word === 'high' ? 'busy' : 'quiet'}"><b>${chance.hits}</b> of ${chance.measures} readings are hot, on <b>${rows.filter(r => r.score >= threshold).length}</b> series (a series is read up to four ways: its 1, 5 and 20-day move, and its level). ${esc(standingText(st))}${together}</div></div>` })}
<p class="in-cap in-skyc">One square for each series, most unusual first; the brighter, the more unusual. Point at one for its name, press it to open its row.</p>
<div class="in-sky" role="group" aria-label="Every series, brightest = most unusual">${sky}</div>
<div class="in-pills" role="group" aria-label="Filter by group">${pills}</div>
<div class="in-row in-lh"><span></span><span>Series</span><span>What is unusual about it</span><span>How unusual</span><span></span><span>60 closes</span><span class="in-val">Last close</span></div>
<ol class="in-list${still ? ' in-still' : ''}">${list.map(r => rowHtml(r, open === r.key, rank.refDate)).join('')}</ol>
${shown.length > TOP ? `<button type="button" class="btn in-more" data-all="${all ? 0 : 1}">${all ? `Show the top ${TOP}` : `Show all ${shown.length}`}</button>` : ''}
${rank.tooShort.length ? `<p class="in-foot muted">Too little history to rank (under 120 closes): ${esc(rank.tooShort.map(r => r.label).join(', '))}.</p>` : ''}
<p class="in-foot muted">What this says: how big a reading is against that series' own past (a percentile, not a size). What it does not say: which way anything goes next. Moves are on completed daily closes; the 5 and 20 day windows overlap. This is context, not a signal.</p>`;
}

/** Mount the board into host. ctx: { getBundle(), go(target), win, doc }. Returns { destroy }. */
export function mountUnusual(host, ctx) {
  const state = { group: 'all', all: false, open: null };
  let rank = null, seen = {}, alive = true, drawn = false;
  const draw = () => { if (rank) { host.innerHTML = unusualHtml(rank, { ...state, ...seen, still: drawn }); drawn = true; } };
  const onClick = e => {
    const t = e.target.closest?.('button'); if (!t || !host.contains(t)) return;
    if (t.dataset.group) { state.group = t.dataset.group; state.open = null; draw(); return; }
    if (t.dataset.all != null) { state.all = t.dataset.all === '1'; draw(); return; }
    if (t.dataset.go) { ctx.go?.(t.dataset.go); return; }
    if (t.dataset.key) {
      state.open = state.open === t.dataset.key ? null : t.dataset.key;
      if (t.classList.contains('in-cell') && rank) { const r = rank.rows.find(x => x.key === t.dataset.key); if (r && !(state.group === 'all' || state.group === r.group)) state.group = 'all'; if (r && r.rank > TOP) state.all = true; }
      draw(); host.querySelector(`.in-row[data-key="${t.dataset.key}"]`)?.scrollIntoView?.({ block: 'nearest' });
    }
  };
  host.addEventListener('click', onClick);
  host.innerHTML = '<div class="in-empty">Ranking every series against its own history…</div>';
  ctx.getBundle().then(b => {
    if (!alive) return;
    if (!b?.ok) { host.innerHTML = `<div class="in-empty">${esc(b?.error || 'The daily market bundle is not available.')}</div>`; return; }
    rank = rankBundle(b); seen = { past: unusualPast(b, { measures: expectedByChance(rank.rows).measures }), groups: togetherGroups(b, rank.rows.filter(r => r.score >= 0.95).map(r => r.key)) }; draw();
  });
  return { destroy() { alive = false; host.removeEventListener('click', onClick); } };
}
