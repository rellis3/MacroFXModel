/**
 * The Calendar tab's "Expectations vs reality" panel (/api/release-reactions, js/releaseReaction.js), under "Live
 * surprises": the latest releases with how each market actually moved at +30 min and +4 h against what history expects
 * for a surprise of that size, and the summary by release family (moved as expected, priced in, by VIX regime).
 * History with its count, not a forecast. Pure string builder, tested in js/terminal/terminal.test.mjs.
 */
const escD = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = Number.isFinite;
const sg = (v, dp = 2) => (fin(v) ? `${v > 0 ? '+' : ''}${v.toFixed(dp)}` : '–');
const pct = x => (fin(x) ? `${Math.round(x * 100)}%` : '–');
export const LABEL_CLS = { 'priced in': 'pur', opposite: 'dn', underreaction: 'gold', 'in line': 'up', overreaction: 'gold', mixed: '' };
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Release families in words (the table printed the codes: CAJOBS, GBJOBS). */
export const FAMILY_WORD = { ALL: 'All families', NFP: 'US payrolls', CPI: 'US CPI', PCE: 'US core PCE', RETAIL: 'US retail sales', FOMC: 'Fed decisions', REFUNDING: 'US Treasury refunding', ECB: 'ECB decisions', BOE: 'Bank of England decisions', BOJ: 'Bank of Japan decisions',
  UKFISCAL: 'UK budgets', GBJOBS: 'UK jobs report', CAJOBS: 'Canada jobs report', AUJOBS: 'Australia jobs report', NZJOBS: 'New Zealand jobs report' };
/**
 * One row per release minute (2026-12-29). Two prints of one minute (US core PCE and final GDP) carry one set of moves, and an Australian jobs report came twice, as a live
 * record and as the study's. They are one row: every print named with its surprise, the live measurement's moves, and the label of the print that has one.
 */
export function oneRowPerMoment(recs) {
  const by = new Map();
  for (const r of recs ?? []) { const k = `${r.country}|${Math.round(r.ms / 60_000)}`; (by.get(k) ?? by.set(k, []).get(k)).push(r); }
  return [...by.values()].map(g => {
    const live = g.filter(r => r.source === 'live'), base = live.find(r => r.label30 || r.label240) ?? live[0] ?? g[0], lab = h => g.find(r => r[`label${h}`]);
    return { ...base, prints: live.length ? live : g, label30: lab(30)?.label30 ?? null, label240: lab(240)?.label240 ?? null, sizeOnly30: headSize(lab(30), 30), sizeOnly240: headSize(lab(240), 240), regime: (live[0] ?? g[0]).regime, both: live.length > 0 && live.length < g.length };
  });
}
const headSize = (r, h) => { const m = (r?.markets ?? []).find(x => x[`label${h}`]); return !!m?.[`sizeOnly${h}`]; };
/** A label judged on size alone (no direction to expect) prints the size itself. It said "inside the usual range" beside moves 1.6 and 2 times the usual one (Bank of England, 17 Dec 2026;
 *  panel review, 1 Jan 2027): the multiple is the lead market's own move over the middle move after past releases of the kind. */
