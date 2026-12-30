// js/terminal/ccyLineView.js: "Each currency in one line" on Currencies (2026-12-29, js/core/ccyLine.js). Every figure is the one its own panel prints, with its date; a tap opens the
// currency's card. The strength read, the rates read, the policy row and the desk's word are what the page already holds; positioning and the surprise index are read once, when the
// panel is on screen, and kept an hour.
import { ccyLines } from '../core/ccyLine.js';
import { last as lastStrength, fmt } from './ccyStrengthRead.js';
import { waitReason } from './boeCurveNote.js';
import { bpWhole } from './bpRound.js';
import { ordinal } from './ordinal.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const dm = d => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
const dmL = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const sg1 = v => `${Number(Math.abs(v).toFixed(1)) === 0 ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
export const deskWord = b => (!fin(b) ? 'No ruling' : b >= 2 ? 'Strong bullish' : b > 0 ? 'Bullish' : b <= -2 ? 'Strong bearish' : b < 0 ? 'Bearish' : 'Neutral');   // the cards' words (biasChip in desk-terminal.html)
const BEAT = { above: 'above', below: 'below', inline: 'in line with' };
const cap = s => { const t = String(s ?? '').replace(/\b(gdp|cpi|ppi|pmi|pce|ism|snb|ecb|boj|rba|rbnz|boc|boe|us|uk)\b/gi, x => x.toUpperCase()); return (t[0] ?? '').toUpperCase() + t.slice(1); };
const mn = s => E(String(s).replace(/^-/, '−'));
const cell = (k, label, main, small = '', title = '') => `<span class="cl-c cl-${k}"${title ? ` title="${E(title)}"` : ''}><i class="cl-k">${label}</i><span class="cl-v">${main}</span>${small ? `<small>${small}</small>` : ''}</span>`;

export function lineHtml(r, { mx = 1, now, loading = {} } = {}) {
  const wait = '<span class="muted">loading</span>', none = '<span class="muted">–</span>';
  const s = r.strength, w = s ? (Math.abs(s.score) / mx) * 50 : 0;
  const st = !s ? none : `<span class="dp-track"><b class="${Math.abs(s.score) < 0.005 ? '' : s.score > 0 ? 'up' : 'dn'}" style="left:${(s.score >= 0 ? 50 : 50 - w).toFixed(1)}%;width:${w.toFixed(1)}%"></b></span><b class="mono">${E(fmt(s.score, 2, false))}</b>`;
  const pol = r.policy ? `<b class="mono">${E(r.policy.text)}</b>` : none;
  const nxW = r.next?.asOf ? waitReason(r.ccy, String(r.next.asOf).slice(0, 10), now) : null, old = nxW && r.ccy === 'GBP';
  const nx = !r.next ? (loading.rr ? 'pricing loading' : 'no pricing') : r.next.bp == null ? `${r.next.date ? `${dm(r.next.date)}: ` : ''}no pricing held` : `${dm(r.next.date)}: <b class="mono">${bpWhole(r.next.bp)}</b> priced${old ? `, curve of ${dm(r.next.asOf)}` : ''}`;
  const g = r.gap, gw = g?.date ? waitReason(r.ccy, g.date, now) : null;
  const gap = !g ? (loading.rr ? wait : none) : g.usd ? '<span class="muted">the base</span>' : g.bp == null ? '<span class="muted">none held</span>' : `<b class="mono">${sg1(g.bp)} bp</b>${fin(g.d20) ? ` <span class="mono cl-d">${sg1(g.d20)} in 20</span>` : ''}`;
  const gs = g?.usd ? 'gaps are measured to it' : g?.bp == null ? '' : `${dm(g.date)}${g.est ? ', estimate' : ''}${gw ? `, ${E(gw.word)}` : ''}`;
  const L = r.last, la = !L ? (loading.sz ? wait : none) : `${E(cap(L.event))}`;
  const ls = L ? `${dmL(L.ms)}: <b class="mono">${mn(L.actual)}</b>, ${BEAT[L.beat] ?? 'against'} ${mn(L.estimate)}${fin(L.z) ? ` <span class="mono">(z ${L.z === 0 ? '0.0' : sg1(L.z)})</span>` : ''}` : '';
  const c = r.cot, ct = !c ? (loading.cot ? wait : none) : `<span class="cl-pct"><i style="left:${Math.max(0, Math.min(100, c.pct))}%"></i></span><b class="mono">${c.pct <= 0 ? 'lowest' : c.pct >= 100 ? 'highest' : ordinal(c.pct)}</b>`;
  const b = r.desk;
  return `<button type="button" class="cl-r" data-cl="${r.ccy}" title="Opens ${r.ccy}'s card"><span class="cl-n">${r.ccy}</span>
