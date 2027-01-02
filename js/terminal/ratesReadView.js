// js/terminal/ratesReadView.js: draws "Rates overnight" from the core dataset rates-read (/api/core/rates-read, js/core/ratesRead.js). ONE dataset, no
// second calculation: this file only formats what the core answered. Pure HTML builders (tested in ratesReadView.test.mjs) plus one mount helper.
//   panelHtml      the Overview / Macro panel: the ranked "what moved in rates" sentences, then one row per currency (2y, gap to USD, the gap's 1-day
//                  change with its z, the policy rate, what is priced for the next meeting and how that moved since the previous stored snapshot)
//   pairRowsHtml   the Pair / Deep tab Rates card's 2-year rows (the like-for-like gap for that pair, replacing the mismatched short-rate differential)
//   ccyGapHtml     the currency modal's line (2y print and the gap to USD)
// Every number sits beside its date. A stale row is greyed AND says "stale" with its date in text. No green / red: a rates move is described, never
// turned into a direction. An unusual move (|z| >= 1.5, the dataset's own threshold) is marked.
import { esc } from './fxPerfView.js';
import { bpWhole, bpExact } from './bpRound.js';
import { waitReason } from './boeCurveNote.js';
import { memFold } from './memFold.js';
import { bondsToday } from './worldStoryCore.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const MINUS = '−';
// a priced path is written in whole basis points by the site's one rule (js/terminal/bpRound.js); the stored tenth is the hover
const exactT = v => { const x = bpExact(v); return x ? ` title="stored as ${x}"` : ''; };
export const sg = (v, dp = 1, u = '') => (fin(v) ? `${+v > 0 ? '+' : +v < 0 ? MINUS : ''}${Math.abs(+v).toFixed(dp)}${u}` : '–');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-18" -> "18 Dec"; the year is added when it is not `refYear` ("4 Feb 27"). */
export function dShort(iso, refYear = null) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '')); if (!m) return '';
  return `${+m[3]} ${MON[+m[2] - 1]}${refYear != null && +m[1] !== +refYear ? ` ${m[1].slice(2)}` : ''}`;
}
const yearOf = env => +String(env?.data?.today ?? env?.builtAt ?? '').slice(0, 4) || null;
const unusualZ = env => env?.data?.rules?.unusualZ ?? 1.5;
const isUnusual = (z, env) => fin(z) && Math.abs(+z) >= unusualZ(env);
// why a print is behind, in the publisher's own terms (js/terminal/boeCurveNote.js waitReason): a holiday, a monthly file and a paused one are not the same as a feed that stopped
const waitOf = (ccy, date, env) => waitReason(ccy, date, Date.parse(`${String(env?.data?.today ?? '').slice(0, 10)}T12:00:00Z`)) ?? { word: 'stale', why: 'more than two business days old' };
const waitChip = (ccy, date, env) => { const w = waitOf(ccy, date, env); return ` <span class="chip rr-stalechip" title="${esc(w.why)}">${esc(w.word)} · ${esc(dShort(date, yearOf(env)))}</span>`; };
const zHtml = (z, n, env) => (fin(z) ? `<span class="rr-z${isUnusual(z, env) ? ' rr-zbig' : ''}" title="the change less the average of its own last ${n} changes of this length, in standard deviations: 0 is an average change, not no change">z ${sg(z, 2)}</span>` : '');
const dateTag = (iso, env, word = '') => (iso ? `<span class="rr-d">${word ? `${word} ` : ''}${esc(dShort(iso, yearOf(env)))}</span>` : '');
const cell = (label, html, extra = '') => `<div class="rr-c${extra}" data-l="${esc(label)}">${html}</div>`;

