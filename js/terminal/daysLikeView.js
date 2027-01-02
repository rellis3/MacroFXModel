// js/terminal/daysLikeView.js: DAYS LIKE TODAY on the Pair page (owner, 2026-12-30). Draws /api/core/days-like (js/core/daysLike.js) into [data-days-like]: today's conditions, what each has meant for
// the size of the day, all of them together, and links to the related history the site already holds. Nothing is worked out here. How far, never which way. Tested in daysLikeView.test.mjs.
import { sessionOnOrAfter, nextDayText } from '../core/nextSession.js';
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v), day = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const p0 = v => `${Math.abs(v).toFixed(0)}%`;
/** What the comparison says, in words that never go past it. */
export function saysOf(x) {
  if (!x || x.word === 'none') return 'no past day matches';
  if (x.word === 'few') return `only ${x.n} days: too few to say`;
  if (x.word === 'nocomp') return 'no other days to compare with';
  if (x.word === 'same') return 'no clear difference from any other day';
  return `days about ${p0(x.pct)} ${x.word} than usual`;
}
const COND = {
  vix: (v, t) => `${{ calm: 'Calm market', ordinary: 'Ordinary market', nervous: 'Nervous market' }[v] ?? ''}${fin(t.vixValue) ? ` (VIX ${t.vixValue.toFixed(1)})` : ''}`,
  rel: (v, t) => (v ? `Big release today${t.events?.[0] ? ` (${t.events[0].event})` : ''}` : 'No big release today'),
  // the size is against its own last 60 days, which is not the forecast's measure: the figure is printed so this and the Morning sheet are not read as one rule
  prev: (v, t) => `${{ small: 'The session before was small', ordinary: 'The session before was an ordinary size', big: 'The session before was big' }[v] ?? ''}${fin(t.prevR) ? ` (${t.prevR.toFixed(1)} times its usual range of the last 60 days; 1.35 counts as big)` : ''}`,
};
const SCALE = 40, X = v => 50 + Math.max(-1, Math.min(1, v / SCALE)) * 48;
/** The interval as a bar around "same as any day" (the middle line). */
const bar = x => (fin(x.lo) && fin(x.hi) && x.word !== 'few' ? `<span class="dl-bar" title="${E(`Between ${x.lo > 0 ? '+' : ''}${x.lo.toFixed(0)}% and ${x.hi > 0 ? '+' : ''}${x.hi.toFixed(0)}% against all days (90% range from resampling whole months). The middle line is the same as any day.`)}"><em></em><i class="${x.word}" style="left:${X(x.lo).toFixed(1)}%;width:${Math.max(1.5, X(x.hi) - X(x.lo)).toFixed(1)}%"></i></span>` : '<span class="dl-bar none"></span>');
const row = (name, x, cls = '') => `<div class="dl-r ${cls}"><span class="dl-c">${E(name)}</span><span class="dl-n mono">${x.n ?? 0} days</span>${bar(x)}<span class="dl-s ${x.word}">${E(saysOf(x))}</span></div>`;
/** The day the answer is for, in words: "today", or "Monday 4 Jan, the next session" while the markets are shut. */
export const aheadOf = (d, now) => { const t = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); return d?.day && d.day > t ? nextDayText(d.day) : ''; };
export function daysLikeHtml(env, now = Date.now()) {
  const a = aheadOf(env?.data, now), t0 = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  // an answer for a day with no session says nothing: it waits for the next one
  if (env?.data?.ok && env.data.day && sessionOnOrAfter(env.data.day) !== env.data.day && !/BTC|ETH/.test(env.data.market ?? '')) return `<div class="dl card"><span class="lbl">Days like the next session</span><p class="muted">There is no session ${env.data.day === t0 ? 'today' : 'on that day'}. This waits for ${E(nextDayText(sessionOnOrAfter(env.data.day)))}.</p></div>`;
  const h = likeHtml(env); return a ? h.replace('>Days like today<', `>Days like ${E(a)}, the next session<`).replace('Days that began like today', `Days that began like ${E(a)}`).replace(/began like today/g, 'began like it').replace(/today(?:'|&#39;)s conditions/g, 'its conditions').replace('Big release today', 'Big release that day').replace('No big release today', 'No big release that day').replace('Tested, and on today', 'Tested, and on that day').replace('the size of today', 'its size').replace('compare today with', 'compare it with') : h;
}
function likeHtml(env) {
  const d = env?.data; if (!d?.ok) return d?.why ? `<div class="dl card"><span class="lbl">Days like today</span><p class="muted">${E(d.why.replace(/^./, c => c.toUpperCase()))}.</p></div>` : '';
  const t = d.today, x = d.together, W = { vix: 'the market\'s mood', rel: 'the release', prev: 'yesterday\'s size' }, all = x.keys.length > 1;
  const plain = !x.n || x.word === 'few' || x.word === 'nocomp' ? 'Too few past days began like today to say anything about its size.' : x.word === 'same' ? 'Days that began like today were <b>no clearly bigger or smaller</b> than any other day.' : `Days that began like today usually ran <b>${x.word} than normal</b>, by about ${p0(x.pct)}.`;
  const split = x.word === 'smaller' && !!d.tested?.some(e => /beyond the forecast/.test(e.text));
  const lead = !x.n ? `No past day matches today's conditions.` : x.word === 'few' ? `Only <b>${x.n}</b> past days match today's conditions, too few to say anything.` : x.word === 'nocomp' ? 'There are no other days to compare today with.'
    : `<b>${x.n}</b> past days began like today${x.word === 'same' ? '. <b>They were no clearly bigger or smaller than any other day.</b>' : `, and <b>they ran about ${p0(x.pct)} ${x.word} than usual.</b>`}`;
  return `<div class="dl card"><div class="dl-h"><span class="lbl">Days like today</span><span class="chip">how far, never which way</span></div>
<p class="dl-lead">${split ? 'Past days like this give no useful guide to the size of today: some of what they share points to a smaller day and some to a bigger one.' : plain}${!split && d.tested?.length ? ` ${E(d.tested.map(e => e.text).join('; ').replace(/^./, c => c.toUpperCase()))}.` : ''}</p>
<details class="tdy-n" data-keep="dayslike"><summary>The days behind this</summary><p class="muted dl-f">${E(d.name)} · ${d.total.toLocaleString('en-GB')} days since ${E(day(d.from))}</p>
<p class="dl-lead">${lead}${fin(x.up) && x.n >= 40 ? ` <span class="muted">${x.up} of the ${x.n} closed higher.</span>` : ''}</p>
${d.each.filter(e => e.value != null).map(e => row(COND[e.key](e.value, t), e)).join('')}${all ? row('All of these together', x, 'all') : ''}
${d.tested?.length ? `<p class="dl-t"><span class="lbl">Tested, and on today</span> ${E(d.tested.map(e => e.text).join('; ').replace(/^./, c => c.toUpperCase()))}. <span class="muted">Tested separately, and it held up.</span></p>` : ''}${x.dropped.length ? `<p class="muted dl-f">Left out of the match so there are enough days: ${E(x.dropped.map(k => W[k]).join(' and '))}.</p>` : ''}
<p class="muted dl-f">A day's size is measured against its own previous 60 days, so quiet and wild years count alike. This does not change the forecast lines, which are the page's one size of day. Not a tested signal.</p>
<p class="dl-l"><span class="lbl">More history</span><a href="#deep" data-pp-go="deep">What this market did after past releases ›</a><a href="#macro/markets/analogues" data-dl-hash="#macro/markets/analogues">Past months that looked like this one ›</a><a href="#macro/policy" data-dl-hash="#macro/policy">How the central banks' wording has changed ›</a></p></details></div>`;
}
export const CSS = `
.dl { margin-top: 12px; } .dl-h { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-size: 12.5px; } .dl-lead { margin: 10px 0 8px; font-size: 15px; line-height: 1.5; color: var(--tx2); } .dl-lead b { color: var(--tx); }
.dl-r { display: grid; grid-template-columns: minmax(150px, 1.3fr) 72px minmax(90px, 1fr) minmax(170px, 1.4fr); gap: 4px 14px; align-items: center; padding: 8px 0; border-top: 1px solid var(--line); font-size: 13.5px; }
.dl-r.all .dl-c { font-weight: 600; } .dl-n { font-size: 12px; color: var(--tx3); } .dl-s { color: var(--tx2); } .dl-s.bigger, .dl-s.smaller { color: var(--gold); }
.dl-bar { position: relative; height: 8px; border-radius: 4px; background: var(--bg3); } .dl-bar.none { visibility: hidden; } .dl-bar em { position: absolute; left: 50%; top: -3px; bottom: -3px; width: 1px; background: var(--tx3); } .dl-bar i { position: absolute; top: 0; bottom: 0; border-radius: 4px; background: var(--pur2); opacity: .55; } .dl-bar i.bigger, .dl-bar i.smaller { background: var(--gold); opacity: .9; }
.dl-t { margin: 8px 0 0; padding: 8px 0 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx); } .dl-f { margin: 8px 0 0; font-size: 12px; line-height: 1.5; } .dl-l { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 10px 0 0; font-size: 13px; }
@media (max-width: 700px) { .dl-r { grid-template-columns: minmax(0, 1fr) auto; } .dl-r .dl-s { grid-column: 1; } .dl-bar { width: 90px; } }
`;
if (typeof document !== 'undefined' && !globalThis.daysLikeUi) {
  if (!document.getElementById('dl-css')) { const st = document.createElement('style'); st.id = 'dl-css'; st.textContent = CSS; document.head.appendChild(st); }
  const held = new Map(), busy = new Set(), KEEP = 30 * 60_000, vis = e => !!e && e.offsetParent !== null;
  async function draw() {
    const b = document.querySelector('[data-days-like]'); if (document.hidden || !vis(b)) return; const n = b.dataset.daysLike, h = held.get(n);
    if (h && b.dataset.dlAt !== String(h.at)) { b.innerHTML = daysLikeHtml(h.env); b.dataset.dlAt = String(h.at); }
    if (busy.has(n) || (h && Date.now() - h.at < KEEP)) return; busy.add(n);
    try { const r = await fetch(`/api/core/days-like?market=${encodeURIComponent(n)}`, { cache: 'no-store' }), j = r.ok ? await r.json() : null; if (j?.data) held.set(n, { at: Date.now(), env: j }); else if (!h) { held.set(n, { at: Date.now() - KEEP + 60_000, env: { data: { ok: false, why: 'this did not load; it tries again in a minute' } } }); } } catch (e) { console.warn('days like today', e); } finally { busy.delete(n); }
    const c = document.querySelector('[data-days-like]'), k = held.get(n); if (k && c?.dataset.daysLike === n) { c.innerHTML = daysLikeHtml(k.env); c.dataset.dlAt = String(k.at); }
  }
  // the Macro page grows as its cards arrive, so the panel is opened and brought back into view for a few seconds, or until the reader moves the page
  function toPanel(id) {
    const t0 = Date.now(), ev = ['wheel', 'touchstart', 'keydown', 'pointerdown'], stop = () => { clearInterval(k); ev.forEach(x => removeEventListener(x, stop)); };
    const k = setInterval(() => { const p = document.querySelector(`[data-surface="${id}"]`);   /* a surface wrapper has no box of its own: the card inside it is what scrolls */ if (p) { const d = p.querySelector('details'); if (d && !d.open) d.open = true; for (let u = p.parentElement; u; u = u.parentElement) if (u.tagName === 'DETAILS' && !u.open) u.open = true; (d ?? p.firstElementChild)?.scrollIntoView({ block: 'center' }); } if (Date.now() - t0 > 6000) stop(); }, 300);
    setTimeout(() => ev.forEach(x => addEventListener(x, stop, { passive: true })), 100);
  }
  document.addEventListener('click', e => { const a = e.target.closest?.('[data-dl-hash]'); if (!a) return; e.preventDefault(); document.querySelector('#tabs [data-t="macro"]')?.click(); setTimeout(() => { location.hash = a.dataset.dlHash.split('/').slice(0, 2).join('/'); }, 60); if (/analogues$/.test(a.dataset.dlHash)) toPanel('panel.macro.analogues'); });
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (document.querySelector('[data-days-like]:not([data-dl-at])')) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('marketlive', draw); document.addEventListener('toggle', () => draw(), true); globalThis.daysLikeUi = { draw }; draw();
}
