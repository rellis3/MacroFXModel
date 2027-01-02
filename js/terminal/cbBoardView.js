/**
 * The central-bank statement board for the Desk Terminal's Macro tab (/api/cb-board, js/terminal/cbBoardCore.js).
 * Pure HTML-string builder, no fetch, in the terminal's own classes (.sec .card .ch .score .bar .chip .muted .grid).
 *
 * One tile per bank, nine with the Beige Book: tone of the last statement and its change against the meeting before,
 * the vote, the dimension bars, what changed, the next meeting and a link to the full read. Under the tiles, the banks
 * ranked hawkish to dovish with the tone change and, where the terminal already loads it, what the short-rate futures
 * price. Colour follows the page's rule: gold = hawkish, purple = dovish (green/red stay for direction elsewhere).
 *
 * DESCRIPTION ONLY. The statement's tone is priced inside 30 minutes and does not predict the next-day dollar
 * (Evidence Book entry cb-tone-direction, NULL, N=82 meetings), so nothing here is a lean.
 */
import { ownerLink } from './links.js';
import * as TT from './toneTimelineView.js';
import { stanceOf, rateOnly } from './cbBoardCore.js';
import { cardFold } from './macroSubtabs.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const sg = (v, dp = 2) => (fin(v) ? `${+v > 0 ? '+' : ''}${(+v).toFixed(dp)}` : '–');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-10-28' → '28 Oct' (the date as written, never through a timezone). */
export const dshort = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1] ?? ''}` : '–'; };

const REGIME = r => (/HAWK/i.test(r ?? '') ? 'gold' : /DOV/i.test(r ?? '') ? 'pur' : '');
const regimeWord = r => String(r ?? '').toLowerCase();
// the word drawn is the one threshold rule on the score (cbBoardCore stanceOf), whatever word an older server payload carries
const stance = x => stanceOf(x?.score) ?? x?.regime ?? null;

/** Tone on its own scale: -1 dovish to +1 hawkish, a diverging bar from the centre line (gold right, purple left). */
export function toneBar(score) {
  if (!fin(score)) return '';
  const w = Math.min(100, Math.abs(+score) * 50), hawk = +score >= 0;
  return `<div class="bar dv" role="img" aria-label="tone ${esc(sg(score))} on a scale from -1 dovish to +1 hawkish"><i style="position:absolute;top:0;${hawk ? 'left:50%' : 'right:50%'};width:${w.toFixed(1)}%;background:${hawk ? 'var(--gold)' : 'var(--pur)'}"></i></div>`;
}

/** The tone over the last meetings as a small line. */
export function spark(hist, w = 96, h = 24) {
  const v = (hist ?? []).map(x => +x.score).filter(Number.isFinite);
  if (v.length < 2) return '';
  const lo = Math.min(...v, -0.0001), hi = Math.max(...v, 0.0001), sp = hi - lo || 1;
  const X = i => ((i / (v.length - 1)) * w).toFixed(1), Y = a => (h - 2 - ((a - lo) / sp) * (h - 4)).toFixed(1);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="tone at the last ${v.length} meetings"><line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line2)" stroke-width="1" stroke-dasharray="2 3"/><path d="${v.map((a, i) => `${i ? 'L' : 'M'}${X(i)},${Y(a)}`).join('')}" fill="none" stroke="var(--gold)" stroke-width="1.5"/><circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1))}" r="2.4" fill="var(--gold)"/></svg>`;
}

/** The change against the previous read: an arrow and the points, or 'unchanged'. */
export function changeHtml(change) {
  if (!change || !fin(change.delta)) return '';
  const d = +change.delta, from = dshort(change.from);
  if (Math.abs(d) < 0.05) return `<span class="muted">unchanged vs ${esc(from)} (${esc(sg(change.fromScore))})</span>`;
  return `<span class="${d > 0 ? 'gold' : 'pur'}" style="color:var(${d > 0 ? '--gold' : '--pur2'})" title="tone ${esc(sg(change.fromScore))} at ${esc(from)}, ${esc(sg(change.fromScore + d))} now">${d > 0 ? '▲' : '▼'} ${esc(sg(d))} <span class="muted">vs ${esc(from)}</span></span>`;
}

