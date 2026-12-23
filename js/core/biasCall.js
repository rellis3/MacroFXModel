// js/core/biasCall.js: CORE BRAIN, layer 4 (decision rules). Dataset: BIAS-CALL, the ONE call per DESK market, read from the kept bias system.
//
// WHY THIS FILE EXISTS (owner, 2026-12-22): of about eleven direction systems on the site, one is kept as the single bias system: the core chain
// swing bias -> swing book -> asset bias. "I don't want the same site showing contradictory info." The desk book names its markets its own way
// (GOLD, NQ, SPX500, DE30 ...: js/deskPack.js DESK_UNIVERSE, 51 names) and asset bias names its 42 another (XAUUSD, NAS100, US500, DE40 ...). This
// file is the adapter between the two: for every desk market, the call the kept system makes, or NO VIEW said plainly.
//
// WHAT IT DOES, AND DOES NOT:
//   - It ORIGINATES NOTHING. Every field is copied from the asset-bias answer (js/core/assetBias.js), which itself carries the swing book's score
//     and trade call unchanged. `call` is the swing book's LONG / SHORT / FLAT; `bias`, `strength`, `label` and `score` are asset bias's read of
//     the same score; `evidence` is asset bias's grade (V = a validated rule firing on the bias's side, U = untested inputs only, - = no view).
//   - A desk market the kept system does not cover returns call NO VIEW with why "not covered by the bias system yet": never a borrowed or
//     proxied call (palladium is not read from platinum, a NOK pair is not read from its EUR leg).
//   - A covered market with no recent price data (asset bias NO DATA), or missing from tonight's answer, also returns NO VIEW with the reason.
//   - A name that is not a desk market returns NO VIEW (known: false). Nothing here throws on a name.
//
// THE NAME MAP IS EXPLICIT (DESK_MAP): one line per desk market, its asset-bias key or null. biasCall.test.mjs holds it to the desk universe
// (every desk market present, none extra), to the swing book's universe (every key exists) and to one claim per key.
//
// SHADOW. Not a trade signal: the swing book behind it is a forward-recorded shadow. READERS (2026-12-22): the Desk Terminal's cards (the call of
// record, js/terminal/callOfRecord.js publicCards, GET /api/core/bias-call) and the desk run (the Head is given these rows and explains them, and the
// public book takes every call from them: js/deskPublic.js, read in process by server.js _drKeptNow).
// Pure: no fetch, no clock (now is passed in). Tested in js/core/biasCall.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'bias-call', VERSION = 'core-biascall-1';
export const SOURCE = 'asset-bias';
export const UNCOVERED_WHY = 'not covered by the bias system yet';

/** Desk market name (js/deskPack.js DESK_UNIVERSE) -> asset-bias key (js/core/swingBook.js ASSETS), or null = not covered by the bias system. */
export const DESK_MAP = Object.freeze({
  // FX majors: same names
  EURUSD: 'EURUSD', GBPUSD: 'GBPUSD', USDJPY: 'USDJPY', AUDUSD: 'AUDUSD', NZDUSD: 'NZDUSD', USDCAD: 'USDCAD', USDCHF: 'USDCHF',
  // FX crosses: the 21 crosses of the eight majors, same names
  GBPJPY: 'GBPJPY', EURGBP: 'EURGBP', EURJPY: 'EURJPY', EURCHF: 'EURCHF', GBPCHF: 'GBPCHF', AUDJPY: 'AUDJPY', CADJPY: 'CADJPY', EURAUD: 'EURAUD',
  EURCAD: 'EURCAD', EURNZD: 'EURNZD', GBPAUD: 'GBPAUD', GBPCAD: 'GBPCAD', AUDCAD: 'AUDCAD', NZDCAD: 'NZDCAD', NZDJPY: 'NZDJPY', GBPNZD: 'GBPNZD',
  AUDNZD: 'AUDNZD', AUDCHF: 'AUDCHF', NZDCHF: 'NZDCHF', CADCHF: 'CADCHF', CHFJPY: 'CHFJPY',
  // the Scandinavian pairs: the swing book has no NOK or SEK inputs
  EURNOK: null, EURSEK: null, USDNOK: null, USDSEK: null,
  // indices: the desk uses the futures / older CFD names
  NQ: 'NAS100', SPX500: 'US500', US30: 'US30', US2000: 'US2000', DE30: 'DE40', UK100: 'UK100',
  // metals
  GOLD: 'XAUUSD', SILVER: 'XAGUSD', PLATINUM: 'XPTUSD', COPPER: 'COPPER', PALLADIUM: null,
  // energy: same names
  WTI: 'WTI', BRENT: 'BRENT', NATGAS: 'NATGAS',
  // grains, sugar and crypto: outside the swing book's universe
  SOYBEAN: null, WHEAT: null, CORN: null, SUGAR: null, BTCUSD: null,
});
export const DESK_MARKETS = Object.freeze(Object.keys(DESK_MAP));
export const COVERED = Object.freeze(DESK_MARKETS.filter(m => DESK_MAP[m]));
export const UNCOVERED = Object.freeze(DESK_MARKETS.filter(m => !DESK_MAP[m]));
/** asset-bias key -> the desk market that claims it (one each; the test proves no key is claimed twice). */
const DESK_OF = Object.freeze(Object.fromEntries(COVERED.map(m => [DESK_MAP[m], m])));

