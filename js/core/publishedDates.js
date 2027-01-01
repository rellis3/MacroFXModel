// js/core/publishedDates.js: CORE BRAIN, layer 0/1. Release dates copied from the publishers' OWN schedules, for the releases no list this server reads carries.
//
// WHY THIS FILE EXISTS (panel review, 1 Jan 2027, item 6 "fill the calendar"): the first two weeks of January held nothing for Japan, New Zealand or China, and no weekly US jobless claims,
// Beige Book, German inflation, ECB accounts or University of Michigan survey. An empty day read as a quiet day. Each entry names its publisher, the address it was read at and the day it
// was read. A source the server can read by itself belongs in js/core/officialCalendar.js SOURCES, not here: these are PDFs, one-page notes and lists that are printed once a year.
//
// China's customs office refuses this reader and prints no dated list elsewhere, so its trade figures are EXPECTED, with a margin. US claims come by rule (claimsDates).
// China's rows are context: rated medium at most, whatever a list says, and no currency score or frozen rule reads country CN.
// Pure: no fetch, no clock. Tested in js/core/publishedDates.test.mjs.
import { fromWall } from '../releaseCadence.js';
import { usMarketDays } from '../marketCalendars.js';

const DAY = 864e5, READ = '2027-01-01';
const ym = (y, days) => days.flatMap((d, i) => (d ? [`${y}-${String(i + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`] : []));
// the National Bureau of Statistics gives CPI and producer prices one day, and the monthly activity figures another (none in February)
const NBS = { who: 'National Bureau of Statistics of China', url: 'https://www.stats.gov.cn/xxgk/sjfb/fbrcb/202612/t20261227_1966161.html', read: READ, country: 'CN' };
const NBS_PRICES = ym(2027, [9, 16, 10, 9, 12, 9, 9, 9, 9, 14, 10, 9]), NBS_ACT = ym(2027, [18, 0, 16, 16, 18, 15, 15, 16, 16, 20, 15, 15]);
const UOM = { who: 'University of Michigan, Surveys of Consumers', url: 'https://data.sca.isr.umich.edu/fetchdoc.php?docid=81621', read: READ, country: 'US', at: [10, 0] };
const DE = { who: 'German Federal Statistical Office (Destatis)', url: 'https://www.destatis.de/EN/Press/Dates/_node.html', read: READ, country: 'EU', zone: 'EU', at: [8, 0] };