/** The small bars: how much each statement dwells on a theme (0 none .. 1 dominant). Magnitude, not direction. */
export function dimsHtml(dims) {
  if (!dims?.length) return '';
  return `<div style="display:grid;grid-template-columns:auto 1fr auto;gap:3px 8px;align-items:center;margin-top:10px">${dims.map(x => `<span class="muted" style="font-size:11.5px">${esc(x.label)}</span><div class="bar"><i style="width:${Math.min(100, Math.max(0, x.v * 100)).toFixed(0)}%;background:var(--pur2)"></i></div><span class="mono muted" style="font-size:11px">${esc(x.v.toFixed(2))}</span>`).join('')}</div>`;
}

const nextLine = n => (n ? `Next ${n.days === 0 ? 'today' : `${esc(dshort(n.date))} (${n.days === 1 ? 'tomorrow' : `in ${n.days} days`})`}` : 'Next meeting not on the calendar');
// the Fed's rate in the site's one form, its target range (the stored figure is the midpoint)
const rateWords = (r, ccy) => { const v = +r.rate; return ccy === 'USD' && Math.abs((v * 8) % 2) === 1 ? `${(v - 0.125).toFixed(2)}–${(v + 0.125).toFixed(2)}%` : `${v.toFixed(3).replace(/0$/, '')}%`; };
// a range typed "4-4.25%" in a written summary, in the same form
const rangeForm = (t, ccy) => (ccy === 'USD' ? String(t ?? '').replace(/(?<![\d.\/])(\d(?:\.\d+)?)\s?[-–]\s?(\d\.\d+)%/g, (m, a, b) => (Math.abs(+b - +a - 0.25) < 1e-9 ? `${(+a).toFixed(2)}–${(+b).toFixed(2)}%` : m)) : String(t ?? ''));
const rateLine = (r, ccy) => (r && fin(r.rate) ? `policy rate <b class="mono">${rateWords(r, ccy)}</b>${r.asOf ? ` <span class="muted">(${esc(r.asOf)})</span>` : ''}` : '');
const link = b => ownerLink(b.page, `Read the ${esc(b.doc)}`, { target: '_blank', suffix: ' →', hide: true });   // the sentiment pages are owner-only: a viewer gets no link

