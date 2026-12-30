// js/terminal/fxMorningCore.js: THE MORNING QUESTION, the first block of Today (owner, 2026-12-30: "in the morning I can come along, I can capture the key pieces of
// information to actually make trade decisions. Is euro strong? Is USD weak? What does that mean for the pairs that sit underneath them?").
//
// It works nothing out that the site does not already serve. It lines three core answers up in the order the question is asked:
//   1  which currencies are strong and weak today     the site's ONE strength read (js/terminal/ccyStrengthRead.js over /api/core/ccy-strength), today since 00:00 London
//   2  the pairs that follow from it                  every pair of two currencies, ranked by the gap between their two scores: the widest gaps first
//   3  how much of the day each has used              the core's range used (/api/core/range-used: the QLIKE lines' median day), and the bias system's call (/api/core/bias-call)
// A DESCRIPTION OF TODAY SO FAR, NEVER A FORECAST. Whether a strong currency goes on being strong is not tested here, and the block says so. No entry, stop or target.
// Pure: no DOM, no fetch. Tested in fxMorningCore.test.mjs.

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The word for one currency's score (1.0 = one typical move of a currency over the window). */
export const STRONG = 1, FIRM = 0.4;
export function wordOf(score) {
  if (!fin(score)) return null;
  const a = Math.abs(score);
  return a >= STRONG ? (score > 0 ? 'strong' : 'weak') : a >= FIRM ? (score > 0 ? 'firm' : 'soft') : 'flat';
}
const tone = w => (w === 'strong' || w === 'firm' ? 'up' : w === 'weak' || w === 'soft' ? 'dn' : 'flat');
const sg = (v, d = 1) => (!fin(v) ? '\u2013' : `${Number(Math.abs(v).toFixed(d)) === 0 ? '' : v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(d)}`);

/** The market that trades two currencies, whichever way round the site lists it: { name, base, quote } or null. names = the markets the site holds. */
export function pairOf(a, b, names) {
  const has = n => names.has(n);
  return has(a + b) ? { name: a + b, base: a, quote: b } : has(b + a) ? { name: b + a, base: b, quote: a } : null;
}

/**
 * The whole block's data. in:
 *   strength  ccyStrengthRead.fromCore() payload      (horizons.TODAY, horizons['1W'])
 *   used      /api/core/range-used .data              (markets[NAME] { usedPct, medianPct, basis, wasUsed })
 *   calls     /api/core/bias-call .data.calls         ({ MARKET: { call, evidence } }, or a list of { market, call, evidence }) or null
 * out: { ok, why, words, day, ccys [{ ccy, score, word, tone, week }], lead, pairs [{ name, base, quote, gap, dir, says, usedPct, medianPct, basis, left, call, grade }], n }
 */
