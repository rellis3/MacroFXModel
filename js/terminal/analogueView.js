// js/terminal/analogueView.js: "Has this happened before?" for the Desk Terminal (panel.macro.analogues, preview). The engine is js/analogue.js (shared with
// market-view.html): take today's configuration over a handful of markets, find every past day that looked like it (de-clustered, recent window excluded),
// and show what followed as a SPREAD, never a mean. The data is /api/drill-series, the same bundle the Insight boards read.
// Honest by construction: when every match sits inside one stretch of history the panel says it is ONE observation, not eight.
import { analogues } from '../analogue.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(1)}%`;

/** The sets of markets a "day like this" can be judged on. Small on purpose: the distance is dominated by markets nobody is talking about otherwise. */
export const SETS = [
  { id: 'rates', label: 'Rates and gold', keys: ['tips', 'bei', 'us2y', 'gold'] },
  { id: 'risk', label: 'Equities and fear', keys: ['vix', 'spx', 'nq', 'hy'] },
  { id: 'credit', label: 'Credit', keys: ['hy', 'ig', 'vix', 'spx'] },
  { id: 'vol', label: 'Volatility curve', keys: ['vix', 'vix3m', 'spx'] },
];

/** The chance of a count at least this far to its own side of usual: k of n, each up with probability p (exact binomial). */
export function tail(k, n, p) {
  const pm = j => { let c = 1; for (let i = 0; i < j; i++) c = c * (n - i) / (i + 1); return c * p ** j * (1 - p) ** (n - j); };
  let s = 0; if (k >= n * p) for (let j = k; j <= n; j++) s += pm(j); else for (let j = 0; j <= k; j++) s += pm(j);
  return Math.min(1, s);
}
/** The result of analogues() as HTML: the count, the spread of what followed, each episode, and the honesty lines. '' when there is no result. */
// the markets a set is judged on, by name (site review 2026-12-29: "judged on tips, bei, us2y, gold" was the series ids)
export const KEY_NAME = { tips: 'real yields (10-year TIPS)', bei: 'breakeven inflation', us2y: 'the US 2-year yield', gold: 'gold', vix: 'the VIX', spx: 'the S&P 500', nq: 'the Nasdaq', hy: 'high-yield credit spreads', ig: 'investment-grade credit spreads', vix3m: 'the 3-month VIX' };
export const keyNames = keys => (keys ?? []).map(k => KEY_NAME[k] ?? String(k).replace(/_/g, ' '));
export function analogueResultHtml(r) {
  const o = r?.outcomes?.spx;
  if (!r || !o) return '<p class="muted">Not enough history that looked like today on these markets to say anything.</p>';
  const vix = r.outcomes.vix, mixed = o.up > 0 && o.up < o.n;
  const eps = o.each.map(e => `<span class="chip mono ${r.oneRegime ? '' : e.pct > 0 ? 'up' : 'dn'}">${esc(e.date)} ${sg(e.pct)}</span>`).join(' ');
  const b = o.base, exp = b ? Math.round(b.up * o.n) : null, close = r.tightness != null && r.typical ? r.tightness / r.typical : null;
  const luck = b ? tail(o.up, o.n, b.up) : null;
  const baseLine = b ? `<div style="font-size:13px;margin-top:6px"><b>Set that against any ${r.horizon} sessions:</b> the S&amp;P was higher after ${Math.round(b.up * 100)}% of all of them (median ${sg(b.median)}), which is about ${exp} of ${o.n}. A count at least this far from usual comes up by luck about ${luck < 0.01 ? 'one time in a hundred or less' : `${Math.round(luck * 100)}% of the time`}${luck > 0.05 ? ', so looking like today has told you nothing extra.' : r.oneRegime ? ', but only if these were separate occasions, and they are not (below).' : `, and four sets of markets are offered here, so one odd count among them is ordinary.`}${close != null ? ` These days are ${close < 0.35 ? 'close' : close < 0.6 ? 'loose' : 'poor'} matches: on average ${Math.round(close * 100)}% as far from today as an ordinary day is.` : ''}</div>` : '';
  const one = r.oneRegime ? `<p style="font-size:13px;margin:0 0 8px"><b>Read this as ONE observation, not ${o.n}.</b> Every match falls between ${esc(r.span.from)} and ${esc(r.span.to)}, a single stretch of history, not ${o.n} independent occasions.</p>` : '';
  return `${one}${o.n < 30 && !r.oneRegime ? `<p class="psh-ex" style="margin:0 0 8px">${o.n} days ${o.n === 1 ? 'is' : 'are'} too few to say anything about what comes next.</p>` : ''}<div style="font-size:13px">The board looked like this on <b>${o.n}</b> other occasions since ${esc(r.episodes[0].date)}, judged on ${esc(keyNames(r.keys).join(', '))}. Over the ${r.horizon} sessions that followed, the S&amp;P was ${r.oneRegime ? '' : '<b>'}higher ${o.up} times and lower ${o.n - o.up}${r.oneRegime ? '' : '</b>'}, from <b>${sg(o.lo)}</b> to <b>${sg(o.hi)}</b>, median ${sg(o.median)}.${vix ? ` The VIX was higher ${vix.up} of ${vix.n} times.` : ''}</div>${baseLine}
<div style="margin:8px 0;display:flex;flex-wrap:wrap;gap:6px">${eps}</div>
<p class="muted" style="font-size:12px">${mixed ? `The spread matters more than the median: ${o.n} episodes ranging ${sg(o.lo)} to ${sg(o.hi)} describe a market that could do either.` : `Every episode went the same way, which may still be an accident of a small count.`} History arranged so a claim can be checked; it has not been through this desk's pre-registration, and episodes are only alike on these ${r.keys.length} markets.</p>`;
}