// a written summary checked by hand against the bank's own statement and found to say more than it does
const CORRECTED = { 'ecb|2026-12-17': 'Checked against the ECB\'s statement: it says financial conditions have "eased slightly since our previous meeting" and that this rate rise will contribute to tighter financing conditions. It does not say they are tightening already.' };
/** What the text leans to for the bank's own rate, by the tone rule: never a currency. */
const rateLean = s => (!fin(s) ? '' : +s >= 0.5 ? 'For the rate: the text leans to higher.' : +s <= -0.5 ? 'For the rate: the text leans to lower.' : Math.abs(+s) >= 0.15 ? `For the rate: a mild tilt to ${+s > 0 ? 'higher' : 'lower'}, short of this board's line.` : 'For the rate: no clear lean.');
/** One tile. beige = the Beige Book's tile, passed to the Fed's tile only (its change chip). */
export function tileHtml(b, beige = null) {
  const head = (chips = '') => `<div class="ch"><h3>${esc(b.bank)}</h3><span class="muted">${esc(b.ccy)}${b.id === 'beige' ? ' · twelve districts' : ''}</span><span class="r">${chips}</span></div>`;
  const foot = `<div class="muted" style="margin-top:10px;font-size:12px;display:flex;gap:6px 14px;flex-wrap:wrap;justify-content:space-between"><span>${nextLine(b.next)}${rateLine(b.rate, b.ccy) ? ` · ${rateLine(b.rate, b.ccy)}` : ''}</span>${link(b)}</div>`;
  if (b.status === 'headline_only') {
    const d = b.decision ?? {};
    return `<div class="card" data-cb="${esc(b.id)}">${head(`<span class="chip">headline only</span>`)}
<p style="margin:0 0 6px"><b>${esc(d.title ?? 'Decision')}</b> <span class="muted">${esc(dshort(d.date))} · from the bank's news feed</span></p>
<p class="muted" style="margin:0">${b.blocked ? `The statement and the record of the meeting are blocked by the ${esc(b.bank)}'s firewall (403), so there is no tone score for this meeting. Nothing is estimated in its place.` : 'The statement and record of the meeting have not been captured, so there is no tone score for this meeting.'}</p>${TT.stripHtml(b)}${foot}</div>`;
  }
  if (b.status === 'no_read' || !b.read) {
    const old = b.read ? `<p class="muted" style="margin:6px 0 0">Last read: ${esc(dshort(b.read.date))}, tone <b class="mono">${esc(sg(b.read.score))}</b> ${stance(b.read) ? `(${esc(regimeWord(stance(b.read)))})` : ''} · <b>older than the latest meeting</b>, not ranked.</p>` : '';
    return `<div class="card" data-cb="${esc(b.id)}">${head(`<span class="chip">no read</span>`)}
<p style="margin:0">${b.unreadMeeting ? `No read yet for the ${esc(dshort(b.unreadMeeting))} ${b.id === 'beige' ? 'release' : 'meeting'}.` : 'No statement has been read yet.'}</p>${old}${TT.stripHtml(b)}${foot}</div>`;
  }
  const r = b.read;
  // the Beige Book looks ahead to one Fed meeting: once that meeting has been held the line is history and says so
  const fed = b.id === 'beige' ? b.fedLast ?? null : null, beigeNote = fed && fed > r.date ? `<p class="muted" style="margin:4px 0 0;font-size:12px"><span class="chip gold">written before the ${esc(dshort(fed))} Fed meeting</span> read it as the view of ${esc(dshort(r.date))}, not of now.</p>` : '';
  const stale = r.ageDays != null && r.ageDays > 120;
  return `<div class="card" data-cb="${esc(b.id)}">${head(`${stance(r) ? `<span class="chip ${REGIME(stance(r))}" title="tone ${esc(sg(r.score))}: hawkish from +0.50, dovish from -0.50, neutral between (one rule for every bank). This is the tone of the text, not what the bank did.">${stance(r) === 'NEUTRAL' ? 'tone neutral' : esc(regimeWord(stance(r)))}</span>` : ''}<span class="chip" title="the meeting this read is from">${esc(dshort(r.date))}</span>${stale ? '<span class="chip gold" title="over four months old">old</span>' : ''}`)}
<div class="score"><b>${esc(sg(r.score))}</b><small>tone, ${b.id === 'beige' ? 'Beige Book' : 'last statement'} · ${changeHtml(b.change) || 'no earlier read to compare'}</small></div>
<div style="margin:6px 0 2px">${toneBar(r.score)}</div>
${r.headline ? `<p style="margin:8px 0 0;font-size:13px">${esc(rangeForm(rateOnly(r.headline), b.ccy))}</p>` : ''}${b.id !== 'beige' ? `<p class="muted" style="margin:4px 0 0;font-size:12px">${rateLean(r.score)}</p>` : ''}${CORRECTED[`${b.id}|${r.date}`] ? `<p class="muted" style="margin:4px 0 0;font-size:12px"><span class="chip gold">corrected</span> ${esc(CORRECTED[`${b.id}|${r.date}`])}</p>` : ''}${beigeNote}${b.id !== 'beige' && stance(r) === 'NEUTRAL' && /\b(hawkish|dovish)\b/i.test(r.headline ?? '') ? `<p class="muted" style="margin:4px 0 0;font-size:11.5px">The summary uses the word "${esc(/\b(hawkish|dovish)\b/i.exec(r.headline)[1].toLowerCase())}"; the whole text scores ${esc(sg(r.score))}, short of the 0.50 this board needs to say it.</p>` : ''}
${r.vote ? `<p style="margin:6px 0 0"><span class="lbl">vote</span> <b class="mono">${esc(r.vote)}</b>${r.voteNote ? ` <span class="muted">· ${noteHtml(r.voteNote)}</span>` : ''}</p>` : (b.id === 'beige' ? '' : `<p class="muted" style="margin:6px 0 0;font-size:12px">${['ecb', 'boc', 'snb'].includes(b.id) ? 'No vote published for this bank.' : r.voteNote ? `<span class="lbl">vote</span> ${noteHtml(r.voteNote)}` : 'No vote in the stored read of this statement.'}</p>`)}
${dimsHtml(r.dims)}
${r.whatChanged && !/got this decision wrong/.test(r.headline ?? '') ? `<p class="muted" style="margin:10px 0 0;font-size:12px"><b>What changed:</b> ${noteHtml(r.whatChanged, x => rangeForm(rateOnly(x), b.ccy))}</p>` : ''}${TT.stripHtml(b, { beige })}${foot}</div>`;
}

/** What the futures price over about six months, per bank, as the strip's last column. cbx = { CCY: { m6: { bp } } }: since 2026-12-03 the desk terminal passes the
 *  core central-bank pricing store's banks (/api/core/cb-pricing data.banks, m6 = the change priced by the last meeting inside ~6 months), not /api/cb-expectations .banks. */