function y2Cell(r, env) {
  const y = r.y2 ?? {};
  if (!fin(y.level)) return cell('2y yield', `<span class="muted">no 2y series held</span>`);
  const est = y.newest?.estimated ? `<div class="rr-sub">est. <span class="mono">${(+y.newest.level).toFixed(2)}%</span> ${dateTag(y.newest.date, env)} <span title="${esc(`estimated from ${y.newest.source ?? 'a proxy series'}: the change of the proxy, never its level`)}">(estimated, not official)</span></div>` : '';
  return cell('2y yield', `<span class="mono rr-n">${(+y.level).toFixed(2)}%</span> ${dateTag(y.date, env)}${y.stale ? waitChip(r.ccy, y.date, env) : ''}${est}`);
}
function gapCell(r, env) {
  if (r.ccy === 'USD') return cell('Gap to USD', '<span class="muted">the base</span>');
  const g = r.gap;
  if (!g?.ok || !fin(g.bp)) return cell('Gap to USD', `<span class="muted">${esc(g?.withheld ? `withheld: ${g.withheld}` : g?.staleWhy ?? 'no common date')}</span>`);
  return cell('Gap to USD', `<span class="mono rr-n">${sg(g.bp, 1)} bp</span> ${dateTag(g.date, env)}${g.estimated ? ' <span class="rr-sub">one leg estimated</span>' : ''}${g.stale && !r.y2?.stale ? waitChip(r.ccy, g.date, env) : ''}`);
}
function chgCell(r, env) {
  const usd = r.ccy === 'USD', c = usd ? r.y2?.chg : r.gap?.chg, d1 = c?.d1, label = usd ? '2y, 1-day change' : 'Gap, 1-day change';
  if (!d1 || !fin(d1.bp)) return cell(label, `<span class="muted">${esc(d1?.why ?? 'no change held')}</span>`);
  const more = ['d5', 'd20'].filter(k => fin(c?.[k]?.bp)).map(k => `${k === 'd5' ? '5d' : '20d'} <span class="mono">${sg(c[k].bp, 1)} bp</span>${fin(c[k].z) ? ` <span class="rr-z${isUnusual(c[k].z, env) ? ' rr-zbig' : ''}" title="against the average of its own last ${c[k].n} changes of this length: 0 is an average change, not no change">z ${sg(c[k].z, 1)}${c[k].bp * c[k].z < 0 && Math.abs(c[k].z) >= 0.05 ? ' vs its average' : ''}</span>` : ''}`).join(' · ');
  // 2026-12-29: each figure says what it is. The column held the 2y yield's change on the USD row and the GAP's change on the others under one heading, so
  // EUR read +0.5bp here (its gap to USD) beside -0.5bp on World (its own 2y yield).
  const what = usd ? '<span class="rr-sub" title="The US 2-year yield\'s own change: the dollar has no gap to itself.">2y yield</span> ' : `<span class="rr-sub" title="The change in ${esc(r.ccy)}'s 2-year gap to the US 2-year, not in ${esc(r.ccy)}'s own yield (that is on the World tab).">gap</span> `;
  return cell(label, `${what}<span class="mono rr-n">${sg(d1.bp, 1)} bp</span> ${zHtml(d1.z, d1.n, env) || `<span class="rr-sub" title="${esc(d1.zWhy ?? '')}">no z</span>`} ${dateTag(d1.fromDate, env, 'from')}${more ? `<div class="rr-sub">${more}</div>` : ''}`,
    isUnusual(d1.z, env) ? ' rr-hot' : '');
}
function policyCell(r, env) {
  const p = r.policy ?? {};
  if (!fin(p.rate)) return cell('Policy rate', '<span class="muted">not held</span>');
  const dec = p.fromDecision ? ' <span class="rr-sub" title="the decision print, until the publisher series catches up">decision print</span>' : '';
  // ONE FORM FOR THE FED RATE (2026-12-29): the site writes it as its target range ("4.00–4.25%", as on the map and the Rates board); the midpoint the gaps
  // are measured from is named beside it. This card printed the bare midpoint "4.125%" 700 px under the map's range.
  const range = r.ccy === 'USD' && /target range/i.test(p.source ?? '');
  const rateTxt = range ? `${(+p.rate - 0.125).toFixed(2)}–${(+p.rate + 0.125).toFixed(2)}%` : `${+(+p.rate).toFixed(3)}%`;
  return cell('Policy rate', `<span class="mono rr-n" title="${esc(p.source ?? '')}">${rateTxt}</span>${range ? ` <span class="rr-sub" title="The Fed sets a target range; the midpoint is the one number the policy-rate gaps use. The priced path is measured from the effective rate, which is what fed funds futures settle on.">target range · midpoint ${+(+p.rate).toFixed(3)}%</span>` : ''} ${dateTag(p.asOf, env)}${dec}${p.warning ? ` <span class="chip gold" title="${esc(p.warning)}">check</span>` : ''}`);
}
function pricedCell(r, env) {
  const p = r.pricing ?? {}, y = yearOf(env);
  if (!fin(p.nextBp)) return cell('Priced, next meeting', `<span class="muted">${esc(p.nextMeeting ? `${dShort(p.nextMeeting, y)}: ` : '')}${esc(p.why ?? 'no priced path')}</span>`);
  const m = p.moved?.next, mv = m && fin(m.chgBp)
    ? `<div class="rr-sub${isUnusual(m.z, env) ? ' rr-hotline' : ''}">moved <span class="mono">${sg(m.chgBp, 1)} bp</span> ${fin(m.z) ? zHtml(m.z, m.n, env) : '<span title="' + esc(m.why ?? '') + '">no z yet</span>'} since ${esc(dShort(p.moved.since, y))}</div>`
    : `<div class="rr-sub">moved: ${esc(shortWhy(m?.why ?? p.moved?.why))}</div>`;
  const m12 = fin(p.m12Bp) ? `<div class="rr-sub">12m <span class="mono"${exactT(p.m12Bp)}>${bpWhole(p.m12Bp)}</span>${fin(p.moved?.m12?.chgBp) ? ` (moved <span class="mono">${sg(p.moved.m12.chgBp, 1)}</span>)` : ''}</div>` : '';
  // the UK's two sources as a range (2027-01-02), and the day of the prices on every row
  const a = p.alt && fin(p.alt.nextBp) && Math.abs(p.alt.nextBp - p.nextBp) >= 2.5 ? p.alt : null, two = a ? [{ v: a.nextBp, at: a.asOf, c: a.curve }, { v: p.nextBp, at: p.asOf, c: !a.curve }].sort((q, w) => Math.abs(q.v) - Math.abs(w.v)) : null, day = /^\d{4}-\d{2}-\d{2}$/.test(String(p.asOf ?? '')) ? `<div class="rr-sub">${two ? esc(two.map(q => `${q.c ? 'the Bank\u2019s curve' : 'futures'} ${dShort(q.at, y)}`).join(', ')) : `prices of ${esc(dShort(p.asOf, y))}${p.carried ? ', carried over' : ''}`}</div>` : '';
  return cell('Priced, next meeting', `<span class="mono rr-n"${exactT(p.nextBp)}>${two ? `${bpWhole(two[0].v)} to ${bpWhole(two[1].v)}` : bpWhole(p.nextBp)}</span> <span class="rr-d">for ${esc(dShort(p.nextMeeting, y))}</span>${day}${m && !fin(m.chgBp) && /has not updated since/.test(m.why ?? p.moved?.why ?? '') ? '' : mv}${m12}`, isUnusual(m?.z, env) ? ' rr-hot' : '');
}
/** The reason a move is null, cut to what fits a cell (the full text is in the dataset). */
export function shortWhy(why) {
  const w = String(why ?? '');
  if (!w) return 'no earlier snapshot';
  if (/starts from the first stored day|no snapshot from a previous day/.test(w)) return 'no earlier day stored yet';
  if (/has not updated since/.test(w)) return 'source not updated since the last snapshot';
  if (/rolled from/.test(w)) return 'the next meeting changed';
  if (/policy rate changed/.test(w)) return 'the policy rate changed in between';
  if (/days old, limit/.test(w)) return 'last snapshot too old';
  return w.length > 70 ? `${w.slice(0, 67)}…` : w;
}

