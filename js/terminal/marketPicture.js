// js/terminal/marketPicture.js: THE TOP OF MACRO, MARKETS AND FX (panel review, 2 Jan 2027). Two questions, one picture each: what kind of market is it, and is the next day likely to be
// bigger than normal? It adds no measure: every figure is one the site already serves, with the date inside it.
//   fear            core state-risk, the VIX against its last year          bonds     the regime board's MOVE against a year, and the chain's US 2- and 10-year over 20 sessions
//   company credit  /api/credit-board, high-yield spread against a year    dollar cash   /api/funding-read: overnight borrowing over the Fed's own rate, and the standing repo
//   a bigger day    core range-pressure, the one list and the one count
// The bar is where a figure sits in its own past, 0 to 100. Calm is under 60, raised 60 to 79, stretched 80 and over: a description, no score is added up and nothing says which way.
// Pure at the top (tested in marketPicture.test.mjs); the small DOM half at the foot draws [data-mkt-state].
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const wdm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const nth = n => { const r = Math.round(n), t = r % 100; return `${r}${t > 10 && t < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[r % 10] ?? 'th')}`; };
const sg = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
export const RAISED = 60, STRETCHED = 80;
export const bandOf = p => (!fin(p) ? null : p >= STRETCHED ? 'stretched' : p >= RAISED ? 'raised' : 'calm');

