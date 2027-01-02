// js/terminal/economiesView.js: the World economies board (Insight tab): one tile per economy (USD EUR GBP JPY AUD CAD CHF NZD) with growth, prices, jobs and spending, each with an
// arrow AND a word, and the month it describes. Numbers come from js/worldEconomies.js (which only lays the server's raw prints side by side; it does not score or forecast).
// The arrows compare a reading with its own anchor (zero for growth and spending, the bank's own aim for prices, prices for pay): they are LEVELS, not trends, and the board says so.
// Every reading carries a visible date chip, and one more than two releases late says "behind" (js/releaseAge.js, the server's own rule).
// A gap is shown as "no feed". Pure builder + a mount. Theme tokens only (insight.css).
import { worldEconomies, withOfficial, areaOf } from '../worldEconomies.js';
import { countryRows } from './ccyMacroStrip.js';
import { releaseAge } from '../releaseAge.js';
import { esc } from './boardViz.js';

const MINUS = '-';
const sg = (v, d = 1, u = '') => (v == null || !Number.isFinite(v) ? 'n/a' : `${v > 0 ? '+' : v < 0 ? MINUS : ''}${Math.abs(v).toFixed(d)}${u}`);
const pl = (v, d = 1, u = '') => (v == null || !Number.isFinite(v) ? 'n/a' : `${v.toFixed(d)}${u}`);
const arrow = k => ({ up: '▲', down: '▼', flat: '●' }[k]);
const NEAR = 0.3;   // percentage points either side of a target that count as "near"