function rowHtml(r, env) {
  return `<div class="rr-row${r.stale ? ' rr-stale' : ''}" data-ccy="${esc(r.ccy)}"><div class="rr-c rr-ccy"><b>${esc(r.ccy)}</b> <span class="rr-bank">${esc(r.bank ?? '')}</span></div>${y2Cell(r, env)}${gapCell(r, env)}${chgCell(r, env)}${policyCell(r, env)}${pricedCell(r, env)}</div>`;
}
/** The priced level in a move's sentence, in whole bp like every other place it is printed ("moved +4.5 bp to −46.5 bp" -> "... to −47bp"); the move keeps its tenth. */
export const pathWords = t => String(t ?? '').replace(/(\bto )([+−-]?\d+(?:\.\d+)?) bp(?= between)/, (_, a, v) => `${a}${bpWhole(Number(v.replace('−', '-')))}`);
function movesHtml(env) {
  const d = env.data ?? {}, moves = d.moves ?? [], un = d.unranked ?? [], any = moves.some(m => m.unusual);
  const li = m => `<li class="${m.unusual ? 'rr-mhot' : 'rr-mord'}">${m.unusual ? '<span class="chip gold">unusual</span> ' : ''}${esc(m.text)}</li>`;
  const lead = !moves.length ? `<p class="rr-quiet">No dated rates move can be ranked yet${d.movesNote ? ` (${esc(d.movesNote)})` : ''}.</p>`
    : any ? '' : `<p class="rr-quiet"><b>Nothing unusual in a day.</b> No one-day rates move is ${unusualZ(env)} or more standard deviations from its own average day; ${moves.length >= 3 ? 'the three largest' : moves.length === 1 ? 'only one row has a fresh enough print to rank' : `only ${moves.length} rows have a fresh enough print to rank`}${un.length ? '. The priced paths below have no typical move to compare with yet, so they are not judged either way' : ''}${moves.length < 3 && d.movesNote ? ` (${esc(d.movesNote)})` : ''}:</p>`;
  // the line is applied to the longer windows too: the pound's gap at z -1.8 over five sessions stood in the dimmest text under "Nothing unusual" (2026-12-30)
  const far = Object.values(d.ccys ?? {}).flatMap(r => { const c = r.ccy === 'USD' ? r.y2?.chg : r.gap?.chg; return ['d5', 'd20'].filter(k => fin(c?.[k]?.bp) && isUnusual(c[k].z, env)).map(k => ({ r, k, c: c[k] })); });
  const farHtml = far.length ? `<p class="rr-quiet"><b>Past that line over a longer window:</b> ${far.map(x => `${esc(x.r.ccy)} ${x.r.ccy === 'USD' ? '2-year yield' : '2-year gap to USD'} ${sg(x.c.bp, 1)} bp over ${x.k === 'd5' ? 5 : 20} sessions to ${esc(dShort(x.c.toDate, yearOf(env)))} (z ${sg(x.c.z, 1)})`).join('; ')}.</p>` : '';
  const unHtml = un.length ? `<div class="rr-un"><span class="lbl">Priced paths, not ranked yet</span><ul class="rr-moves">${un.map(m => `<li class="rr-mord">${esc(pathWords(m.text))}</li>`).join('')}</ul></div>` : '';
  const list = moves.length ? `<ol class="rr-moves">${moves.map(li).join('')}</ol>` : '';
  // a quiet morning is one sentence, with the ranking and its arithmetic one press away (plain-words rule, 30 Dec 2026)
  // the official yields stop at the last close: today's move comes from the bond futures, so it leads (31 Dec 2026: "nothing unusual" stood here on a day US yields rose 0.09 points)
  const ut = bondsToday(globalThis.deskStoryInputs?.()?.bonds, 'USD'), td = ut?.side ? `<p class="rr-quiet"><b>US yields are ${ut.side > 0 ? 'up' : 'down'} about ${(Math.abs(ut.bp) / 100).toFixed(2)} points today.</b> That is a live estimate from bond futures. The figures below stop at the last close.</p>` : '';
  if (moves.length && !any) return `<div class="rr-top"><span class="lbl">What moved in rates</span>${td}<p class="rr-quiet"><b>At the last close, nothing unusual in a day.</b> No two-year yield, and no gap to the US, moved more than it normally does.</p>${farHtml}<details class="muted" style="font-size:12.5px"><summary>The details: the largest moves, ranked</summary>${lead}${list}${unHtml}</details></div>`;
  return `<div class="rr-top"><span class="lbl">What moved in rates</span>${lead}${list}${farHtml}${unHtml}</div>`;
}