${cell('st', 'Today', st)}${cell('pol', 'Bank', pol, nx, r.policy?.asOf ? `Policy rate as of ${dm(r.policy.asOf)}. ${r.next?.bp == null ? r.next?.why ?? '' : `Next meeting priced ${sg1(r.next.bp)} bp, read ${dm(r.next.asOf)}.${old ? ` ${nxW.why}` : ''}`}` : '')}${cell('gap', '2-year gap to US', gap, gs, gw?.why ?? (g?.bp == null ? g?.why ?? '' : g?.from ? `Change since ${dm(g.from)}.${g.est ? ' The newest yield is an estimate from another curve, so the latest step can be revised.' : ''}` : ''))}${cell('last', 'Last surprise', la, ls, 'The newest release that had a forecast. z compares the miss with that release\'s earlier misses; plus is a stronger economy.')}${cell('cot', 'Funds', ct, c ? `${c.net > 0 ? 'net long' : 'net short'}, ${dm(c.date)}` : '', 'Leveraged funds: where the net position stands in its last 156 weekly reports, 0 the most short, 100 the most long')}${cell('desk', 'Desk', `<span class="chip ${b > 0 ? 'up' : b < 0 ? 'dn' : ''}">${deskWord(b)}</span>`)}</button>`;
}

export function linesHtml(o = {}) {
  const x = ccyLines(o), mx = Math.max(0.5, ...x.rows.map(r => Math.abs(r.strength?.score ?? 0)));
  const loading = { rr: o.rr === undefined, sz: o.sz === undefined, cot: o.cot === undefined }, bad = [['rr', 'the rates read'], ['sz', 'the surprise index'], ['cot', 'positioning']].filter(([k]) => o[k] === null).map(([, n]) => n);
  return `<div class="dp-h"><h3>Each currency in one line</h3><span class="lbl">${x.words ? `strongest first, ${E(x.words)}` : 'no strength read yet'} · tap a line for its card</span></div>
<div class="cl-h lbl" aria-hidden="true"><span></span><span>Strength today</span><span>Policy rate, next meeting</span><span>2-year gap to the US</span><span>Last surprise</span><span>Funds, percentile</span><span>Desk's word</span></div>
${x.rows.map(r => lineHtml(r, { mx, now: o.now, loading })).join('')}
<p class="cl-foot muted">${x.why ? `Strength: ${E(x.why)}. ` : ''}${bad.length ? `Did not answer, asked again in a minute: ${bad.join(', ')}. ` : ''}Gap: the currency's 2-year yield minus the US one, and its change over 20 sessions. Desk's word: the morning run's commentary${o.deskAt ? `, written ${E(o.deskAt)}` : ''}, untested. NOK and SEK are not scored on this site. Side by side these are facts to read, not a combined signal.</p>`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.ccyLine) {
  const S = {}, KEEP = 60 * 60_000, on = () => globalThis.deskSurfaceOn?.('panel.ccy.lines') !== false, vis = e => e && e.offsetParent !== null, box = () => document.querySelector('[data-ccylines]');
  const need = async (k, url) => { const x = S[k]; if (x?.busy || (x && Date.now() - x.at < (x.v ? KEEP : 60_000))) return; S[k] = { ...(x ?? {}), busy: true, at: Date.now() }; let v = null; try { const r = await fetch(url, { credentials: 'same-origin' }); v = r.ok ? await r.json() : null; } catch { v = null; } S[k] = { at: Date.now(), v: v?.data ? v : x?.v ?? null }; paint(); };
  const val = k => (S[k]?.busy && !S[k].v ? undefined : S[k]?.v);
  function paint() {
    const b = box(); if (!b || !on() || !vis(b)) return;
    const rr = globalThis.ratesRead?.data?.(), pr = Object.fromEntries((globalThis.deskPolicyRow?.() ?? []).map(([c, t, d]) => [c, t && t !== '–' ? { text: t, asOf: d } : null]));
    const t = linesHtml({ strength: lastStrength(), policy: pr, rr: rr == null ? undefined : rr.data ? rr : null, sz: val('sz'), cot: val('cot'), desk: globalThis.deskCcyWords?.() ?? {}, deskAt: globalThis.deskRunAt?.() || null, now: Date.now() });
    if (b.innerHTML !== t) b.innerHTML = t; b.classList.add('ready');
  }
  function draw() { const b = box(); if (document.hidden || !b || !on() || !vis(b)) return; need('cot', '/api/core/cot'); need('sz', '/api/core/surprise-z'); globalThis.ratesRead?.get?.().then(paint).catch(() => {}); paint(); }
  globalThis.ccyLine = { draw };
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-cl]'); if (b) document.querySelector(`[data-ccy-grid] > [data-ccy="${b.dataset.cl}"]`)?.click(); });
  addEventListener('marketlive', draw); addEventListener('ccystrength', paint);
  addEventListener('deskasof', () => { delete S.cot; delete S.sz; draw(); });
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (vis(document.querySelector('[data-ccylines]:not(.ready)'))) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
