/**
 * The short-term FX fair value (/api/fx-fair-value, js/fxFairValue.js) drawn for the Desk Terminal: a summary table for
 * the Macro tab (beside the BIS fair value) and a card for the Pair tab. Pure HTML-string builders, no fetch.
 *
 * Every view prints the model's verdict word first (DESCRIPTION ONLY · <word>, from the Evidence Book entry
 * fx-short-term-fair-value) and says what the half-life is: how fast the GAP fades, which in the test was the model
 * moving to price, not price moving to the model.
 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => v != null && Number.isFinite(+v);
const sg = (v, dp = 2) => (fin(v) ? `${+v > 0 ? '+' : ''}${(+v).toFixed(dp)}` : '–');
const px = v => (fin(v) ? (+v >= 20 ? (+v).toFixed(3) : (+v).toFixed(5)) : '–');
const zCls = z => (!fin(z) ? '' : z >= 2 ? 'dn' : z <= -2 ? 'up' : Math.abs(z) >= 1 ? 'gold' : '');
// the top of a half-life range as a reader needs it: "1661" days on a 250-day fit only means the fit cannot say that the gap fades at all
const hiTxt = v => (!fin(v) ? 'no limit' : +v > 250 ? 'over a year' : `${v}`);
const hlTxt = h => (h?.ok ? `${h.halfLife ?? '–'} days <span class="muted">[${h.halfLifeCi?.[0] ?? '–'} to ${hiTxt(h.halfLifeCi?.[1])}]</span>` : '–');
const nicePair = p => String(p ?? '').replace(/^([A-Z]{3})([A-Z]{3})$/, '$1/$2');
/** A model too weak to read a gap from: it explains under 30% of the price, or its own links keep changing sign. */
export const weakModel = r => (fin(r?.r2) && +r.r2 < 0.3) || r?.stability?.label === 'unstable';

/** The verdict chip: red-ish unless validated. */
export function verdictChip(d) {
  const v = String(d?.verdict ?? 'UNTESTED');
  return `<span class="chip ${v === 'VALIDATED' ? 'up' : 'gold'}" title="${esc(d?.note ?? '')}">${esc(d?.label ?? v)}</span>`;
}
/** This market's row of the board, or null. */
export const rowOf = (d, inst) => shownRow((d?.rows ?? []).find(r => r.pair === String(inst ?? '').toUpperCase()) ?? null);
/** What a page prints for a pair: the newest day on which both countries' yields had printed (js/fxFairValue.js sameDay), never one country's Thursday against the other's Wednesday. */
export const shownRow = r => (r?.sameDay?.ok ? { ...r, ...r.sameDay, held: r.date } : r);

