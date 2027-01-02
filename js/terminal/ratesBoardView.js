/**
 * Desk Terminal, Macro tab: the Rates & policy board (HTML). Drawn with the terminal's own classes (.sec .card .grid
 * .lbl .mono .n .chip .muted .up .dn), beside the term-premium and Fed-path boards it reads alongside. The numbers come
 * from js/terminal/ratesBoardCore.js; this file only lays them out.
 *
 * Direction colours are the same on every rates board: hikes green, cuts red. Yield and slope changes carry a sign
 * and no colour (a rising yield is neither good nor bad). Everything is dated; a print more than four days old is
 * dimmed and says so.
 */
import { fedPathRows, reconcile, gapStrip } from './ratesBoardCore.js';
import { chipFor } from './corrEvidence.js';
import { bpWhole } from './bpRound.js';
import { bigDayOf } from '../curveBoardCore.js';
import { waitReason } from './boeCurveNote.js';
import { cardFold } from './macroSubtabs.js';

const defEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const defSgn = (x, d = 0) => (x == null || !Number.isFinite(+x) ? '–' : `${x > 0 ? '+' : ''}${(+x).toFixed(d)}`);

const STALE_DAYS = 4;   // a long weekend plus a day: past this a daily print is late, not just between prints

/** The curve now against a week and a month ago, as an inline SVG on one shared yield scale. */
/** One date for every point of "now": a tenor published a day ahead of the others is drawn at its day-before figure (1 Jan 2027: a Thursday two-year on Wednesday's five and ten drew a dip that was never there). */
export function oneDate(curve, tenors = []) {
  const ps = curve?.now?.pts, ds = [...new Set((ps ?? []).map(p => p.asOf).filter(Boolean))].sort(); if (ds.length !== 2) return curve; const bd = (a, b) => { let n = 0; for (let t = Date.parse(a) + 864e5; t <= Date.parse(b); t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) n++; return n; };
  if (bd(ds[0], ds[1]) !== 1) return curve; const was = p => (p.asOf === ds[1] ? tenors.find(t => t.k === p.k)?.chg1d : 0); if (ps.some(p => !Number.isFinite(was(p)))) return curve;
  return { ...curve, now: { ...curve.now, date: ds[0], pts: ps.map(p => ({ ...p, v: Math.round((p.v - was(p) / 100) * 100) / 100, asOf: ds[0] })) } };
}
export function curveSvg(curve, esc = defEsc) {
  const lines = [['now', curve?.now, 'var(--tx)', '', 2.2], ['5 sessions ago', curve?.w1, 'var(--pur2)', '5 3', 1.6], ['20 sessions ago', curve?.m1, 'var(--tx3)', '2 3', 1.4]].filter(l => l[1]?.pts?.length);
  if (!lines.length || !curve?.now) return '';
  const ks = curve.now.pts.map(p => p.k), W = 460, H = 180, L = 38, R = 14, T = 12, B = 26;
  const vals = lines.flatMap(l => l[1].pts.map(p => p.v));
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = Math.max(0.05, (hi - lo) * 0.18); lo -= pad; hi += pad;
  const x = k => L + (ks.indexOf(k) / Math.max(1, ks.length - 1)) * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [0, 1, 2, 3].map(i => lo + (hi - lo) * (i / 3));
  const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 5}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="var(--tx3)" font-family="var(--mono)">${v.toFixed(2)}%</text>`).join('');
  const xl = ks.map(k => `<text x="${x(k).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--tx3)" font-family="var(--mono)">${esc(k.toUpperCase())}</text>`).join('');
  const paths = [...lines].reverse().map(([n, c, col, dash, w]) => {
    const pts = c.pts.filter(p => ks.includes(p.k));
    return `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(p.v).toFixed(1)}`).join('')}" fill="none" stroke="${col}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}><title>${esc(n)} (${esc(c.date)})</title></path>`;
  }).join('');
  const dots = curve.now.pts.map(p => `<circle cx="${x(p.k).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.2" fill="var(--tx)"><title>${esc(p.k.toUpperCase())} ${p.v.toFixed(2)}% (${esc(p.asOf)})</title></circle>`).join('');
  const leg = lines.map(([n, c, col, dash]) => `<span style="display:inline-flex;align-items:center;gap:6px"><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke="${col}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>${esc(n)} <span class="muted mono">${esc(String(c.date).slice(5))}</span></span>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="US Treasury curve now, 5 sessions ago and 20 sessions ago">${grid}${xl}${paths}${dots}</svg><div style="display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--tx2);margin-top:4px">${leg}</div>`;
}