export const QUALITY = [
  { id: 'source', what: 'the asset-bias answer (the kept bias system) is held', fail: 'missing: every market reads NO VIEW' },
  { id: 'held', what: 'each covered desk market is in the asset-bias answer', warn: 'missing tonight: that market reads NO VIEW' },
  { id: 'data', what: 'each covered desk market has recent price data and a validated vote was not dropped for old yields', warn: 'no recent bar (NO VIEW), or a validated vote not cast on old data' },
];

const fin = Number.isFinite;
const has = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const norm = name => String(name ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * The desk market for a name: a desk name as written (any case, with or without '/', '_' or spaces: 'eur/usd' -> EURUSD), or an asset-bias key
 * of a covered market ('XAUUSD' -> GOLD, 'NAS100' -> NQ). null when it is neither. Never throws.
 */
export function deskMarketOf(name) {
  const n = norm(name);
  return !n ? null : has(DESK_MAP, n) ? n : has(DESK_OF, n) ? DESK_OF[n] : null;
}
/** The asset-bias key for a desk market name (null = not covered, or not a desk market). */
export const assetKeyOf = name => { const m = deskMarketOf(name); return m ? DESK_MAP[m] : null; };

const CALLS = ['LONG', 'SHORT', 'FLAT'];
const noView = (market, ab, why, extra = {}) => ({ market, source: SOURCE, version: ab?.version ?? null, swingBookVersion: ab?.data?.swingBookVersion ?? null, asOf: ab?.asOf ?? null,
  assetKey: null, call: 'NO VIEW', confidence: null, watchOnly: false, hold: null, bias: null, strength: null, label: 'NO VIEW', score: null,
  evidence: { tag: '-', text: 'No view.' }, topLayers: [], changed: false, stale: false, staleWhy: null, why, callWhy: null, ...extra });

/**
 * The call for one desk market from an asset-bias envelope (pure; never throws). Returns
 * { market, source 'asset-bias', version, swingBookVersion, asOf, assetKey, call LONG|SHORT|FLAT|NO VIEW, confidence, watchOnly, hold, bias, strength,
 *   label, score, evidence { tag, text }, topLayers [up to 3 { name, contribution }], changed, stale, staleWhy, why, callWhy }.
 * version = the asset-bias version that made the answer; call = the swing book's trade call, unchanged.
 */
export function callFor(ab, name) {
  const market = deskMarketOf(name);
  if (!market) return noView(String(name ?? ''), ab, 'not a desk market', { known: false });
  const key = DESK_MAP[market];
  if (!key) return noView(market, ab, UNCOVERED_WHY);
  const a = ab?.data?.assets?.[key];
  if (!a) return noView(market, ab, ab?.data?.assets ? 'the bias system has no answer for this market tonight' : 'the bias system answer is not held', { assetKey: key, stale: true, staleWhy: 'no asset-bias answer' });
  const today = ab.data.today ?? null, maxAge = ab.data.rules?.maxBarAgeDays ?? 5;
  const age = a.lastDate && today ? (Date.parse(today) - Date.parse(a.lastDate)) / 864e5 : null;
  const sup = a.evidence?.suppressed ?? [];
  const staleWhy = [a.bias === 'NO DATA' || age == null ? 'no recent price bars' : age > maxAge ? `last price bar ${a.lastDate}` : null,
    sup.length ? `a validated vote was not cast: its data is ${sup.map(s => (fin(s.staleDays) ? `${s.staleDays} business days` : 'several days')).join(', ')} old` : null].filter(Boolean).join('; ') || null;
  const topLayers = [...(a.layers ?? [])].filter(l => l.contribution).sort((x, y) => Math.abs(y.contribution) - Math.abs(x.contribution)).slice(0, 3).map(l => ({ name: l.name, contribution: l.contribution }));
  const base = { market, source: SOURCE, version: ab.version ?? null, swingBookVersion: ab.data.swingBookVersion ?? null, asOf: ab.asOf ?? null, assetKey: key };
  if (a.bias === 'NO DATA') return { ...noView(market, ab, 'no recent price data for this market: the bias system has no view', { assetKey: key, stale: true, staleWhy }), ...base };
  const side = a.call?.side;
  return { ...base, call: CALLS.includes(side) ? side : 'NO VIEW', confidence: a.call?.confidence ?? null, watchOnly: !!a.call?.watchOnly, hold: a.call?.hold ?? null,
    bias: a.bias, strength: a.strength ?? null, label: a.read, score: a.score ?? null,
    evidence: { tag: a.evidence?.tag ?? '-', text: a.evidence?.text ?? 'No view.' }, topLayers, changed: !!a.changed, stale: !!staleWhy, staleWhy,
    why: a.why ?? null, callWhy: a.call?.why ?? null };
}

/**
 * The core store: every desk market's call from one asset-bias envelope. A cheap map over an answer that is already built: no pull, no maths.
 * data: { today, source { dataset, version, swingBookVersion, asOf }, map (DESK_MAP), calls { MARKET: callFor row }, covered[], uncovered[],
 *         unclaimed[] (asset-bias markets no desk market reads), summary { markets, covered, uncovered, long, short, flat, noView, evidence { V, U, none } } }
 */
export function coreStore(assetBias, { now = Date.now() } = {}) {
  const ab = assetBias ?? null, held = !!ab?.data?.assets;
  const calls = Object.fromEntries(DESK_MARKETS.map(m => [m, callFor(ab, m)])), rows = Object.values(calls);
  const qItems = { source: Q.item([Q.rule('source', held, 'fail', 'asset-bias not held')]) };
  if (held) for (const m of COVERED) { const r = calls[m], present = !!ab.data.assets[DESK_MAP[m]];
    qItems[m] = Q.item([Q.rule('held', present, 'warn', `${DESK_MAP[m]} is not in the asset-bias answer`), present ? Q.rule('data', !r.stale, 'warn', r.staleWhy ?? 'stale') : null]); }
  const n = c => rows.filter(r => r.call === c).length, tag = t => rows.filter(r => DESK_MAP[r.market] && r.evidence.tag === t).length;
  const unclaimed = held ? Object.keys(ab.data.assets).filter(k => !has(DESK_OF, k)).sort() : [];
  const t = Date.parse(String(ab?.asOf ?? ''));
  return envelope(DATASET, {
    ok: held, version: VERSION, builtAt: new Date(now).toISOString(), asOf: ab?.asOf ?? null,
    stale: !held || !!ab.stale, staleWhy: !held ? 'asset-bias not held' : ab.stale ? `asset bias: ${ab.staleWhy ?? 'stale'}` : null,
    sources: [{ id: SOURCE, label: 'Asset bias (core L4: the swing book score, call and evidence grade per market)', asOf: ab?.asOf ?? null, ageH: fin(t) ? Math.round((now - t) / 36e5) : null }],
    quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW. One call per desk market from the kept bias system (swing bias -> swing book -> asset bias). Nothing is computed here: call is the swing book trade call, unchanged; bias, label and score are asset bias\'s read of the same score; evidence is asset bias\'s grade.',
      `Evidence: V = a validated rule is firing on the side of the bias; U = untested inputs only, no measured edge; - = no view. Not a trade signal.`,
      `${UNCOVERED.length} desk markets are outside the bias system and read NO VIEW (${UNCOVERED.join(', ')}): no call is borrowed from a related market.`,
      'FLAT is the swing book saying no trade tonight; NO VIEW is the system having nothing to say (not covered, or no recent price data).',
    ],
    data: { today: ab?.data?.today ?? null, source: { dataset: SOURCE, version: ab?.version ?? null, swingBookVersion: ab?.data?.swingBookVersion ?? null, asOf: ab?.asOf ?? null },
      map: DESK_MAP, calls, covered: [...COVERED], uncovered: [...UNCOVERED], unclaimed,
      summary: { markets: rows.length, covered: COVERED.length, uncovered: UNCOVERED.length, long: n('LONG'), short: n('SHORT'), flat: n('FLAT'), noView: n('NO VIEW'),
        evidence: { V: tag('V'), U: tag('U'), none: tag('-') } } },
  });
}
