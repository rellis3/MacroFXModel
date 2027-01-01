// js/backtestAiRoutes.js: the backtest AI analysis: a backtest's config and results sent to the model for a structured read. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountBacktestAi() where the code stood.

export function mountBacktestAi(app, { _aiAnyKey, _antText, callModel }) {
// ── Backtest AI analysis — sends config + results to Claude, returns structured feedback ──
app.post('/api/ai-backtest', async (req, res) => {
  // Was ANT_KEY-only. callModel picks the provider for this task and throws if THAT
  // one has no key, so gating on Anthropic would 503 a working DeepSeek setup.
  if (!_aiAnyKey()) return res.status(503).json({ error: 'no model provider configured (set ANT_KEY, DEEPSEEK_KEY or MOONSHOT_KEY in Railway)' });

  const { symbol, cfg, results } = req.body ?? {};
  if (!results) return res.status(400).json({ error: 'Missing results' });

  const c = cfg || {};
  const d = results;

  const feats = Object.entries(c.features || {})
    .filter(([, v]) => v.enabled).map(([, v]) => v.label).join(', ') || 'none';

  const winPct  = d.winRate   != null ? (d.winRate   * 100).toFixed(1) + '%' : '—';
  const ddPct   = d.maxDrawdown != null ? (d.maxDrawdown * 100).toFixed(1) + '%' : '—';
  const cagrPct = d.cagr      != null ? (d.cagr      * 100).toFixed(1) + '%' : '—';
  const kellyPct= d.kelly     != null ? (d.kelly     * 100).toFixed(1) + '%' : '—';

  const ewStr = String(c.entryWindow || 800).replace(/(\d{2})$/, ':$1');

  const prompt = `You are an expert FX algorithmic trading analyst. Give practical, specific feedback on this backtest.

STRATEGY: Mean-reversion FX — fade Fibonacci confluence levels from the Asia session range
SYMBOL: ${symbol || 'FX'}  |  MODE: ${c.strategyMode || 'mean_reversion'}
DATE RANGE: ${c.startDate || '?'} → ${c.endDate || '?'}  (${d.dateRange?.years ?? '?'} years)

CONFIG:
  R:R ${c.rrRatio}  |  SL: ${c.slMode}${c.slMode === 'range' ? ` ×${c.slFraction}` : ` ×${c.slMult}ATR`}  |  Min SL: ${c.minSlPips}p
  Confluence: ${c.method}  |  Filter: ${c.signalFilter}  |  Tol: ${c.confTolPips}p
  Min Conviction: ${c.minConviction}  |  Min Confirms: ${c.minConfirms}
  Entry window: ${ewStr} London
  Features: ${feats}
  Costs: ${c.spread}p spread + ${c.slippage}p slippage${c.commission ? ` + £${c.commission}/lot` : ''}
  1m Pattern Filter: ${c.m1PatternFilter || 'none'}

RESULTS:
  Trades: ${d.totalTrades}  |  Wins: ${d.wins}  |  Losses: ${d.losses}
  Win Rate: ${winPct}  |  Profit Factor: ${d.profitFactor?.toFixed(2) ?? '—'}
  Mean R: ${d.meanR?.toFixed(3) ?? '—'}  |  Sharpe: ${d.sharpe?.toFixed(2) ?? '—'}  |  Calmar: ${d.calmar?.toFixed(2) ?? '—'}
  Max Drawdown: ${ddPct}  |  CAGR: ${cagrPct}  |  Kelly: ${kellyPct}
  Break-even cost: ${d.breakEvenCostPips?.toFixed(1) ?? '—'} pips

Reply in this exact format (use ** for bold headers):

**VERDICT** — one sentence: Good / Marginal / Poor and the single most important reason

**STRENGTHS**
• what looks solid
• what looks solid

**CONCERNS**
• risk or weakness
• risk or weakness

**TWEAKS** — 3–5 specific suggestions; include exact parameter name and direction
• suggestion
• suggestion

**FEEL** — 1–2 sentences of trader instinct on this setup`;

  try {
    const antRes = await callModel({ task: 'misc', maxTokens: 700,
      prompt: prompt });

    // Same leftover, same cause as /api/analysis above: callModel throws instead of
    // returning a Response.
    const antData = antRes;
    const text = (_antText(antData) || '(empty)');
    res.json({ ok: true, text });
  } catch (e) {
    console.error('[ai-backtest]', e.message);
    res.status(500).json({ error: e.message });
  }
});

// CME futures live price — proxies Yahoo Finance so the browser avoids CORS issues.
// Returns { ok, price, symbol } where price is the raw CME futures price.
// Inverted pairs (6J, 6C, 6S) return the raw CME quote; client converts to spot-equivalent.
// The futures-price anchor for the OI basis conversion (Basis = Futures − Spot;
// spot-level = strike − basis). It MUST be a measured price, never an OI estimate
// (the course, education/open-interest-course-notes.md §Lesson 03). Two sources,
// tried in order so a Yahoo outage/rate-limit doesn't silently drop the bot back
// to the bad OI-centroid estimate:
//   1) Yahoo futures (GC=F, ES=F, 6E=F …) — the real CME future (query1 → query2).
//   2) OANDA fallback — the instrument's own CFD/spot price. For gold + indices the
//      retail CFD tracks the future closely (course §Lesson 03: "index CFDs track
//      the futures, basis small"), so it's a sound anchor; for FX it's spot, giving
//      basis≈0 (a few pips off) — still far better than a garbage estimate.
}
