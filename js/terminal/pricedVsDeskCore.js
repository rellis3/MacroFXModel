// js/terminal/pricedVsDeskCore.js: "What's priced vs what the desk thinks", per G10 currency (Currencies tab, under the bias record line).
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in js/terminal/pricedVsDesk.test.mjs. Served by /api/priced-vs-desk (server.js), drawn by
// js/terminal/pricedVsDeskView.js.
//
// THREE COLUMNS PER CURRENCY, all read from what is already held; nothing is modelled and no model is called:
//   the market  the central bank's pricing at the next meeting and over about 12 months, from /api/cb-pricing (js/terminal/cbPricingCore.js: futures and
//               OIS, priced not forecast). The RBNZ has no pricing source held, and the row says so.
//   the desk    the Head's book currency bias (-2..+2) and its why: run.head.book.currencies, the same read as the terminal's D.ccy and
//               js/terminal/callOfRecord.js callOfCcy (single voice). Plus any central-bank view the desk run STATES: sentences that name the bank and its
//               path (hike, cut, hold, hawkish, dovish, priced, path ...) in the rates_cb analyst's report, the Currency Manager's ruling and the Head's
//               why, QUOTED with where they came from. Nothing is inferred: where no sentence names the bank, the row says "no stated desk view on the
//               <bank> path".
//   the gap     one template sentence from the sign of the 12-month pricing and the sign of the desk's bias: "market prices +64bp of BoE hikes over 12m;
//               the desk is GBP −1 (bearish): the desk leans against the hikes being delivered or sees them priced".
// And the week: the 1-week change in the 12-month pricing next to whether the desk's bias moved against the desk run about a week earlier, so a
// repricing the desk has not reacted to stands out (flag 'unmoved' at |change| >= REPRICE_BP with the bias unchanged).

export const LITTLE_BP = 10, REPRICE_BP = 10, CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };
/** The names a sentence may use for each bank (case-sensitive acronyms, so "fed-path" the feed name is not the Fed). */
export const ALIASES = {
  USD: /\bFed\b|\bFOMC\b|Federal Reserve/, EUR: /\bECB\b|European Central Bank/, GBP: /\bBoE\b|\bBOE\b|Bank of England|\bMPC\b/, JPY: /\bBoJ\b|\bBOJ\b|Bank of Japan/,
  CHF: /\bSNB\b|Swiss National Bank/, CAD: /\bBoC\b|\bBOC\b|Bank of Canada/, AUD: /\bRBA\b|Reserve Bank of Australia/, NZD: /\bRBNZ\b|Reserve Bank of New Zealand/,
};
/** A sentence about the bank's path: these words, and only these, make a sentence a stated central-bank view. */
export const PATH_WORDS = /\bhik(e|es|ed|ing)\b|\bcut(s|ting)?\b|\bhold(s|ing)?\b|on hold|\bheld\b|hawkish|dovish|\bpath\b|\bpriced\b|\btighten|\beas(e|es|ed|ing)\b|\bpause|\brais(e|ed|es|ing)\b|tone/i;

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = v => (v == null || v === '' ? NaN : Number(v));
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '');
const bpTxt = v => `${sgn(v)}${Math.abs(Math.round(v))}bp`;
const biasTxt = b => `${sgn(b)}${Math.abs(b)}`;
export const biasWord = b => (!fin(b) ? 'no bias' : b > 0 ? 'bullish' : b < 0 ? 'bearish' : 'flat');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMonth = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };

