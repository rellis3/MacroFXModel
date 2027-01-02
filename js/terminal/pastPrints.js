// js/terminal/pastPrints.js: HOW THE LAST FEW PRINTS OF A RELEASE LANDED, beside that release in "What is due" on Today (panel review, 2 Jan 2027, item 4 of the six: the week ahead and its
// past results were a fold on Chain). Figures: /api/release-history (js/releaseHistory.js), asked for once a day a release. A release the store does not hold draws nothing.
// The run of beats and misses is context for the next number; it does not say which way the next one lands. Tested in pastPrints.test.mjs.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The calendar's name -> the store's, where the two feeds name one release differently. */
const STORE = [[/^(nonfarm|non-farm) payrolls$/i, 'Non-Farm Employment Change']];
export const storeName = ev => STORE.find(([rx]) => rx.test(String(ev ?? '').trim()))?.[1] ?? String(ev ?? '').trim();
export const keyOf = (country, event) => `${String(country ?? '').toUpperCase()}|${storeName(event).toLowerCase()}`;
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** h = /api/release-history's answer -> the last `n` prints, oldest first, or []. Prints on the far side of a hole in the store are left out: they are not "the last six". */
export function lastPrints(h, n = 6) {
  const rows = h?.ok && h.found ? h.rows ?? [] : [], out = []; for (const r of rows) { if (out.length >= n || r.actual == null) break; const gap = (h.gaps ?? []).some(g => g.to <= out.at(-1)?.date && g.from >= r.date); if (out.length && gap) break; out.push(r); }
  return out.reverse();
}
const AR = { above: ['\u25b2', 'up'], below: ['\u25bc', 'dn'] }, mark = r => AR[r.beat] ?? ['=', ''];
/** The cells beside the week's biggest release: date, the number, what was forecast. */
export function stripHtml(h, label = 'The last six') {
  const xs = lastPrints(h); if (xs.length < 3) return ''; const up = xs.filter(x => x.beat === 'above').length, dn = xs.filter(x => x.beat === 'below').length;
  return `<div class="ppr"><span class="lbl">${esc(label)}: ${up} above forecast, ${dn} below</span><div class="ppr-g">${xs.map(r => { const [a, c] = mark(r); return `<span class="ppr-c ${c}"><small>${esc(dm(r.date))}</small><b>${a} ${esc(r.actual)}</b><small>${r.forecast != null ? `${esc(r.forecast)} forecast` : 'no forecast held'}</small></span>`; }).join('')}</div></div>`;
}
/** The short form on every other row: arrows only, oldest first. */
export function marksHtml(h) {
  const xs = lastPrints(h).filter(r => r.forecast != null); if (xs.length < 3) return '';
  return `<small class="ppr-m" title="${esc(xs.map(r => `${dm(r.date)}: ${r.actual} against ${r.forecast}`).join(' \u00b7 '))}">Last ${xs.length} against forecast: ${xs.map(r => { const [a, c] = mark(r); return `<b class="${c}">${a}</b>`; }).join(' ')}</small>`;
}
/** Asks for the releases named, once each every twelve hours, and calls done() when any new one is in. */
export function pastLoader(getJson, { now = () => Date.now(), keep = 12 * 36e5 } = {}) {
  const held = new Map();
  return { get: (c, e) => held.get(keyOf(c, e))?.v ?? null,
    async ask(list, done) { const need = [...new Map(list.map(x => [keyOf(x.country, x.event), x])).entries()].filter(([k]) => !(now() - (held.get(k)?.at ?? -Infinity) < keep)); if (!need.length) return false; for (const [k] of need) held.set(k, { at: now(), v: held.get(k)?.v ?? null });
      let any = false; await Promise.all(need.map(async ([k, x]) => { try { const v = await getJson(`/api/release-history?country=${encodeURIComponent(x.country)}&event=${encodeURIComponent(storeName(x.event))}&n=6`); if (v?.ok) { held.set(k, { at: now(), v }); any ||= !!v.found; } else held.delete(k); } catch { held.delete(k); } })); if (any) done?.(); return any; } };
}
export const CSS = `.ppr{margin:0 0 14px}.ppr-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin-top:6px}.ppr-c{border-radius:6px;padding:6px 9px;background:var(--line)}.ppr-c b{display:block;font:600 15px var(--mono);color:var(--tx)}.ppr-c small{display:block;font-size:11.5px;color:var(--tx2)}.ppr-c.up{background:rgba(var(--uprgb),.2)}.ppr-c.dn{background:rgba(var(--dnrgb),.22)}.ppr-m b.up{color:var(--up)}.ppr-m b.dn{color:var(--dn)}
@media (max-width:700px){.ppr-g{grid-template-columns:repeat(3,minmax(0,1fr))}}`;
