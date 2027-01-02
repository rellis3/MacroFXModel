// js/fundingRead.js — the daily/weekly funding & leverage read (the live side of the feature-store
// funding archive, plans/FEATURE_MANIFEST.json group funding_archive).
//
// WHY: C.OG's point (2026-10-20): the value is a deep daily/weekly archive, not the quarterly BIS file.
// This reads the same series every day and says where each sits against its own history:
//   dollar shortage   Fed central-bank swap lines drawn (SWPT)
//   plumbing          SOFR − IORB, SOFR volume (repo size), ON RRP buffer, bank reserves
//   leverage          CFTC leveraged-fund net Treasury futures (2Y+5Y+10Y+bond, $bn face): the basis trade
//   offshore dollars  foreign banks' net due to head offices (H.8), foreign-official Treasury custody (H.4.1)
//
// EVIDENCE: none of these is tested as a forecast yet (funding-stress, the SOFR-above-floor episode test, is
// UNDERPOWERED, re-run 2026-12-27). So every state here is a DESCRIPTION -- where the number sits in its own history -- and no
// composite score is built. Pure functions + fetchers that take fetchImpl; no DOM.

import { usFetch, URLS } from './core/usOfficial.js';   // the one door to the US official sources (core layer 0): the CFTC

export const FRED_SERIES = {
  swaplines: { id: 'SWPT', from: '2008-01-01', scale: 1 / 1000, unit: '$bn' },          // $mn -> $bn
  sofr: { id: 'SOFR', from: '2018-04-01', scale: 1, unit: '%' },
  iorb: { id: 'IORB', from: '2021-07-29', scale: 1, unit: '%' },
  sofrVol: { id: 'SOFRVOL', from: '2018-04-01', scale: 1, unit: '$bn' },
  rrp: { id: 'RRPONTSYD', from: '2014-01-01', scale: 1, unit: '$bn' },
  reserves: { id: 'WRESBAL', from: '2008-01-01', scale: 1 / 1000, unit: '$bn' },            // $mn -> $bn
  netDueForeign: { id: 'NDFFRIW027SBOG', from: '2008-01-01', scale: 1, unit: '$bn' },
  custodyUst: { id: 'WMTSECL1', from: '2008-01-01', scale: 1 / 1000, unit: '$bn' },      // $mn -> $bn
  // the plumbing read (buildPlumbingRead, 2026-12-18): is the Fed adding, and is anyone using its tap
  srf: { id: 'RPONTSYD', from: '2021-07-29', scale: 1, unit: '$bn' },                    // Standing Repo Facility take-up, $bn
  fedBills: { id: 'WSHOBL', from: '2008-01-01', scale: 1 / 1000, unit: '$bn' },          // Fed's Treasury bills held outright, $mn -> $bn
  tga: { id: 'WTREGEN', from: '2008-01-01', scale: 1 / 1000, unit: '$bn' },              // Treasury General Account (H.4.1 week average), $mn -> $bn
};

const C = 'CHICAGO BOARD OF TRADE';
// Same legs as the feature store's tff_lev_ust_notional; a week counts only when every leg reported.
export const UST_LEGS = [
  { names: [`UST 2Y NOTE - ${C}`, `2-YEAR U.S. TREASURY NOTES - ${C}`], face: 200000 },
  { names: [`UST 5Y NOTE - ${C}`, `5-YEAR U.S. TREASURY NOTES - ${C}`], face: 100000 },
  { names: [`UST 10Y NOTE - ${C}`, `10-YEAR U.S. TREASURY NOTES - ${C}`], face: 100000 },
  { names: [`UST BOND - ${C}`, `U.S. TREASURY BONDS - ${C}`], face: 100000 },
];

