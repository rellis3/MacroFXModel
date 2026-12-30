/**
 * Desk Terminal, Macro tab: "Where the market is" (HTML), the regime stack. Numbers from js/regimeBoardCore.js (/api/regime-board); drawings from
 * boardViz.js and the quadrant below. Tokens only.
 *
 * Words kept on the board on purpose (Evidence Book): the quiet state is quiet, not directionless; the active state says moves have been big, not
 * which way; the theory's expected asset reactions are NOT shown (tested only as a descriptor), and the correlation regime is a sizing fact.
 */
import { ordinal } from './ordinal.js';
import { describeRegime, marketName } from '../regimeBoardCore.js';
import { creditWords, dayMon } from '../creditWords.js';
import { arcGauge, stateStrip, esc, fin, uid } from './boardViz.js';
import { chipFor } from './corrEvidence.js';
import { ownerLink, ownerOnly } from './links.js';
import { rangeLineRecord } from './paperBoardsView.js';
import { cardFold } from './macroSubtabs.js';

const sg = (v, d = 2) => (!fin(v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);

/** The growth x inflation quadrant: four cells, the live one glowing and ringed. */
export function quadrantSvg(q) {
  if (!q?.cell) return '';
  const CELLS = [['goldilocks', 'Goldilocks', 'growth high, inflation low', 0, 0], ['reflation', 'Reflation', 'growth high, inflation high', 1, 0], ['deflation', 'Slowdown', 'growth low, inflation low', 0, 1], ['stagflation', 'Stagflation', 'growth low, inflation high', 1, 1]];
  const W = 250, H = 190, L = 22, T = 8, cw = (W - L - 6) / 2, ch = (H - T - 22) / 2, id = uid('bvq');
  const cell = ([k, name, sub, cx, cy]) => {
    const on = k === q.cell, x = L + cx * (cw + 4), y = T + cy * (ch + 4);
    return `<g><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="9" fill="${on ? 'var(--pur)' : 'var(--bg3)'}" fill-opacity="${on ? 0.28 : 0.55}" stroke="${on ? 'var(--gold)' : 'var(--line2)'}" stroke-width="${on ? 2 : 1}"${on ? ` filter="url(#${id})" class="bv-fade"` : ''}/>
<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="9" fill="none" stroke="${on ? 'var(--gold)' : 'transparent'}" stroke-width="${on ? 2 : 0}"/>
<text x="${x + cw / 2}" y="${y + ch / 2 - 2}" text-anchor="middle" font-size="${on ? 14 : 12}" font-weight="${on ? 700 : 500}" fill="${on ? 'var(--tx)' : 'var(--tx3)'}">${esc(name)}</text>
<text x="${x + cw / 2}" y="${y + ch / 2 + 14}" text-anchor="middle" font-size="9" fill="${on ? 'var(--tx2)' : 'var(--tx3)'}">${esc(sub)}</text></g>`;
  };
  return `<svg class="bv-svg" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:380px" role="img" aria-label="Growth and inflation quadrant: ${esc(q.name)}"><defs><filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>
${CELLS.map(cell).join('')}
<text x="${L - 8}" y="${T + ch + 2}" text-anchor="middle" font-size="10.5" fill="var(--tx3)" transform="rotate(-90 ${L - 8} ${T + ch + 2})">growth high · low</text>
<text x="${L + cw + 2}" y="${H - 5}" text-anchor="middle" font-size="10.5" fill="var(--tx3)">inflation low · high</text></svg>`;
}

// every light prints its number with its unit and the line that turns it on (2026-12-29: "-18" and "0.12" had neither)
const FLAG = { vix_level: ['VIX', '', 'on at 25'], vix_term: ['VIX/VIX3M', '', 'on at 1.00'], hy_speed: ['', 'bp in 5 sessions', 'on at +25bp'], jpy_bid: ['USD/JPY', '% in 5 sessions', 'on at −1.5%'], stock_bond_corr: ['correlation', '', ''], evz_stress: ['EUR/USD implied vol', '', 'on at the 80th percentile'] };
const flagNum = f => { const u = FLAG[f.key], v = +f.value; if (!u || !Number.isFinite(v)) return String(f.value); return `${u[0] ? `${u[0]} ` : ''}${/^(hy_speed|jpy_bid)$/.test(f.key) ? sg(v, f.key === 'hy_speed' ? 0 : 2) : v}${u[1]}`; };
function lights(risk) {
  if (!risk?.flags?.length) return '';
  return `<div class="bv-lights">${risk.flags.map(f => `<span class="bv-light ${f.on ? 'on' : f.on === null ? 'na' : ''}" title="${esc(f.detail)}"><i></i>${esc(f.label)}${f.value != null ? ` <b class="mono">${esc(flagNum(f))}</b>` : f.on === null ? ' <span class="muted">not counted: no history held to rank it</span>' : ''}${f.value != null && FLAG[f.key]?.[2] ? ` <span class="muted" style="font-size:10.5px">${esc(FLAG[f.key][2])}</span>` : ''}${f.asOf ? ` <span class="muted mono" style="font-size:10.5px">${esc(String(f.asOf).slice(5, 10))}</span>` : ''}</span>`).join('')}</div>`;
}

const nowcastAsOf = E => { const n = E?.nowcast; if (!n?.ok) return ''; const cpi = n.cleveland?.asOf, day = n.at ? new Date(n.at).toISOString() : null; return cpi || day ? `. ${[cpi ? `Inflation nowcast of ${esc(dayMon(cpi))}` : '', day ? `both read on ${esc(dayMon(day))}` : ''].filter(Boolean).join(', ')}` : ''; };
const cap = s => String(s).replace(/^the /, '').replace(/^gold$/, 'Gold');
const LVL = { CALM: 'up', CAUTION: 'gold', RISK_OFF: 'dn' };
function topTiles(rb, E = null) {
  const q = rb.quadrant, c = rb.corr, r = rb.risk;
  const corrG = c && fin(c.z) ? arcGauge({ value: Math.max(-3, Math.min(3, c.z)), min: -3, max: 3, label: 'Correlation regime', sub: `mean |ρ| ${c.mean.toFixed(2)} · ${Math.round(c.highShare * 100)}% of pairs above 0.7`, w: 260,
    zones: [{ from: -3, to: -1, tone: 'gold' }, { from: -1, to: 1, tone: 'flat' }, { from: 1, to: 3, tone: 'dn' }], ticks: [{ v: -2, label: 'low' }, { v: 0, label: '0' }, { v: 2, label: 'high' }] }) : '';
  const quad = `<div class="card"><div class="ch"><span class="lbl">US growth × inflation: levels now</span><span class="r"><span class="chip gold">${esc(q?.name ?? 'not available')}</span></span></div>${quadrantSvg(q)}<p class="muted bv-note">${esc(q?.why ?? 'not available')}${nowcastAsOf(E)}. This word and the risk word answer different questions: this one is where growth and inflation stand, the risk word in the header is what markets are buying. They often differ. This compares today's levels with fixed lines. The monthly regime elsewhere on the site asks whether growth and inflation are improving or fading, so the two can carry different names. A description of the macro backdrop; the theory's expected asset moves are not shown (tested only as a descriptor).</p></div>`;
  return { quad, now: `<div class="grid g2" style="align-items:start">
<div class="card"><div class="ch"><span class="lbl">Correlation regime</span><span class="r">${c ? `<span class="chip ${c.state === 'HIGH' ? 'dn' : c.state === 'LOW' ? 'gold' : ''}">all markets: ${esc(c.state.toLowerCase())}</span>${c.asOf ? ` <span class="muted">${esc(dayMon(c.asOf))}</span>` : ''}` : ''}</span></div>${corrG ? `${corrG}<div class="muted" style="font-size:11px;text-align:center">the dial is a z-score: 0 = each pair's own five-year normal</div>` : '<p class="muted">The pair correlations are not built yet.</p>'}
<p class="muted bv-note">Mean absolute correlation across ${c?.n ?? '–'} tracked pair combinations against each one's own five-year normal. High means several setups are really one bet and hedges hedge less; it is a sizing fact, not a direction. Two other cards measure something else: <b>Correlation of the majors</b> is seven dollar pairs over the last five days (the one to read before holding several FX positions at once), and <b>Who is moving whom</b> is how much of each market's swings come from the others.</p></div>
<div class="card"><div class="ch"><span class="lbl" title="One-sided alarms on daily closes. Calm means no alarm is on, not risk-on. The site's risk word is the core risk state on the header chip.">Daily stress flags</span><span class="r">${r ? `<span class="chip ${LVL[r.level] ?? ''}">${r.level === 'CALM' ? 'calm: no alarm on' : esc(String(r.level).replace('_', ' ').toLowerCase())}</span> <span class="muted">${r.active} of ${r.available} on${r.flags?.length > r.available ? `, ${r.flags.length - r.available} not counted` : ''}</span>` : ''}</span></div>${lights(r)}
${r?.move ? `<div class="bv-stats" style="margin-top:8px"><div><span class="lbl">Bond vol (MOVE)</span><div class="mono bv-kv">${r.move.level}</div></div><div><span class="lbl">1y percentile</span><div class="mono bv-kv">${ordinal(r.move.pct1y ?? '–')}</div></div><div><span class="lbl">20 days</span><div class="mono bv-kv">${sg(r.move.chg20, 1)}</div></div></div>` : ''}
<p class="muted bv-note">${esc(r?.note ?? '')} Lit flags are the alarms that are on. They count trouble only: the risk-on or risk-off word is the core risk state in the header, a different measure.${r?.move ? ' Bond vol is ranked against one year here and against five years on the fear complex below.' : ''}</p></div></div>` };
}

function lensesCard(rb, E = null) {
  // the credit lens quotes the credit board's own figures (js/creditWords.js), so its percentile is the one on the Credit page; a textbook label the market is not acting out says so
  const cw = creditWords(E?.['credit-board']?.ok ? E['credit-board'] : null);
  const why = f => (f.id === 'credit' && cw ? `${cw.line}; the name is the textbook's` : f.why ?? '');
  const notMet = f => f.conformity?.judged > 0 && f.conformity.met === 0;
  const rows = rb.frames.map(f => `<tr><td><b>${esc(f.name)}</b></td><td><span class="chip" style="white-space:normal${notMet(f) ? ';opacity:.6' : ''}">${esc(f.state)}</span>${notMet(f) ? `<div style="font-size:10.5px;color:var(--gold)">textbook not met${f.id === 'smile' ? ': the theory calls for a soft dollar here; it is not a reading of the dollar' : ''}</div>` : ''}</td><td class="bv-why" style="min-width:240px">${esc(why(f))}</td><td class="n mono muted">${f.conformity && f.conformity.judged ? `${f.conformity.met} of ${f.conformity.judged}` : '–'}</td></tr>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">Seven lenses on where the market is</span><span class="r muted">${esc(String(rb.asOf ?? '').slice(0, 10))}</span></div>
<div class="scroll"><table><thead><tr><th>Lens</th><th>Reading</th><th>Why</th><th class="n" title="of the judgeable moves the textbook regime expects, how many the market made">Met</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted bv-note">${rb.regimeLine ? `The backdrop in one line: ${esc(rb.regimeLine)}. ` : ''}Each reading is the name a textbook gives to the data beside it. "Met" counts how many of the moves the theory expects the market actually made; the expected moves themselves are not shown because they are theory, not a tested lean.</p></div>`;
}

function hmmCard(rb) {
  const h = rb.hist, m = rb.hmm; if (!h && !m) return '';
  // the strips are the recorded history; the chips are TODAY's state. Say which markets the two cover and when the history was last written.
  const ALIAS = { XAUUSD: 'GOLD', NAS100USD: 'NQ', SPX500USD: 'SPX500', US30USD: 'US30', US2000USD: 'US2000', DE30USD: 'DE30', DE30EUR: 'DE30', UK100GBP: 'UK100' };
  const norm = s => { const k = String(s ?? '').replace(/[^A-Z0-9]/gi, '').toUpperCase(); return ALIAS[k] ?? k; };
  const todaySet = new Set((m?.rows ?? []).map(r => norm(r.sym)));
  const noToday = h && m?.rows?.length ? h.rows.filter(r => !todaySet.has(norm(r.sym))).map(r => r.sym) : [];
  let lastIx = -1; for (const r of h?.rows ?? []) { const s = String(r.s ?? ''); for (let i = s.length - 1; i > lastIx; i--) if (s[i] === 'a' || s[i] === 'q') { lastIx = i; break; } }
  const lastDay = lastIx >= 0 ? h.days?.[lastIx] : null, gapDays = lastIx >= 0 ? (h.days?.length ?? 0) - 1 - lastIx : 0;
  const nowOf = new Map((m?.rows ?? []).map(r => [norm(r.sym), r])), pct = r => (r.regime === 'TREND' ? r.trendProb : r.rangeProb), nm = s => { const t = nowOf.get(norm(s)); return t ? cap(marketName(t.sym)) : s; };
  const active = (m?.rows ?? []).filter(r => r.regime === 'TREND');
  // today's state first, one tile per market with the model's own probability; the 30-day strips are the record and sit under a fold until there is one to read
  const today = m?.rows?.length ? `<div class="bv-lights" style="margin:8px 0">${[...m.rows].sort((a, b) => (b.regime === 'TREND') - (a.regime === 'TREND') || (b.trendProb ?? 0) - (a.trendProb ?? 0)).map(r => `<span class="bv-light ${r.regime === 'TREND' ? 'on' : ''}" title="${esc(`${marketName(r.sym)}: ${r.regime === 'TREND' ? 'active' : 'quiet'} today, probability ${fin(pct(r)) ? Math.round(pct(r) * 100) : '?'}%${r.reliable ? '' : '; the two states are close together for this market, so read it loosely'}`)}"><i></i>${esc(cap(marketName(r.sym)))} <b class="mono">${fin(pct(r)) ? `${Math.round(pct(r) * 100)}%` : ''}</b></span>`).join('')}</div>` : '';
  const recorded = h ? h.days.filter((_, i) => h.rows.some(r => r.s[i] === 'a' || r.s[i] === 'q')).length : 0;
  const rows = h ? h.rows.slice(0, 40).map(r => `<div class="bv-hrow"><span class="bv-hl">${esc(nm(r.sym))}</span>${stateStrip([...r.s].map((ch, i) => ({ tone: ch === 'a' ? 'gold' : ch === 'q' ? 'pur' : null, title: `${r.sym} ${h.days[i] ?? ''}: ${ch === 'a' ? 'active' : ch === 'q' ? 'quiet' : 'not recorded'}` })), { cell: 7, gap: 1 })}<span class="mono muted bv-hn" title="${r.active} active and ${r.quiet ?? 0} quiet days recorded in the window">${r.active} active</span></div>`).join('') : '';
  return `<div class="card"><div class="ch"><span class="lbl">Quiet or active today</span><span class="r">${m ? `<span class="chip pur">${m.quiet} quiet</span> <span class="chip gold">${m.active} active</span>` : ''}</span></div>
${active.length ? `<p style="margin:0;font-size:12.5px">Active now: <b>${active.map(r => esc(marketName(r.sym))).join(', ')}</b>. The % is how sure the model is of the state shown.</p>` : ''}${today}<details${recorded >= 10 ? ' open' : ''}><summary class="muted" style="cursor:pointer;font-size:12px">The last ${h?.days?.length ?? 30} days: ${recorded} recorded</summary><div class="bv-hhead"><span><i class="bv-dot" style="background:var(--pur2)"></i>quiet (RANGE)</span><span><i class="bv-dot" style="background:var(--gold)"></i>active (TREND)</span><span class="muted">oldest left · today right · an empty cell is a day not recorded, or a weekend</span></div>
${rows}<p class="muted bv-note">${h?.recordedSince ? `The server has recorded every session since ${esc(dayMon(h.recordedSince))}.` : 'Until 29 Dec 2026 a day was kept only if someone opened the old morning page, which is why almost none are here; the server now records each session itself.'} Days missed before that are left empty, not filled in: an empty cell is not a quiet day.${lastDay && gapDays > 2 ? ` Last recorded ${esc(dayMon(lastDay))}.` : ''}${noToday.length ? ` No state today for ${esc(noToday.join(', '))}.` : ''}</p></details><p class="muted bv-note">The daily two-state model's read of each market. <b>Quiet means moves have been small and mean-reverting, not that price has no direction; active means moves have been big, and says nothing about which way.</b> It is not the Volatility row at the top, which ranks the size of day we expect against the past year: a market can be in its quiet state here and still have a bigger expected day than most of its year.</p></div>`;
}

// the measured size of each effect, from its Evidence Book entry (2026-12-29: the row said a condition mattered, not by how much)
const EDGE_SIZE = { 'forecast-miss-shock-fx': 'FX ranges ran 6% beyond the forecast with 4 of the 5 on, 15% with all 5 (2020 to 2026)', 'forecast-miss-shock-idx': 'index ranges ran 6% beyond the forecast with both on, 4% inside it with neither (2020 to 2026)', 'forecast-miss-month-end-fx': 'FX ranges ran about 7% beyond the forecast on these sessions (2020 to 2026)', 'vix-inversion': 'on the first day it inverts, the next week was wider by 0.8 average days on the S&P 500 and Nasdaq, 0.4 on USD/JPY and gold (86 cases since 2008)' };
function edgesCard(rb, cov, { coverageBelow = false } = {}) {
  if (!rb.edges?.length) return '';
  const GR = { ROBUST: 'up', PLAUSIBLE: 'gold', FRAGILE: '' };
  // a broker's symbol never reaches the reader (site review 2026-12-29: "SPX500_USD" in a reading)
  const SYM = { SPX500_USD: 'the S&P 500', NAS100_USD: 'the Nasdaq 100', US30_USD: 'the Dow', US2000_USD: 'the Russell 2000', XAU_USD: 'gold', XAG_USD: 'silver', DE30_EUR: 'the DAX', UK100_GBP: 'the FTSE 100', WTICO_USD: 'WTI crude', BCO_USD: 'Brent crude' };
  const plain = t => String(t ?? '').replace(/\b[A-Z0-9]{2,8}_[A-Z]{3}\b/g, m => SYM[m] ?? (/^[A-Z]{3}_[A-Z]{3}$/.test(m) ? m.replace('_', '/') : m));
  const rows = [...rb.edges].sort((a, b) => (b.active === true) - (a.active === true)).map(e => `<tr><td>${esc(plain(e.label))}</td><td><span class="chip ${GR[e.grade] ?? ''}">${esc(String(e.grade ?? '').toLowerCase())}</span></td><td>${e.active === true ? '<span class="chip gold">on today</span>' : e.active === false ? '<span class="chip">off today</span>' : '<span class="chip">not scored</span>'}</td><td class="bv-why">${esc(plain(e.why ?? ''))}${EDGE_SIZE[e.id] ? `<div class="muted" style="font-size:11px">Measured: ${esc(EDGE_SIZE[e.id])}.</div>` : ''}</td></tr>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">Registered range edges</span><span class="r muted">conditions that have been shown to change the size of the day</span></div>
<div class="scroll"><table><thead><tr><th>Condition</th><th>Grade</th><th>Today</th><th>Reading</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted bv-note">These are range effects (how wide the day tends to run), never direction. "On today" means the condition is met now. The grade is how well the finding held when our audit re-ran it (robust, plausible, fragile); the Evidence Book tags at the foot carry the first study's own verdict, so one finding can read "validated" there and "plausible" here. How often the plain range lines held, market by market, is in "Did the range lines hold?" ${coverageBelow ? 'directly below' : 'further down'}.</p>${!coverageBelow && rangeLineRecord(cov) ? `<p style="font-size:12.5px;margin:6px 0 0"><span class="chip gold">measured</span> ${esc(rangeLineRecord(cov))}</p>` : ''}</div>`;
}

/** The whole board. rb = /api/regime-board. */
export function boardHtml(rb, extra = {}) {
  const E = extra?.E ?? null, lines = extra?.lines ?? {};
  const head = `<div class="sec"><h2>Where the market is</h2><span class="lbl">the conditions tested to change the size of the day, the correlation regime and the daily stress flags; the reference lenses are folded below · descriptions, not directions</span></div>`;
  if (!rb?.ok) return `<div class="sfc" data-surface="panel.macro.regime">${head}<div class="card"><p class="muted">${esc(rb?.error ?? 'not loaded yet')}.</p></div></div>`;
  const say = describeRegime(rb), top = topTiles(rb, E);
  const ev = [
    chipFor('gr-hmm-trend-direction', 'The two-state label as a next-day call: tested, null; it describes the last fortnight.', undefined, { name: 'Quiet or active as a next-day call' }),
    chipFor('vix-inversion', 'VIX above VIX3M and the next week: wider, not directional.', undefined, { name: 'VIX curve inverted, next week' }),
    chipFor('forecast-miss-shock-fx', 'Stacked stress conditions and FX ranges: wider than forecast, not directional.', undefined, { name: 'Stacked stress and FX ranges' }),
    chipFor('regime-divergence-fx', 'A regime divergence as an FX direction: banked null, reopened by a code audit (lookahead in the labels), not settled.', undefined, { name: 'Regime gap as an FX direction' }),
  ].filter(Boolean).join('');
  const stamp = `<div class="bv-stamp"><span class="lbl">Evidence Book</span>${ev}<span class="muted">Regimes here describe size and backdrop. Where a regime has been tested it changed how wide the day runs; none has been shown to call direction.</span></div>`;
  const links = ownerOnly(` ${ownerLink('regime.html', 'Regime page')} · ${ownerLink('state.html', 'Market State page')}.`);
  // SITE MAP 2.16 (2026-12-30): Markets & FX draws the board in two parts. 'edges' is the Registered range edges card alone, second on the page, with "Did the range
  // lines hold?" directly under it (so the lines' record is printed once, there). 'rest' is everything else, each piece folded with its reading on the bar; the opening
  // sentence is not drawn, because the section's lead says the same from the same payload.
  if (extra?.part === 'edges') return `<div class="sfc" data-surface="panel.macro.regime"><div data-jump="Registered range edges" data-jump-top>${edgesCard(rb, E?.['markets-extra']?.coverage, { coverageBelow: true })}</div></div>`;
  if (extra?.part === 'rest') return `<div class="sfc" data-surface="panel.macro.regime"><div data-jump="Stress flags, quiet or active, textbook lenses">${cardFold('stressflags', 'Daily stress flags and the correlation regime', `<div style="margin-top:4px">${top.now}</div>`, lines.stressflags ?? '')}${cardFold('quietactive', 'Quiet or active today, market by market', hmmCard(rb), lines.quietactive ?? '')}${cardFold('quadrant', 'US growth × inflation: the textbook name for the levels now (the headline word is on Economy)', top.quad, lines.quadrant ?? '')}${cardFold('lenses', 'Seven lenses on where the market is (reference: textbook names)', lensesCard(rb, E), lines.lenses ?? '')}
<p class="muted bv-note" style="margin-top:8px">${links}</p>${stamp}</div></div>`;
  return `<div class="sfc" data-surface="panel.macro.regime">${head}
${say ? `<div class="card bv-say"><p>${esc(say)}</p></div>` : ''}
<div style="margin-top:14px">${edgesCard(rb, E?.['markets-extra']?.coverage)}</div>
<div style="margin-top:14px">${top.now}</div>
${cardFold('quietactive', 'Quiet or active today, market by market', hmmCard(rb), lines.quietactive ?? '')}${cardFold('quadrant', 'US growth × inflation: levels now', top.quad, lines.quadrant ?? '')}${cardFold('lenses', 'Seven lenses on where the market is (reference: textbook names)', lensesCard(rb, E), lines.lenses ?? '')}
<p class="muted bv-note" style="margin-top:8px">${links}</p>${stamp}</div>`;
}