/** The newest level and 20-session change of one end of the chain (/api/state?part=chain links: a0 and b0 are each market's own newest day). */
function chainEnd(env, key) { for (const l of env?.data?.links ?? []) for (const e of [l.a0, l.b0, l.a, l.b]) if (e?.key === key && fin(e.last)) return e; return null; }
/** in: { envs: the state engines' answers, rb: /api/regime-board, cb: /api/credit-board, fr: /api/funding-read } -> the rows that can be read, each { id, name, big, sub, pct, past, asOf, band, why } */
export function stateRows({ envs = {}, rb = null, cb = null, fr = null } = {}) {
  const out = [], add = r => out.push({ ...r, band: bandOf(r.pct) });
  const c = id => (envs['state-risk']?.data?.components ?? []).find(x => x.id === id && x.held !== false), vix = c('vixLevel'), v = /VIX ([\d.]+)/.exec(vix?.reading ?? '')?.[1], term = c('vixTerm')?.value;
  if (vix && v) add({ id: 'fear', name: 'Fear in US shares', big: `VIX ${v}`, sub: fin(term) ? (term < 1 ? 'near-term fear below three-month fear: the normal order' : 'near-term fear above three-month fear: a stress sign') : '', pct: +vix.value, past: 'the past year', asOf: vix.asOf, why: 'When fear jumps, the yen and franc usually firm and shares usually fall.' });
  const mv = rb?.risk?.move, y2 = chainEnd(envs.chain, 'us2y'), y10 = chainEnd(envs.chain, 'us10y');
  if (fin(mv?.level) && fin(mv?.pct1y)) add({ id: 'bonds', name: 'Swings in US bonds', big: `MOVE ${mv.level.toFixed(0)}`, sub: [y2 && `2-year yield ${y2.last.toFixed(2)}%, ${sg(y2.delta / 100)}`, y10 && `10-year ${y10.last.toFixed(2)}%, ${sg(y10.delta / 100)}`].filter(Boolean).join('; ') + (y2 || y10 ? ` points over 20 sessions${dm((y2 ?? y10).asOf) !== dm(mv.asOf) ? ` (to ${dm((y2 ?? y10).asOf)})` : ''}` : ''), pct: mv.pct1y, past: 'the past year', asOf: mv.asOf, why: 'Higher US yields usually lift the dollar and weigh on gold.' });
  const hy = (cb?.rows ?? []).find(r => r.id === 'BAMLH0A0HYM2');
  if (fin(hy?.oas) && fin(hy?.pctile1y)) add({ id: 'credit', name: 'What risky US firms pay', big: `${(hy.oas / 100).toFixed(2)} points extra`, sub: fin(hy.chg20d) ? `${hy.chg20d === 0 ? 'unchanged' : `${sg(hy.chg20d / 100)} points`} over 20 sessions` : '', pct: hy.pctile1y, past: 'the past year', asOf: hy.asOf, why: 'A wider gap usually goes with weaker shares, Aussie, kiwi and Canadian dollar.' });
  const sf = (fr?.items ?? []).find(i => i.id === 'sofrIorb')?.stat, tap = (fr?.plumbing?.steps ?? []).find(s => s.id === 'tap'), srf = /^Standing Repo Facility: (\$[\d.,]+(?:bn|m|tn)?) on ([^.]+)\./.exec(tap?.text ?? '');
  if (fin(sf?.value) && fin(sf?.pctile)) add({ id: 'cash', name: 'Borrowing dollars overnight', big: `${sg(sf.value / 100)} points over the Fed's rate`, sub: srf && parseFloat(srf[1].replace(/[$,]/g, '')) >= 1 && !/m$/.test(srf[1]) ? `${srf[1]} drawn from the Fed's standing repo on ${srf[2]}` : '', pct: sf.pctile, past: `days since ${String(sf.since ?? '').slice(0, 4)}`, asOf: sf.date, why: 'Dear overnight dollars usually help the dollar. Year ends push this up for a few days.' });
  return out;
}
/** The answer: the core's risk word, then what is stretched and what is calm. */
export function stateSay(rows, { risk = null, alarms = null } = {}) {
  if (!rows.length) return ''; const LOW = { fear: 'fear in shares', bonds: 'swings in bonds', credit: 'company borrowing', cash: 'overnight dollars' }, of = b => rows.filter(r => r.band === b).map(r => LOW[r.id]), s = of('stretched'), k = of('calm');
  const word = s.length >= 3 ? 'Tense' : s.length && k.length ? 'Mixed' : s.length ? 'Tense in parts' : of('raised').length ? 'A little tense' : 'Calm';
  return `${word}${s.length ? `: ${list(s)} ${s.length > 1 || /overnight|swings/.test(s[0]) ? 'are' : 'is'} stretched` : ''}${k.length ? `${s.length ? ', ' : ': '}${list(k)} ${k.length > 1 || /overnight|swings/.test(k[0]) ? 'are' : 'is'} ${s.length ? 'not' : 'calm'}` : ''}. ${[risk ? `The site's risk word is ${risk}` : '', alarms?.available ? `${alarms.active || 'no'} of ${alarms.available} stress alarms on` : ''].filter(Boolean).join(', ')}${risk || alarms?.available ? '.' : ''}`.replace('no of', 'none of').trim();
}
/** One short line on why three US growth figures differ. nc = /api/nowcast, gdp = the grid's USD gdp cell, rg = the monthly momentum word when held. */
export function growthSay({ nc = null, gdp = null, now: t = Date.now() } = {}) {
  const now = nc?.gdpnow?.value, last = [gdp, ...(gdp?.also ?? [])].find(x => x && /gdp q\/q/i.test(x.event ?? '') && !x.stopped), l = parseFloat(last?.actual); if (!fin(now) || !fin(l)) return '';
  const q = Date.parse(nc.gdpnow.quarter ?? ''), end = fin(q) ? new Date(new Date(q).setUTCMonth(new Date(q).getUTCMonth() + 3)).getTime() : null;
  return `US growth has three figures: ${now.toFixed(1)}% a year is an estimate for the quarter ${end && t >= end ? 'just ended' : 'under way'} (Atlanta Fed); ${l.toFixed(1)}% is the last quarter measured (published ${dm(new Date(last.ms).toISOString())}); 2% is the usual pace, which we call trend.`;
}
const DOT = on => `<i class="mks-dot${on ? ' on' : ''}"></i>`;
/** Is the next day likely to be bigger than normal? env = /api/core/range-pressure. */
export function biggerHtml(env) {
  const d = env?.data; if (!env?.ok || !d?.forMarkets) return ''; const cell = (m, k) => { const calm = k === 'idx' && d.calmFront;
    return `<div class="mks-b"><span class="lbl">${esc(m.name)}</span><b class="${m.on.length ? 'g' : ''}">${m.on.length ? (calm ? 'Signs both ways' : 'A little bigger') : m.unread ? 'Not known yet' : 'No sign of it'}</b><span>${m.on.length ? `${esc(cap(list(m.on)))}.${m.pct ? ` Such days ran about ${m.pct}% wider than the forecast.` : ''}` : m.unread ? `${m.unread === 1 ? 'One condition' : `${m.unread} conditions`} could not be read just now.` : 'No tested condition is on.'}${calm ? ' Against it: very short-term fear is low.' : ''}</span></div>`; };
  return `<div class="mks-h"><b>Is the next day likely to be bigger than normal?</b><span class="mks-dots" role="img" aria-label="${d.on} of ${d.n} tested conditions on">${Array.from({ length: d.n }, (_, i) => DOT(i < d.on)).join('')}</span><span class="muted">${d.on} of ${d.n} tested conditions on, for ${esc(wdm(d.session))}${env.stale ? ' (old closes)' : ''}</span></div><div class="mks-bs">${cell(d.forMarkets.fx, 'fx')}${cell(d.forMarkets.idx, 'idx')}</div>`;
}
/** i = stateRows' input, plus { nc, gdp }. */
export function marketStateHtml(i = {}) {
  const rows = stateRows(i), big = biggerHtml(i.envs?.['range-pressure']), g = growthSay(i); if (!rows.length && !big) return '<div class="card mks"><p class="muted">Reading the state of the market…</p></div>';
  const risk = i.envs?.['state-risk']?.data?.state ?? null;
  const row = r => `<div class="mks-r ${r.band}"><div class="mks-n"><b>${esc(r.name)}</b><span class="mks-big">${esc(r.big)}</span><small>${esc(r.sub)}</small></div><div class="mks-s"><div class="mks-bar" role="img" aria-label="${esc(`${r.name}: higher than ${Math.round(r.pct)}% of ${r.past}`)}"><i style="left:${Math.max(1.5, Math.min(98.5, r.pct)).toFixed(1)}%"></i></div><small><b>${r.band}</b>: higher than ${Math.round(r.pct)}% of ${esc(r.past)}, ${esc(dm(r.asOf))}</small></div><p>${esc(r.why)}</p></div>`;
  return `<div class="card mks"><div class="mks-h"><b>What kind of market is it?</b></div><p class="psh-ex mks-a">${esc(stateSay(rows, { risk, alarms: i.rb?.risk }))}</p>
<div class="mks-k"><span>calm</span><span>raised</span><span>stretched</span></div>${rows.map(row).join('')}${big}${g ? `<p class="mks-g">${esc(g)}</p>` : ''}
<p class="muted mks-f">A description, not a forecast: how far markets may move, never which way.</p></div>`;
}
export const CSS = `.mks{margin:0 0 14px}.mks-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:13px}.mks-h>b{color:var(--gold)}.mks-a{margin:4px 0 12px}.mks-r{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1.3fr) minmax(0,1fr);gap:4px 18px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.mks-r p{margin:0;font-size:12.5px;line-height:1.4;color:var(--tx2)}.mks-n b{font-size:13px}.mks-n small,.mks-s small{display:block;font-size:11.5px;color:var(--tx2);line-height:1.35}.mks-big{display:block;font:600 15px var(--mono);margin:1px 0}
.mks-bar{position:relative;height:10px;border-radius:5px;margin:0 0 5px;background:linear-gradient(90deg,rgba(var(--uprgb),.35) 0 60%,rgba(var(--goldrgb),.4) 60% 80%,rgba(var(--dnrgb),.45) 80%)}.mks-bar i{position:absolute;top:-4px;width:4px;height:18px;margin-left:-2px;border-radius:2px;background:var(--tx)}.mks-r.stretched .mks-s b{color:var(--dn)}.mks-r.raised .mks-s b{color:var(--gold)}.mks-r.calm .mks-s b{color:var(--up)}
.mks-k{display:none}.mks-dots{display:inline-flex;gap:4px}.mks-dot{width:11px;height:11px;border-radius:50%;border:1.5px solid var(--tx3)}.mks-dot.on{background:var(--gold);border-color:var(--gold)}.mks-r+.mks-h{border-top:1px solid var(--line);padding-top:12px;margin-top:4px}.mks-bs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 0}.mks-b{display:flex;flex-direction:column;gap:3px;padding:10px 12px;border:1px solid var(--line2);border-radius:10px;background:var(--bg3);min-width:0}.mks-b b{font-size:15px}.mks-b b.g{color:var(--gold)}.mks-b span:last-child{font-size:12.5px;line-height:1.45;color:var(--tx2)}.mks-g{margin:12px 0 0;font-size:12.5px;line-height:1.5;color:var(--tx2)}.mks-f{margin:8px 0 0;font-size:11.5px}
@media (max-width:760px){.mks-r{grid-template-columns:1fr;gap:6px}}@media (max-width:520px){.mks-bs{grid-template-columns:1fr}}`;

if (typeof document !== 'undefined' && !globalThis.marketPicture) {
  const S = { i: {} }, html = () => marketStateHtml({ ...S.i, envs: globalThis.stateEngines?.envs?.() ?? {} });
  const css = () => { if (!document.getElementById('mks-css')) { const s = document.createElement('style'); s.id = 'mks-css'; s.textContent = CSS; document.head.append(s); } };
  const fill = () => { for (const h of document.querySelectorAll('[data-mkt-state]')) { const t = html(); if (h.mks !== t) { h.innerHTML = t; h.mks = t; } } };
  /** The page hands over the feeds it already holds; the engines' answers are fetched once by js/terminal/stateEnginesView.js. */
  const inner = i => { S.i = i ?? {}; css(); globalThis.stateEngines?.get?.(); return html(); };
  addEventListener('stateengines', fill);
  globalThis.marketPicture = { inner, fill };
}
