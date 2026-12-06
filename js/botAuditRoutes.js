/**
 * botAuditRoutes — the backtest reference behind `bot-audit.html`'s overlay.
 *
 * GET /api/bot-audit/backtest-curve?bot=<status key> returns a bot's reference
 * backtest as a daily return series, but only for a bot whose backtest has been
 * confirmed to run the same config as the live bot. The only wired bot was Fib
 * Atlas; it and its backtest routes were deleted 2026-12-05. Every bot now
 * returns `available:false` with the honest reason, so the page says "not wired"
 * rather than drawing a blank chart that reads as agreement.
 */

// Bots with no verified backtest counterpart, and the honest reason. Shown to
// the user as-is — "not wired" is a fact about our plumbing, not about the bot.
const NOT_WIRED = {
  bot_status:                'MacroFX trades the live confluence path, which the Asia-range backtest does not reproduce (LEGO_MODULES.md drift #8).',
  macro_equity_bot_status:   'A backtest exists (/api/macro-equity-backtest/results) but its config has not been checked against the live bot.',
  signal_copier_status:      'Copies a third party’s Telegram signals; there is no strategy backtest to compare with. Its own per-signal outcome record (signal_copier_signals) is the benchmark.',
};

export function mountBotAuditRoutes(app) {
  app.get('/api/bot-audit/backtest-curve', (req, res) => {
    const bot = String(req.query.bot || '');
    res.json({
      ok: true, bot, available: false,
      reason: NOT_WIRED[bot] || 'No backtest is wired to this bot yet.',
    });
  });
}