const dMon = d => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** " Most of that came on one day: ..." when one session is most of the 20-session change, so the Fed path panel's 28-calendar-day window can be read beside it. */
export function oneDayText(rb) {
  const ten = rb?.tenors?.find(t => t.k === '10y'), two = rb?.tenors?.find(t => t.k === '2y'), b = bigDayOf(ten?.recent, ten?.from20d); if (!b) return '';
  const b2 = bigDayOf(two?.recent, two?.from20d), after = (ten.recent.at(-1)[1] - ten.recent.find(p => p[0] === b.date)[1]) * 100;
  // the other panel's window starts 28 calendar days before the newest print: the warning is only true when the big day is before that (1 Jan 2027: it stood under a 31 Dec jump the window holds)
  const last = ten.recent.at(-1)[0], from28 = new Date(Date.parse(`${String(last).slice(0, 10)}T12:00:00Z`) - 28 * 864e5).toISOString().slice(0, 10), out28 = b.date <= from28;
  return ` Most of that came on one day, ${dMon(b.date)}: the 10-year moved ${bpWhole(b.bp)}${b2?.date === b.date ? ` and the 2-year ${bpWhole(b2.bp)}` : ''}.${String(last).slice(0, 10) > b.date ? ` Since that close the 10-year is ${bpWhole(after)}${out28 ? `, which is why a window that starts on or after ${dMon(b.date)} (the 28-calendar-day one on the Fed path panel) can read "barely moved"` : ''}.` : ''}`;
}
const ageChip = (asOf, age) => (age != null && age > STALE_DAYS ? ` <span class="chip gold" title="last print ${defEsc(asOf)}">${age} calendar days old</span>` : '');
const dim = age => (age != null && age > STALE_DAYS ? ' style="opacity:.55"' : '');

/**
 * The whole board. rb = /api/rates-board, fp = the terminal's E['fed-path'], gy = E['global-yields'].
 * h = { esc, spk, sgn } from the page; defaults make it testable on its own.
 * h.part (2026-12-29, page order): 'curve' = the curve and the 10-year gap, with the slopes folded (top of Curve & yields; h.say = the curve board's sentence,
 * h.lines = the fold bars' previews); 'policy' = the two Fed-path cards folded (inside the Fed path fold of Rates & central banks); left out = the whole board.
 */
export function boardHtml(rb, fp, gy, h = {}) {
  if (!rb?.ok) return '';
  // 2026-12-29: 5d / 20d = 5 and 20 trading sessions, the board's own chg5d / chg20d (the core rates read's d5 / d20, one definition site-wide). Until
  // then this view drew the 7- and 28-calendar-day fields (chg7d / chg28d) in their place, which is how the 2y read +11bp here and +16bp on the rates read.
  rb = { ...rb, tenors: rb.tenors ?? [], slopes: rb.slopes ?? [] };
  const t2w = rb.tenors.find(t => t.k === '2y') ?? rb.tenors[0];
  const esc = h.esc ?? defEsc, sgn = h.sgn ?? defSgn, spk = h.spk ?? (() => '');
  const bp = bpWhole;
  const pct = (p, n) => (p == null ? '–' : `${p}<span class="muted" style="font-size:10px"> n${n}</span>`);
  const zq = fp?.ok ? fp.zq : null;
  const path = zq?.meetings?.length ? fedPathRows(zq, rb) : null;
  const rec = reconcile(rb, path);
  const gaps = gapStrip(gy?.rows);

  const cur = h.part === 'curve', pv = v => (v == null || !Number.isFinite(+v) ? '–' : `${Math.round(+v) > 0 ? '+' : Math.round(+v) < 0 ? '−' : ''}${(Math.abs(Math.round(+v)) / 100).toFixed(2)}`);   // the Curve page speaks in points
  const tenorCells = rb.tenors.map(t => `<div${dim(t.ageDays)}><span class="lbl">${esc(t.k.toUpperCase())}${(d => (d && d !== rb.asOf ? ` · ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''))(rb.curve?.now?.pts?.find(p => p.k === t.k)?.asOf)}</span><div class="mono" style="font-size:20px">${t.level.toFixed(2)}%</div><div class="muted mono" style="font-size:11.5px">${cur ? `day ${pv(t.chg1d)} · week ${pv(t.chg5d)} · month ${pv(t.chg20d)}` : `1d ${bp(t.chg1d)} · 5d ${bp(t.chg5d)} · 20d ${bp(t.chg20d)}`}</div></div>`).join('');
  const curveCard = `<div class="card"><div class="ch"><span class="lbl">US Treasury curve</span><span class="r muted">newest figure ${esc(rb.asOf)}${ageChip(rb.asOf, rb.tenors[0]?.ageDays)}</span></div>