const pricedOf = (cbx, ccy) => { const h = cbx?.[ccy]?.m6; return h && fin(h.bp) ? +h.bp : null; };

/**
 * A bank against its OWN stored statements (2027-01-02: every score was positive, so the fixed 0.50 line split banks that all lean one way). history = [{ date, score }] with the newest in
 * it. { word, n, rank } with rank 1 = the firmest; under three statements nothing is ranked.
 */
export function ownRank(history) {
  const h = (history ?? []).filter(x => fin(x?.score)).sort((a, b) => (a.date < b.date ? -1 : 1)), now = h.at(-1); if (h.length < 3) return { word: h.length ? `only ${h.length} held` : '', n: h.length, rank: null };
  const up = h.filter(x => +x.score > +now.score).length, tie = h.slice(0, -1).filter(x => +x.score === +now.score).length, n = h.length;
  const word = up === 0 ? `${tie ? 'level with ' : ''}the firmest of ${n} held` : up + tie >= n - 1 ? `${tie ? 'level with ' : ''}the softest of ${n} held` : `${up} of ${n} held ${up === 1 ? 'was' : 'were'} firmer`;
  return { word, n, rank: up + 1 };
}
/** A vote note that called votes for a hike, after a hold, a push for a BIGGER one (js/statementCheck.js noteFix appends the correction): the wording is put right in place, so the error is not
 *  what a reader meets first. The first wording is in the hover. */
export function noteRight(text) {
  const t = String(text ?? ''), m = /\s*\(Correction: ([^)]*)\)\s*$/.exec(t); if (!m) return { text: t, was: null };
  const was = t.slice(0, m.index), now = was.replace(/\b(?:bigger|larger|deeper) (hike|cut|move|rise|increase)\b/gi, '$1 at that meeting');
  return { text: now, was, why: m[1] };
}
const histOf = (d, x) => (d?.banks ?? []).find(b => b.ccy === x.ccy && !String(b.id).startsWith('beige'))?.history ?? [];
/** One line: when every bank leans the same way, that is said first, then who is firmest and softest against its own past. */
export function toneSay(d) {
  const rk = d?.ranking ?? []; if (rk.length < 3) return '';
  const all = rk.every(x => +x.score > 0) ? 'higher' : rk.every(x => +x.score < 0) ? 'lower' : null, own = rk.map(x => ({ b: x.bank, r: ownRank(histOf(d, x)) })), top = own.filter(x => x.r.rank === 1).map(x => x.b), low = own.filter(x => /softest/.test(x.r.word)).map(x => x.b), and = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  return [all ? `All ${rk.length} banks lean towards ${all} rates.` : '', top.length ? `Firmest against their own past: ${and(top)}.` : '', low.length ? `Softest: ${and(low)}.` : ''].filter(Boolean).join(' ');
}
const noteHtml = (t, f = x => x) => { const n = noteRight(t); return `${esc(f(n.text))}${n.was ? ` <span class="chip" title="${esc(`First read as: ${n.was} ${n.why}`)}">wording corrected</span>` : ''}`; };