/** Price and fair value over the board's history as a two-line SVG (price solid, fair dashed). */
export function pathSvg(hist, w = 300, h = 60) {
  const H = (hist ?? []).filter(x => fin(x.price) && fin(x.fair)); if (H.length < 2) return '';
  const all = H.flatMap(x => [x.price, x.fair]), lo = Math.min(...all), hi = Math.max(...all), sp = hi - lo || 1;
  const X = i => ((i / (H.length - 1)) * w).toFixed(1), Y = v => (h - 2 - ((v - lo) / sp) * (h - 4)).toFixed(1);
  const line = k => H.map((x, i) => `${i ? 'L' : 'M'}${X(i)},${Y(x[k])}`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="price against short-term fair value"><path d="${line('fair')}" fill="none" stroke="var(--pur2)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="${line('price')}" fill="none" stroke="var(--gold)" stroke-width="1.5"/></svg>`;
}

/** Macro tab: every pair in one table, verdict first. */
export function stfvTable(d) {
  if (!d) return '';
  if (!d.ok) return `<div class="sec"><h2>Short-term fair value</h2><span class="lbl">rates and risk, 250-day rolling</span></div><div class="card muted">${esc(d.error ?? 'Not available.')}</div>`;
  d = { ...d, rows: (d.rows ?? []).map(shownRow) };
  const newest = (d.rows ?? []).filter(r => r.ok && r.date).map(r => r.date).sort().at(-1), old = r => newest && r.date && Date.parse(newest) - Date.parse(r.date) >= 4 * 864e5, cls = r => (weakModel(r) ? 'muted' : zCls(r.z));
  const late = (d.rows ?? []).filter(r => r.ok && old(r)), weak = (d.rows ?? []).filter(r => r.ok && weakModel(r));
  const rows = (d.rows ?? []).map(r => (r.ok
    ? `<tr${weakModel(r) ? ' class="muted" title="greyed: this model explains too little of the price, or its links keep changing sign, so its gap says nothing"' : ''}><td><b>${esc(nicePair(r.pair))}</b>${r.scored ? '' : ' <span class="muted" title="a cross of the tested legs: shown, not scored">×</span>'}</td><td class="n mono ${old(r) ? 'gold' : 'muted'}" style="font-size:11px">${old(r) ? 'old: ' : ''}${esc(String(r.date ?? '').slice(5) || '–')}</td><td class="n mono">${px(r.price)}</td><td class="n mono">${px(r.fair)}</td><td class="n mono ${cls(r)}">${sg(r.gapPips, 0)}</td><td class="n mono ${cls(r)}">${sg(r.gapPct)}%</td><td class="n mono ${cls(r)}">${sg(r.z)}</td><td class="n mono">${fin(r.r2) ? r.r2.toFixed(2) : '–'}</td><td>${esc(r.stability?.label ?? '–')}</td><td class="n mono">${hlTxt(r.halfLife)}</td><td>${pathSvg(r.history, 200, 28)}</td></tr>`
    : `<tr><td><b>${esc(nicePair(r.pair))}</b></td><td colspan="10" class="muted">${esc(r.error ?? 'no read')}</td></tr>`)).join('');
  return `<div class="sec"><h2>Short-term fair value</h2><span class="lbl">each pair against its 2y and 10y yield gaps and VIX, refitted daily on 250 days · ${verdictChip(d)}</span></div>
<div class="card scroll"><div class="ch"><span class="lbl">Price against the rates-and-VIX model, pair by pair</span><span class="r muted">to ${esc(newest ?? '–')}</span></div>
<p style="font-size:12.5px;margin:0 0 8px"><b>A large gap here is usually the model missing something, not the price being wrong.</b> When tested, price did not go back to the model any more often than chance.${late.length ? ` <span class="gold">${esc(late.map(r => nicePair(r.pair)).join(', '))} stop at ${esc(late[0].date)}: the model carries a yield forward for five days at most, and the UK gilt yield they need last printed up to five days before that.</span>` : ''}</p><div class="scroll"><table style="width:100%"><thead><tr><th>Pair</th><th class="n" title="the day of the close the fair value was worked out against">Close of</th><th class="n" title="the daily close of that day, not the live price">Close</th><th class="n" title="the model's value for that same close">Fair</th><th class="n">Gap (pips)</th><th class="n">Gap</th><th class="n">z</th><th class="n">R²</th><th>Model</th><th class="n" title="how many days half of the gap takes to fade, with the 95% range; no limit = the range includes never fading">Gap half-life [95%]</th><th title="the last ${d.rows?.find(r => r.history)?.history?.length ?? 0} days: solid = price, dashed = model">Price and model</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted" style="font-size:12px"><b>${esc(d.label)}.</b> ${esc(d.note)} The price and the fair value are both for the daily close dated in the row, not the live price: today's move since then is not in the gap. Positive gap = price above the model (rich). × = a cross of the tested legs, shown only. GBP's short leg is the 5-year gilt.${weak.length ? ` Greyed rows (${esc(weak.map(r => nicePair(r.pair)).join(', '))}): the model explains under 30% of the price or its links keep changing sign.` : ''}</p></div>`;
}

/** Pair tab: one market's card. */
export function stfvPairCard(d, inst) {
  const head = `<div class="ch"><span class="lbl">Short-term fair value · rates and risk</span><span class="r">${d?.ok ? verdictChip(d) : ''}</span></div>`;
  if (!d?.ok) return `${head}<p class="muted">${esc(d?.error ?? 'Not available.')}</p>`;
  const r = rowOf(d, inst);
  if (!r) return `${head}<p class="muted">No short-term fair value for ${esc(inst)}: it covers ${esc((d.rows ?? []).map(x => x.pair).join(', '))} (both legs need a daily 2y yield).</p>`;
  if (!r.ok) return `${head}<p class="muted">${esc(r.error)}</p>`;
  const st = r.stability;
  // 2026-12-29: the verdict comes first and the figures sit in a fold with no colour: a green "-473p" printed larger than the sentence that says the model did no better than chance
  return `${head}
<p style="margin:4px 0 8px">${esc(d.note)}</p>${r.held ? `<p class="muted" style="margin:0 0 8px;font-size:12.5px">Worked out for ${esc(String(r.date).slice(8))}/${esc(String(r.date).slice(5, 7))}, the newest day both countries' yields are out.</p>` : ''}
<details><summary>The model's figures for ${esc(r.date ? `the close of ${String(r.date).slice(5)}` : 'the last close')}, for reference</summary>
<div class="tt-tiles" style="margin-top:8px"><div class="tt-tile"><div class="lbl">Fair value${r.date ? ` · close of ${esc(String(r.date).slice(5))}` : ''}</div><div class="v mono">${px(r.fair)}</div><div class="s">against that day's close ${px(r.price)}, not the live price · 95% ${px(r.band95?.[0])} – ${px(r.band95?.[1])}</div></div>
<div class="tt-tile"><div class="lbl">Price minus model</div><div class="v mono" style="font-size:15px">${sg(r.gapPips, 0)}p</div><div class="s">${sg(r.gapPct)}% · z ${sg(r.z)}</div></div>
<div class="tt-tile"><div class="lbl">Gap half-life</div><div class="v mono">${r.halfLife?.ok ? `${r.halfLife.halfLife ?? '–'}d` : '–'}</div><div class="s">95% ${r.halfLife?.halfLifeCi?.[0] ?? '–'} – ${hiTxt(r.halfLife?.halfLifeCi?.[1])}${fin(r.halfLife?.halfLifeCi?.[1]) && +r.halfLife.halfLifeCi[1] <= 250 ? ' days' : ''}</div></div></div>
<div>${pathSvg(r.history)}<div class="muted" style="font-size:11px">price (solid) against fair value (dashed), ${r.history?.length ? `${esc(r.history[0].date)} to ${esc(r.history.at(-1).date)}, between ${px(Math.min(...r.history.flatMap(x => [x.price, x.fair]).filter(fin)))} and ${px(Math.max(...r.history.flatMap(x => [x.price, x.fair]).filter(fin)))}` : esc(r.date)}</div></div>
<div class="tt-kv" style="margin-top:8px"><b>R²</b><span class="mono">${fin(r.r2) ? r.r2.toFixed(2) : '–'} (60 refits ${st ? `${st.r2Min}–${st.r2Max}` : '–'}) · ${esc(st?.label ?? '')}</span>${(r.betas ?? []).map((b, i) => `<b>${esc(b.factor)}</b><span class="mono">β ${sg(b.beta, 4)} ± ${fin(b.se) ? (1.96 * b.se).toFixed(4) : '–'} · now ${sg(b.now, 2)}${st?.factors?.[i] ? ` · same sign ${Math.round(st.factors[i].sameSign * 100)}%` : ''}</span>`).join('')}${r.shortLeg ? `<b>Note</b><span>${esc(r.shortLeg)}</span>` : ''}</div>
<p class="tt-note">The model takes the 2-year and 10-year gaps in percentage points, off its own yield series at its own close${/EUR/.test(r.pair) ? ' (German Bunds for the euro, where the Rates card\'s 2-year is the ECB\'s AAA curve)' : ''}, so its 2-year gap differs a little from the Rates card, which is the site\'s figure for each gap.${d.sameDay ? ' Both yields in each gap are of the same day.' : ''}</p></details>`;
}

/** The chart line for the Pair tab: today's fair value, or null. */
export function fairLevel(d, inst) {
  const r = rowOf(d, inst); return r?.ok && fin(r.fair) ? { price: +r.fair, kind: 'vwap_anchor', label: `ST fair (${String(d.verdict ?? '').toLowerCase()})` } : null;
}
