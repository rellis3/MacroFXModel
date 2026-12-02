// js/core/registry.js: THE CORE BRAIN CONTRACT. The one list of layers, datasets and the shape every core answer takes.
// Living tracker for humans: plans/CORE_BRAIN_ARCHITECTURE.md (read it first). Guarded by js/core/registry.test.mjs: every core module and route must be
// registered here, and every core answer must pass checkEnvelope().
//
// THE RULES (owner, 2026-12-02):
//   1. Each layer reads only the layer below it, through that layer's API. Nothing reaches past a layer to the raw stores or recomputes its numbers.
//   2. Every core answer has the same envelope (ENVELOPE below): the value plus as-of, sources, stale flag, version and notes.
//   3. New layers are built ALONGSIDE the old code, compared (/api/core/compare/<dataset>), readers switched one at a time, old ways deleted after ~2 weeks clean.
//   4. Inside the server, layers call each other's FUNCTIONS; the HTTP routes are for pages and outside readers (self-fetch costs memory on Railway).
//   5. Saved history is never rewritten. A record that spans a switch is split at the switch date; old derived series keep the version that made them.
//   6. The core fundamental engine's maths (layer 2, the macro scorecard) is not changed by the migration; improvements come later, with evidence.

export const LAYERS = [
  { n: 0, id: 'raw', name: 'Raw stores', what: 'Feeds as fetched: KV, R2, FRED, OANDA, IBKR pulls, scraped releases. Never read by a view or an engine above layer 1.' },
  { n: 1, id: 'datasets', name: 'Core datasets', what: 'One store per dataset (central-bank pricing, 2y yields, surprise z, COT, currency strength, risk state ...). One number per thing.' },
  { n: 2, id: 'fundamental', name: 'Core fundamental engine', what: 'Per-currency fundamental pillars (today: the macro scorecard, js/macroScorecardEngine.js). Named on the core, maths unchanged for now.' },
  { n: 3, id: 'derived', name: 'Derived engines', what: 'Factor scorecard, terms of trade, financial conditions, Taylor rule, regimes: read layers 1-2 only.' },
  { n: 4, id: 'decision', name: 'Decision rules', what: 'Rules start the call (currency bias, pair direction from legs, "did an input change"); the desk argues adjustments.' },
  { n: 5, id: 'narrative', name: 'Narrative', what: 'The desk write-up, newsletters, Helix and Jarvis explain the calls and flag disagreement. They do not originate numbers.' },
  { n: 6, id: 'views', name: 'Views', what: 'One visualisation per dataset; duplicate panels become links to it; each layer shows its own track record.' },
];

/** Where a dataset is in the migration. */
export const STATUS = {
  planned: 'not started',
  shadow: 'built alongside the old ways; compared daily; nothing reads it to make a call',
  switching: 'readers moving to it one at a time',
  adopted: 'every reader on the core; old ways waiting out the clean period',
  retired: 'old ways deleted',
};

/** The envelope every core answer carries. `data` holds the dataset's own shape (documented on its entry below). */
export const ENVELOPE = {
  ok: 'boolean: the store could be built',
  dataset: 'the DATASETS key',
  layer: 'the layer number',
  version: 'the code version that made it (bump when the maths changes; saved records keep it)',
  builtAt: 'ISO time this answer was built',
  asOf: 'ISO time of the newest input it reflects (null when nothing is held)',
  stale: 'boolean: an input is older than its dataset allows',
  staleWhy: 'plain words when stale, else null',
  sources: 'array of { id, label, asOf, ageH }',
  data: 'the dataset itself',
  notes: 'array of plain-words caveats',
};

/**
 * Every dataset, by layer. status moves planned -> shadow -> switching -> adopted -> retired; the log on plans/CORE_BRAIN_ARCHITECTURE.md records each move.
 *   module   the core file (js/core/...)          routes   the core route and the comparison route
 *   oldWays  what it replaces (deleted at retirement)   readers  the products that switch to it
 */