/** The ranking strip: hawkish to dovish, tone change, priced path. */
export function rankHtml(d, cbx) {
  const rk = d?.ranking ?? [];
  if (!rk.length) return '';
  return `<div class="card" style="margin-top:14px"><div class="ch"><span class="lbl">Hawkish to dovish</span><span class="r muted">banks with a read for their latest meeting · tone -1 dovish to +1 hawkish</span></div>
${(s => (s ? `<p style="margin:0 0 8px;font-size:14px;line-height:1.5">${esc(s)}</p>` : ''))(toneSay(d))}<div class="scroll"><table><thead><tr><th>Bank</th><th class="n">Tone</th><th>Against its own past</th><th class="n">Change</th><th>Latest statement</th>${cbx ? '<th class="n">Priced, ~6 months</th>' : ''}</tr></thead><tbody>${rk.map(x => { const p = pricedOf(cbx, x.ccy);
    return `<tr><td><b>${esc(x.bank)}</b> <span class="muted">${esc(x.ccy)}</span></td><td class="n"><span class="${REGIME(stance(x))}" style="color:var(${/DOV/i.test(stance(x) ?? '') ? '--pur2' : /HAWK/i.test(stance(x) ?? '') ? '--gold' : '--tx2'})">${esc(sg(x.score))}</span></td><td class="muted">${esc(ownRank(histOf(d, x)).word)}</td><td class="n">${fin(x.delta) ? `<span style="color:var(${x.delta > 0.049 ? '--gold' : x.delta < -0.049 ? '--pur2' : '--tx3'})">${Math.abs(x.delta) < 0.05 ? '·' : x.delta > 0 ? '▲' : '▼'} ${esc(sg(x.delta))}</span>` : '<span class="muted">–</span>'}</td><td class="muted">${esc(dshort(x.date))}</td>${cbx ? `<td class="n ${p == null ? 'muted' : p > 0 ? 'up' : p < 0 ? 'dn' : ''}">${p == null ? '–' : `${p > 0 ? '+' : ''}${Math.round(p)}bp`}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>
<p class="muted" style="font-size:12px">Tone and the futures-priced path are different questions: one is how hawkish the last statement read, the other is what the market expects the bank to do next. ${cbx ? 'Green = hikes priced, red = cuts.' : ''}</p></div>`;
}

/** The Currency modal's tone strip for one currency (cb = /api/cb-board): the ribbon and the wording swaps, in the board's wrapper surface. '' when that bank has no timeline. */
export function toneStrip(cb, ccy) {
  const banks = cb?.banks ?? [];
  const b = banks.find(x => x.ccy === ccy && !String(x.id).startsWith('beige'));
  if (!b) return '';
  const inner = TT.stripHtml(b, { compact: true, beige: ccy === 'USD' ? banks.find(x => x.id === 'beige') : null });
  return inner ? `<div class="sfc" data-surface="panel.ccy.tone"><div class="sec" style="margin-top:14px"><h2>How the ${esc(b.bank)}'s tone has moved</h2><span class="lbl">context for tone and timing, not a signal</span></div>${inner}</div>` : '';
}

/** The whole board: a section header with the evidence stamp, the nine tiles, the ranking, the footnote. */
export function boardHtml(d, { cbx = null } = {}) {
  const head = `<div class="sec"><h2>Central-bank statements</h2><span class="lbl">what each bank's latest statement said, how its tone moved, how the committee voted · <span class="chip gold" title="Tested, N=82 FOMC meetings: the statement's tone and the first 30-minute reaction do not predict the next-day dollar. It is priced inside half an hour.">description only · tone is priced in 30 min</span></span></div>`;
  if (d == null) return `${head}<div class="card muted">Reading the statements…</div>`;
  if (!d?.ok) return `${head}<div class="card muted">${esc(d?.error ?? 'Not available.')}</div>`;
  const banks = d.banks ?? [];
  // the Beige Book is a report, not a bank: it is counted apart, so the figure matches the table's rows (2026-12-29: "8 of 9" stood under seven)
  const own = banks.filter(b => b.id !== 'beige'), nRead = own.filter(b => b.status === 'read').length, bb = banks.find(b => b.id === 'beige');
  const miss = own.filter(b => b.status !== 'read').map(b => b.bank);
  // 2026-12-30 (site map 2.12; review: "3,000px of machine text", with the ranking, "which is the answer", at the very bottom): the ranking leads and the cards,
  // one per bank, sit under it in a fold the page remembers. Nothing is cut from a card.
  const tiles = `<div class="grid g3">${banks.map(b => (b.id === 'beige' ? { ...b, fedLast: banks.find(x => x.id === 'fomc')?.read?.date ?? null } : b)).map(b => tileHtml(b, b.id === 'fomc' ? banks.find(x => x.id === 'beige') : null)).join('')}</div>`;
  return `${head}${rankHtml(d, cbx)}${cardFold('cbtiles', 'One card per bank: what each statement said, the vote and what changed', tiles, `${nRead} of ${own.length} banks read${bb?.status === 'read' ? ', and the Beige Book' : ''}`)}
<p class="muted" style="font-size:12px">${nRead} of ${own.length} banks have a read for their latest meeting${bb?.status === 'read' ? ', and so does the Beige Book' : ''}${miss.length ? ` (no current read: ${miss.map(esc).join(', ')})` : ''}. Scores come from an AI read of each statement against the previous meeting's wording; they describe tone and are not a forecast, and what a summary said about a currency is left out (${ownerLink('evidence.html#ev-cb-tone-direction', 'tested here: no next-day lean', { target: '_blank' })}). Read as of ${esc(String(d.asOf ?? '').slice(0, 16).replace('T', ' '))} UTC.</p>`;
}