export function build({ strength, used, calls } = {}, { top = 6, per = 3 } = {}) {
  const h = strength?.horizons?.TODAY, wk = strength?.horizons?.['1W'];
  if (!strength?.ok || !h?.available) return { ok: false, why: h?.reason ?? strength?.error ?? 'the currency strength read is not available', ccys: [], pairs: [] };
  const wOf = Object.fromEntries((wk?.available ? wk.scores : []).map(s => [s.ccy, s.score]));
  const ccys = h.scores.map(s => { const word = wordOf(s.score); return { ccy: s.ccy, score: s.score, word, tone: tone(word), week: fin(wOf[s.ccy]) ? wOf[s.ccy] : null }; });
  const by = Object.fromEntries(ccys.map(c => [c.ccy, c]));
  const names = new Set(Object.keys(used?.markets ?? {})), callOf = Array.isArray(calls) ? Object.fromEntries(calls.map(c => [c.market, c])) : calls ?? {};
  const pairs = [];
  for (let i = 0; i < ccys.length; i++) for (let j = i + 1; j < ccys.length; j++) {
    const p = pairOf(ccys[i].ccy, ccys[j].ccy, names); if (!p) continue;
    const b = by[p.base], q = by[p.quote], gap = b.score - q.score, dir = gap > 0 ? 'higher' : 'lower', u = used.markets[p.name], c = callOf[p.name] ?? null;
    pairs.push({ ...p, gap: Math.abs(gap), dir, says: `${p.base} ${b.word}, ${p.quote} ${q.word}`, usedPct: fin(u?.usedPct) ? u.usedPct : null, medianPct: fin(u?.medianPct) ? u.medianPct : null, basis: u?.basis ?? null,
      wasUsedPct: fin(u?.wasUsed) ? Math.round(u.wasUsed * 100) : null, left: fin(u?.used) && fin(u?.medianPct) ? Math.max(0, (1 - u.used) * u.medianPct) : null,
      call: c?.call ?? null, grade: c?.evidence?.tag && c.evidence.tag !== '-' ? c.evidence.tag : null });
  }
  pairs.sort((x, y) => y.gap - x.gap);
  // a gap smaller than one typical move is two currencies doing much the same thing: it is not listed as "following from" anything. No currency fills the list on its
  // own: at most `per` of its pairs are listed, so one runaway currency (2026-12-30: six yen pairs out of six) leaves room for the next story
  const seen = {}, listed = [];
  for (const p of pairs) { if (p.gap < STRONG || listed.length >= top) continue; if ((seen[p.base] ?? 0) >= per || (seen[p.quote] ?? 0) >= per) continue; seen[p.base] = (seen[p.base] ?? 0) + 1; seen[p.quote] = (seen[p.quote] ?? 0) + 1; listed.push(p); }
  const L = h.lead ?? {}, sTop = ccys[0], sBot = ccys.at(-1);
  const lead = h.flat ? 'No currency has moved yet.' : L.leader === sTop.ccy && L.laggard === sBot.ccy ? `${sTop.ccy} is the strongest and ${sBot.ccy} the weakest.`
    : L.leader === sTop.ccy ? `${sTop.ccy} is the strongest; no currency is clearly the weakest.` : L.laggard === sBot.ccy ? `${sBot.ccy} is the weakest; no currency is clearly the strongest.` : 'No currency is clearly leading or trailing: the gaps are inside the noise.';
  return { ok: true, why: null, words: h.words, day: h.day ?? null, asOf: strength.asOf ?? null, ccys, lead, pairs: listed, all: pairs, n: pairs.length, onQlike: pairs.some(p => p.basis === 'qlike') };
}

const CALL_WORD = { LONG: 'long', SHORT: 'short', FLAT: 'no call' };
const usedCell = p => (p.usedPct == null ? '<span class="muted">\u2013</span>'
  : `<span class="fxm-bar" title="${esc(`${p.usedPct}% of the median day used${p.basis === 'qlike' ? ' (QLIKE lines)' : ''}${p.wasUsedPct != null && p.basis === 'qlike' ? `; on the fitted forecast this read ${p.wasUsedPct}% until 30 Dec 2026` : ''}`)}"><i style="width:${Math.min(100, p.usedPct)}%"></i></span> <b class="mono">${p.usedPct}%</b>${fin(p.left) && p.left > 0 ? ` <span class="muted mono">${p.left.toFixed(2)}% left</span>` : p.usedPct >= 100 ? ' <span class="muted">past the median day</span>' : ''}`);

