/**
 * The economies behind the currency scores: for each of the eight economies the latest growth, inflation, jobs,
 * spending, confidence, trade, real yield, curve and central-bank stance, each with the month it describes.
 *
 * The server already scores these (/api/gdp, /api/cpi, /api/labor-market, /api/retail-sales, /api/consumer-confidence,
 * /api/trade-balance, /api/real-yield, /api/yield-curve, and the central-bank read inside /api/macro-scorecard).
 * This module only lays the raw prints side by side. It does not re-score and it does not forecast.
 *
 * A gap is shown as a gap: the UK and some others have no inflation feed, and a blank says so rather than a guess.
 * Pure. Tested in js/worldEconomies.test.mjs.
 */
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];
const MINUS = '−';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const num = v => (Number.isFinite(v) ? v : null);
const sg = (v, d = 1, u = '') => (num(v) === null ? '·' : `${v >= 0.5 * 10 ** -d ? '+' : v <= -0.5 * 10 ** -d ? MINUS : ''}${Math.abs(v).toFixed(d)}${u}`);
const plain = (v, d = 1, u = '') => (num(v) === null ? '·' : `${v.toFixed(d)}${u}`);
/**
 * What each central bank says it aims at, for the words on screen only (the engines score every bank against 2.0, js/cpiEngine.js, and that is not changed here). The bands are
 * the ones the policy-rate rule already uses (js/taylorRuleCore.js): SNB price stability is below 2%, RBA 2 to 3%; the BoC and RBNZ bands are 1 to 3% but both aim at the 2% middle.
 */
export const BANK_AIM = { USD: { lo: 2, hi: 2 }, EUR: { lo: 2, hi: 2 }, GBP: { lo: 2, hi: 2 }, JPY: { lo: 2, hi: 2 }, CAD: { lo: 2, hi: 2 }, NZD: { lo: 2, hi: 2 }, AUD: { lo: 2, hi: 3, text: '2 to 3%' }, CHF: { lo: 0, hi: 2, text: 'below 2%' } };
/** EUR prices, growth and jobs are the euro area's own (growth since 2026-12-27, js/gdpEngine.js CLVMEURSCAB1GQEA19; unemployment and pay from Eurostat); retail spending, confidence,
 *  trade, the real yield and the curve are still Germany's series and say so. This read "Germany" for growth and jobs until 2026-12-29, after the engines had moved. */
const EURO_AREA = new Set(['inflation', 'growth', 'jobs']);
export const areaOf = (ccy, key) => (ccy === 'EUR' && !EURO_AREA.has(key) ? 'Germany' : null);
const named = (ccy, key) => (areaOf(ccy, key) ? `${ccy} (${areaOf(ccy, key)})` : ccy);
/** '2026-09-01' -> 'Sep'; a different year from `isoDate` adds the two-digit year. */
export function monthOf(date, isoDate) {
  const m = /^(\d{4})-(\d{2})/.exec(date ?? '');
  if (!m) return '';
  const yr = isoDate && isoDate.slice(0, 4) !== m[1] ? ` ${m[1].slice(2)}` : '';
  return `${MONTHS[+m[2] - 1]}${yr}`;
}

/** '2026-04-01' -> 'Q2'; another year adds it. Growth dates are the first day of the quarter. */
export function quarterOf(date, isoDate) {
  const m = /^(\d{4})-(\d{2})/.exec(date ?? '');
  if (!m) return '';
  return `Q${Math.ceil(+m[2] / 3)}${isoDate && isoDate.slice(0, 4) !== m[1] ? ` ${m[1].slice(2)}` : ''}`;
}

