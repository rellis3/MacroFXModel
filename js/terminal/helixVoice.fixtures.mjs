// js/terminal/helixVoice.fixtures.mjs: the FIVE PROGRAMME FIXTURES the Helix voice lint reads (owner, 28 Nov 2026: "x ran, y ran, z ran ... talking human to human, not machine to
// machine"). Morning, evening, release special, week in review and week ahead, each planned end to end over fixture data: the 27 Nov board (helixScript.test.mjs), the week blocks
// (helixWeek.fixtures.mjs) and the REAL view script functions (session, weather, currencies, volatility, network, releases, shockwave) over small hand-built inputs, so the lint hears
// what a show would say. helixVoice.before.mjs holds the same five scripts as the templates said them before the phrasing module; helixScript.test.mjs compares the numbers.
import { planBroadcast, dateWords } from './broadcastCore.js';
import { curveText } from './broadcastPanels.js';
import { holoModel, fxgridScript } from './fxHoloCore.js';
import { boardSummary, topMovers } from './jarvisCandles.js';
import { pillarScript } from './gammaHoloCore.js';
import { dayMoveScript } from './jarvisSessionCore.js';
import { groupWeather, ccyWeather, wxScript } from './jarvisWxCore.js';
import { ccyScript } from './jarvisCcyCore.js';
import { volBrief } from './jarvisVolCore.js';
import { netBriefParts } from './netCore.js';
import { shockTodayScript, shockwaveScript } from './shockwaveCore.js';
import { reviewScript } from './eveningCore.js';
import { WEEK, WEEKAHEAD, WEEK_FILM } from './helixWeek.fixtures.mjs';

const row = (key, oc, ratio, hl = null, range = null) => ({ key, oc, ratio, body: Math.max(-3, Math.min(3, ratio)), noise: Math.abs(oc / ratio) || 1, tone: Math.abs(ratio) < 0.5 ? 'quiet' : ratio > 0 ? 'up' : 'dn', hl, range });
/** The 27 Nov board (helixScript.test.mjs BUSY). */
export const BUSY = [row('SILVER', 5.2, 2.3, 6, 3), row('COPPER', 3.1, 1.9, 4, 2.2), row('GOLD', 2.4, 2.0, 2.9, 1.6), row('NQ', 0.2, 0.2, 0.5, 1.2), row('SPX500', 0.1, 0.15, 0.4, 0.9),
  row('EURUSD', -0.05, -0.1, 0.3, 0.55), row('USDJPY', 0.1, 0.2, 0.4, 0.6), row('GBPUSD', 0.15, 0.3, 0.5, 0.6), row('BRENT', 0.4, 0.3, 1.0, 1.9), row('WTI', 0.5, 0.35, 1.1, 2.0),
  row('BTCUSD', 1.1, 0.4, 2.2, 3.5), row('DE30', 0.3, 0.4, 0.6, 1.0), row('AUDUSD', 0.3, 0.6, 0.7, 0.6), row('NZDUSD', 0.4, 0.8, 0.8, 0.6), row('USDCAD', -0.1, -0.3, 0.3, 0.4),
  row('USDCHF', -0.2, -0.4, 0.5, 0.5), row('PLATINUM', 2.0, 1.1, 2.8, 2.3), row('UK100', 0.1, 0.2, 0.3, 0.8)];
/** A morning where two markets the owner trades lead (the Nasdaq and Euro Dollar) and no headline names them. */
export const BUSY_AM = BUSY.map(r => (r.key === 'NQ' ? row('NQ', 1.4, 1.6, 1.5, 1.2) : r.key === 'EURUSD' ? row('EURUSD', -0.42, -1.3, 0.5, 0.55) : r));
const HEAD = { kicker: 'QUIET DAY · FRIDAY 27 NOVEMBER', headline: 'Gold edges higher 2.4%', figure: { value: '2.4%', label: 'Gold' }, tone: 'up', key: 'GOLD', keys: ['GOLD'], means: '', say: 'The headline: Gold edges higher 2.4%.' };
const inpOf = (rows, now, extra = {}) => ({ now, rows, movers: topMovers(rows, 6), board: boardSummary(rows), chain: { holding: 13, broken: 4 }, events: [{ time: '13:30', ccy: 'USD', event: 'CPI m/m' }, { time: '15:00', ccy: 'USD', event: 'ISM Services PMI' }], extra: {}, headline: HEAD, ...extra });