/** [publisher, dates, events...]. events: [the calendar's own name, default rating]; the rating the release last carried wins over the default (js/core/eventCalendar.js officialRows). */
export const PUBLISHED = [
  { ...NBS, at: [9, 30], dates: NBS_PRICES, events: [['CPI y/y', 'medium'], ['PPI y/y', 'medium']] },
  { ...NBS, at: [10, 0], dates: NBS_ACT, events: [['Industrial Production y/y', 'medium'], ['Retail Sales y/y', 'medium'], ['Fixed Asset Investment ytd/y', 'low']] },
  { ...NBS, at: [10, 0], dates: ['2027-01-18', '2027-04-16', '2027-07-15', '2027-10-20'], events: [['GDP q/y', 'medium']] },
  { ...NBS, at: [9, 30], dates: ['2027-01-31', '2027-03-01', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31', '2027-08-31', '2027-09-30', '2027-10-31', '2027-11-30', '2027-12-31'], events: [['Manufacturing PMI', 'medium'], ['Non-Manufacturing PMI', 'medium']] },
  // customs: no dated list could be read. Its full-year and quarterly figures came on the 14th each time in 2026 (gov.cn: 14 Jan, 14 Apr, 14 Jul, 14 Oct)
  { who: 'China customs: no dated list can be read, so the day comes from 2026, when each quarter\'s figures came on the 14th', url: 'https://www.gov.cn/lianbo/fabu/202601/content_7054752.htm', read: READ, country: 'CN', at: [10, 0], marginDays: 2, dates: ['2027-01-14'], events: [['USD-Denominated Trade Balance', 'low']] },
  { who: 'Ministry of Health, Labour and Welfare of Japan (e-Stat)', url: 'https://www.e-stat.go.jp/release-calendar/detail/00450071/202701070830', read: READ, country: 'JP', at: [8, 30], dates: ['2027-01-07'], events: [['Average Cash Earnings y/y', 'low']] },
  { who: 'Cabinet Office of Japan (e-Stat)', url: 'https://www.e-stat.go.jp/release-calendar/detail/00100401/202701180850', read: READ, country: 'JP', at: [8, 50], dates: ['2027-01-18'], events: [['Core Machinery Orders m/m', 'low']] },
  { who: 'Bank of Japan release schedule', url: 'https://www.boj.or.jp/en/about/calendar/index.htm', read: READ, country: 'JP', at: [8, 50], dates: ['2027-01-14'], events: [['PPI y/y', 'low']] },
  { who: 'Japan Customs, Ministry of Finance', url: 'https://www.customs.go.jp/toukei/calendar/calend_e.htm', read: READ, country: 'JP', at: [8, 50], dates: ['2027-01-21', '2027-02-17'], events: [['Trade Balance', 'low']] },
  // the Federal Reserve: the Chicago bank prints the Beige Book's dates, the Board those of industrial production
  { who: 'Federal Reserve Bank of Chicago release calendar', url: 'https://www.chicagofed.org/research/data/data-release-calendar', read: READ, country: 'US', at: [14, 0], kind: 'document', dates: ['2027-01-13', '2027-03-03', '2027-04-14', '2027-05-26', '2027-07-14', '2027-09-01'], events: [['Beige Book', 'low']] },
  { who: 'Federal Reserve Board, G.17 release dates', url: 'https://www.federalreserve.gov/releases/g17/release_dates.htm', read: READ, country: 'US', at: [9, 15], dates: ['2027-01-15', '2027-02-17', '2027-03-15'], events: [['Industrial Production m/m', 'low']] },
  { ...UOM, dates: ['2027-01-08', '2027-02-12', '2027-03-12', '2027-04-09', '2027-05-07', '2027-06-11', '2027-07-16', '2027-08-13', '2027-09-10', '2027-10-08', '2027-11-05', '2027-12-03'], events: [['Prelim UoM Consumer Sentiment', 'medium'], ['Prelim UoM Inflation Expectations', 'medium']] },
  { ...UOM, dates: ['2027-01-22', '2027-02-26', '2027-03-25', '2027-04-23', '2027-05-21', '2027-06-25', '2027-07-30', '2027-08-27', '2027-09-24', '2027-10-22', '2027-11-19', '2027-12-17'], events: [['Revised UoM Consumer Sentiment', 'medium'], ['Revised UoM Inflation Expectations', 'low']] },
  // Germany: the first CPI comes "during the day", after the states have printed; the rest at 08:00
  { ...DE, at: [14, 0], noTime: true, dates: ['2027-01-05', '2027-01-29'], events: [['German Prelim CPI m/m', 'medium']] },
  { ...DE, dates: ['2027-01-07'], events: [['German Retail Sales m/m', 'low']] },
  { ...DE, dates: ['2027-01-08', '2027-02-05'], events: [['German Factory Orders m/m', 'low']] },
  { ...DE, dates: ['2027-01-08', '2027-02-09'], events: [['German Trade Balance', 'low']] },
  { ...DE, dates: ['2027-01-11', '2027-02-09'], events: [['German Industrial Production m/m', 'low']] },
  { ...DE, dates: ['2027-01-15'], events: [['German Final CPI m/m', 'low']] },
  { who: 'ECB, at the foot of its account of the October meeting', url: 'https://www.ecb.europa.eu/press/accounts/2026/html/ecb.mg261126~ccf28c8071.en.html', read: READ, country: 'EU', at: [13, 30], kind: 'document', dates: ['2027-01-21'], events: [['ECB Monetary Policy Meeting Accounts', 'low']] },
];
// China keeps one clock all year, eight hours ahead of UTC
const at = (d, [hh, mm], country) => { const [y, m, day] = d.split('-').map(Number); return country === 'CN' ? Date.UTC(y, m - 1, day, hh - 8, mm) : fromWall({ y, m, d: day, hh, mm }, country); };
const RANK = { high: 3, medium: 2, low: 1 };

/** The published rows from now to `days` ahead, in the shape of js/core/officialCalendar.js rowsOf. */
export function publishedAhead(now, days = 60) {
  return PUBLISHED.flatMap(p => p.dates.flatMap(d => { const ms = at(d, p.at, p.country); if (!(ms > now && ms <= now + days * DAY)) return [];
    return p.events.map(([event, impact]) => ({ country: p.country, event, impact, ms, source: 'official', sourceName: `${p.who}, read ${p.read}`, ...(p.kind ? { kind: p.kind, numberless: true } : {}), ...(p.noTime ? { timeTentative: true } : {}),
      ...(p.marginDays ? { certainty: 'expected', marginDays: p.marginDays, why: `${p.who}.` } : {}), ...(p.country === 'CN' ? { maxImpact: 'medium' } : {}) })); }));
}
/** A rating held to a row's ceiling. */
export const capImpact = (impact, max) => (max && (RANK[impact] ?? 0) > RANK[max] ? max : impact);

/** US weekly jobless claims by the Department of Labor's rule: Thursday 08:30 New York, the working day before when Thursday is a US holiday. Its own site refuses this reader, so each is expected. */
export function claimsDates({ from, to } = {}) {
  const out = [], shut = new Map(), isShut = d => { const y = +d.slice(0, 4); if (!shut.has(y)) shut.set(y, new Set(usMarketDays(y).filter(x => x.kind === 'closed' && x.name !== 'Good Friday').map(x => x.date))); return shut.get(y).has(d); };
  for (let t = Date.parse(new Date(from - 2 * DAY).toISOString().slice(0, 10) + 'T12:00:00Z'); t <= to + DAY; t += DAY) {
    if (new Date(t).getUTCDay() !== 4) continue;
    let k = t; while (isShut(new Date(k).toISOString().slice(0, 10))) k -= DAY;
    const ms = at(new Date(k).toISOString().slice(0, 10), [8, 30], 'US');
    if (ms > from && ms <= to) out.push({ country: 'US', event: 'Unemployment Claims', impact: 'low', ms, source: 'claims-rule', certainty: 'expected', marginDays: 1, gapDays: 3, why: `Due by the Department of Labor's weekly rule: Thursday at 08:30 New York${k === t ? '' : ', a day early for a US holiday'}.` });
  }
  return out;
}