${cur ? '<div class="grid g2" style="align-items:center">' : ''}<div class="grid g4"${h.part === 'curve' ? ' style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:18px 10px"' : ''}>${tenorCells}</div>
<div style="margin-top:10px">${curveSvg(oneDate(rb.curve, rb.tenors), esc)}</div>${cur ? '</div>' : ''}${(c => (c !== rb.curve ? `<p class="muted" style="font-size:12px;margin:4px 0 0">The line is for ${esc(new Date(`${c.now.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }))}, the last day with all four figures. A newer figure above is not on it yet.</p>` : ''))(oneDate(rb.curve, rb.tenors))}
${cur ? '<details class="muted" style="font-size:12px;margin-top:6px"><summary>How these are measured</summary>' : ''}<p class="muted" style="font-size:12px">Constant-maturity yields, daily (FRED H.15), so the last print is the prior close. 5d and 20d are 5 and 20 trading sessions${t2w?.from5d && t2w?.from20d ? ` (from ${esc(t2w.from5d)} and ${esc(t2w.from20d)} to ${esc(t2w.asOf ?? rb.asOf)})` : ''}: the site's one 5-day and 20-day change for yields, the same figures as the Rates overnight card, the Chain chips and the curve card.</p>${cur ? '</details>' : ''}</div>`;

  const slopeRows = rb.slopes.map(s => `<tr${dim(s.ageDays)}><td><b>${esc(s.k)}</b> <span class="muted">${esc(s.label)}</span>${s.inverted ? ' <span class="chip dn">inverted</span>' : ''}</td><td class="n mono">${bp(s.bp)}</td><td class="n mono">${bp(s.chg1d)}</td><td class="n mono">${bp(s.chg5d)}</td><td class="n mono">${bp(s.chg20d)}</td><td class="n mono">${pct(s.pct1y, s.n1y)}</td><td class="n mono">${pct(s.pct5y, s.n5y)}</td><td>${spk(s.spark, 90, 22)}</td></tr>`).join('');
  const slopeCard = `<div class="card"><div class="ch"><span class="lbl">Slopes · where each sits in its own history</span><span class="r muted">${esc(rb.slopes[0]?.asOf ?? '')}${ageChip(rb.slopes[0]?.asOf, rb.slopes[0]?.ageDays)}</span></div>
<div class="scroll"><table><thead><tr><th>Slope</th><th class="n">Now</th><th class="n">1d</th><th class="n">5d</th><th class="n">20d</th><th class="n">1y pct</th><th class="n">5y pct</th><th>60 prints</th></tr></thead><tbody>${slopeRows}</tbody></table></div>
<p class="muted" style="font-size:12px">Slope = the longer yield minus the shorter, in basis points: a positive 5-day change is a steepening, a negative one a flattening. Percentiles are the share of daily prints in the ${esc(rb.window?.pct1y ?? 'trailing 1 year')} and the ${esc(rb.window?.pct5y ?? 'trailing 5 years')} (n = prints used) that sat at or below today's value.</p></div>`;

  const ev = [chipFor('stir-wide-scan', 'The Fed-path slope as a lead: it led EURUSD, DAX, silver and AUD by 15 minutes to 2 hours in discovery; on untouched data it was below one spread.'), chipFor('cog-rate-futures-other-tests', 'The meeting-month strip as a Nasdaq lead: it carried nothing forward.')].filter(Boolean).join('');
  const stamp = `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)"><span class="lbl">Evidence Book</span>${ev}<span class="muted" style="font-size:11.5px">Context, not a signal. The 15-minute lead is a banked null and nothing here tests a daily repricing.</span></div>`;

  let pathCard = '';
  if (path?.rows?.length) {
    const r = path.rows, hz = path.horizons;
    const wk = path.week;
    // 2026-12-29: the same 5-session change as the Rates overnight card and the Chain (it read -1bp here beside +4bp there while it counted 7 calendar days)
    const wkTitle = wk.from ? `the yields' change over 5 trading sessions, ${wk.from} to ${wk.to ?? 'the last print'}: the site's one 5-day change for yields` : "the yields' change over 5 trading sessions";
    const rowsHtml = r.map(m => `<tr><td class="mono">${esc(m.meeting)}${m.thin ? ' <span class="chip gold" title="that contract traded almost nothing; the price is stale">thin</span>' : ''}</td><td class="n mono ${m.moveBp > 0 ? 'up' : m.moveBp < 0 ? 'dn' : ''}">${bp(m.moveBp)}</td><td class="n mono">${m.probPct != null ? `${Math.round(Math.abs(m.probPct))}%` : '–'} ${esc(m.direction ?? '')}</td><td class="n mono">${bp(m.cumBp)}</td><td class="n mono muted">${bp(m.weekAgoMoveBp)}</td><td class="n mono ${m.dMoveBp > 0 ? 'up' : m.dMoveBp < 0 ? 'dn' : ''}">${bp(m.dMoveBp)}</td></tr>`).join('');
    const hzHtml = hz.map(x => `<tr><td><b>Priced ${esc(x.label)}</b> <span class="muted mono">${esc(x.meeting)}</span>${x.thin ? ' <span class="chip gold" title="a contract on the way to this meeting traded almost nothing">thin</span>' : ''}</td><td class="n mono">${sgn(x.steps, 1)} steps</td><td class="n mono muted">${x.weekAgoSteps != null ? `${sgn(x.weekAgoSteps, 1)} a week ago` : '–'}</td><td class="n mono">${x.dSteps != null ? `${sgn(x.dSteps, 1)} on the week` : '–'}</td></tr>`).join('');
    pathCard = `<div class="card"><div class="ch"><span class="lbl">Policy path beside the curve · fed funds futures</span><span class="r muted">${esc(String(path.asOf ?? '').slice(0, 10))}</span></div>
<div class="scroll"><table><thead><tr><th>Meeting</th><th class="n" title="what is priced at this meeting alone">This meeting</th><th class="n">Odds</th><th class="n" title="the running total priced by this meeting">Cumulative</th><th class="n" title="what was priced at this meeting alone a week ago">This meeting, a week ago</th><th class="n" title="the change over a week in what is priced at this meeting alone; the meeting board's 1w column is the change in the running total">Its change</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
${hz.length ? `<div class="scroll" style="margin-top:8px"><table><tbody>${hzHtml}</tbody></table></div>` : ''}
<div class="grid g4" style="margin-top:10px"><div title="${esc(wkTitle)}"><span class="lbl">2Y, 5 sessions</span><div class="mono" style="font-size:18px">${bp(wk.y2)}</div></div><div title="${esc(wkTitle)}"><span class="lbl">10Y, 5 sessions</span><div class="mono" style="font-size:18px">${bp(wk.y10)}</div></div><div title="${esc(wkTitle)}"><span class="lbl">2s10s, 5 sessions</span><div class="mono" style="font-size:18px">${bp(wk.s2s10)}</div></div><div><span class="lbl">Path vs a week ago</span><div class="mono" style="font-size:18px">${hz[0]?.dSteps != null ? `${sgn(hz[0].dSteps, 1)} steps` : '–'}</div></div></div>
<p class="muted" style="font-size:12px">A step is 25bp. Hikes green, cuts red, as on every rates board. This sets the repricing of the policy path and the 5-session move in the 2Y, 10Y and 2s10s${wk.from ? ` (${esc(wk.from)} to ${esc(wk.to ?? '')})` : ''} side by side: it does not say one caused the other, and only one week of per-meeting history is served, so there is no correlation to show.${r.some(m => Math.abs(m.probPct ?? 0) > 100) ? ' Odds above 100% mean more than one step is priced.' : ''}${path.thinAny || r.some(m => m.thin) ? ' The back half of the strip trades thinly and is flagged.' : ''}</p>${stamp}</div>`;
  } else {
    pathCard = `<div class="card"><div class="ch"><span class="lbl">Policy path beside the curve · fed funds futures</span></div><p class="muted">The per-meeting fed funds futures strip is not loaded (it is pulled nightly from the laptop). The curve and slopes above stand on their own.</p>${stamp}</div>`;
  }

  const recCard = rb.policy ? `<div class="card"><div class="ch"><span class="lbl">Two measures of "policy priced in"</span><span class="r muted">${esc(rb.policy.twoYearAsOf)}</span></div>
<div class="grid g4"><div><span class="lbl">2Y proxy</span><div class="mono" style="font-size:20px">${sgn(rec.proxy, 1)} steps</div><div class="muted" style="font-size:11.5px">2Y ${rb.policy.twoYear.toFixed(2)}% vs fed funds ${rb.policy.effr.toFixed(2)}% = ${bp(rb.policy.gapBp)} · ${esc(rb.policy.direction)}</div></div>
<div><span class="lbl">Futures strip</span><div class="mono" style="font-size:20px">${rec.strip != null ? `${sgn(rec.strip, 1)} steps` : '–'}</div><div class="muted" style="font-size:11.5px">${rec.stripLabel ? esc(rec.stripLabel) : 'not loaded'}${path?.thinAny ? ' · later meetings thin' : ''}</div></div>
<div><span class="lbl">Difference</span><div class="mono" style="font-size:20px">${rec.diff != null ? `${sgn(rec.diff, 1)} steps` : '–'}</div></div></div>
<p class="muted" style="font-size:12px">They measure different things and are not meant to match. The 2-year proxy is an average over two years and carries term premium; the futures strip is a decision-by-decision path about a year out and is only reliable for the first few meetings. A gap between them says where the market's two-year view differs from the nearer path, not that either is wrong.</p></div>` : '';

  // a gap dated before today's US yield shows the two yields it is made of: the UK's +5bp (17 Dec, US 4.99%) read as wrong beside two equal 5.04% levels
  const usNow = (gy?.rows ?? []).find(r => r.ccy === 'USD')?.y10, y10Of = Object.fromEntries((gy?.rows ?? []).map(r => [r.ccy, r]));
  const legs = g => { const r = y10Of[g.ccy]; if (!r || r.y10 == null || r.gap10ToUs == null) return ''; const own = r.gap10Own ?? r.y10, us = r.gap10Us ?? r.y10 - r.gap10ToUs / 100; return Math.abs(us - usNow) < 0.005 && Math.abs(own - r.y10) < 0.005 ? '' : `<div class="muted" style="font-size:10px">${own.toFixed(2)}% − US ${us.toFixed(2)}% that day</div>`; };
  const waitTag = g => { const w = waitReason(g.ccy, g.asOf); return w && !/^(?:holiday gap|late print)$/.test(w.word) ? ` <span class="chip gold" title="${esc(w.why)}">${esc(w.word)}</span>` : ''; };
  const gapCard = gaps.length ? `<div class="card"><div class="ch"><span class="lbl">10-year gap to Treasuries</span><span class="r muted">the 10-year of the Global yields board</span></div><div class="scroll"><table><thead><tr><th>Country</th><th class="n">Gap</th><th class="n">20d change</th></tr></thead><tbody>${gaps.map(g => `<tr title="${esc(`${g.short} 10-year against the US 10-year on the same day${g.asOf ? `, ${g.asOf}` : ''}`)}"><td><b>${esc(g.short)}</b> <span class="muted">${esc(g.ccy)}${g.asOf ? ` · ${esc(g.asOf)}` : ''}</span>${waitTag(g)}</td><td class="n mono">${bp(g.gapBp)}${legs(g)}</td><td class="n mono ${g.chg20d > 0 ? 'up' : g.chg20d < 0 ? 'dn' : ''}">${bp(g.chg20d)}${g.own20d != null && g.us20d != null && g.us20d !== g.usRow20d ? `<div class="muted" style="font-size:10px">its own ${bp(g.own20d)}, the US ${bp(g.us20d)} over the same days</div>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:12px">The country's 10-year yield minus the US 10-year on the same day (the date on the row). A widening gap in a currency's favour is green. The days each row counts are the ones both countries published, so the US part can start from a different day than the US figures above and come out different. Descriptive: tested here as a same-window link only, with no forward lead (see the chain).</p></div>` : '';

  // the picture first: how much less (or more) each country pays than the US for ten years, and which way the gap went over the month (the table below it, folded)
  const NM = { EUR: 'Germany', GBP: 'The UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Switzerland' }, mx = Math.max(0.01, ...gaps.map(g => Math.abs(g.gapBp ?? 0)));
  const gapPic = gaps.length ? `<div class="card"><div class="ch"><span class="lbl">What each country pays for ten years, against the US</span></div><div class="gpx">${[...gaps].sort((a, b) => (b.gapBp ?? 0) - (a.gapBp ?? 0)).map(g => { const v = g.gapBp, w = (Math.abs(v) / mx * 100).toFixed(0), c = g.chg20d, d = Math.abs(Math.round(c ?? 0)); return `<div class="gpx-r"><b>${esc(NM[g.ccy] ?? g.short)}</b><span class="gpx-t"><i style="width:${w}%;background:${v < 0 ? 'var(--pur2)' : 'var(--gold)'}"></i></span><span>${Math.abs(v) < 10 ? 'about the same' : `${(Math.abs(v) / 100).toFixed(2)} points ${v < 0 ? 'less' : 'more'}`}<small>${c == null ? '' : d < 3 ? 'little changed in a month' : `${c < 0 ? 'lost' : 'gained'} ${(d / 100).toFixed(2)} on the US in a month`}${g.asOf ? ` · ${dMon(g.asOf)}` : ''}</small></span></div>`; }).join('')}</div><p class="muted" style="font-size:12.5px;margin:8px 0 0">A country that gains on the US usually sees its currency helped; one that loses, hurt. Money likes the better-paid bond.</p></div>` : '';
  // the opening is two sentences and the day's split (2027-01-02); the shape of the curve and the month sit with the figures, one press away
  const ss = String(h.plain ?? '').split(/(?<=\.)\s+(?=[A-Z])/), lead2 = h.plain ? ss.slice(0, 2).join(' ') : null, rest = h.plain ? ss.slice(2).join(' ') : '';
  if (h.part === 'curve') return `<div class="sec" style="margin-top:0" data-jump="US curve today"><h2>The US curve today</h2><span class="lbl">the Treasury curve against a week and a month ago, and each country's 10-year against it · description, not a signal</span></div>
${h.plain || h.say ? `<div class="card bv-say"><p>${esc(lead2 ?? `${h.say}${oneDayText(rb)}`)}${h.daySplit ? ` ${esc(h.daySplit)}` : ''}</p>${h.plain && (h.say || rest) ? `<details class="muted" style="font-size:12.5px;margin-top:6px"><summary>The shape of the curve, the month and the figures</summary>${rest ? `<p style="font-size:13.5px;margin:6px 0 0">${esc(rest)}</p>` : ''}<p style="font-size:12.5px;margin:6px 0 0">${esc(h.say ?? '')}${esc(oneDayText(rb))}</p></details>` : ''}</div>` : ''}
<div style="margin-top:14px">${curveCard}</div><div class="grid g2" style="margin-top:0;align-items:start">${gapCard ? cardFold('gap10table', 'Each country\u2019s 10-year against the US, with the two yields behind each gap (the picture is in Global yields below)', gapPic + gapCard, '') : ''}${cardFold('usslopes', 'Slopes of the US curve · same figures as "Where each slope sits" below, with the one-year rank', slopeCard, h.lines?.usslopes ?? '')}</div>`;
  if (h.part === 'policy') return `${cardFold('fedcurverows', 'Fed meeting rows beside the week in the curve · same figures, another view', pathCard, path?.rows?.[0] ? `next: ${path.rows[0].meeting}, ${bp(path.rows[0].moveBp)} priced` : '')}${recCard ? cardFold('policysteps', 'Two measures of "policy priced in": the 2-year yield and the futures', recCard, `2-year ${sgn(rec.proxy, 1)} steps${rec.strip != null ? ` · futures ${sgn(rec.strip, 1)} steps` : ''} · ${rb.policy.twoYearAsOf}`) : ''}`;
  return `<div class="sec"><h2>Rates &amp; policy</h2><span class="lbl">the Treasury curve, its slopes against their own history, and the priced Fed path beside them · context, not a signal</span></div>
<div class="grid g2">${curveCard}${slopeCard}</div>
<div style="margin-top:14px">${pathCard}</div>
<div class="grid g2" style="margin-top:14px">${recCard}${gapCard}</div>`;
}
