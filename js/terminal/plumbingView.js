/**
 * Desk Terminal, Macro tab, Credit & liquidity section: THE PLUMBING READ (owner, 2026-12-18: "show me the plumbing read on the terminal").
 * Numbers and states come from the core's funding read (/api/funding-read `plumbing`, js/fundingRead.js buildPlumbingRead); this only lays
 * them out. A pipe of five segments, one per step along the cash chain (how much cash -> is the Fed adding -> is it getting through -> the
 * emergency tap -> offshore dollars), coloured by state, then one card per step with its numbers, a "changed this week" mark and the
 * teaching line. Description only: no step is a warning or a forecast (funding-stress, reopened by a code audit, not settled).
 * Theme tokens only (themeTokens.test.mjs). Pure: returns HTML. Tested in js/terminal/plumbingView.test.mjs.
 */
import { creditWords, dayMon } from '../creditWords.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** The tone of a step's state: 'up' = cash flowing / being added, 'gold' = firmer than usual, 'dn' = tight, '' = neutral. */
export function plumbingTone(state) {
  const s = String(state ?? '');
  if (/^(tight|short)$/.test(s)) return 'dn';
  if (/^(firm|dear|falling|shrinking|used on an ordinary day)$/.test(s)) return 'gold';
  if (/^(rising|adding|flowing|unused|normal)$/.test(s)) return 'up';
  return '';
}
const SHORT = { amount: 'Cash', fed: 'Fed bill holdings', through: 'Getting through', tap: 'Emergency tap', offshore: 'Offshore $' };
const VAR = { up: 'var(--up)', dn: 'var(--dn)', gold: 'var(--gold)', '': 'var(--tx3)' };
const RGB = { up: 'var(--uprgb)', dn: 'var(--dnrgb)', gold: 'var(--goldrgb)' };
const tint = t => (RGB[t] ? `rgba(${RGB[t]},.18)` : 'rgba(0,0,0,.06)');

/** The board. pl = funding-read's `plumbing` ({ asOf, comparedWith, steps, changed, line, evidence }); null/absent -> a short note. */
export function plumbingChainHtml(pl) {
  const head = `<div class="ch"><span class="lbl">The plumbing read · is the cash reaching where it is needed?</span><span class="r muted">${pl?.asOf ? `each step carries its own date · newest ${esc(pl.asOf)}${pl.comparedWith ? ` · compared with ${esc(pl.comparedWith)}` : ''}` : ''}</span></div>`;
  if (!pl?.steps?.length) return `<div class="card pl-card">${head}<p class="muted">The plumbing read is not built yet (it rebuilds every six hours from the Fed's data).</p></div>`;
  const steps = pl.steps;
  const pipe = `<div class="pl-pipe" role="img" aria-label="${esc(steps.map(s => `${SHORT[s.id] ?? s.id}: ${s.stateSays ?? s.state}`).join('; '))}">${steps.map((s, i) => {
    const t = plumbingTone(s.state);
    return `<div class="pl-seg" style="background:${tint(t)};border-color:${VAR[t]}"><span class="pl-n" style="background:${VAR[t]}">${s.n}</span><span class="pl-sl">${esc(SHORT[s.id] ?? s.id)}</span><b class="pl-st" style="color:${VAR[t]}">${esc(s.stateSays ?? s.state)}</b>${s.changed ? '<span class="pl-ch" title="changed since a week ago">changed</span>' : ''}</div>${i < steps.length - 1 ? '<span class="pl-arrow" aria-hidden="true">›</span>' : ''}`;
  }).join('')}</div>`;
  const cards = steps.map(s => {
    const t = plumbingTone(s.state);
    return `<div class="pl-step" style="border-left-color:${VAR[t]}"><div class="pl-q"><span class="mono muted">${s.n}</span> ${esc(s.question)} <span class="chip ${t}" style="white-space:normal">${esc(s.stateSays ?? s.state)}</span>${s.asOf ? ` <span class="muted pl-was">data to ${esc(dayMon(s.asOf))}</span>` : ''}${s.changed ? ` <span class="muted pl-was">was ${esc(s.prev)} a week ago</span>` : ''}</div>
<p class="pl-txt">${esc(s.text)}</p><details class="pl-why"><summary class="muted">Why it matters</summary><p>${esc(s.teach)}</p></details></div>`;
  }).join('');
  const changed = pl.changed?.length ? `Changed this week: ${pl.changed.map(id => SHORT[id] ?? id).join(', ')}.` : 'No step has changed since a week ago.';
  return `<div class="card pl-card">${head}${pipe}<p class="pl-sum">${esc(changed)} <span class="muted">The Fed can create cash; these five steps show whether it is being created and whether it reaches the market.</span></p>
<div class="pl-steps">${cards}</div><p class="muted bv-note">${esc(pl.evidence ?? '')}</p></div>`;
}

/**
 * ONE HEADLINE WORD, NAMED PARTS (site review, owner 2026-12-27: "yes" to one headline word each for credit, liquidity and growth, the other readings shown as named
 * parts). The site said "easing" (Chain), "Repair" (regime stack) and a heat count for credit, each as if it were the answer. This adds no reading and no threshold: the
 * headline is one reading the site already serves, and every other one is listed under it by name with where it lives.
 *   credit     headline = the US high-yield spread's level and direction (js/creditWords.js, cb = /api/credit-board); without it, which way spreads moved over 20 days (the regime stack's credit frame: "easing" when they narrowed, "stress building" when they
 *              widened); parts = the level against its own range, and the cycle frame's name.
 *   liquidity  headline = step 3 of the plumbing read ("is the cash getting through?"); parts = the other four steps.
 *   growth     headline = the US growth nowcast against trend (the regime stack's quadrant: GDPNow against 2%); parts = the quadrant's name and the inflation side.
 * rb = /api/regime-board, fr = /api/funding-read, mb = /api/macro-engines-board (the last official GDP print, a named part of growth). Returns { credit, liquidity, growth }, each { word, tone, why, parts: [{ name, says }] } or null when its source is missing.
 */
