/**
 * Desk Terminal, Macro tab, Credit & liquidity section: THE PLUMBING READ (owner, 2026-12-18: "show me the plumbing read on the terminal").
 * Numbers and states come from the core's funding read (/api/funding-read `plumbing`, js/fundingRead.js buildPlumbingRead); this only lays
 * them out. A pipe of five segments, one per step along the cash chain (how much cash -> is the Fed adding -> is it getting through -> the
 * emergency tap -> offshore dollars), coloured by state, then one card per step with its numbers, a "changed this week" mark and the
 * teaching line. Description only: no step is a warning or a forecast (funding-stress, reopened by a code audit, not settled).
 * Theme tokens only (themeTokens.test.mjs). Pure: returns HTML. Tested in js/terminal/plumbingView.test.mjs.
 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** The tone of a step's state: 'up' = cash flowing / being added, 'gold' = firmer than usual, 'dn' = tight, '' = neutral. */
export function plumbingTone(state) {
  const s = String(state ?? '');
  if (/^(tight|short)$/.test(s)) return 'dn';
  if (/^(firm|dear|falling|shrinking|used on an ordinary day)$/.test(s)) return 'gold';
  if (/^(rising|adding|flowing|unused|normal)$/.test(s)) return 'up';
  return '';
}
const SHORT = { amount: 'Cash', fed: 'Fed adding', through: 'Getting through', tap: 'Emergency tap', offshore: 'Offshore $' };
const VAR = { up: 'var(--up)', dn: 'var(--dn)', gold: 'var(--gold)', '': 'var(--tx3)' };
const RGB = { up: 'var(--uprgb)', dn: 'var(--dnrgb)', gold: 'var(--goldrgb)' };
const tint = t => (RGB[t] ? `rgba(${RGB[t]},.18)` : 'rgba(0,0,0,.06)');

/** The board. pl = funding-read's `plumbing` ({ asOf, comparedWith, steps, changed, line, evidence }); null/absent -> a short note. */
export function plumbingChainHtml(pl) {
  const head = `<div class="ch"><span class="lbl">The plumbing read · is the cash reaching where it is needed?</span><span class="r muted">${pl?.asOf ? `data to ${esc(pl.asOf)}${pl.comparedWith ? ` · against ${esc(pl.comparedWith)}` : ''}` : ''}</span></div>`;
  if (!pl?.steps?.length) return `<div class="card pl-card">${head}<p class="muted">The plumbing read is not built yet (it rebuilds every six hours from the Fed's data).</p></div>`;
  const steps = pl.steps;
  const pipe = `<div class="pl-pipe" role="img" aria-label="${esc(steps.map(s => `${SHORT[s.id] ?? s.id}: ${s.state}`).join('; '))}">${steps.map((s, i) => {
    const t = plumbingTone(s.state);
    return `<div class="pl-seg" style="background:${tint(t)};border-color:${VAR[t]}"><span class="pl-n" style="background:${VAR[t]}">${s.n}</span><span class="pl-sl">${esc(SHORT[s.id] ?? s.id)}</span><b class="pl-st" style="color:${VAR[t]}">${esc(s.state)}</b>${s.changed ? '<span class="pl-ch" title="changed since a week ago">changed</span>' : ''}</div>${i < steps.length - 1 ? '<span class="pl-arrow" aria-hidden="true">›</span>' : ''}`;
  }).join('')}</div>`;
  const cards = steps.map(s => {
    const t = plumbingTone(s.state);
    return `<div class="pl-step" style="border-left-color:${VAR[t]}"><div class="pl-q"><span class="mono muted">${s.n}</span> ${esc(s.question)} <span class="chip ${t}">${esc(s.state)}</span>${s.changed ? ` <span class="muted pl-was">was ${esc(s.prev)} a week ago</span>` : ''}</div>
<p class="pl-txt">${esc(s.text)}</p><details class="pl-why"><summary class="muted">Why it matters</summary><p>${esc(s.teach)}</p></details></div>`;
  }).join('');
  const changed = pl.changed?.length ? `Changed this week: ${pl.changed.map(id => SHORT[id] ?? id).join(', ')}.` : 'No step has changed since a week ago.';
  return `<div class="card pl-card">${head}${pipe}<p class="pl-sum">${esc(changed)} <span class="muted">The Fed can create cash; these five steps show whether it is being created and whether it reaches the market.</span></p>
<div class="pl-steps">${cards}</div><p class="muted bv-note">${esc(pl.evidence ?? '')}</p></div>`;
}

/** The board's styles (theme tokens only). Injected once by the terminal. */
export const PLUMBING_CSS = `.pl-pipe{display:flex;align-items:stretch;gap:4px;margin:10px 0 6px;flex-wrap:wrap;min-width:0}
.pl-card{min-width:0;max-width:100%}
.pl-card .ch{flex-wrap:wrap;gap:4px}
.pl-seg{flex:1 1 120px;min-width:110px;border:1px solid;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:2px;position:relative}
.pl-n{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--bg)}
.pl-sl{font-size:11px;color:var(--tx2);text-transform:uppercase;letter-spacing:.04em}
.pl-st{font-size:14px}
.pl-ch{position:absolute;top:6px;right:8px;font-size:10px;color:var(--gold);border:1px solid var(--gold);border-radius:6px;padding:0 4px}
.pl-arrow{align-self:center;color:var(--tx3);font-size:20px}
.pl-sum{margin:6px 0 10px}
.pl-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px}
.pl-step{border-left:3px solid;padding:6px 10px;background:rgba(0,0,0,.08);border-radius:6px}
.pl-q{font-weight:600}
.pl-was{font-size:11px;font-weight:400}
.pl-txt{margin:6px 0 4px;font-size:13px}
.pl-why summary{cursor:pointer;font-size:12px}
.pl-why p{font-size:12px;margin:4px 0 0}
@media (max-width:640px){.pl-arrow{display:none}.pl-seg{flex-basis:45%}}`;