/** The four readings of one economy as { key, label, arrow: 'up'|'down'|'flat'|null, word, value, date } rows. null arrow = no feed. */
export function readings(r, isoDate) {
  const now = Date.parse(`${isoDate}T00:00:00Z`), age = (d, cadence, what = '', released = false) => { const endQ = /-(03-31|06-30|09-30|12-31)$/.test(d ?? ''), wd = d ? new Date(`${d}T12:00:00Z`).getUTCDay() : 1;
    // the calendar dates some prints by the period's last day (NZ: 30 Sep) or by a weekend day (Canada: Sunday 13 Dec): neither is a release day, so neither is called one
    if (d && released) return [{ period: `${endQ ? 'period to' : wd === 0 || wd === 6 ? 'out about' : 'out'} ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`, behind: false, missed: 0, what }]; const a = d ? releaseAge(d, cadence, now) : null; return a ? [{ ...a, what }] : []; };
  const g = r.growth ? { arrow: r.growth.v >= 0 ? 'up' : 'down', word: r.growth.v >= 0 ? 'growing' : 'shrinking', value: `${sg(r.growth.v, r.growth.src ? 1 : 2, '%')} in the quarter${r.growth.official ? ` on the growth engine's series (the official print was ${sg(r.growth.official.v, 1, '%')}, the figure on Macro, Economy)` : ''}${r.growth.recession ? ' (recession flag on)' : ''}`, ages: age(r.growth.date, 'quarterly'), src: r.growth.src } : null;
  let p = null;
  if (r.inflation && r.inflation.head != null) {
    const t = r.inflation.aim, band = t && t.hi > t.lo, h = r.inflation.head, d = !t ? null : h > t.hi ? h - t.hi : h < t.lo ? h - t.lo : 0;
    p = { arrow: d == null ? 'flat' : Math.abs(d) <= NEAR ? 'flat' : d > 0 ? 'up' : 'down', word: d == null ? 'no target on file' : band && d === 0 ? 'inside target' : Math.abs(d) <= NEAR ? 'near target' : d > 0 ? 'above target' : 'below target',
      value: `${pl(r.inflation.head, 1, '%')} a year${r.inflation.official ? ` on the inflation engine's series (the official print for the same month was ${pl(r.inflation.official.v, 1, '%')}, the figure on Macro, Economy)` : ''}${r.inflation.core != null ? `, core ${pl(r.inflation.core, 1, '%')}` : ''}${t != null ? `, target ${t.text ?? pl(t.hi, 1, '%')}` : ''}`, ages: age(r.inflation.date, r.inflation.cadence, '', r.inflation.released), src: [r.inflation.src, r.inflation.coreSrc && `core: ${String(r.inflation.coreSrc).replace(', y/y', '')}; the office's own core print can differ by a few tenths`].filter(Boolean).join(' \u00b7 ') };
  }
  let j = null;
  if (r.jobs && (r.jobs.unemp != null || r.jobs.wage != null)) {
    const ahead = r.jobs.wage != null && r.inflation?.head != null && !areaOf(r.ccy, 'jobs') && r.jobs.wageTag !== 'manufacturing' ? r.jobs.wage >= r.inflation.head : null;
    j = { arrow: ahead == null ? 'flat' : ahead ? 'up' : 'down', word: ahead == null ? (areaOf(r.ccy, 'jobs') || r.jobs.wageTag === 'manufacturing' ? 'pay not set against prices' : 'pay against prices not known') : ahead ? 'pay ahead of prices' : 'pay behind prices',
      value: `${r.jobs.unemp != null ? `${pl(r.jobs.unemp, 1, '%')} out of work` : ''}${r.jobs.unemp != null && r.jobs.wage != null ? ', ' : ''}${r.jobs.wage != null ? `${r.jobs.wageTag ? `${r.jobs.wageTag} ` : ''}wages ${sg(r.jobs.wage, 1, '%')}` : ''}`, src: [r.jobs.unempSrc, r.jobs.wageSrc && `wages: ${r.jobs.wageSrc}`].filter(Boolean).join(' · '), ages: [...(r.jobs.unemp != null ? age(r.jobs.unempDate, r.jobs.unempCadence, '', r.jobs.unempReleased) : []), ...(r.jobs.wage != null && (r.jobs.unemp == null || r.jobs.wageDate !== r.jobs.unempDate) ? age(r.jobs.wageDate, r.jobs.wageCadence, 'wages', r.jobs.wageReleased) : [])] };
  }
  const s = r.spending ? { arrow: r.spending.v >= 0 ? 'up' : 'down', word: r.spending.v >= 0 ? 'spending up' : 'spending down', value: `${sg(r.spending.v, 1, '%')} on a year ago${r.spending.differs ? ' (in dollars, prices included)' : ''}`, ages: age(r.spending.date, r.spending.cadence) } : null;
  const lab = (label, key) => (areaOf(r.ccy, key) ? `${label} (${areaOf(r.ccy, key)})` : label);
  return [{ key: 'growth', label: lab('Growth', 'growth'), ...(g ?? { arrow: null }) }, { key: 'prices', label: 'Prices', ...(p ?? { arrow: null }) }, { key: 'jobs', label: lab('Jobs', 'jobs'), ...(j ?? { arrow: null }) }, { key: 'spend', label: lab('Spending', 'spending'), ...(s ?? { arrow: null }) }];
}

const ageChip = a => ` <span class="in-chip in-age${a.behind ? ' behind' : ''}" title="${esc(a.behind ? `the newest print held is for ${a.period}; ${a.missed} later releases should be out by now` : a.period.startsWith('out ') ? `released ${a.period.slice(4)}; the calendar does not carry the period` : `the newest print held is for ${a.period}`)}">${esc(`${a.what ? `${a.what} ` : ''}${a.period}${a.behind ? ', behind' : ''}`)}</span>`;

function tileHtml(r, isoDate) {
  const rows = readings(r, isoDate).map(x => x.arrow
    ? `<li class="in-rd"><span class="in-ar ${x.arrow}" aria-hidden="true">${arrow(x.arrow)}</span><span class="in-rl">${esc(x.label)}</span><span class="in-rw"><b>${esc(x.word)}</b> <span class="muted"${x.src ? ` title="${esc(x.src)}"` : ''}>${esc(x.value)}</span>${(x.ages ?? []).map(ageChip).join('')}</span></li>`
    : `<li class="in-rd na"><span class="in-ar" aria-hidden="true"></span><span class="in-rl">${esc(x.label)}</span><span class="in-rw muted">no feed</span></li>`).join('');
  const bank = r.bank ? `<span class="in-chip" title="${esc(`central bank stance from its latest statement${r.bank.date ? ` (${r.bank.date})` : ''}`)}">bank, last statement: ${esc(r.bank.regime)}</span>`
    : r.ccy === 'NZD' ? '<span class="in-chip" title="the Reserve Bank of New Zealand blocks automatic reading of its statements, so no stance is scored for it here">bank statement: not read here</span>' : '';
  const inv = r.curve && r.curve.v < 0 ? '<span class="in-chip" title="the long yield is below the short one">curve inverted</span>' : '';
  return `<div class="in-gcard"><div class="in-gh"><span class="in-gv">${esc(r.ccy)}</span><span class="in-chips">${bank}${inv}</span></div><ul class="in-rds">${rows}</ul></div>`;
}

/**
 * ONE INFLATION FIGURE, OR BOTH NAMED (2026-12-29: euro inflation read 3.6% here and 3.7% on Macro, Economy). This board reads the inflation engine's series
 * (3.63, worked out from the price index); the country table prints the statistics office's headline as the calendar carries it (3.7). Where the two round
 * differently for the same month the tile names both, so neither reads as a second answer. mb = /api/macro-engines-board. Returns the print or null.
 */
export function officialCpi(r, mb) {
  const c = mb?.cells?.[r?.ccy]?.cpi, h = r?.inflation?.head, d = r?.inflation?.date;
  if (!c || c.stopped || !Number.isFinite(h) || !/^(final |flash |prelim\w* )?cpi y\/y$/i.test(String(c.event ?? '').trim())) return null;
  const v = parseFloat(c.actual), t = Date.parse(/^\d{4}-\d{2}$/.test(String(d ?? '')) ? `${d}-01` : d ?? '');
  if (!Number.isFinite(v) || !Number.isFinite(t) || !Number.isFinite(c.ms) || c.ms <= t || c.ms - t > 135 * 864e5) return null;
  return v.toFixed(1) !== h.toFixed(1) && Math.abs(v - h) < 0.15 ? { v, event: c.event, ms: c.ms } : null;
}
/** The same for growth: the official quarter-on-quarter print when it rounds differently from the growth engine's series (the UK's 0.74 beside a final print of 0.6). Not the US: its print is annualised. */
export function officialGdp(r, mb) {
  const g0 = mb?.cells?.[r?.ccy]?.gdp, h = r?.growth?.v, t = Date.parse(r?.growth?.date ?? '');
  if (!g0 || r.ccy === 'USD' || !Number.isFinite(h) || !Number.isFinite(t)) return null;
  const c = [g0, ...(g0.also ?? [])].filter(x => x && !(x === g0 && x.stopped) && /q\/q/i.test(x.event ?? '') && Number.isFinite(parseFloat(x.actual)) && Number.isFinite(x.ms) && x.ms - t > 90 * 864e5 && x.ms - t < 200 * 864e5).sort((a, b) => b.ms - a.ms)[0];
  const v = c ? parseFloat(c.actual) : NaN;
  return c && v.toFixed(1) !== h.toFixed(1) ? { v, event: c.event, ms: c.ms } : null;
}
export function economiesHtml(world, isoDate, mb = null) {
  if (!world?.rows?.length) return '<div class="in-empty">No economy data came back.</div>';
  if (mb) world = { ...world, rows: world.rows.map(r => { const o = officialCpi(r, mb), g = officialGdp(r, mb); return o || g ? { ...r, ...(o ? { inflation: { ...r.inflation, official: o } } : {}), ...(g ? { growth: { ...r.growth, official: g } } : {}) } : r; }) };
  const lines = world.lines?.length ? `<p class="in-chance quiet">${world.lines.map(esc).join(' ')}</p>` : '';
  return `${lines}<div class="in-ggrid in-tiles">${world.rows.map(r => tileHtml(r, isoDate)).join('')}</div>
<p class="in-foot muted">The arrows compare each reading with its own anchor (zero for growth and spending, the bank's own target for prices, prices for pay). The figures are the ones on Macro, Economy: the national statistics office's own print where the calendar holds one. EUR growth, prices and jobs are the euro area; its spending is Germany. They say where a reading sits, not whether it is getting better or worse. The date is the month or quarter the number describes; "behind" means more than two later releases should be out by now. Prints are as the server holds them; nothing here is scored or forecast.</p>`;
}

export function mountEconomies(host, ctx) {
  let alive = true;
  host.innerHTML = '<div class="in-empty">Reading the economy prints…</div>';
  const J = p => ctx.fetchJson(`/api/${p}`).catch(() => null);
  Promise.all(['gdp', 'cpi', 'labor-market', 'retail-sales', 'consumer-confidence', 'trade-balance', 'real-yield', 'yield-curve', 'macro-scorecard', 'macro-engines-board', 'state?part=countries', 'core/econ-levels'].map(J)).then(([gdp, cpi, labor, retail, conf, trade, real, curve, scorecard, mb, st, el]) => {
    if (!alive) return;
    host.innerHTML = economiesHtml(withOfficial(worldEconomies({ gdp, cpi, labor, retail, conf, trade, real, curve, scorecard }), countryRows({ st: st?.data ?? st, lab: labor, mb, el: el?.data ?? el })), new Date().toISOString().slice(0, 10), mb);
  });
  return { destroy() { alive = false; } };
}
