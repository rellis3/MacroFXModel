// js/eodActivityRoutes.js: today's participation against its own recent norm (/api/eod-activity). Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountEodActivity() where the code stood.
import { instrument } from './instrumentRegistry.js';

export function mountEodActivity(app, { CACHE_MAX_SERIES, _liqGateOandaSym, _m5SrvCache, capMap, fetchOandaCandleRange }) {
// ── /api/eod-activity — today's participation against its own recent norm ────
// The end-of-day brief needs to say whether a move came on heavy or thin
// participation. OANDA gives a TICK COUNT, not traded size (see the note in
// fetchOandaCandleRange), so this is an activity proxy and the payload says so in
// `unit` — a caller that prints it as "volume" without that word is misreporting it.
//
// Ratio is against the MEDIAN of the prior sessions, not the mean: one central-bank
// day in the window drags a mean enough to make an ordinary day look quiet.
//
// Cached 30 minutes and limited to a fixed spine, because every miss is one OANDA
// round trip per instrument and this page can sit open all day. The brief names these
// markets whatever else the board did, which is the point of a spine.
const _EOD_SPINE = [
  { name: 'GOLD', sym: 'XAU_USD' }, { name: 'NQ', sym: 'NAS100_USD' },
  { name: 'SPX500', sym: 'SPX500_USD' }, { name: 'USDJPY', sym: 'USD_JPY' },
  { name: 'EURUSD', sym: 'EUR_USD' }, { name: 'GBPUSD', sym: 'GBP_USD' },
  { name: 'AUDUSD', sym: 'AUD_USD' }, { name: 'BTCUSD', sym: 'BTC_USD' },
];
let _eodAct = { at: 0, data: null };
async function _eodActivity() {
  const to = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  const out = {};
  for (const { name, sym } of _EOD_SPINE) {
    try {
      const bars = await fetchOandaCandleRange(sym, 'D', `${from}T00:00:00Z`, `${to}T23:59:59Z`);
      const vols = bars.map(b => Number(b.volume)).filter(v => Number.isFinite(v) && v > 0);
      if (vols.length < 6) continue;
      const today = vols[vols.length - 1];
      // the PRIOR sessions only -- including today in its own baseline pulls the ratio
      // toward 1 and is worst exactly on the days worth flagging
      const prior = vols.slice(0, -1).slice(-20).sort((a, b) => a - b);
      const med = prior[Math.floor(prior.length / 2)];
      out[name] = { today, median: med, n: prior.length, ratio: med > 0 ? +(today / med).toFixed(2) : null };
    } catch (e) { console.warn('[eod-activity]', name, e.message); }
  }
  return { ok: true, unit: 'OANDA tick count — an activity proxy, not traded size', instruments: out, at: new Date().toISOString() };
}
app.get('/api/eod-activity', async (_req, res) => {
  try {
    if (!process.env.OANDA_KEY) return res.status(503).json({ ok: false, error: 'OANDA_KEY not configured' });
    if (!_eodAct.data || Date.now() - _eodAct.at > 30 * 60_000) {
      _eodAct = { at: Date.now(), data: await _eodActivity() };
    }
    res.set('Cache-Control', 'public, max-age=900');
    res.json({ ..._eodAct.data, cached: Date.now() - _eodAct.at > 1000 });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// ── /api/ohlc-range — OHLC candles over an explicit date window (paginated) ──
// ?symbol=EUR/USD&from=YYYY-MM-DD&to=YYYY-MM-DD[&granularity=M15]
// Powers the forecast-replay chart. Defaults to M15.
// M1 added for the Impulse-Range Lab's 3m/1m lower-timeframe reaction test
// (js/impulseRangeEngine.js) — OANDA has no native M3 granularity, so 3m
// bars are resampled client-side from M1 via barUtils.resampleTo(bars, 3).
// fetchOandaCandleRange is already granularity-agnostic (paginates 5000
// candles/page regardless of gran), so this is a pure allow-list widening.
const _RANGE_GRAN = new Set(['M1', 'M5', 'M15', 'M30', 'H1', 'D']);
app.get('/api/ohlc-range', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured' });
  const symbol = req.query.symbol;
  if (!symbol) return res.status(400).json({ error: 'symbol param required' });
  const gran = (req.query.granularity || 'M15').toUpperCase();
  if (!_RANGE_GRAN.has(gran)) return res.status(400).json({ error: `Unsupported granularity: ${gran}` });
  const from = String(req.query.from ?? ''), to = String(req.query.to ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return res.status(400).json({ error: 'from & to required as YYYY-MM-DD' });
  }
  const fromISO = `${from}T00:00:00Z`, toISO = `${to}T23:59:59Z`;
  if (Date.parse(toISO) < Date.parse(fromISO)) return res.status(400).json({ error: 'to must be ≥ from' });
  const instrument = _liqGateOandaSym(String(symbol).replace('/', '_'));
  const cacheKey = `range_${gran}_${instrument}_${from}_${to}`;
  const cached = _m5SrvCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 10 * 60_000) return res.json(cached.data);
  try {
    const values = await fetchOandaCandleRange(instrument, gran, fromISO, toISO);
    const result = { values, meta: { symbol, granularity: gran, from, to, count: values.length } };
    _m5SrvCache.set(cacheKey, { data: result, ts: Date.now() });
    capMap(_m5SrvCache, CACHE_MAX_SERIES);
    res.json(result);
  } catch (err) {
    console.error('[ohlc-range]', err.message);
    res.status(500).json({ error: err.message });
  }
});
}
