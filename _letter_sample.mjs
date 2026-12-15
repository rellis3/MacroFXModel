import fs from 'node:fs';
import { buildEdition } from './js/jarvis/helixLetterCore.js';
const [eoF, outF] = process.argv.slice(2);
const odds = JSON.parse(fs.readFileSync(eoF, 'utf8'));
const names = { nas100: 'Nasdaq 100', spx500: 'S&P 500', gold: 'Gold', eurusd: 'Euro Dollar', usdjpy: 'Dollar Yen', gbpusd: 'Sterling Dollar', wti: 'WTI crude', btc: 'Bitcoin', ust10: 'US 10-year', dax: 'DAX', audusd: 'Aussie Dollar', silver: 'Silver' };
const raw = [['nas100', -3.0, 0.9], ['spx500', -2.1, 0.75], ['gold', 1.1, 0.9], ['eurusd', -0.91, 0.42], ['usdjpy', 0.31, 0.5], ['gbpusd', -0.6, 0.45], ['wti', -1.2, 1.8], ['btc', -6.1, 2.6], ['dax', -0.4, 0.8], ['audusd', 0.2, 0.55], ['silver', 2.4, 1.6]];
const rows = raw.map(([key, oc, noise]) => ({ key, oc, noise, ratio: oc / noise, hi: Math.max(oc, 0) / noise + 0.2, lo: Math.min(oc, 0) / noise - 0.1, tone: Math.abs(oc / noise) < 0.5 ? 'quiet' : oc > 0 ? 'up' : 'dn', call: 1 }));
const items = [
  { kind: 'open', text: 'Good morning. This is Helix, with the morning briefing for Thursday the tenth of December.' },
  { kind: 'headline', text: 'US inflation is the day: CPI at 13:30, with the Nasdaq already down 3 percent this week.' },
  { kind: 'lead', text: 'First, the Nasdaq fell 3.0 percent, more than three times its usual day. Tech led the selling into the inflation print.' },
  { kind: 'lead', text: 'Second, gold rose 1.1 percent while yields eased. The desk is long gold.' },
  { kind: 'bumper', seg: { id: 'ahead', name: 'The Outlook' } },
  { kind: 'scene', scene: { id: 'dayahead' }, title: 'The day ahead', text: 'Two high-impact releases on the clock: US CPI at 13:30 and jobless claims at the same minute. CPI usually moves the S and P 0.25 percent in its first half hour.', figure: { value: '13:30', label: 'US CPI' } },
  { kind: 'scene', scene: { id: 'oddsahead' }, title: 'The odds today', text: 'The prediction markets put the middle of the range for monthly core CPI at 0.18 percent, with an 80 percent chance it lands between 0.1 percent and 0.3 percent.', figure: { value: '0.1%–0.3%', label: '80% range priced for core CPI' } },
  { kind: 'scene', scene: { id: 'expiries' }, title: 'Option expiries', text: 'Option expiries today, from trades reported to the US data repository: 1.4 billion euros at 1.0900 in euro dollar, 12 pips below the price. Most expire at ten o\'clock New York time.', figure: { value: '€1.4bn', label: 'Euro Dollar at 1.0900' } },
  { kind: 'bumper', seg: { id: 'rates', name: 'Rates' } },
  { kind: 'scene', scene: { id: 'cbpaths' }, title: 'Central bank paths', text: 'Futures price 48 basis points of Fed cuts by June. The ECB is priced to hold, the Bank of England for one cut by March.', figure: { value: '48bp', label: 'Fed cuts priced by June' } },
  { kind: 'scene', scene: { id: 'yields' }, title: 'Yields', text: 'The US 10-year yield fell 6 basis points to 4.12 percent, its lowest in three weeks. Real yields led the move.' },
  { kind: 'bumper', seg: { id: 'vol', name: 'Volatility' } },
  { kind: 'scene', scene: { id: 'vol' }, title: 'The vol regime', text: 'The VIX rose to 19.4, its highest since October. Implied volatility in euro dollar is above its realised, the usual state before a big print.', figure: { value: '19.4', label: 'VIX' } },
  { kind: 'close', text: 'That is the briefing.' },
];
const exp = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
const today = exp.days[0];
const pick = ['EURUSD', 'USDJPY', 'GBPUSD'].filter(p => today.pairs[p]);
const spot = { EURUSD: today.pairs.EURUSD?.strikes?.[Math.floor(today.pairs.EURUSD.strikes.length / 2)]?.k, USDJPY: today.pairs.USDJPY?.strikes?.[Math.floor((today.pairs.USDJPY?.strikes?.length ?? 0) / 2)]?.k, GBPUSD: today.pairs.GBPUSD?.strikes?.[Math.floor((today.pairs.GBPUSD?.strikes?.length ?? 0) / 2)]?.k };
const { headlineExpiries, expiriesScript } = await import('./js/fxExpiries.js');
const list = headlineExpiries(today, spot, { pct: 1.2, minN: 100e6 });
const expiries = { ok: true, note: exp.note, cut: exp.cut, spot, days: exp.days, today: { date: today.date, list, say: expiriesScript(list) } };
const e = buildEdition({ inp: { rows, board: { n: rows.length, up: 4, dn: 6, quiet: 1 }, events: [{ time: '13:30', country: 'US', event: 'CPI m/m', forecast: '-0.1%', previous: '0.2%' }, { time: '13:30', country: 'US', event: 'Core CPI m/m', forecast: '0.2%', previous: '0.3%' }, { time: '13:30', country: 'US', event: 'Unemployment Claims', forecast: '225K', previous: '231K' }],
  story: { thesis: { headline: 'Inflation day meets a tech sell-off', say: 'The Nasdaq fell three percent into the CPI print while gold and bonds rallied, so the market is already leaning towards softer inflation and earlier Fed cuts.' }, against: 'If the two-year yield rises on a soft print, the sell-off is about earnings, not rates.', question: 'Does the bond rally survive a CPI in line with consensus?',
  stories: [{ title: 'Tech leads the fall', say: 'The Nasdaq fell 3.0 percent, more than three times its usual day, with the S and P down 2.1 percent.', figure: '−3.0%', figLabel: 'Nasdaq this week' }, { title: 'Gold and bonds rally', say: 'Gold rose 1.1 percent and the ten-year yield fell 6 basis points.', figure: '+1.1%', figLabel: 'gold' }, { title: 'Fed cuts priced', say: 'Futures now price 48 basis points of cuts by June, up from 35 a week ago.', figure: '48bp', figLabel: 'by June' }] } },
  items, part: 'morning', date: '2026-12-10', now: Date.parse('2026-12-10T07:05:00Z'), label: k => names[k] ?? k, dateOf: ms => new Date(ms).toISOString().slice(0, 10), extras: { odds, expiries } });
fs.writeFileSync(outF, JSON.stringify({ ok: true, edition: { ...e, id: e.id } }));
console.log('sections', e.sections.length, 'markets', e.markets.length, 'odds', e.odds.length, 'expiry pairs', Object.keys(e.expiries?.ladders ?? {}));