/** The panel's inner HTML (a card). env = the /api/core/rates-read answer; null = still loading. */
// foldStale (2026-12-30, site map 2.13: "Rates overnight: keep, stale rows folded"): the rows with today's print stay on the card; the rows without one sit under one
// line that names them and why, one press away, remembered per browser (js/terminal/memFold.js). Used on Rates > Curve & yields only; Today's copy is as it was.
export function panelHtml(env, { title = 'Rates overnight', foldStale = false } = {}) {
  const head = sub => `<div class="ch"><span class="lbl">${esc(title)}</span>${sub ? `<span class="r muted">${sub}</span>` : ''}</div>`;
  if (!env) return `<div class="card rr-card">${head('')}<p class="muted">Loading the rates read…</p></div>`;
  if (!env.data?.ccys) return `<div class="card rr-card">${head('')}<p class="muted">${esc(env.error ?? 'The rates read is not available.')}</p></div>`;
  const d = env.data, y = yearOf(env), order = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF'].filter(c => d.ccys[c]);
  const px = env.sources?.find(s => s.id === 'cb-pricing')?.asOf, staleN = order.filter(c => d.ccys[c].stale).length;
  const by = new Map(); for (const c of order.filter(x => d.ccys[x].stale)) { const r = d.ccys[c], w = !r.y2?.date ? 'not held' : waitOf(c, r.y2.stale ? r.y2.date : r.gap?.date, env).word; by.set(w, [...(by.get(w) ?? []), c]); }
  const waits = [...by].map(([w, cs]) => `${cs.join(', ')} (${w})`).join(', ');
  // "overnight" and "as of today" over yields that print a day late: the header says how new the newest official 2-year print is
  const y2d = order.map(c => d.ccys[c].y2?.date).filter(Boolean).sort().at(-1);
  const sub = [`as of ${esc(dShort(d.today, null))} ${esc(String(d.today ?? '').slice(0, 4))}`, y2d && y2d < String(d.today ?? '') ? `<span title="Official 2-year yields are published after the close, so the newest on this card is a day or more behind the card's date; each row carries its own date.">newest 2-year print ${esc(dShort(y2d, y))}</span>` : '', px ? `pricing ${esc(dShort(px, y))} ${esc(String(px).slice(11, 16))} UTC` : '', d.snapshots?.previous ? `previous snapshot ${esc(dShort(d.snapshots.previous, y))}` : 'no earlier snapshot stored yet',
    // what the count is of (2026-12-29: "7 stale" here beside "7 to fix · 6 waiting · 3 ended" in the top bar read as the same seven; they are not)
    staleN ? `<span title="Rows on this card whose newest official 2-year print, or the date both legs share, is more than two business days old, by reason. A count of this card's rows, not the Data status count in the top bar.">not today's print: ${esc(waits)}</span>` : ''].filter(Boolean).join(' · ');
  const hdr = `<div class="rr-row rr-hdr"><div class="rr-c">Currency</div><div class="rr-c">2y yield</div><div class="rr-c">Gap to USD</div><div class="rr-c" title="USD row: the change in the US 2-year yield. Every other row: the change in that currency's 2-year gap to the US, on the dates both printed.">1-day change <span class="rr-sub">USD: its 2y yield · others: the gap</span></div><div class="rr-c">Policy rate</div><div class="rr-c" title="what is priced at the next meeting alone, from the rate the market expects just before it. The meeting board also prints the running total against today's policy rate, which can differ by a basis point.">Priced, next meeting <span class="rr-sub">that meeting alone</span></div></div>`;
  const foot = ['2y against 2y on a date both legs hold, in basis points; nothing is carried forward, a stale row keeps its own date', `z = the change less the average of its own past changes, in standard deviations, so a small fall reads above zero when the average change was a larger fall (n up to ${Math.max(0, ...order.map(c => d.ccys[c].gap?.chg?.d1?.n ?? d.ccys[c].y2?.chg?.d1?.n ?? 0))} days held)`,
    'priced, not forecast'].join(' · ');
  return `<div class="card rr-card">${head(sub)}${movesHtml(env)}<div class="rr-grid">${hdr}${foldStale && staleN && staleN < order.length ? `${order.filter(c => !d.ccys[c].stale).map(c => rowHtml(d.ccys[c], env)).join('')}${memFold({ id: 'rr-stale-rows', cls: 'mf-lite', title: `${staleN} ${staleN === 1 ? 'row' : 'rows'} without today's print`, preview: esc(waits), body: order.filter(c => d.ccys[c].stale).map(c => rowHtml(d.ccys[c], env)).join('') })}` : order.map(c => rowHtml(d.ccys[c], env)).join('')}</div>
<p class="muted rr-foot">${esc(foot)}. Description only: no figure here says which way a market should go.</p></div>`;
}