export function sizeSay(r, h) {
  const m = (r?.markets ?? []).find(x => x[`sizeOnly${h}`] && fin(x[`m${h}`]) && x[`usual${h}`] > 0); if (!m) return null;
  const x = Math.abs(m[`m${h}`]) / Math.max(m[`usual${h}`], 0.005); return `${m.label} ${x < 0.1 ? 'hardly moved' : `${x.toFixed(1)} times its usual move`}`;
}
/** `part`: 'moves' = the table of the last releases, 'families' = the base rates by kind of release (it sits beside the implied moves), null = both. */
export function reactionsHtml(p, esc = escD, { printOf = null, part = null } = {}) {
  if (!p?.ok) return '';
  const recent = oneRowPerMoment(p.recent).slice(0, 10), fam = (p.summary ?? []).filter(r => r.regime === 'all').slice(0, 9), reg = (p.summary ?? []).filter(r => r.family === 'ALL' && r.regime !== 'all');
  const lab = (l, sizeOnly, say) => (l ? `<span class="chip ${sizeOnly ? '' : LABEL_CLS[l] ?? ''}" title="${sizeOnly ? 'Size only: past releases of this kind give no direction to expect. The usual move is the middle one, so half of past releases moved more' : 'The market\'s move against what past releases did for a surprise of this sign and size'}">${esc(sizeOnly ? say ?? l : l)}</span>` : '<span class="muted" title="No past releases of this kind to judge the move by">not judged</span>');
  // the surprise of each print; a decision the study stores without its number is read from the live reader's log, so it cannot say less than the table above
  const sur = r => { const s = r.surprise?.ok ? r.surprise : printOf?.(r.country, r.ms, r.event) ?? r.surprise ?? {};
    const core = fin(r.zCore), z = core ? r.zCore : s.z ?? r.surprise?.z;
    return `<span${fin(z) ? ` title="z ${sg(z, 1)} ${core ? 'the site\'s one surprise z (+ = stronger economy)' : 'on the tracker\'s own scale, + = above consensus; the core holds no z for this print'}"` : ''}>${esc(s.diffText ?? (fin(s.diff) ? sg(s.diff, Math.abs(s.diff) >= 100 ? 0 : 2) : '–'))}${s.actual != null && s.estimate != null && s.actual !== '' ? ` <span class="muted">(${esc(s.actual)} vs ${esc(s.estimate)})</span>` : ''}</span>`; };
  const mk = (r, h) => (r.markets ?? []).filter(m => fin(m[`m${h}`])).slice(0, 3).map(m => `${esc(m.label)} <b class="mono">${sg(m[`m${h}`])}${esc(m.unit ?? '%')}</b>${m[`sizeOnly${h}`] ? (fin(m[`usual${h}`]) ? ` <span class="muted mono" title="${(Math.abs(m[`m${h}`]) / Math.max(m[`usual${h}`], 0.005)).toFixed(1)} times the middle move after past releases of this kind">vs ±${m[`usual${h}`].toFixed(2)} usual</span>` : '') : fin(m[`exp${h}`]) ? ` <span class="muted mono">vs ${sg(m[`exp${h}`])}</span>` : ''}`).join(' · ');
  const rows = recent.map(r => `<tr><td class="mono">${esc(when(r.ms))}</td><td>${r.source === 'live' ? `<span class="chip up" title="measured live on OANDA M1${r.both ? '; the release study holds the same release and its label is used where the live row has none' : ''}">live</span>` : '<span class="chip" title="the release study\'s history, scored point-in-time">study</span>'}</td><td><b>${esc(r.country ?? '')}</b> ${(r.prints ?? [r]).map(x => esc(x.event ?? x.family ?? '')).join('<br>')}${r.country !== 'US' && recent.some(x => x.country === 'US' && Math.abs(x.ms - r.ms) < 60_000) ? '<div class="muted" style="font-size:11px">US data printed at the same minute, so gold and the S&amp;P moved on both</div>' : ''}</td><td class="n mono">${(r.prints ?? [r]).map(sur).join('<br>')}</td><td>${lab(r.label30, r.sizeOnly30, sizeSay(r, 30))}<div style="font-size:11px">${mk(r, 30) || '<span class="muted">not measured yet</span>'}</div></td><td>${lab(r.label240, r.sizeOnly240, sizeSay(r, 240))}<div style="font-size:11px">${mk(r, 240) || '<span class="muted">not measured yet</span>'}</div></td><td class="muted">${r.regime?.tone ? `VIX ${esc(r.regime.tone)}${fin(r.regime.vix) ? ` (${r.regime.vix.toFixed(1)})` : ''}` : ''}${r.regime?.stress ? `<br>world stress ${esc(r.regime.stress)}` : ''}</td></tr>`).join('');
  const noDir = '<span class="muted" title="The study stores decisions without a surprise number, so there is no direction to expect. The size labels on the right are what it can say">size only</span>';
  const famRows = fam.map(r => `<tr><td><b title="${esc(r.family)}">${esc(FAMILY_WORD[r.family] ?? r.family)}</b></td><td class="n mono">${r.n}${r.live ? ` <span class="muted">(${r.live} live)</span>` : ''}</td><td class="n mono">${r.m30?.nDirectional ? `${pct(r.m30.expected)} <span class="muted">of ${r.m30.nDirectional}</span>` : noDir}</td><td class="n mono">${r.m30?.nClear ? `${pct(r.m30.pricedIn)} <span class="muted">of ${r.m30.nClear}</span>` : noDir}</td><td class="n mono">${pct(r.m240?.expected)}</td><td class="n mono">${pct(r.m240?.pricedIn)}</td><td style="font-size:11px">${Object.entries(r.m30?.labels ?? {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr>`).join('');
  const moves = `<div class="sec"><h2>Expectations vs reality</h2><span class="lbl">how markets actually moved after each print, against what a surprise of that size usually does · one row per release minute</span></div>
<div class="card scroll"><table><thead><tr><th>Time</th><th></th><th>Release</th><th class="n">Surprise</th><th>+30 min</th><th>+4 h</th><th title="The VIX close before the release (calm under 16, normal 16 to 24, stressed 24 and over), and the world stress strip's colour when the print was read live">VIX before · world stress</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="muted">No releases measured yet.</td></tr>'}</tbody></table></div>`;
  const families = `${famRows ? `<div class="card scroll" style="margin-top:10px"><span class="lbl">By release family · ${p.studyN ?? 0} study releases with a move measured, plus the live record</span><div class="muted" style="font-size:11.5px;margin:2px 0 6px">n is every release measured. "As expected" counts only the ones where past prints gave a direction to expect ("of 97"), "priced in" only the clear surprises ("of 67"), so both are smaller than n. The labels on the right count only releases whose move could be judged.</div><table><thead><tr><th>Family</th><th class="n">n</th><th class="n">As expected 30m</th><th class="n">Priced in 30m</th><th class="n">As expected 4h</th><th class="n">Priced in 4h</th><th>30-minute labels</th></tr></thead><tbody>${famRows}</tbody></table>
${reg.length ? `<p style="font-size:12px;margin:6px 0 0">By VIX regime (30 min, all families): ${reg.map(r => `<b>${esc(r.regime)}</b> ${r.n} releases, as expected ${pct(r.m30?.expected)}, priced in ${pct(r.m30?.pricedIn)}`).join(' · ')}.</p>` : ''}</div>` : ''}`, note = `
<p class="muted" style="font-size:12px">${esc(p.note ?? '')}</p>`;
  return part === 'moves' ? moves + note : part === 'families' ? families : `${moves}\n${families}${note}`;
}