// ── the views' inputs, small and hand-built ──
const rb = { tenors: [{ k: '2y', level: 3.52, chg5d: -3 }], slopes: [{ k: '2s10s', bp: 24, asOf: '2026-11-25', ageDays: 2, chg5d: -5, pct1y: 1 }] };
const FXH = { ok: true, asOf: '2026-11-27T21:00:00Z', closed: false, horizons: Object.fromEntries(['1H', '4H', '1D', '1W'].map((k, i) => [k, { available: true, flat: false, from: '', to: '', unitPct: 0.03 * (i + 1),
  scores: ['NZD', 'GBP', 'AUD', 'CHF', 'EUR', 'JPY', 'CAD', 'USD'].map((c, j, a) => ({ ccy: k === '1D' ? a[(j + 3) % 8] : c, score: +(0.8 - j * 0.22).toFixed(2), rank: j + 1 })) }])) };
const CCY_R = { list: [{ ccy: 'CHF', s: 0.62 }, { ccy: 'EUR', s: 0.3 }, { ccy: 'USD', s: 0.05 }, { ccy: 'AUD', s: -0.55 }], pairs: [{ key: 'AUDCHF', ratio: -1.8 }, { key: 'EURAUD', ratio: 1.4 }] };
const VOL_KEYS = ['NQ', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD'], VOL_Z = { NQ: [1.6, 1.4, 1.5, 1.7, 1.3], GOLD: [1.5, 1.8, 1.2, 1.4, 1.9], EURUSD: [0.7, 0.8, 0.6, 0.7, 0.8], GBPUSD: [1.0, 1.1, 0.9, 1.0, 1.2], USDJPY: [1.4, 1.2, 1.5, 1.3, 1.6], AUDUSD: [0.6, 0.7, 0.8, 0.6, 0.7] };
const VOL_T = { markets: VOL_KEYS.map(key => ({ key })), ns: 5, nm: VOL_KEYS.length, dates: ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-23'],
  Z: Array.from({ length: 5 * VOL_KEYS.length }, (_, x) => VOL_Z[VOL_KEYS[x % VOL_KEYS.length]][Math.floor(x / VOL_KEYS.length)]) };
const NET_IDS = ['NQ', 'SPX500', 'US30', 'GOLD', 'SILVER', 'EURUSD', 'GBPUSD', 'USDCHF'];
const NET_R = { 'NQ|SPX500': 0.93, 'NQ|US30': 0.82, 'SPX500|US30': 0.9, 'GOLD|SILVER': 0.84, 'EURUSD|GBPUSD': 0.78, 'EURUSD|USDCHF': -0.86, 'GBPUSD|USDCHF': -0.7, 'GOLD|EURUSD': 0.35, 'GOLD|USDCHF': -0.3 };
const NET = { window: 60, ids: NET_IDS, m: NET_IDS.map(a => NET_IDS.map(b => (a === b ? 1 : NET_R[`${a}|${b}`] ?? NET_R[`${b}|${a}`] ?? 0.1))) };
const NET_MOVES = { NQ: { ratio: 0.4, move: 0.2 }, SPX500: { ratio: 0.3, move: 0.1 }, US30: { ratio: 0.5, move: 0.3 }, GOLD: { ratio: 2.0, move: 2.4 }, SILVER: { ratio: 2.3, move: 5.2 }, EURUSD: { ratio: 1.3, move: -0.42 }, GBPUSD: { ratio: 0.9, move: 0.3 }, USDCHF: { ratio: 0.6, move: -0.2 } };
const SHOCK = { rel: { family: 'CPI', M: { eurusd: { m30: -0.31 } }, actual: 0.4, consensus: 0.3 }, mkt: 'eurusd', typ: { med: 0.15, n: 24, unit: '%' }, hm: '13:30' };
const WAVE = { family: 'CPI', mkt: 'eurusd', typ: { med: 0.15, lo: 0.08, hi: 0.26, n: 24, unit: '%', up: 13, dn: 11 }, next: { hm: '13:30' } };
const T_EVE = Date.parse('2026-11-27T21:10:00Z'), CPI_MS = Date.parse('2026-11-27T13:30:00Z');
const DAY = { events: [{ rank: 3, ms: CPI_MS, hm: '13:30', ccy: 'USD', short: 'CPI m/m', name: 'CPI m/m', actual: '0.4%', forecast: '0.3%' }, { rank: 2, ms: CPI_MS + 5400e3, hm: '15:00', ccy: 'USD', short: 'ISM Services PMI', name: 'ISM Services PMI', actual: '52.1', forecast: '53.0' }] };
const REACT = { '13:30|USD': { movePct: 0.31, ratio: 2.1 }, '15:00|USD': { movePct: -0.08, ratio: 0.7 } };

/** The stand-in hooks of helixScript.test.mjs, plus the real view scripts over the inputs above. */
export const HOOKS = [
  { id: 'daymove', build: () => ({ title: 'Move of the day', view: 'session', text: dayMoveScript('GOLD', { open: 4100, lo: 4090, hi: 4205, last: 4198, movePct: 2.4, times: 2.0 }), figure: { value: '2.0×', label: 'Gold vs usual' } }) },
  { id: 'moneyglobe', build: () => ({ title: 'The money globe', view: 'globe', text: 'Policy rates from the BIS, as of 24 November: over three months 4 of 38 central banks have cut and 20 have hiked.', figure: { value: '4', label: 'of 38 central banks cut over 3 months' } }) },
  { id: 'cbpaths', build: () => ({ title: 'Rate paths', view: 'cbpaths', text: 'Rate paths: what futures and swaps price for each central bank over the next year. The most easing is priced for the Reserve Bank of Australia, about 45 basis points of cuts.', figure: { value: '45 bp', label: '' } }) },
  { id: 'curve', build: (inp) => { const text = curveText(rb, +inp.now); return text ? { title: 'The Treasury curve', view: 'globe', text, figure: { value: '24 bp', label: '2s10s' } } : null; } },
  { id: 'fxgrid', build: (inp) => ({ title: 'Who has out-run whom', view: 'fxgrid', text: fxgridScript(holoModel(FXH), { evening: dateWords(inp.now).hour >= 18 }) }) },
  { id: 'gpillar', build: () => ({ title: 'The gamma pillar', view: 'gpillar', text: pillarScript({ spot: 26721, flip: 26830, longAt: () => false, walls: [], callWall: null, putWall: null }, 'NQ'), figure: { value: '0.4%', label: '' } }) },
  { id: 'wx', build: (inp) => ({ title: 'Market weather', view: 'wx', text: wxScript(groupWeather(inp.rows), ccyWeather(inp.rows)) }) },
  { id: 'ccy', build: () => ({ title: 'Currencies', view: 'ccy', text: ccyScript(CCY_R) }) },
  { id: 'vol', build: () => ({ title: 'Volatility', view: 'vol', text: volBrief(VOL_T, { inverted: false, ratio: 0.9 }) }) },
  { id: 'net', build: () => ({ title: 'The correlation network', view: 'net', text: netBriefParts(NET, NET_MOVES, 'today').map(x => x.text).join(' ') }) },
  { id: 'shocktoday', build: () => ({ title: "Today's big release", view: 'shockwave', text: shockTodayScript(SHOCK) }) },
  { id: 'shockwave', build: () => ({ title: 'Against history', view: 'shockwave', text: shockwaveScript(WAVE) }) },
  { id: 'dayreview', build: () => ({ title: "The day's releases", view: 'dayahead', text: reviewScript(DAY, REACT, T_EVE) }) },
];
const HAVE = new Set(['session', 'globe', 'cbpaths', 'fxgrid', 'gpillar', 'wx', 'ccy', 'vol', 'net', 'shockwave', 'dayahead']);
export const NOWS = { morning: new Date('2026-11-24T07:30:00Z'), evening: new Date('2026-11-27T21:10:00Z'), special: new Date('2026-11-27T14:10:00Z'), weekly: new Date('2026-11-28T09:00:00Z'), weekahead: new Date('2026-11-29T18:00:00Z') };
/** The five programmes, planned in full. */
export function programmes() {
  return {
    morning: planBroadcast(inpOf(BUSY_AM, NOWS.morning, { headline: null }), { hooks: HOOKS, have: HAVE, mode: 'full' }),
    evening: planBroadcast(inpOf(BUSY, NOWS.evening), { hooks: HOOKS, have: HAVE, mode: 'full' }),
    special: planBroadcast(inpOf(BUSY, NOWS.special, { headline: null }), { hooks: HOOKS, have: HAVE, mode: 'full', programme: 'special', release: { name: 'CPI m/m', ccy: 'USD', hm: '13:30' } }),
    weekly: planBroadcast({ now: NOWS.weekly, week: { ...WEEK, film: WEEK_FILM } }, { hooks: [], have: new Set(['chainfly', 'reactor']), programme: 'weekly', mode: 'full' }),
    weekahead: planBroadcast({ now: NOWS.weekahead, weekAhead: WEEKAHEAD }, { hooks: [], programme: 'weekahead', mode: 'full' }),
  };
}
/** A programme's spoken lines as [{ kind, scene (segment id), text }]. */
export const linesOf = P => P.items.filter(x => x.text).map(x => ({ kind: x.kind, scene: x.seg?.id ?? x.kind, id: x.scene?.id ?? x.kind, text: x.text }));
