// js/terminal/sizeReads.js: three core reads put where the owner looks (owner 2026-12-23: "wire in the others now"). Each is one line, quoted from its core
// dataset with its date and its evidence grade; nothing is computed here.
//   Overview, under the regime          "Bigger-day signals: 0 of 3 on (closes of 22 Dec)", opening to the rows (/api/core/range-pressure)
//   the NQ card and Pair page            "Rates explain 6% of Nasdaq's moves over 120 days (to 21 Dec): ..." (/api/core/nq-rates; the Nasdaq only: the study covers no other index)
//   any market card, for one hour        "Touched the projected high (75th) at 05:49: 12% chance the hour after it is a big one (usual 23%)" (/api/core/line-touch)
// SIZE AND CONTEXT ONLY, NEVER DIRECTION. The page leaves empty slots ([data-sr-ov], [data-sr-asset="NQ"]); this module fills them and refills them on its
// own clock, touching nothing else. A read that is missing or stale says nothing on a card and says so on the Overview. Tested in js/terminal/sizeReads.test.mjs.

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** The Overview line. env = the /api/core/range-pressure envelope; undefined = still loading, null = the read failed. */
export function pressureHtml(env, open = false) {
  if (env === undefined) return '';
  const d = env?.data;
  if (!env?.ok || !d?.line) return '<div class="card sr-ov"><p class="muted" style="margin:0;font-size:12.5px">Bigger-day signals: not available right now.</p></div>';
  const WHO = { fx: 'currencies', idx: 'share indices' }, held = r => (r.counted === false ? '<span class="muted">not counted</span>' : `<b>${E(r.strength ?? (r.gradeOk ? 'fair' : 'not counted'))}</b>`);
  const row = r => `<tr${r.counted === false ? ' style="opacity:.75"' : ''}><td><b>${E(r.label)}</b><div class="muted" style="font-size:12px">${E(r.value ?? 'not readable now')}${r.closes ? ` · ${E(r.closes)}` : ''}${r.mixedCloses ? ` (${E(r.mixedCloses)})` : ''}${r.onWhen && r.on !== true ? ` · on when ${E(r.onWhen)}` : ''}</div>${r.on === true ? `<div style="font-size:12px">${E(r.effect)}</div>` : ''}</td><td class="muted" style="font-size:12px">${E((r.markets ?? []).map(m => WHO[m]).join(', '))}</td><td><span class="chip ${r.on === true ? 'gold' : ''}">${r.on === true ? 'on' : r.on === false ? 'off' : 'no data'}</span></td><td style="font-size:12px" title="${E(r.grade)}. Evidence Book: ${E((r.evidenceIds ?? []).join(', '))}">${held(r)}</td></tr>`;
  const nd = d.session ? new Date(`${d.session}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
  return `<details class="card sr-ov"${open ? ' open' : ''}><summary style="cursor:pointer;text-transform:none;letter-spacing:0;font-size:13px;line-height:1.5"><b>${E(d.line)}</b>${nd ? ` <span class="muted">for ${E(nd)}.</span>` : ''} <span class="muted">${E(d.words)}</span>${env.stale ? ` <span class="chip gold" title="${E(env.staleWhy)}">old closes</span>` : ''}</summary>
<div class="scroll"><table><thead><tr><th>Condition</th><th>Measured on</th><th>Now</th><th title="how well the finding held when we re-ran its test">Held up when re-checked</th></tr></thead><tbody>${(d.rows ?? []).map(row).join('')}</tbody></table></div>
<p class="muted" style="margin:6px 0 0;font-size:11.5px">How big the day may be, never which way. Do not add them up: several rest on the same fall in shares, and the forecast range already carries part of it. This is the one list on the site: Today, Macro and Record print this count.</p></details>`;
}
/** The lines under one market's live block: the touch (while its hour runs) and, on NQ, the rates line. '' when neither has anything to say. */
export function assetHtml(n, { touch = null, rates = null } = {}) {
  const out = [], t = touch?.ok && !touch.stale ? touch.data?.markets?.[n] : null;
  // the touch in short words from its own fields (review 2026-12-29: "21% chance the hour after it is a big one (usual 18%)" was hard to parse)
  const said = t && t.lineWords && Number.isFinite(t.chancePct) ? `Chart tab: touched ${t.lineWords} at ${t.at}. Chance of a big hour next: ${t.chancePct}%${t.usualPct != null ? `, usually ${t.usualPct}%` : ''}${t.runsHigh ? ' (these odds run 4 to 7 points high)' : ''}` : t?.line;
  if (t) out.push(`<div class="lv-row lv-sub" data-sr-touch title="${E(`${touch.data.words?.big ?? ''}; ${touch.data.words?.usual ?? ''}. The line is the vol engine's own (the Chart tab's board), not a line on this card. How big, never which way. Evidence: ${t.evidence}.`)}"><span class="lv-touch">${E(said)}</span> <span class="muted">how big, not which way</span></div>`);
  if (n === 'NQ' && rates?.ok && rates.data?.line) out.push(`<div class="lv-row lv-sub muted" data-sr-rates title="${E(`${rates.data.evidence}. Daily moves of the Nasdaq-100 against the US 2-year yield and the 2s10s slope.`)}">${E(rates.data.line)} · context only${rates.stale ? ` · old: ${E(rates.staleWhy)}` : ''}</div>`);
  return out.join('');
}

const FEEDS = { pressure: ['/api/core/range-pressure', 30 * 60e3], rates: ['/api/core/nq-rates', 60 * 60e3], touch: ['/api/core/line-touch', 60e3] };
/** Fill the slots on the page and keep them filled. fetchJson(url) -> payload or null. Returns { patch, poll, state }. */
export function mount({ doc = document, win = window, fetchJson }) {
  const S = {}, at = {}, busy = {};
  const set = (el, h) => { if (el.dataset.srDone !== '1') el.dataset.srDone = '1'; if (el.innerHTML !== h) el.innerHTML = h; };
  const patch = () => {
    doc.querySelectorAll('[data-sr-ov]').forEach(el => set(el, pressureHtml(S.pressure, !!el.querySelector?.('details')?.open)));
    doc.querySelectorAll('[data-sr-asset]').forEach(el => set(el, assetHtml(el.dataset.srAsset, S)));
  };
  // a feed is asked for only when a slot that shows it is on the page, and at most once per its own interval
  const wants = { pressure: '[data-sr-ov]', rates: '[data-sr-asset="NQ"]', touch: '[data-sr-asset]' };
  const poll = async (now = Date.now()) => {
    await Promise.all(Object.entries(FEEDS).map(async ([k, [url, every]]) => {
      if (busy[k] || (at[k] && now - at[k] < every) || !doc.querySelector(wants[k])) return;
      busy[k] = true; at[k] = now;
      try { S[k] = (await fetchJson(url)) ?? S[k] ?? null; } catch { S[k] ??= null; } finally { busy[k] = false; }
    }));
    patch();
  };
  let queued = false;
  if (win.MutationObserver) new win.MutationObserver(() => {
    if (queued) return;
    queued = true; win.setTimeout(() => { queued = false; if (!doc.querySelector('[data-sr-ov]:not([data-sr-done]),[data-sr-asset]:not([data-sr-done])')) return; patch(); poll(); }, 120);
  }).observe(doc.body, { childList: true, subtree: true });
  win.setInterval(() => { if (!doc.hidden) poll(); }, 60e3);
  poll();
  return { patch, poll, state: S };
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && document.body) {
  window.sizeReads = mount({ fetchJson: u => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null) });
}