/** Map<date,value> or [{date,value}] -> sorted [{date,value}] */
export function toPoints(x) {
  const arr = x instanceof Map ? [...x.entries()].map(([date, value]) => ({ date, value })) : (x ?? []);
  return arr.filter(p => p && p.date && Number.isFinite(p.value)).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Percentile (0-100) of v within xs (share of history at or below v). */
export function pctile(xs, v) {
  if (!xs.length || !Number.isFinite(v)) return null;
  let le = 0; for (const x of xs) if (x <= v) le++;
  return Math.round(le / xs.length * 100);
}

/** Value about `days` calendar days before the last point (the latest point on or before that date). */
export function valueDaysAgo(pts, days) {
  if (!pts.length) return null;
  const cut = new Date(Date.parse(pts.at(-1).date + 'T00:00:00Z') - days * 86400e3).toISOString().slice(0, 10);
  for (let i = pts.length - 1; i >= 0; i--) if (pts[i].date <= cut) return pts[i];
  return null;
}

/** Difference series a − b on common dates (×mult). */
export function diffSeries(a, b, mult = 1) {
  const m = new Map(b.map(p => [p.date, p.value]));
  return a.filter(p => m.has(p.date)).map(p => ({ date: p.date, value: (p.value - m.get(p.date)) * mult }));
}

function stat(pts, { changeDays = 28 } = {}) {
  if (!pts.length) return null;
  const last = pts.at(-1), ago = valueDaysAgo(pts, changeDays);
  return { date: last.date, value: last.value, change: ago ? last.value - ago.value : null, changeDays,
           pctile: pctile(pts.map(p => p.value), last.value), since: pts[0].date, n: pts.length };
}

export const ord = n => (n == null ? '–' : `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}`);
const f1 = v => (v == null ? '–' : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
const sg = (v, d = 0) => (v == null ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(d)}`);

/**
 * Build the read. `series` keys: swaplines, sofr, iorb, sofrVol, rrp, reserves, netDueForeign, custodyUst
 * (points already in display units) and ustLev ([{date,value}] $bn, negative = net short).
 */
const FRESH_DAYS = 28;                  // a structural state flags only when it is new within 4 weeks
const RESERVES_WINDOW_DAYS = 5 * 365;   // reserves percentile window (same 5 years as the liquidity board)
export function buildFundingRead(series = {}, { now = Date.now(), basis = null } = {}) {
  const P = k => toPoints(series[k]);
  const items = [];
  const add = (o) => { if (o.stat) items.push(o); };

  const sw = stat(P('swaplines'));
  add({ id: 'swaplines', group: 'Dollar shortage', label: 'Fed swap lines drawn', unit: '$bn', stat: sw,
        state: !sw ? null : sw.value >= 5 ? 'stress' : sw.value >= 1 && (sw.change ?? 0) > 0 ? 'watch' : 'quiet',
        text: sw && `${bnTxt(sw.value)} drawn${sw.change != null ? ` (${sg(sw.change, 1)} over 4w)` : ''}`
              + (sw.value >= 5 ? ': foreign central banks are borrowing dollars from the Fed (2008, 2011, 2020 shape)' : ': no offshore dollar shortage showing') });

  const spread = diffSeries(P('sofr'), P('iorb'), 100);
  const sp = stat(spread, { changeDays: 7 }); if (sp) sp.value = Math.round(sp.value * 10) / 10;   // 4.999999999999982 read "normal" beside the same +5bp called tight one step down (1 Jan 2027)
  add({ id: 'sofrIorb', group: 'Plumbing', label: 'SOFR − IORB', unit: 'bp', stat: sp,
        state: !sp ? null : sp.value >= 5 ? 'tight' : sp.value <= -5 ? 'flush' : 'normal',
        text: sp && `${sg(sp.value)}bp (${ord(sp.pctile)} pct since ${sp.since.slice(0, 4)})${sp.value >= 5 ? ': repo trading above the Fed floor, mostly calendar: month-end / mid-month (not shown to be a stress signal: our test was too small to tell, funding-stress)' : ''}` });

  const svPts = P('sofrVol'), sv = stat(svPts);
  const svAgo = sv && valueDaysAgo(svPts, FRESH_DAYS);
  const svAgoPct = svAgo ? pctile(svPts.filter(p => p.date <= svAgo.date).map(p => p.value), svAgo.value) : null;
  add({ id: 'sofrVol', group: 'Plumbing', label: 'SOFR volume (repo size)', unit: '$bn', stat: sv,
        state: !sv ? null : sv.pctile >= 95 ? 'record' : 'normal',
        fresh: !!sv && sv.pctile >= 95 && !(svAgoPct >= 95),
        text: sv && `$${(sv.value / 1000).toFixed(2)}tn a day (${ord(sv.pctile)} pct${sv.change != null ? `, ${sg(sv.change)}bn over 4w` : ''})${sv.pctile >= 95 ? ': near the largest repo market on record, i.e. leverage financed overnight' : ''}` });

  // ranked over the last 1,260 daily prints (five years), the same window and count as the Fed liquidity board, the state rows and the macro regime line: this row said 14th
  // (since 2014) while they said 10th for one daily series (2026-12-29)
  const rrPts = P('rrp'), rr = stat(rrPts.slice(-1260)), rrAgo = rr && valueDaysAgo(rrPts, FRESH_DAYS);
  add({ id: 'rrp', group: 'Plumbing', label: 'Fed overnight reverse repo (excess cash buffer)', unit: '$bn', stat: rr,
        state: !rr ? null : rr.value < 50 ? 'buffer gone' : 'buffer',
        fresh: !!rr && rr.value < 50 && !(rrAgo && rrAgo.value < 50),
        text: rr && `${bnTxt(rr.value)}${rr.value < 50 ? ': the money-fund cash buffer is used up, so further drains hit bank reserves directly' : ''}` });

  // the emergency tap beside the other rows (panel review, 1 Jan 2027): step 4 of the read quotes it and the table did not hold it. It describes; it never flags (a month-end use is the calendar)
  const sf = stat(P('srf'));
  add({ id: 'srf', group: 'Plumbing', label: 'Standing repo facility (the Fed\u2019s emergency tap)', unit: '$bn', stat: sf, state: sf ? (sf.value >= 1 ? 'in use' : 'not used') : null,
        text: sf && `${bnTxt(sf.value)} on ${sf.date}${sf.value >= 1 ? ': real use has come at month-end and year-end' : ''}` });

  // Ranked against the last 5 years (as the liquidity board does), not since 2008: reserves were tens of billions
  // before QE1, so the 10th pct since 2008 (about $1.0tn) sat below anything seen since 2019 and "low" could not fire.
  const rsAll = P('reserves'), rsCut = rsAll.length ? new Date(Date.parse(rsAll.at(-1).date + 'T00:00:00Z') - RESERVES_WINDOW_DAYS * 86400e3).toISOString().slice(0, 10) : '';
  const rs = stat(rsAll.filter(p => p.date >= rsCut));
  add({ id: 'reserves', group: 'Plumbing', label: 'Bank reserves at the Fed', unit: '$bn', stat: rs, state: rs ? (rs.pctile <= 10 ? 'low' : 'normal') : null,
        text: rs && `$${(rs.value / 1000).toFixed(2)}tn (${sg(rs.change)}bn over 4w, ${ord(rs.pctile)} pct since ${rs.since.slice(0, 4)})` });

  const lv = stat(toPoints(series.ustLev));
  const lvShortPct = lv ? 100 - lv.pctile : null;     // share of history with a SMALLER short (more negative = bigger)
  add({ id: 'basisTrade', group: 'Leverage', label: 'Leveraged funds, net Treasury futures (basis-trade size)', unit: '$bn', stat: lv,
        state: !lv ? null : lv.pctile <= 5 ? 'record short' : lv.pctile <= 20 ? 'large short' : 'normal',
        text: lv && `${lv.value < 0 ? 'net short' : 'net long'} $${Math.abs(lv.value).toFixed(0)}bn face (2Y+5Y+10Y+bond; ${lv.change != null ? `${sg(lv.change)}bn over 4w; ` : ''}bigger than ${lvShortPct}% of weeks since ${lv.since.slice(0, 4)})`
              + (lv.pctile <= 5 ? ': a record basis trade, financed in repo; an unwind is what spiked Treasury vol in March 2020 and April 2025' : '') });

  const nd = stat(P('netDueForeign'));
  add({ id: 'netDueForeign', group: 'Offshore dollars', label: "Foreign banks' net due to head offices (US branches)", unit: '$bn', stat: nd, state: nd ? 'level' : null,
        text: nd && `$${f1(nd.value)}bn${nd.change != null ? ` (${sg(nd.change)}bn over 4w: ${nd.change > 0 ? 'branches owe head offices more, dollars flowing into the US' : 'branches sending dollars back to head offices abroad'})` : ''}` });

  const cu = stat(P('custodyUst'));
  add({ id: 'custodyUst', group: 'Offshore dollars', label: 'Foreign official Treasury holdings at the Fed', unit: '$bn', stat: cu,
        state: !cu ? null : (cu.change ?? 0) < -30 ? 'selling' : 'steady',
        text: cu && `$${(cu.value / 1000).toFixed(2)}tn (${sg(cu.change)}bn over 4w)${(cu.change ?? 0) < -30 ? ': reserve managers selling Treasuries, often to defend a currency or raise dollars' : ''}` });

  // 'buffer gone' (RRP) and 'record' (SOFR volume) are structural states: RRP has been under $50bn since 2026-01 and
  // repo volume trends up with Treasury supply, so as standing flags they held the World stress funding tile red.
  // They stay as descriptions and count as flags only in the first FRESH_DAYS after the state began.
  const flags = items.filter(i => ['stress', 'watch', 'tight', 'low', 'record short', 'selling'].includes(i.state)
    || (['record', 'buffer gone'].includes(i.state) && i.fresh)).map(i => i.id);
  return { builtAt: new Date(now).toISOString(), items, flags, plumbing: buildPlumbingRead(series, { basis }),
           evidence: 'not shown as forecasts (funding-stress re-run 2026-12-27: too small to tell); descriptions against each series\' own history' };
}

// ── THE PLUMBING READ (owner, 2026-12-18) ──────────────────────────────────────────────────────────────────────
// WHY: the 18 Dec morning briefing said "the Fed's reverse repo buffer is nearly empty". True, but half the story: the
// Fed can create reserves, and what matters is whether the cash is created AND reaches where it is needed. The read
// follows the cash along the chain, one step each, so a stock number never goes out without the flow and price around it:
//   1 how much cash   reserves (direction over 4 weeks) and the reverse repo pot
//   2 is the Fed adding   its Treasury bill holdings, and the Treasury's cash account (falling adds reserves)
//   3 is it getting through   SOFR against IORB, each above-floor day labelled when it is a month-end or mid-month date
//   4 the emergency tap   Standing Repo Facility take-up
//   5 offshore dollars   Fed swap lines and the cross-currency basis
// EVIDENCE: description only. funding-stress (Evidence Book) is UNDERPOWERED (re-run 2026-12-27): away from month-end, SOFR above the floor
// gave 37 episodes, 15 of them on the 14th-18th, none wider than control; real facility draws of $1bn or more gave 11 episodes, under the
// floor of 20. Step 4 counts a day as used only from $1bn, the same threshold. No step is a
// warning or a forecast; the calendar labels are there so a reader can see the routine kind.
const iso = ms => new Date(ms).toISOString().slice(0, 10);
function monthWeekdays(y, m) {
  const out = [];
  for (let d = 1; d <= 31; d++) { const t = Date.UTC(y, m, d), x = new Date(t); if (x.getUTCMonth() !== m) break; if (x.getUTCDay() % 6) out.push(iso(t)); }
  return out;
}
/** The funding calendar a date sits on: 'month-end' / 'quarter-end' / 'year-end' (last two or first two weekdays of a month), 'mid-month tax and settlement date' (14th-18th), else null. */
export function fundingCalendar(date) {
  const t = Date.parse(`${date}T00:00:00Z`); if (!Number.isFinite(t)) return null;
  const x = new Date(t), m = x.getUTCMonth(), wd = monthWeekdays(x.getUTCFullYear(), m);
  const end = wd.slice(-2).includes(date), start = wd.slice(0, 2).includes(date);
  if (end || start) { const em = end ? m : (m + 11) % 12; return em === 11 ? 'year-end' : em % 3 === 2 ? 'quarter-end' : 'month-end'; }
  const day = x.getUTCDate();
  return day >= 14 && day <= 18 ? 'mid-month tax and settlement date' : null;
}
/** The same label as a reader should see it: the first two weekdays of a month are the turn of the month, not its end (1 Dec read "month-end"). */
export function fundingCalendarSays(date) {
  const c = fundingCalendar(date);
  return c && /-end$/.test(c) && +String(date).slice(8, 10) <= 7 ? c.replace(/-end$/, '-turn') : c;
}
// a balance under $10bn keeps two decimals, rounded half up, the same on every panel (js/marketBoards.js liquidityBoard)
const bnTxt = v => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(2)}tn` : `$${Math.abs(v) < 10 ? (Math.round(v * 100) / 100).toFixed(2) : v.toFixed(0)}bn`);
const sgBn = v => `${v >= 0 ? '+' : '−'}$${Math.abs(v).toFixed(0)}bn`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = d => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`;
const my = d => `${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export const PLUMBING_STEPS = [
  { id: 'amount', question: 'How much cash is there?',
    teach: "The Fed creates bank reserves; the Treasury's cash account and a shrinking Fed balance sheet drain them. With the reverse repo pot used up, any drain now comes straight out of reserves." },
  { id: 'fed', question: 'Is the Fed adding?',
    teach: "Buying Treasury bills is how the Fed adds reserves day to day. A falling Treasury cash account adds reserves too, because that money is spent into the banking system." },
  { id: 'through', question: 'Is the cash getting through?',
    teach: 'Creating cash is not the same as it reaching the market. When reserves flow freely, overnight repo trades below the rate the Fed pays banks on reserves. When it trades above, the cash exists but big banks are not lending it on at the margin, most often on month-end and mid-month dates when their balance sheets are full.' },
  { id: 'tap', question: "Is anyone using the Fed's emergency tap?",
    teach: "The Standing Repo Facility lends cash against Treasuries at a set rate. Firms mostly avoid it, and real use has come at month-end, when the calendar forces them. Here a day counts as used only from $1bn, because the Fed's own small test operations show up in the series too." },
  { id: 'offshore', question: 'Are dollars short abroad?',
    teach: 'Banks abroad borrow dollars through currency swaps; a more negative cross-currency basis means paying extra for them. The number here also holds the rate moves the market expects, so it is not a clean cost. Fed swap lines are the backstop for foreign central banks.' },
];

function plumbingSteps(series, asOf, basis) {
  const P = k => { const p = toPoints(series[k]); return asOf ? p.filter(x => x.date <= asOf) : p; };
  const ch4 = pts => { const l = pts.at(-1), a = l && valueDaysAgo(pts, 28); return l && a ? l.value - a.value : null; };
  const out = {};

  const rs = P('reserves'), rr = P('rrp'), rsL = rs.at(-1), rsCh = ch4(rs), rrL = rr.at(-1);
  if (rsL) {
    let since = null;
    if (rrL && rrL.value < 50) for (let i = rr.length - 1; i >= 0; i--) if (rr[i].value >= 50) { since = rr[i + 1]?.date ?? null; break; }
    const state = rsCh == null ? null : rsCh >= 50 ? 'rising' : rsCh <= -50 ? 'falling' : 'flat';
    out.amount = { state, asOf: rsL.date, text: `Bank reserves ${bnTxt(rsL.value)} on ${dm(rsL.date)}${rsCh != null ? `, ${sgBn(rsCh)} over 4 weeks (${state})` : ''}.`
      + (rrL ? ` The reverse repo pot holds ${bnTxt(rrL.value)}${rrL.date !== rsL.date ? ` on ${dm(rrL.date)}` : ''}${rrL.value < 50 ? ` (all but empty: under $50bn${since ? ` since ${my(since)}` : ''})` : ''}.` : '') };
  }

  const fb = P('fedBills'), tg = P('tga'), fbL = fb.at(-1), fbCh = ch4(fb), tgCh = ch4(tg);
  if (fbL && fbCh != null) {
    const state = fbCh >= 5 ? 'adding' : fbCh <= -5 ? 'shrinking' : 'steady';
    out.fed = { state, asOf: fbL.date, text: `The Fed's Treasury bill holdings ${sgBn(fbCh)} over 4 weeks (${bnTxt(fbL.value)} held on ${dm(fbL.date)}).`
      + (tgCh != null ? ` The Treasury's cash account ${sgBn(tgCh)} over 4 weeks, which ${tgCh < 0 ? 'adds to' : 'drains'} reserves.` : '') };
  }

  const sp = diffSeries(P('sofr'), P('iorb'), 100).map(p => ({ date: p.date, value: Math.round(p.value) }));
  if (sp.length >= 10) {
    const l = sp.at(-1), last10 = sp.slice(-10), above = last10.filter(p => p.value >= 1);
    const onCal = above.filter(p => fundingCalendar(p.date)).length, ordinary3 = last10.filter(p => p.value >= 3 && !fundingCalendar(p.date));
    const a60 = mean(sp.slice(-60).map(p => p.value)), p60 = sp.length >= 120 ? mean(sp.slice(-120, -60).map(p => p.value)) : null, cal = fundingCalendarSays(l.date);
    const state = ordinary3.length >= 2 ? 'tight' : ordinary3.length === 1 ? 'firm' : above.length ? 'at the floor' : 'flowing';
    out.through = { state, asOf: l.date, text: `Overnight borrowing (SOFR) less the rate the Fed pays banks (IORB): ${sg(l.value)}bp on ${dm(l.date)}${cal ? ` (${cal})` : ''}. Last 10 sessions (${dm(last10[0].date)} to ${dm(l.date)}): above the floor on ${above.length}, ${onCal} of them month-end, month-turn or mid-month dates; 3bp or more above on an ordinary day: ${ordinary3.length}.`
      + (p60 != null ? ` Average ${sg(a60, 1)}bp over the last 60 sessions against ${sg(p60, 1)}bp in the 60 before.` : '') };
  }

  const srf = P('srf');
  if (srf.length) {
    const l = srf.at(-1), w = srf.slice(-20), mx = w.reduce((a, b) => (b.value > a.value ? b : a)), used = w.filter(p => p.value >= 1), cal = fundingCalendarSays(mx.date);
    const state = !used.length ? 'unused' : used.every(p => fundingCalendar(p.date)) ? 'used on calendar dates' : 'used on an ordinary day';
    out.tap = { state, asOf: l.date, text: `Standing Repo Facility: ${bnTxt(l.value)} on ${dm(l.date)}. Largest in the last 20 sessions ${bnTxt(mx.value)} on ${dm(mx.date)}${cal ? ` (${cal})` : ''}.` };
  }

  const sw = P('swaplines').at(-1), rows = (basis?.rows ?? []).filter(r => Number.isFinite(r.basis));
  if (sw || rows.length) {
    const worst = rows.length ? rows.reduce((a, b) => (b.basis < a.basis ? b : a)) : null;
    const state = (sw?.value ?? 0) >= 5 || basis?.state === 'dollar squeeze' ? 'short' : basis?.state === 'dollars dear' ? 'dear' : 'normal';
    // the words name whose basis it is when only one of the four is past the line (2026-12-30: DEAR stood over EUR -3, GBP +4 and JPY -7 on the Swiss franc's -38 alone)
    const past = rows.filter(r => r.basis <= -30), only = state === 'dear' && past.length === 1 ? past[0].ccy : null, FULL = { EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', CHF: 'the Swiss franc' };
    out.offshore = { state, ...(only ? { stateSays: `dear against ${FULL[only] ?? only} only` } : {}), asOf: sw?.date ?? null, text: [sw ? `Fed swap lines ${bnTxt(sw.value)} drawn on ${dm(sw.date)}.` : '',
      rows.length ? `Dollar basis plus the rate moves the market expects${/^\d{4}-/.test(String(basis?.asOf ?? '')) ? ` (pulled ${dm(String(basis.asOf).slice(0, 10))})` : ''}: ${rows.map(r => `${r.ccy} ${sg(r.basis)}`).join(', ')}bp (negative = dollars dearer through the forward, or an expected Fed hike)${basis?.state && basis.state !== 'normal' ? `; the colour comes from the most negative, ${worst.ccy}${worst.ccy === 'CHF' ? ', the one row built on a policy rate standing in for the overnight rate, so read it loosely' : ''}` : ''}.` : ''].filter(Boolean).join(' ') };
  }
  return out;
}

/**
 * The five-step plumbing read. series = the funding read's series (display units); basis = the /api/xccy-basis board (optional).
 * Each step carries its state now and a week ago (`changed`), so a programme can speak only when a step moves. The basis has no
 * history here, so step 5's week-ago state uses today's basis: a basis label change alone does not count as a change.
 */
export function buildPlumbingRead(series = {}, { basis = null } = {}) {
  const now = plumbingSteps(series, null, basis);
  const dates = Object.values(now).map(s => s.asOf).filter(Boolean).sort();
  const weekAgo = dates.length ? iso(Date.parse(`${dates.at(-1)}T00:00:00Z`) - 7 * 86400e3) : null;
  const prev = weekAgo ? plumbingSteps(series, weekAgo, basis) : {};
  const steps = PLUMBING_STEPS.filter(s => now[s.id]).map((s, i) => ({ ...s, n: i + 1, ...now[s.id], prev: prev[s.id]?.state ?? null, changed: !!prev[s.id] && prev[s.id].state !== now[s.id].state }));
  if (!steps.length) return null;
  const st = id => steps.find(s => s.id === id)?.state;
  return { asOf: dates.at(-1) ?? null, comparedWith: weekAgo, steps, changed: steps.filter(s => s.changed).map(s => s.id),
    line: `Plumbing: reserves ${st('amount') ?? '–'}; Fed ${st('fed') ?? '–'}; cash getting through: ${st('through') ?? '–'}; emergency tap ${st('tap') ?? '–'}; offshore dollars ${st('offshore') ?? '–'}.`,
    evidence: 'Description only, not a warning or a forecast. Our test of funding stress (funding-stress, re-run 2026-12-27) was too small to tell. SOFR above the floor away from month-end did not come before a wider week on 37 episodes, 15 of them on mid-month tax and settlement dates. Real use of the emergency tap ($1bn or more) has happened 11 times, all since late 2024 and six of them at month-end: too few to say anything about markets.' };
}

/** One line for the brief / Global Read. Context wording only. */
export function fundingLine(read) {
  if (!read?.items?.length) return null;
  const g = id => read.items.find(i => i.id === id);
  const parts = [];
  const sw = g('swaplines'); if (sw) parts.push(`swap lines ${bnTxt(sw.stat.value)} (${sw.state})`);
  const sp = g('sofrIorb'); if (sp) parts.push(`SOFR−IORB ${sg(sp.stat.value)}bp`);
  const rr = g('rrp'); if (rr) parts.push(`RRP ${bnTxt(rr.stat.value)}`);
  const rs = g('reserves'); if (rs) parts.push(`reserves $${(rs.stat.value / 1000).toFixed(2)}tn (${sg(rs.stat.change)}bn 4w)`);
  const lv = g('basisTrade'); if (lv) parts.push(`lev funds net Treasury ${lv.stat.value < 0 ? 'short' : 'long'} $${Math.abs(lv.stat.value).toFixed(0)}bn (${lv.state})`);
  const cu = g('custodyUst'); if (cu?.stat.change != null) parts.push(`foreign official UST ${sg(cu.stat.change)}bn 4w`);
  // the five-step plumbing read rides on the same line (2026-12-19, "a number never travels alone"): every reader of this line (the brief, the weekly newsletter,
  // the Global Read) gets whether the Fed is adding and whether the cash gets through beside the reverse repo and reserves numbers
  const pl = read.plumbing?.line ? ` ${read.plumbing.line}` : '';
  return `Funding & leverage: ${parts.join('; ')}.${pl} Context, untested as a forecast.`;
}

// ── fetchers ─────────────────────────────────────────────────────────────
export async function fetchUstLeverage({ fetchImpl = fetch } = {}) {
  const legs = [];
  for (const leg of UST_LEGS) {
    const got = new Map();
    for (const name of leg.names) {
      const url = URLS.cftc('gpe5-46if', `market_and_exchange_names=${encodeURIComponent(name)}`
        + `&$select=report_date_as_yyyy_mm_dd,lev_money_positions_long,lev_money_positions_short&$limit=5000&$order=report_date_as_yyyy_mm_dd%20ASC`);
      for (const row of await usFetch(url, { as: 'json', timeoutMs: 30_000, label: `CFTC ${name} HTTP`, fetchImpl: fetchImpl === fetch ? undefined : fetchImpl })) {
        const d = String(row.report_date_as_yyyy_mm_dd ?? '').slice(0, 10);
        if (d) got.set(d, ((+row.lev_money_positions_long || 0) - (+row.lev_money_positions_short || 0)) * leg.face / 1e9);
      }
    }
    legs.push(got);
  }
  const dates = [...legs[0].keys()].filter(d => legs.every(m => m.has(d))).sort();
  return dates.map(d => ({ date: d, value: +legs.reduce((a, m) => a + m.get(d), 0).toFixed(2) }));
}

/** fetchFred(seriesId, fromDate) -> Map<date,value>; returns display-unit points per key. */
export async function fetchFundingSeries(fetchFred) {
  const out = {}, errors = {};
  await Promise.all(Object.entries(FRED_SERIES).map(async ([k, s]) => {
    try { out[k] = toPoints(await fetchFred(s.id, s.from)).map(p => ({ date: p.date, value: p.value * s.scale })); }
    catch (e) { errors[k] = e.message; }
  }));
  return { series: out, errors };
}