/** Rows, one per economy: plain numbers and the dates they describe. Missing is null. */
export function worldEconomies({ cpi, gdp, labor, retail, conf, trade, real, curve, scorecard } = {}) {
  const by = r => r?.byCcy ?? {};
  const rows = CCYS.map(ccy => {
    const g = by(gdp)[ccy], c = by(cpi)[ccy]?.dims ?? {}, l = by(labor)[ccy]?.dims ?? {}, r = by(retail)[ccy]?.dims ?? {};
    const cf = by(conf)[ccy], t = by(trade)[ccy], ry = by(real)[ccy], yc = by(curve)[ccy], cb = scorecard?.cbSentiment?.[ccy];
    return {
      ccy,
      growth: g && num(g.latestGrowth) !== null ? { v: g.latestGrowth, date: g.latestDate, z: num(g.z), recession: !!g.recessionFlag } : null,
      inflation: c.headlineLevel || c.coreLevel
        ? { head: num(c.headlineLevel?.latestYoy), core: num(c.coreLevel?.latestYoy), coreSrc: c.coreLevel?.source ?? null, aim: BANK_AIM[ccy], date: c.headlineLevel?.latestDate ?? c.coreLevel?.latestDate, cadence: c.headlineLevel?.cadence ?? by(cpi)[ccy]?.cadence ?? null }
        : null,
      jobs: l.unemploymentTrend || l.wageGrowth
        ? { unemp: num(l.unemploymentTrend?.latestLevel), unempDate: l.unemploymentTrend?.latestDate, unempCadence: l.unemploymentTrend?.cadence ?? null, wage: num(l.wageGrowth?.latestYoyPct), wageDate: l.wageGrowth?.latestDate, wageCadence: l.wageGrowth?.cadence ?? null, payroll: num(l.payrollGrowth?.latestChange) }
        : null,
      spending: r.headline && num(r.headline.latestYoy) !== null ? { v: r.headline.latestYoy, date: r.headline.latestDate, cadence: r.headline.cadence ?? by(retail)[ccy]?.cadence ?? null, differs: r.headline.differs ?? (ccy === 'USD' ? 'dollar sales, not volume: price rises are in it' : null) } : null,
      confidence: cf && num(cf.latestValue) !== null ? { v: cf.latestValue, z: num(cf.z), date: cf.latestDate } : null,
      trade: t && num(t.latestValue) !== null ? { v: t.latestValue, surplus: !!t.surplus, date: t.latestDate } : null,
      real: ry && num(ry.latestReal) !== null ? { v: ry.latestReal, date: ry.latestDate } : null,
      curve: yc && num(yc.latestSlope) !== null ? { v: yc.latestSlope, date: yc.latestDate } : null,
      bank: cb && cb.regime ? { regime: String(cb.regime).toLowerCase(), date: cb.meetingDate } : null,
    };
  });
  return { rows, lines: crossLines(rows) };
}

/**
 * ONE FIGURE PER COUNTRY AND INDICATOR (2026-12-29: this board read Swiss unemployment 5.3%, Japanese 2.4% and UK growth +0.74% where Macro, Economy read 3.1%, 2.5% and 0.6%).
 * country = countryRows(...) of js/terminal/ccyMacroStrip.js, the site's one picker: the official national print where the calendar holds one, the engine's series where it does
 * not. Its growth, headline and core inflation, unemployment and pay replace the engines' here, with their period (or release day) and source. A figure it lacks is left as it was.
 */
export function withOfficial(world, country) {
  const by = Object.fromEntries((country ?? []).map(r => [r.ccy, r])); if (!world?.rows?.length || !Object.keys(by).length) return world;
  const has = x => x && Number.isFinite(x.v);
  const rows = world.rows.map(r => {
    const c = by[r.ccy]; if (!c) return r;
    // never an older quarter than the engine already holds: with the country document missing, the picker fell back to Japan's Q2 print (2026-12-29)
    const growth = has(c.gdp) && !(r.growth?.date && c.gdp.date && c.gdp.date < r.growth.date) ? { ...(r.growth ?? { z: null, recession: false }), v: c.gdp.v, date: c.gdp.date, src: c.gdp.src ?? 'official print' } : r.growth;
    const inflation = has(c.cpi) ? { ...(r.inflation ?? { core: null, aim: BANK_AIM[r.ccy] }), head: c.cpi.v, date: c.cpi.date, released: !!c.cpi.released, src: c.cpi.src, ...(c.cpi.quarter ? { cadence: 'quarterly' } : {}), ...(has(c.core) ? { core: c.core.v, coreSrc: c.core.src ?? null } : {}) } : r.inflation;
    const jobs = has(c.unemp) || has(c.wages) ? { ...(r.jobs ?? { unemp: null, wage: null, payroll: null }),
      ...(has(c.unemp) ? { unemp: c.unemp.v, unempDate: c.unemp.date, unempReleased: !!c.unemp.released, unempSrc: c.unemp.src, unempCadence: c.unemp.quarter ? 'quarterly' : 'monthly' } : {}),
      ...(has(c.wages) ? { wage: c.wages.v, wageDate: c.wages.date, wageReleased: !!c.wages.released, wageTag: c.wages.tag ?? null, wageSrc: c.wages.src } : {}) } : r.jobs;
    return { ...r, growth, inflation, jobs };
  });
  return { ...world, rows, lines: crossLines(rows) };
}