export function analogueHtml() {
  return `<div class="sec"><h2>Has this happened before?</h2><span class="lbl">past days that looked like today on a few markets, and what followed: every match shown as a spread · description, not a forecast</span></div>
<div class="card"><div class="ch"><span class="lbl">Past days that looked like today</span><span class="r muted" id="ttan-asof"></span></div><div id="ttan" data-analogue="1"><p class="muted">Loading the history…</p></div></div>`;
}

let BUNDLE = null;
export async function mountAnalogue(root = document) {
  const host = root.querySelector ? root.querySelector('#ttan[data-analogue]') : null;
  if (!host || host.dataset.mounted === '1') return;
  host.dataset.mounted = '1';
  try {
    if (!BUNDLE) { const r = await fetch('/api/drill-series'); BUNDLE = r.ok ? await r.json() : null; }
    if (!BUNDLE?.ok) throw new Error('no series');
  } catch (e) { host.innerHTML = `<p class="muted">The history is not available: ${esc(e.message)}</p>`; return; }
  const avail = SETS.filter(s => s.keys.filter(k => Array.isArray(BUNDLE.series?.[k])).length >= 2);
  if (!avail.length) { host.innerHTML = '<p class="muted">None of the market sets are held in the series bundle.</p>'; return; }
  const paint = id => {
    const s = avail.find(x => x.id === id) ?? avail[0];
    let r = null; try { r = analogues(BUNDLE, s.keys, { outcomes: ['spx', 'vix'] }); } catch (e) { r = null; }
    host.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px"><span class="lbl">Judged on</span>${avail.map(x => `<button class="chip ${x.id === s.id ? 'gold' : ''}" data-set="${x.id}">${esc(x.label)}</button>`).join('')}</div>${analogueResultHtml(r)}`;
    // the day being matched, on the card's own heading
    const asof = root.querySelector('#ttan-asof'), last = BUNDLE.dates?.at?.(-1); if (asof && last) asof.textContent = `the day being matched: ${last}`;
    // the answer on the board's own fold bar (Macro > Markets & FX, 2026-12-29)
    const bar = host.closest?.('details.mx-fold')?.querySelector('.mx-fold-p'), o = r?.outcomes?.spx;
    if (bar && o) bar.textContent = `${o.n < 30 ? `${o.n} days is too few to say anything; ` : ''}judged on ${String(s.label).toLowerCase()} (one of ${avail.length} sets, each with its own count): ${o.n} days looked like ${last ?? 'today'}: the S&P 500 was higher ${r.horizon} sessions later ${o.up} of ${o.n} times${o.base ? `, against ${Math.round(o.base.up * 100)}% of all days` : ''}`;
    host.querySelectorAll('[data-set]').forEach(b => { b.onclick = () => paint(b.dataset.set); });
  };
  paint(avail[0].id);
}