export function headlineWords({ rb = null, fr = null, mb = null, cb = null } = {}) {
  const out = { credit: null, liquidity: null, growth: null };
  const cf = (rb?.frames ?? []).find(f => f.id === 'credit');
  if (cf?.state) {
    const m = /^(.*?)\s*\((tight|wide) (and|but) (tightening|widening)\)$/.exec(cf.state);
    if (m) out.credit = { word: m[4] === 'widening' ? 'stress building' : 'easing', tone: m[4] === 'widening' ? 'dn' : 'up', why: String(cf.why ?? '').split(',')[0],
      parts: [{ name: 'Level', says: `${m[2] === 'wide' ? 'wide' : 'tight'} against its own range (${String(cf.why ?? '').split(',').slice(1).join(',').trim() || 'range not loaded'})` },
        { name: 'Cycle frame', says: `${m[1]}: spreads ${m[2]} ${m[3]} ${m[4] === 'tightening' ? 'narrowing' : 'widening'} (a textbook label on the regime stack, not a second verdict)` }] };
  }
  // 2026-12-29: with the credit board held, the headline is its level AND its direction in one phrase (js/creditWords.js), the same words the Credit spreads card, the World
  // stress tile and the credit lens print; the frame's name stays as a named part
  const cw = creditWords(cb);
  if (cw) out.credit = { word: cw.word, tone: cw.tone, why: cw.line, path: cw.path, parts: (out.credit?.parts ?? []).filter(p => p.name === 'Cycle frame') };
  const steps = fr?.plumbing?.steps ?? [], th = steps.find(x => x.id === 'through');
  if (th?.state) out.liquidity = { word: `overnight cash: ${th.state}`, tone: plumbingTone(th.state), why: String(th.text ?? '').split('. ')[0],
    parts: steps.filter(x => x.id !== 'through').map(x => ({ name: SHORT[x.id] ?? x.id, says: `${x.stateSays ?? x.state}${x.asOf ? ` (${dayMon(x.asOf)})` : ''}` })) };
  const q = rb?.quadrant;
  if (q?.growth === 'up' || q?.growth === 'down') out.growth = { word: q.growth === 'up' ? 'above trend' : 'below trend', tone: q.growth === 'up' ? 'up' : 'gold', why: String(q.why ?? '').split(',')[0],
    parts: [...(gdpPart(mb) ? [gdpPart(mb)] : []), { name: 'Inflation side', says: String(q.why ?? '').split(',').slice(1).join(',').trim() || 'not loaded' }, { name: 'Quadrant frame', says: `${q.name} (a textbook label on the regime stack, built from these two nowcasts)` },
      ...(q.basis === 'nowcasts' ? [{ name: 'Why it differs from the scorecard', says: 'this word is the quarter in progress from nowcasts; the Macro scorecard and the desk text\'s "reflation" read data already published' }] : []), { name: 'What markets price', says: 'the Chain and the Trader\'s read work from daily prices and can name a growth scare the nowcast does not show' }] };
  return out;
}
/** The last official GDP print beside the nowcast (mb = /api/macro-engines-board): a different quarter, so the two can differ without either being wrong. */
function gdpPart(mb) {
  const c = mb?.cells?.USD?.gdp; if (!c?.actual || c.stopped) return null;
  const day = Number.isFinite(c.ms) ? new Date(c.ms).toISOString().slice(0, 10) : null;
  return { name: 'Last official print', says: `${c.event ?? 'GDP'} ${c.actual}${day ? `, released ${day}` : ''}: the quarter already finished, where the nowcast is the quarter in progress` };
}
const qText = q => { const m = /^(\d{4})-(\d{2})/.exec(String(q)); return m ? `Q${Math.ceil(+m[2] / 3)} ${m[1]}` : String(q); };
const HW_LABEL = { credit: 'Credit', liquidity: 'Liquidity', growth: 'US growth' };
/** The strip for the named headings (['credit', 'liquidity'] on Macro > Credit, ['growth'] on Macro > Economy). '' when none of them can be read. */
export function headlineWordsHtml(which, inputs) {
  const hw = headlineWords(inputs), cells = which.filter(k => hw[k]).map(k => { const x = hw[k];
    return `<div class="pl-step" style="border-left-color:${VAR[x.tone] ?? VAR['']}"><div class="pl-q">${HW_LABEL[k]} <span class="chip ${x.tone}">${esc(x.word)}</span>${k === 'growth' && inputs?.nc?.gdpnow?.quarter ? ` <span class="muted" style="font-size:11px;font-weight:400">nowcast for ${esc(qText(inputs.nc.gdpnow.quarter))}${inputs.nc.at ? `, read ${esc(new Date(inputs.nc.at).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' }))}` : ''}</span>` : ''}</div><p class="pl-txt">${esc(x.why)}</p><p class="muted" style="font-size:12px;margin:0">${x.parts.length ? 'Made of: ' : ''}${x.parts.map(p => `<b>${esc(p.name)}</b> ${esc(p.says)}`).join(' · ')}</p></div>`; });
  return cells.length ? `<div class="card pl-card" style="margin-bottom:14px"><div class="ch"><span class="lbl">The headline word</span><span class="r muted">${which.includes('growth') ? 'the US only: this site holds no nowcast for the other seven' : 'one word each; every other reading on the site is a named part of it'}</span></div><div class="pl-steps">${cells.join('')}</div><p class="muted bv-note">Description only, not a forecast.</p></div>` : '';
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