/** The block's markup. Colours are theme tokens only; a row opens the market's Pair page (data-fxm-open). */
export function html(v, pick = null) {
  if (!v?.ok) return `<div class="card fxm"><div class="fxm-h"><span class="lbl">Currencies and pairs today</span></div><p class="muted" style="margin:6px 0 0">${esc(v?.why ?? 'Not available yet.')}</p></div>`;
  const one = pick && v.ccys.some(c => c.ccy === pick) ? pick : null, shown = one ? v.all.filter(p => p.base === one || p.quote === one) : v.pairs;
  const chips = v.ccys.map(c => `<button type="button" data-fxm-ccy="${esc(c.ccy)}" aria-pressed="${one === c.ccy}" class="fxm-ccy ${c.tone}" title=""${esc(`${c.ccy}: ${sg(c.score)} typical moves ${v.words}${c.week != null ? `; ${sg(c.week)} over the last week` : ''}. 1.0 is one typical move of a currency over that time. Press to list this currency's pairs.`)}"><b>${esc(c.ccy)}</b><span class="mono">${sg(c.score)}</span><em>${esc(c.word)}</em></button>`).join('<span class="fxm-arrow" aria-hidden="true"></span>');
  const rows = shown.map(p => `<tr data-fxm-open="${esc(p.name)}" tabindex="0" title="Open ${esc(p.base)}/${esc(p.quote)} on the Pair page">
<td><b>${esc(p.base)}/${esc(p.quote)}</b></td><td>${esc(p.says)} <span class="muted">so it has been ${esc(p.dir)}</span></td><td class="mono" title="The gap between the two currencies' scores, in typical moves">${p.gap.toFixed(1)}\u00d7</td>
<td>${usedCell(p)}</td><td>${p.call ? `<span class="chip ${p.call === 'LONG' ? 'up' : p.call === 'SHORT' ? 'dn' : ''}">${esc(CALL_WORD[p.call] ?? p.call)}</span>${p.grade && p.call !== 'FLAT' ? ` <span class="muted">${esc(p.grade)}</span>` : ''}` : '<span class="muted">\u2013</span>'}</td></tr>`).join('');
  return `<div class="card fxm"><div class="fxm-h"><span class="lbl">Currencies and pairs today</span><span class="chip">description, not a forecast</span><span class="r muted">${esc(v.words)}</span></div>
<p class="fxm-lead"><b>${esc(v.lead)}</b> <span class="muted">Strongest on the left.</span></p>
<div class="fxm-ccys">${chips}</div>
${shown.length ? `<table class="fxm-t"><thead><tr><th>Pair</th><th>What the two currencies are doing</th><th>Gap</th><th>Median day used</th><th>The system's call</th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p class="muted" style="margin:10px 0 0">No pair has two currencies more than one typical move apart, so nothing stands out yet.</p>'}
<p class="muted fxm-foot">${one ? `Every pair of ${esc(one)}, widest gap first. Press ${esc(one)} again for the widest gaps across all currencies.` : `The pairs are the ${v.pairs.length} widest gaps of ${v.n}, at most three for any one currency. Press a currency for all of its pairs.`} This says what has happened since midnight; whether a strong currency keeps going is not tested here. ${v.onQlike ? 'The median day is the QLIKE lines\' (from 30 Dec 2026).' : ''} The call is the bias system's and is separate from strength.</p></div>`;
}

/** The block's own styles, theme tokens only. The view adds them to the page once. */
export const CSS = `
.fxm-h { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.fxm-h .r { margin-left: auto; font-size: 12px; }
.fxm-lead { margin: 10px 0 12px; font-size: 16px; color: var(--tx); }
.fxm-lead .muted { font-size: 12px; }
.fxm-ccys { display: flex; flex-wrap: wrap; align-items: stretch; gap: 6px; }
.fxm-ccy { cursor: pointer; font: inherit; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 76px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); }
.fxm-ccy b { font: 700 14px var(--mono); letter-spacing: .08em; color: var(--tx); }
.fxm-ccy .mono { font-size: 13px; }
.fxm-ccy em { font: 600 10px var(--mono); font-style: normal; letter-spacing: .1em; text-transform: uppercase; color: var(--tx3); }
.fxm-ccy.up { border-color: rgba(var(--uprgb), .55); } .fxm-ccy.up .mono, .fxm-ccy.up em { color: var(--up); }
.fxm-ccy.dn { border-color: rgba(var(--dnrgb), .55); } .fxm-ccy.dn .mono, .fxm-ccy.dn em { color: var(--dn); }
.fxm-arrow { flex: 1 1 4px; min-width: 4px; }
.fxm-ccy[aria-pressed="true"] { background: var(--purbg); border-color: var(--pur); }
.fxm-ccy:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.fxm .fxm-t { display: table; width: 100%; min-width: 100%; table-layout: auto; margin-top: 14px; border-collapse: collapse; font-size: 13px; }
.fxm-t th { text-align: left; padding: 6px 8px; font: 600 10px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--tx3); border-bottom: 1px solid var(--line); }
.fxm-t td { padding: 9px 8px; border-bottom: 1px solid var(--line); vertical-align: middle; }
.fxm-t tbody tr { cursor: pointer; } .fxm-t tbody tr:hover { background: var(--bg2); } .fxm-t tbody tr:focus-visible { outline: 2px solid var(--pur2); outline-offset: -2px; }
.fxm-bar { display: inline-block; width: 90px; height: 6px; border-radius: 3px; background: var(--line); vertical-align: middle; overflow: hidden; }
.fxm-bar i { display: block; height: 100%; background: var(--pur2); }
.fxm-foot { margin: 10px 0 0; font-size: 12px; }
@media (max-width: 700px) { .fxm-ccy { min-width: 64px; padding: 6px 6px; } .fxm-t th:nth-child(3), .fxm-t td:nth-child(3) { display: none; } .fxm-bar { width: 50px; } .ovs-foldw { display: none; } }
`;