/** Split prose into sentences without breaking decimals ("4.00%") or initials. */
export function sentences(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim(); if (!s) return [];
  return s.split(/(?<=[.!?])\s+(?=[A-Z(“"'])/).map(x => x.trim()).filter(Boolean);
}
/**
 * Every sentence in the desk run that names the currency's bank and its path, with its source, best source first:
 * the rates_cb analyst's points (claim + its evidence), the Currency Manager's ruling (its why; not its 'what would flip it', which is conditional, not a view),
 * the Head's why, the rates_cb headline, then the gaps the rates_cb analyst listed. -> [{ text, source }]. No hawkish / dovish label is put on a quote: the
 * words "hawkishScore 0.55" or "cannot earn a hawkish repricing" are not a desk read, so the quote is shown as written and the reader reads it.
 */
export function deskCbViews(run, ccy, { max = 2 } = {}) {
  const re = ALIASES[ccy]; if (!re || !run) return [];
  const out = [], seen = new Set();
  const take = (text, source) => {
    for (const s of sentences(text)) {
      if (!re.test(s) || !PATH_WORDS.test(s)) continue;
      const k = s.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
      out.push({ text: s, source });   // the whole sentence: a cut quote can lose the bank's name or turn the claim
    }
  };
  const rc = run.analysts?.rates_cb?.report ?? null;
  (rc?.points ?? []).forEach((p, i) => take(p?.claim, `rates_cb analyst, point ${i + 1}${p?.evidence ? ` (evidence: ${p.evidence})` : ''}`));
  const cm = run.debate?.currency?.view?.currencies?.[ccy];
  if (cm) take(cm.why, `Currency Manager's ruling, ${ccy}`);
  take(run.head?.book?.currencies?.[ccy]?.why, `Head's book, ${ccy}`);
  take(rc?.headline, 'rates_cb analyst, headline');
  (rc?.gaps ?? []).forEach(g => take(g, 'rates_cb analyst, data gaps'));
  return out.slice(0, max);
}

/** The Head's book bias on a currency (the terminal's D.ccy read; the Currency Manager's bias only where the book has none). */
export function deskBias(run, ccy) {
  const hb = run?.head?.book?.currencies?.[ccy], cm = run?.debate?.currency?.view?.currencies?.[ccy];
  const b = num(hb?.bias), m = num(cm?.bias);
  if (fin(b)) return { bias: b, why: hb.why ?? cm?.why ?? '', source: "Head's book", ...(hb.held ? { held: hb.held } : {}) };
  if (fin(m)) return { bias: m, why: cm.why ?? '', source: "Currency Manager's ruling (the book has no bias)" };
  return null;
}

/** The market column for one bank from the /api/cb-pricing payload. */
export function marketOf(pricing, ccy) {
  const b = (pricing?.banks ?? []).find(x => x.ccy === ccy);
  if (!b) return { status: 'missing', note: 'no pricing payload' };
  if (b.status !== 'priced' || !b.meetings?.length) return { status: 'none', bank: b.bank, note: (b.notes ?? [])[0] ?? 'no market pricing source', nextMeeting: b.calendar?.[0]?.date ?? null };
  const n = b.meetings[0], m12 = b.m12 ? b.meetings.find(m => m.date === b.m12.date) : null;
  return { status: 'priced', bank: b.bank, policy: b.policy ?? null,
    next: { date: n.date, prob: n.prob, cumBp: n.cumBp, w1Bp: n.w1Bp ?? null, text: b.headline ?? null },
    m12: b.m12 ? { bp: b.m12.bp, date: b.m12.date, w1Bp: m12?.w1Bp ?? null } : null,
    source: b.source ? { label: b.source.label, asOf: b.source.asOf ?? null, ageH: b.source.ageH ?? null, laptop: !!b.source.laptop } : null };
}

/** The gap in one sentence (template text). */
export function gapText({ ccy, bank, market, desk, views }) {
  const B = bank ?? BANK[ccy], bias = desk ? desk.bias : null;
  const deskPart = fin(bias) ? `the desk is ${ccy} ${biasTxt(bias)} (${biasWord(bias)})` : `the desk has no bias on ${ccy}`;
  let lead, kind;
  const bp = num(market?.m12?.bp);
  if (market?.status !== 'priced' || !fin(bp)) {
    lead = `no market pricing for the ${B} (${market?.status === 'priced' ? 'nothing priced within 12 months' : 'no rate futures or OIS feed held'}); ${deskPart}`;
    kind = 'no-pricing';
  } else if (Math.abs(bp) < LITTLE_BP) {
    lead = `market prices little either way for the ${B} (${bpTxt(bp)} over 12m); ${deskPart}`;
    kind = 'little';
    if (fin(bias) && bias !== 0) lead += ': the bias does not come from a priced move in the ' + B + ' path';
  } else {
    const way = bp > 0 ? 'hikes' : 'cuts', pd = Math.sign(bp);
    lead = `market prices ${bpTxt(bp)} of ${B} ${way} over 12m; ${deskPart}`;
    if (!fin(bias)) kind = 'no-desk';
    else if (bias === 0) { kind = 'flat'; lead += `: the desk takes no side on the currency with the ${way} priced`; }
    else if (Math.sign(bias) === pd) { kind = 'with'; lead += `: the desk is on the same side as the ${way}`; }
    else { kind = 'against'; lead += `: the desk leans against the ${way} being delivered or sees them priced`; }
  }
  const tail = views?.length ? '' : `; no stated desk view on the ${B} path`;
  return { text: lead + tail, kind };
}

/** The week: the 12-month pricing's 1-week change against whether the desk's bias moved since the run about a week earlier. */
export function weekOf(market, desk, prev, { prevDate = null } = {}) {
  const w = num(market?.m12?.w1Bp), wn = num(market?.next?.w1Bp), chg = fin(w) ? w : fin(wn) ? wn : null, on = fin(w) ? '12m' : fin(wn) ? 'next meeting' : null;
  const now = desk ? desk.bias : null, was = prev ? prev.bias : null;
  const moved = fin(now) && fin(was) ? now !== was : null;
  const pTxt = chg == null ? 'no week-old pricing held' : `pricing ${bpTxt(chg)} in a week (${on})`;
  const since = prevDate ? ` since ${dayMonth(prevDate)}` : '';
  const dTxt = moved == null ? (fin(now) ? 'no desk run a week back held' : 'no desk bias') : moved ? `desk bias moved ${biasTxt(was)} → ${biasTxt(now)}${since}` : `desk bias unchanged at ${biasTxt(now)}${since}`;
  const flag = chg != null && Math.abs(chg) >= REPRICE_BP && moved === false ? 'unmoved' : chg != null && Math.abs(chg) >= REPRICE_BP && moved ? 'moved' : null;
  return { pricingW1Bp: chg, on, deskWas: fin(was) ? was : null, deskMoved: moved, flag, text: `${pTxt}; ${dTxt}` };
}

/**
 * The board. inputs: { pricing (/api/cb-pricing), run (the latest desk run), prev (the desk run about a week before it, or null), now }.
 * -> { ok, builtAt, deskDate, prevDate, pricingAsOf, rows: [{ ccy, bank, market, desk, views, gap, week, line }], method }
 */
export function buildPricedVsDesk({ pricing = null, run = null, prev = null, now = Date.now() } = {}) {
  const runOk = !!(run && run.head?.ok !== false && run.head?.book);
  const rows = CCYS.map(ccy => {
    const market = marketOf(pricing, ccy), desk = runOk ? deskBias(run, ccy) : null, views = runOk ? deskCbViews(run, ccy) : [];
    const bank = market.bank ?? BANK[ccy], gap = gapText({ ccy, bank, market, desk, views });
    const week = weekOf(market, desk, prev ? deskBias(prev, ccy) : null, { prevDate: prev?.date ?? null });
    return { ccy, bank, market, desk, views, gap, week, line: lineText({ ccy, bank, market, desk, week }) };
  });
  // for an FX desk the pair trades the difference: each bank's 12-month pricing less the Fed's (null for the Fed itself and where either is missing)
  const fed = num(rows.find(r => r.ccy === 'USD')?.market?.m12?.bp);
  for (const r of rows) { const v = num(r.market?.m12?.bp); r.relUsdBp = r.ccy !== 'USD' && fin(v) && fin(fed) ? Math.round((v - fed) * 10) / 10 : null; }
  return { ok: !!(pricing?.ok || runOk), builtAt: new Date(now).toISOString(), deskDate: run?.date ?? null, prevDate: prev?.date ?? null,
    pricingAsOf: pricing?.futuresAsOf ?? null, pricingOk: !!pricing?.ok, deskOk: runOk, rows,
    method: `Market: the bp priced over about 12 months and the next meeting's chance of a 25bp move (/api/cb-pricing, futures and OIS, priced not forecast). Desk: the Head's book currency bias and its why; a central-bank view only where a sentence in the desk run names the bank and its path, quoted with its source. Gap: template text from the two signs (under ${LITTLE_BP}bp priced reads as little). Week: the 1-week change in the pricing beside the desk's bias against the run about a week earlier; a change of ${REPRICE_BP}bp or more with the bias unchanged is flagged.` };
}

/** The one-line version for a currency card: "BoE +64bp/12m · desk −1: leans against · 1w +12bp, desk unmoved". */
export function lineText({ ccy, bank, market, desk, week }) {
  const bp = num(market?.m12?.bp), b = desk ? desk.bias : null;
  const mk = market?.status === 'priced' && fin(bp) ? `${bank} ${bpTxt(bp)}/12m` : `${bank}: no pricing`;
  const dk = fin(b) ? `desk ${biasTxt(b)}` : 'desk: no bias';
  const rel = market?.status !== 'priced' || !fin(bp) || !fin(b) ? '' : Math.abs(bp) < LITTLE_BP ? ' (little priced)' : b === 0 ? ' (no side)' : Math.sign(b) === Math.sign(bp) ? ' (same side)' : ' (leans against)';
  const wk = week?.pricingW1Bp == null ? '' : ` · 1w ${bpTxt(week.pricingW1Bp)}${week.flag === 'unmoved' ? ', desk unmoved' : week.deskMoved ? ', desk moved' : ''}`;
  return `${mk} · ${dk}${rel}${wk}`;
}