/** The like-for-like 2y gap for a pair, base a minus quote b, from data.pairs (stored under the market convention; flipped here when the page asks the other way round). */
export function pairGap(env, a, b) {
  const P = env?.data?.pairs; if (!P || !a || !b) return null;
  const direct = P[`${a}${b}`], inv = P[`${b}${a}`], p = direct ?? inv; if (!p) return null;
  if (direct) return p;
  const neg = v => (fin(v) ? -v : v), flip = c => (c ? { ...c, bp: neg(c.bp), z: neg(c.z) } : c);
  return { ...p, base: a, quote: b, bp: neg(p.bp), legs: p.legs ? { a: p.legs.b, b: p.legs.a } : null, chg: p.chg ? { d1: flip(p.chg.d1), d5: flip(p.chg.d5), d20: flip(p.chg.d20) } : null };
}
/** The Rates card's two rows (label + value pairs for a .tt-kv grid). */
/** Why a pair's gap is old, in words: the last day each side published a 2-year yield (the gap needs a day both hold). */
export function lastPrints(env, a, b) {
  const y = yearOf(env), L = [a, b].map(c => [c, env?.data?.ccys?.[c]?.y2?.date]).filter(([, d]) => d); if (L.length < 2) return '';
  const late = [...L].sort((p, q) => (p[1] < q[1] ? -1 : 1))[0];
  return ` <span class="rr-sub">The gap needs a day both sides published: last print ${L.map(([c, d]) => `${esc(c)} ${esc(dShort(d, y))}`).join(', ')}. ${esc(late[0])}'s publisher has put out nothing newer.</span>`;
}
/** Which leg is an estimate, from what: ", EUR estimated from the German 2-year Bund, not yet an official print". */
export function estLeg(env, g, a, b) {
  if (!g?.estimated) return '';
  const hit = [a, b].map(c => [c, env?.data?.ccys?.[c]?.y2?.newest]).find(([, n]) => n?.estimated && n.date === g.date);
  if (!hit) return ', one leg estimated';
  return `, ${hit[0]} estimated${/bund/i.test(hit[1].source ?? '') ? ' from the German 2-year Bund' : ''}: the official figure for that day is not out yet`;
}
export function pairRowsHtml(env, a, b) {
  const lab = (t, title = '') => `<b title="${esc(title)}">${t}</b>`;
  if (!env) return `${lab('2-year gap')}<span class="muted">loading the rates read…</span>`;
  const g = pairGap(env, a, b), y = yearOf(env), T = 'each leg\'s 2-year government yield on a date both hold (/api/core/rates-read): like for like, base minus quote';
  if (!g?.ok || !fin(g.bp)) return `${lab('2-year gap', T)}<span class="muted">${esc(g?.staleWhy ?? `no 2-year pair held for ${a}/${b}`)}</span>`;
  const c = k => { const x = g.chg?.[k]; return fin(x?.bp) ? `${k.slice(1)}d <span class="mono">${sg(x.bp, 1)}</span>${fin(x.z) ? ` <span class="rr-z${isUnusual(x.z, env) ? ' rr-zbig' : ''}">z ${sg(x.z, 1)}</span>` : ''}` : `${k.slice(1)}d –`; };
  return `${lab(`2-year gap, as of ${esc(dShort(g.date, y))}`, T)}<span class="${g.stale ? 'rr-stale' : ''}"><span class="mono">${sg(g.bp, 1)} bp</span> <span class="muted">${esc(a)} ${(+g.legs.a.level).toFixed(2)}% ${MINUS} ${esc(b)} ${(+g.legs.b.level).toFixed(2)}%${esc(estLeg(env, g, a, b))}</span>${g.stale ? ` <span class="chip rr-stalechip">stale · ${esc(dShort(g.date, y))}</span>${lastPrints(env, a, b)}` : ''}</span>
${lab('Gap change, bp', 'the change of that gap over 1, 5 and 20 observations, with each change\'s z against its own past changes')}<span>${['d1', 'd5', 'd20'].map(c).join(' · ')}</span>`;
}
/** The currency modal's line: the 2y print and the like-for-like gap to USD, each with its date. */
export function ccyGapHtml(env, c) {
  const r = env?.data?.ccys?.[c]; if (!r) return env ? '' : '<div class="muted" style="font-size:11px;margin-top:4px">2-year gap to USD: loading…</div>';
  const y = yearOf(env), y2 = fin(r.y2?.level) ? `2-year yield <span class="mono">${(+r.y2.level).toFixed(2)}%</span>, ${esc(dShort(r.y2.date, y))}${r.y2.stale ? ' <span class="chip rr-stalechip">stale</span>' : ''}` : 'no 2-year series held';
  if (c === 'USD') return `<div class="rr-modal${r.stale ? ' rr-stale' : ''}">${y2}</div>`;
  const g = r.gap, ch = k => (fin(g?.chg?.[k]?.bp) ? `${k.slice(1)}d ${sg(g.chg[k].bp, 1)}` : null);
  const gap = g?.ok && fin(g.bp) ? `2-year gap to USD, as of ${esc(dShort(g.date, y))}: <span class="mono">${sg(g.bp, 1)} bp</span>${['d1', 'd5', 'd20'].map(ch).filter(Boolean).length ? ` <span class="muted">(${['d1', 'd5', 'd20'].map(ch).filter(Boolean).join(', ')} bp)</span>` : ''}` : `2-year gap to USD: ${esc(g?.staleWhy ?? 'not held')}`;
  return `<div class="rr-modal${r.stale ? ' rr-stale' : ''}">${y2}<br>${gap}</div>`;
}