/** A few plain statements that only compare the economies with each other; no direction is implied. */
function crossLines(rows) {
  const out = [], list = a => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  const top = (pick, hi) => {
    const v = rows.map(r => ({ ccy: r.ccy, x: pick(r) })).filter(r => num(r.x) !== null).sort((a, b) => (hi ? b.x - a.x : a.x - b.x));
    return v.length >= 3 ? v : null;
  };
  const inf = top(r => r.inflation?.head, true);
  if (inf) out.push(`Headline inflation is highest in ${inf[0].ccy} (${plain(inf[0].x, 1, '%')}) and lowest in ${inf.at(-1).ccy} (${plain(inf.at(-1).x, 1, '%')}); ${inf.length} of 8 economies have a feed.`);
  const gr = top(r => r.growth?.v, true), gdp = rows.some(r => r.growth?.src) ? 1 : 2;   // the official prints carry one decimal
  if (gr) out.push(`Latest quarterly growth is strongest in ${named(gr[0].ccy, 'growth')} (${sg(gr[0].x, gdp, '%')}) and weakest in ${named(gr.at(-1).ccy, 'growth')} (${sg(gr.at(-1).x, gdp, '%')}).`);
  const un = top(r => r.jobs?.unemp, true);
  if (un) out.push(`Unemployment is highest in ${named(un[0].ccy, 'jobs')} (${plain(un[0].x, 1, '%')}) and lowest in ${named(un.at(-1).ccy, 'jobs')} (${plain(un.at(-1).x, 1, '%')}).`);
  const squeezed = rows.filter(r => !areaOf(r.ccy, 'jobs') && r.jobs?.wageTag !== 'manufacturing' && num(r.inflation?.head) !== null && num(r.jobs?.wage) !== null && r.jobs.wage < r.inflation.head).map(r => r.ccy);
  if (squeezed.length) out.push(`Wages are growing slower than prices in ${list(squeezed)}, so pay is losing ground there.`);
  const rec = rows.filter(r => r.growth?.recession).map(r => named(r.ccy, 'growth'));
  if (rec.length) out.push(`The recession flag is on for ${list(rec)}.`);
  const inv = rows.filter(r => num(r.curve?.v) !== null && r.curve.v < 0).map(r => named(r.ccy, 'curve'));
  if (inv.length) out.push(`The yield curve is inverted (long yield below short) in ${list(inv)}.`);
  return out;
}

/** The table: one row per economy, a cell per measure with the month it describes. `esc` escapes text. */
export function worldEconomiesHtml(world, esc, isoDate) {
  if (!world?.rows?.length) return '';
  const mo = d => monthOf(d, isoDate), sm = (d, out) => (d ? ` <small>${out ? `out ${+d.slice(8, 10)} ` : ''}${esc(mo(d))}</small>` : '');
  const none = '<small>no feed</small>';
  const cell = {
    growth: r => (r.growth ? `${sg(r.growth.v, r.growth.src ? 1 : 2, '%')}${r.growth.date ? ` <small>${esc(quarterOf(r.growth.date, isoDate))}</small>` : ''}${r.growth.recession ? ' <small>recession flag</small>' : ''}` : none),
    inflation: r => (r.inflation ? `${plain(r.inflation.head, 1, '%')}${r.inflation.core !== null ? ` <small>core ${plain(r.inflation.core, 1, '%')}</small>` : ''}${sm(r.inflation.date, r.inflation.released)}` : none),
    jobs: r => (r.jobs ? `${r.jobs.unemp !== null ? `${plain(r.jobs.unemp, 1, '%')} <small>out of work</small>` : ''}${r.jobs.wage !== null ? `<br><small>wages ${sg(r.jobs.wage, 1, '%')}</small>` : ''}${sm(r.jobs.unempDate ?? r.jobs.wageDate, r.jobs.unempDate ? r.jobs.unempReleased : r.jobs.wageReleased)}` : none),
    spending: r => (r.spending ? `${sg(r.spending.v, 1, '%')}${sm(r.spending.date)}` : none),
    conf: r => (r.confidence && r.confidence.z !== null ? `${Math.abs(r.confidence.z) < 0.5 ? 'near its norm' : r.confidence.z > 0 ? 'above its norm' : 'below its norm'} <small>${sg(r.confidence.z, 1)} sd</small>${sm(r.confidence.date)}` : none),
    trade: r => (r.trade ? `${r.trade.surplus ? 'surplus' : 'deficit'}${sm(r.trade.date)}` : none),
    rates: r => (r.real || r.curve ? `${r.real ? `real ${sg(r.real.v, 2, '%')}` : ''}${r.curve ? `${r.real ? '<br>' : ''}curve ${sg(r.curve.v * 100, 0, 'bp')}` : ''}` : none),
    bank: r => (r.bank ? `${esc(r.bank.regime)}${sm(r.bank.date)}` : none),
  };
  const body = world.rows.map(r => `<tr><td class="n">${esc(r.ccy)}</td><td class="m">${cell.growth(r)}</td><td class="m">${cell.inflation(r)}</td><td class="m">${cell.jobs(r)}</td><td class="m">${cell.spending(r)}</td><td class="m">${cell.conf(r)}</td><td class="m">${cell.trade(r)}</td><td class="m">${cell.rates(r)}</td><td class="m">${cell.bank(r)}</td></tr>`).join('');
  const lines = world.lines.length ? `<p class="small3">${world.lines.map(esc).join(' ')}</p>` : '';
  return `<table class="t3"><tr><th>Economy</th><th>Growth, latest quarter</th><th>Inflation, year on year</th><th>Jobs</th><th>Retail sales, year on year</th><th>Consumer confidence</th><th>Trade</th><th>Real yield, curve</th><th>Central bank</th></tr>${body}</table>${lines}<p class="small3">Each figure is the latest print and the month it describes, so rows differ in date. EUR growth, inflation and jobs are the euro area; its retail sales, confidence, trade, real yield and curve are Germany. These are the raw numbers under the currency scores; they describe the past, not where a currency goes next. A blank means no feed.</p>`;
}