export const DATASETS = {
  'cb-pricing': {
    layer: 1, status: 'shadow', name: 'Central-bank pricing', since: '2026-12-02',
    module: 'js/core/cbPricing.js', routes: { core: '/api/core/cb-pricing', compare: '/api/core/compare/cb-pricing' },
    shape: 'data.banks[CCY]: { bank, policy, status, source, next {date, stepBp, prob, cumBp}, m3/m6/m12 {bp, date, w1Bp}, meetings[], notes }',
    builtOn: '/api/cb-pricing (js/terminal/cbPricingCore.js): futures strips (laptop IBKR) + the BoE OIS curve',
    oldWays: ['/api/cb-expectations m3/m12 rungs (js/cbExpectations.js)', '/api/cb-expectations meeting solve (js/cbMeetingPath.js)', '/api/fed-path zq second fed funds pull (js/fedPathZq.js)', 'Jarvis lanes (js/terminal/ratePathsCore.js buildLanes)'],
    readers: ['Macro tab central-bank summary', 'Helix week', 'Helix fact-check', 'Taylor board', 'Bias engine V1/V2 policy driver', 'Jarvis rate paths', 'Desk Pack (cb-expectations, fed-path)', 'priced vs desk'],
    findings: ['2026-12-02: 38 checks, 29 agree, 9 differ. The 3-month rung reads one quarterly contract, not the meetings (CAD 36 vs 57bp); the old BoE meeting solve prices 22bp at 17 Dec vs 4bp on the BoE OIS curve (Helix week reads it).'],
  },
  'yield-2y': {
    layer: 1, status: 'shadow', name: '2-year yields', since: '2026-12-03',
    module: 'js/core/yield2y.js', routes: { core: '/api/core/yield-2y', compare: '/api/core/compare/yield-2y' },
    shape: 'data.ccys[CCY]: { ccy, ok, tenor, tenorNote, level (%), date, chg1dBp, prevDate, chg5dBp, from5dDate, chg5dWhy, source {label, url, fetchOk, error, lastOkAt, fetchedAt}, ageD, stale }',
    builtOn: 'KV yield2y_daily_v1 (js/yield2y.js; /api/yield2y): each issuer\'s official daily 2y (FRED DGS2, ECB AAA SR_2Y, BoE IUDSNPY, MoF, SNB rendoeid, BoC Valet, RBA F2, RBNZ B2), built once per London weekday from 05:30',
    oldWays: ['/api/global-yields board and /api/global-yields/series (server.js _mbGlobalYields; Bundesbank 2y for EUR, no CHF/NZD)', '/api/g10-rates R2 archive board (js/helixData.js; Helix week G10_2Y)', '/api/yield-curve US short leg (FRED GS2 monthly, js/yieldCurveEngine.js)', '/api/rates-board US 2y (js/terminal/ratesBoardCore.js)', '/api/fx-fair-value own pull of the same series (server.js _fxfvBuild)'],
    readers: ['Bias engine V1 policy proxy', 'Bias engine V2 2y repricing proxy and pair y2 gap', 'Desk Terminal Macro yields panel and map layers', 'Desk Pack (global-yields, yield-curve)', 'Chart tab yield-spread overlays', 'FX factor scorecard rates momentum', 'World monitor', 'Helix G10 view, podcast, fact-check, week', 'Rates & policy board', 'yield-curve.html, world economies, global read'],
    findings: ['2026-12-03: 43 checks, 33 agree, 9 differ, 1 missing. Same date + same source = exact match everywhere. Differences are timing (the store is built at 05:30 London, one print behind the boards for USD/EUR/CAD by the afternoon) and source (EUR Bund 2y vs euro AAA 2y, 4.5bp).',
      '2026-12-03: the "UK 2y" everywhere is BoE IUDSNPY, the 5-YEAR par yield; js/yield2y.js labels it 2y, so bias engine V1/V2 read a 5y as a 2y for GBP (no call affected today: V1 used futures). A true UK 2y needs a new source (owner decision).',
      '2026-12-03: NZD 2y is held nowhere (RBNZ returns 403), so the bias engine\'s NZD policy proxy is empty. Switching afternoon readers needs a second daily build of the store (owner decision).'],
  },
  'surprise-z': { layer: 1, status: 'planned', name: 'Data surprise z', oldWays: ['surprise index', 'macro engines board', 'eco grid', 'surprise roll-up'], readers: ['Desk Pack', 'eco grid', 'Helix'] },
  'cot': { layer: 1, status: 'planned', name: 'COT positioning', oldWays: ['cot-state', 'cot-extremes'], readers: ['Desk Pack', 'positioning views'] },
  'ccy-strength': { layer: 1, status: 'planned', name: 'Currency strength', oldWays: ['strength board', 'World matrix', 'replay', 'map layer', 'price-read rule'], readers: ['Currencies tab', 'Jarvis', 'Desk Pack'] },
  'risk-state': { layer: 1, status: 'planned', name: 'Risk state', oldWays: ['risk flags', 'world stress', 'regime board', 'HMM', 'global read', 'bias engine risk score'], readers: ['Desk Pack', 'bias engine', 'Through the day'] },
  'fundamental-core': { layer: 2, status: 'planned', name: 'Core fundamental pillars', module: null, builtOn: 'js/macroScorecardEngine.js (unchanged)', oldWays: [], readers: ['bias engine', 'factor anchor', 'desk run'] },
};

const isIso = v => typeof v === 'string' && Number.isFinite(Date.parse(v));

/** Build an envelope. Everything not given gets its empty value, so readers never meet a missing field. */
export function envelope(dataset, { ok = true, version, builtAt, asOf = null, stale = false, staleWhy = null, sources = [], data = null, notes = [] } = {}) {
  const d = DATASETS[dataset];
  if (!d) throw new Error(`core: dataset ${dataset} is not in js/core/registry.js`);
  return { ok: !!ok, dataset, layer: d.layer, version, builtAt, asOf, stale: !!stale, staleWhy: stale ? (staleWhy ?? 'an input is stale') : null, sources, data, notes };
}

/** The problems with an answer's envelope ([] = fine). */
export function checkEnvelope(a) {
  const p = [];
  if (!a || typeof a !== 'object') return ['not an object'];
  for (const k of Object.keys(ENVELOPE)) if (!(k in a)) p.push(`missing ${k}`);
  if (!DATASETS[a.dataset]) p.push(`dataset ${a.dataset} not registered`);
  else if (a.layer !== DATASETS[a.dataset].layer) p.push(`layer ${a.layer} does not match the registry (${DATASETS[a.dataset].layer})`);
  if (typeof a.version !== 'string' || !a.version) p.push('version must be a non-empty string');
  if (!isIso(a.builtAt)) p.push('builtAt must be an ISO time');
  if (a.asOf != null && !isIso(a.asOf)) p.push('asOf must be an ISO time or null');
  if (typeof a.stale !== 'boolean') p.push('stale must be boolean');
  if (!Array.isArray(a.sources)) p.push('sources must be an array');
  else a.sources.forEach((s, i) => { if (!s?.id) p.push(`sources[${i}] has no id`); });
  if (!Array.isArray(a.notes)) p.push('notes must be an array');
  return p;
}

/** The registry as served by /api/core/registry (the tracker on core-brain.html). */
export const registry = () => ({ layers: LAYERS, status: STATUS, envelope: ENVELOPE, datasets: DATASETS });