// ── mount: one fetch shared by every host on the page (the route caches 5 minutes) ───────────────────────────────────────────────────────────────
export const REFRESH_MS = 5 * 60_000;
const TITLES = { 'panel.ov.ratesnight': 'Rates overnight', 'panel.macro.ratesnight': 'Rates overnight' };
let state = { at: 0, data: null, p: null };
const on = id => (typeof globalThis.deskSurfaceOn === 'function' ? globalThis.deskSurfaceOn(id) !== false : true);
async function getJson(url) { try { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : { ok: false, error: `${url} answered HTTP ${r.status}` }; } catch (e) { return { ok: false, error: `${url}: ${e.message}` }; } }
/** The dataset (fetched at most once per REFRESH_MS). */
export function get() {
  if (state.data && Date.now() - state.at < REFRESH_MS - 5_000) return Promise.resolve(state.data);
  state.p ??= getJson('/api/core/rates-read').then(d => { state = { at: Date.now(), data: d, p: null }; fill(); return d; });
  return state.p;
}
/** A host's inner HTML from the last fetch (the page calls this while it builds its own HTML, so a re-render keeps the panel). */
export const inner = surface => (on(surface) ? panelHtml(state.data, { title: TITLES[surface] ?? 'Rates overnight', foldStale: surface === 'panel.macro.ratesnight' }) : '');
/** Fill every host on the page: <div data-rr-host="<surface id>">. */
export function fill() {
  if (typeof document === 'undefined') return;
  for (const h of document.querySelectorAll('[data-rr-host]')) h.innerHTML = inner(h.dataset.rrHost);
}
function start() {
  if (!document.getElementById('rrCss')) { const l = document.createElement('link'); l.id = 'rrCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/rates-read.css'; document.head.appendChild(l); }
  const tick = () => { if (!document.hidden) get(); };
  tick(); setInterval(tick, REFRESH_MS);
}
if (typeof document !== 'undefined' && !globalThis.__ratesReadNoAutoStart) {
  // the time machine moved to another moment: the answer held here is for the old one ("No record of this at Tue 29 Dec" stood while 28 Dec was on screen)
  globalThis.addEventListener?.('deskasof', () => { state = { at: 0, data: null, p: null }; fill(); get(); });
  globalThis.ratesRead = { data: () => state.data, get, inner, fill, panelHtml, pairRowsHtml, ccyGapHtml, pairGap };
  start();
}
