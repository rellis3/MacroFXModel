// js/siteApiMap.js — shared 🗺 Site Map + 🔌 API Map overlays.
//
// Extracted 2026-08-17 from index.html so today.html (becoming the main hub,
// per the owner's "keep this page up to date" ask) gets the SAME, already-
// current map instead of a second copy that would silently drift — the exact
// failure mode CLAUDE.md's Lego Principle 1 warns about, and the same reason
// js/commandHub.js exists. index.html's SITE_MAP.md-backed content is the one
// copy now; both pages render it identically.
//
// Usage — a page just needs its own pill buttons calling openSiteMap()/
// openApiMap() (see index.html's 🗺/🔌 buttons) plus:
//   <script src="js/siteApiMap.js"></script>
// This injects its own CSS and both overlay modals into <body> automatically;
// nothing else to wire up.

(function () {
  if (!document.getElementById('samStyles')) {
    var style = document.createElement('style');
    style.id = 'samStyles';
    style.textContent = `
/* ── Site Map Modal ─────────────────────────────────────────────────────── */
#smOverlay{display:none;position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);align-items:center;justify-content:center}
#smOverlay.open{display:flex}
#smModal{background:#0d1117;border:1px solid #1e2a3a;border-radius:14px;width:min(860px,96vw);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.7)}
#smHeader{display:flex;align-items:center;gap:10px;padding:16px 20px 12px;border-bottom:1px solid #1e2a3a;flex-shrink:0}
#smHeader h2{margin:0;font-size:15px;font-weight:700;color:#e2e8f0;flex:1}
#smSearch{background:#111827;border:1px solid #1e2a3a;border-radius:7px;color:#e2e8f0;font-size:12px;padding:6px 11px;width:200px;outline:none;font-family:'DM Sans',sans-serif}
#smSearch:focus{border-color:#4f7df0}
#smClose{background:none;border:none;color:#64748b;font-size:18px;cursor:pointer;line-height:1;padding:2px 6px}
#smClose:hover{color:#e2e8f0}
#smBody{overflow-y:auto;padding:16px 20px 20px;display:flex;flex-direction:column;gap:18px}
.sm-group{display:flex;flex-direction:column;gap:2px}
.sm-group-hd{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:4px 0 6px;border-bottom:1px solid #1e2a3a;margin-bottom:4px}
.sm-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;font-size:9px;font-weight:700;letter-spacing:.06em;background:rgba(107,114,128,.15);border:1px solid rgba(107,114,128,.4);color:#9ca3af;vertical-align:1px}
.sm-item{display:flex;align-items:baseline;gap:8px;text-decoration:none;padding:5px 6px;border-radius:6px;transition:background .1s}
.sm-item:hover{background:#161b27}
.sm-item-name{font-size:12px;font-weight:600;color:#e2e8f0;white-space:nowrap;min-width:160px}
.sm-item-desc{font-size:11px;color:#64748b;line-height:1.4}
.sm-item.sm-hidden{display:none}

/* ── API Map Modal ──────────────────────────────────────────────────────── */
#amOverlay{display:none;position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);align-items:center;justify-content:center}
#amOverlay.open{display:flex}
#amModal{background:#0d1117;border:1px solid #1e2a3a;border-radius:14px;width:min(1180px,97vw);max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.7)}
#amHeader{display:flex;align-items:center;gap:10px;padding:16px 20px 12px;border-bottom:1px solid #1e2a3a;flex-shrink:0}
#amHeader h2{margin:0;font-size:15px;font-weight:700;color:#e2e8f0;flex:1}
#amHeader .am-count{font-size:11px;color:#64748b;font-weight:600;white-space:nowrap}
#amSearch{background:#111827;border:1px solid #1e2a3a;border-radius:7px;color:#e2e8f0;font-size:12px;padding:6px 11px;width:220px;outline:none;font-family:'DM Sans',sans-serif}
#amSearch:focus{border-color:#34d399}
#amClose{background:none;border:none;color:#64748b;font-size:18px;cursor:pointer;line-height:1;padding:2px 6px}
#amClose:hover{color:#e2e8f0}
#amBody{overflow-y:auto;padding:16px 20px 20px;display:flex;flex-direction:column;gap:22px}
.am-cat{display:flex;flex-direction:column;gap:12px}
.am-cat-hd{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:5px 0 7px;border-bottom:1px solid #1e2a3a}
.am-feat{display:flex;flex-direction:column;gap:1px;margin-bottom:6px}
.am-feat-hd{font-size:10.5px;font-weight:600;color:#8896ab;padding:3px 6px}
.am-row{display:grid;grid-template-columns:54px 260px 1fr 240px;gap:10px;align-items:baseline;padding:3px 6px;border-radius:6px;font-size:11.5px}
.am-row:hover{background:#161b27}
.am-method{font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:4px;text-align:center;letter-spacing:.03em;white-space:nowrap}
.am-get{background:#0d3b2e;color:#34d399}
.am-post{background:#3b2a0d;color:#fbbf24}
.am-put{background:#0d2b3b;color:#38bdf8}
.am-delete{background:#3b0d16;color:#f87171}
.am-path{font-family:'JetBrains Mono',Consolas,monospace;color:#c9d4e3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.am-desc{color:#94a3b8;line-height:1.4}
.am-consumers{color:#5b7085;font-size:10.5px;line-height:1.4}
.am-row.am-hidden{display:none}
@media (max-width:900px){.am-row{grid-template-columns:1fr;gap:2px}#amSearch{width:140px}}
`;
    document.head.appendChild(style);
  }

  if (!document.getElementById('smOverlay')) {
    document.body.insertAdjacentHTML('beforeend', `
<!-- ── Site Map Modal ──────────────────────────────────────────────────── -->
<div id="smOverlay" onclick="if(event.target===this)closeSiteMap()">
  <div id="smModal">
    <div id="smHeader">
      <h2>🗺 Site Map</h2>
      <input id="smSearch" type="search" placeholder="Filter pages…" oninput="smFilter(this.value)" autocomplete="off">
      <button id="smClose" onclick="closeSiteMap()">✕</button>
    </div>
    <div id="smBody">

      <div class="sm-group" data-group="live">
        <div class="sm-group-hd" style="color:#10b981">Live Trading</div>
        <a class="sm-item" href="desk.html" target="_blank"><span class="sm-item-name">🖥 The Desk</span><span class="sm-item-desc">One-page market read: risk light + calendar, AI story, per-instrument board (range used vs forecast, cone, regime, nearest level/zone), validated range-line + OI zones, bot heartbeats &amp; positions, forward evidence, exceptions feed, macro context drawer — every panel trust-labelled</span></a>
        <a class="sm-item" href="state.html" target="_blank"><span class="sm-item-name">🧭 Market State</span><span class="sm-item-desc">The Market State Engine: rates → credit → FX → equities → vol, who moved first, and the chain with the evidence status of every link (describes, does not forecast)</span></a>
        <a class="sm-item" href="today.html" target="_blank"><span class="sm-item-name">☀️ Daily Brief</span><span class="sm-item-desc">5-minute morning read: per-pair direction, range-used gauge, forecast levels with hit rates, sizing + news risk; drill into M5 chart, Decision Engine zones and the bot level book</span></a>
        <a class="sm-item" href="daily-plan.html" target="_blank"><span class="sm-item-name">🗒 Daily Plan</span><span class="sm-item-desc">One row per instrument: −p75/+p75 lines, % of the p75 range used, remaining room from the intraday re-forecast, long/short stop and size for a £ risk budget, and the measured spread at this hour</span></a>
        <a class="sm-item" href="live-range.html" target="_blank"><span class="sm-item-name">⏱ Live Range</span><span class="sm-item-desc">Hourly intraday range re-forecast: projected high/low at p50/p75/p90, probability each morning level is still reached, and the forecast scorecard</span></a>
        <a class="sm-item" href="forecaster.html" target="_blank"><span class="sm-item-name">📋 Forecaster Sheet</span><span class="sm-item-desc">The forecaster layers per instrument: HAR σ and regime, p50/p75 lines, remaining travel, stop distance and vol-based size. Shadow, not live</span></a>
        <a class="sm-item" href="har-shadow.html" target="_blank"><span class="sm-item-name">🧪 HAR Shadow Ladder</span><span class="sm-item-desc">Side-by-side forward test of the HAR-800 ladder against the live ladder, with a running scorecard. Frozen under the lockbox until its evaluation</span></a>
        <a class="sm-item" href="drill.html" target="_blank"><span class="sm-item-name">🎯 The Drill</span><span class="sm-item-desc">Read a real past session and commit before the reveal: which leg of the yield move did it, which link broke, which gold was trading, did credit confirm the scare. Six years of history, and nothing that asks which way price went</span></a>
        <a class="sm-item" href="market-view.html" target="_blank"><span class="sm-item-name">🌐 Market View</span><span class="sm-item-desc">What moves what, and what that is worth: who the tape is organised around today, the impact matrix of every X-against-Y this desk has asked (tested, null, explains, or never asked), and every node's move over a day, a week and a month</span></a>
        <a class="sm-item" href="weekmap.html" target="_blank"><span class="sm-item-name">🗺 The Week, Scored</span><span class="sm-item-desc">Every macro series' weekly move scored against its own history, this week placed in the distribution, and the past weeks that sat like this — with the test that says whether those weeks tell you anything</span></a>
        <a class="sm-item" href="rates.html" target="_blank"><span class="sm-item-name">📉 Rates &amp; Policy</span><span class="sm-item-desc">The curve, the 10-year split into real and inflation, the term premium and what is priced — with the desk's verdicts stapled on</span></a>
        <a class="sm-item" href="regime.html" target="_blank"><span class="sm-item-name">🧭 Regime</span><span class="sm-item-desc">Growth × inflation, monthly, on this desk's data — what each market did in each backdrop, with intervals</span></a>
        <a class="sm-item" href="evidence.html" target="_blank"><span class="sm-item-name">📗 Evidence Book</span><span class="sm-item-desc">Every relationship this desk has tested — claim, verdict, the number, the write-up — with what is firing right now and each finding's forward record as it accumulates. Feeds the morning brief, the chain read and the Desk Watch alerts.</span></a>
        <a class="sm-item" href="levels.html" target="_blank"><span class="sm-item-name">🎯 Entry Lens</span><span class="sm-item-desc">All-pairs view: macro regime, vol bands, Asia range, z-score conviction and entry bias in one table</span></a>
        <a class="sm-item" href="vol-forecast-v3.html" target="_blank"><span class="sm-item-name">📐 Vol Forecast v3</span><span class="sm-item-desc">Same forecaster and exports as v2 in a compact layout — chart + pinned lines, ladder, live vote per card; Details sheet joins hit rates, path odds, Level Atlas give-back, Vol Intelligence regime and Jump/Diffusion; chart snapshot, light mode, phone layout</span></a>
        <a class="sm-item" href="vol-forecast-v2.html" target="_blank"><span class="sm-item-name">📐 Vol Forecast v2</span><span class="sm-item-desc">EWMA σ forecaster (v2 constants); per-pair daily / weekly / 20-day range projections — use this over v1</span></a>
        <a class="sm-item" href="forecast-replay.html" target="_blank"><span class="sm-item-name">📊 Forecast Replay</span><span class="sm-item-desc">Multi-day forecast overlay — pick pair + date range; every session's H/C±/L median &amp; 75th lines anchored on that day's open, vs realized high/low, on one scrollable chart</span></a>
        <a class="sm-item" href="cog-replay.html" target="_blank"><span class="sm-item-name">📊 COG Replay</span><span class="sm-item-desc">Standalone replay of COG's reference forecasts stored in KV — pick one of COG's instruments, replay back to the first tracked day; his H/C±/L median &amp; 75th lines anchored on each day's open vs realized high/low. Includes a paste-and-Save panel to keep the KV store current</span></a>
        <a class="sm-item" href="forecast-reversion.html" target="_blank"><span class="sm-item-name">📈 Forecast Reversion</span><span class="sm-item-desc">Arm each forecast line independently; every touch fades back to the inner band (symmetric stop) with entry ▸ exit markers + a live win/loss/expired tally, Original &amp; COG calcs. Visual, in-sample — not evidence of edge</span></a>
        <a class="sm-item" href="estimator-ab.html" target="_blank"><span class="sm-item-name">⚖️ Vol Estimator A/B</span><span class="sm-item-desc">Yang-Zhang vs Realized-Variance+HAR, London-anchored — same band geometry, σ input only; pinball skill + paired day-by-day win-rate to decide a drop-in estimator swap</span></a>
        <a class="sm-item" href="vol-horse-race.html" target="_blank"><span class="sm-item-name">🏇 Vol Horse Race</span><span class="sm-item-desc">The gold workbook's estimator race generalised to EVERY instrument: 8 σ-forecasters (RW / EWMA / HV / Yang-Zhang / GARCH / HAR-RV / Combo-5050 / Combo-optimal) scored causally against next-day realised vol, ranked on QLIKE, OOS. Per-instrument winner + the platform's current σ flagged, grouped by asset class, with a "does HAR-RV's gold win generalise?" tally. Forecast accuracy only — a better σ places the median/75th lines better; it is NOT itself a trading edge</span></a>
        <a class="sm-item" href="sigma-fade-ab.html" target="_blank"><span class="sm-item-name">🔬 σ Fade A/B</span><span class="sm-item-desc">The accuracy→edge test: the horse race found HAR-RV far better than the platform's GARCH/HV for indices+gold — the fade's weakest instruments. This runs the SAME confirmed pooled fade under platform σ vs HAR σ, side by side (OOS, 1-min, cost ×1/×2/×3), to see if better-calibrated bands actually lift the pooled Sharpe there. Lifts = swap justified on trading grounds; wash = σ isn't the bottleneck, the swap is only a line-accuracy nicety</span></a>
        <a class="sm-item" href="telegram-v2.html" target="_blank"><span class="sm-item-name">📡 Telegram v2</span><span class="sm-item-desc">Confidence-engine alert system; offline-learned, after-cost-expectancy graded, sends via Railway server</span></a>
        <a class="sm-item" href="performance.html" target="_blank"><span class="sm-item-name">📊 Performance</span><span class="sm-item-desc">Live trading P&amp;L tracker — cumulative returns, drawdown, win rate summary stats</span></a>
        <a class="sm-item" href="journal.html" target="_blank"><span class="sm-item-name">📒 Trade Journal</span><span class="sm-item-desc">Log, tag and review trade entries by pair, session and setup type</span></a>
        <a class="sm-item" href="bot-config.html" target="_blank"><span class="sm-item-name">🤖 Bot Config</span><span class="sm-item-desc">Python bot settings: MAGIC numbers, modes, MT5 accounts, live plan viewer (Gold on separate account)</span></a>
        <a class="sm-item" href="bot-audit.html" target="_blank"><span class="sm-item-name">📉 Bot Audit</span><span class="sm-item-desc">Live performance tearsheet per bot and across the book — equity curve, drawdown from peak, rolling return, monthly heatmap, bootstrap bands, MFE/MAE and exit mix, plus a gross-vs-net costs tab that shows what execution actually takes. Read-only companion to Bot Config (which stays the write surface). Two honest limits, both stated on the page: return %/CAGR/Calmar need a capital base you type in (bots share MT5 accounts, so there is no per-bot denominator in config yet), and the Distributions tab bootstraps the book against ITSELF — it cannot yet say &quot;live vs what the backtest expected&quot;, which needs a frozen expect_&lt;bot&gt; and a stop distance per live trade (MD files/LIVE_BACKTEST_ALIGNMENT.md).</span></a>
        <a class="sm-item" href="bot-config.html#tab-analogml" target="_blank"><span class="sm-item-name">🔮 AnalogML Trades</span><span class="sm-item-desc">The live AnalogML output — motif_track.py's hourly N-touch structural-motif scan, open/closed paper trades table. This is the actual daily trade log (previously undiscoverable from the Site Map — the only prior AnalogML entry pointed at the retired k-NN backtest below). As of 2026-08-21 the underlying log (AnalogML/data/motif_trades.json) hasn't advanced past 2026-08-13 — check motif_track_loop.sh is still running on Railway if this looks stale</span></a>
        <a class="sm-item" href="gold.html" target="_blank"><span class="sm-item-name">🥇 Gold Model</span><span class="sm-item-desc">XAU/USD two-layer regime model with live levels, session bias and bot state</span></a>
        <a class="sm-item" href="gold-zones.html" target="_blank"><span class="sm-item-name">🗺 Gold Zones</span><span class="sm-item-desc">Key S/R zones and fib extension levels for Gold, updated each session</span></a>
        <a class="sm-item" href="oi-zones.html" target="_blank"><span class="sm-item-name">🎯 OI Zones</span><span class="sm-item-desc">OI Gamma bot: dealer-gamma zones + live multiday trades (entries, SL/TP, P/L) per instrument</span></a>
        <a class="sm-item" href="nasdaq-threshold-engine.html" target="_blank"><span class="sm-item-name">📡 NQ Gate Live</span><span class="sm-item-desc">NASDAQ macro threshold live signal — gates equity exposure based on macro regime score</span></a>
        <a class="sm-item" href="cog-v2-engine.html" target="_blank"><span class="sm-item-name">⚙ COG v2</span><span class="sm-item-desc">Centre-of-Gravity v2 live engine — intraday mean-reversion signals from price distribution</span></a>
        <a class="sm-item" href="liquidity-pulse.html" target="_blank"><span class="sm-item-name">💧 Liquidity Pulse</span><span class="sm-item-desc">Intraday liquidity monitor: DXY, bonds, risk-on/off pulse; gates intraday entries</span></a>
        <a class="sm-item" href="global-liquidity.html" target="_blank"><span class="sm-item-name">🌊 Global Liquidity</span><span class="sm-item-desc">GLI nowcast, macro regime classification, FX book target levels — mobile-friendly view</span></a>
        <a class="sm-item" href="trade-decision-engine.html" target="_blank"><span class="sm-item-name">🎯 Trade Decision Engine</span><span class="sm-item-desc">Per-event go/skip API test harness — zone touch → probability, direction and size in ms (meta-labeling v0)</span></a>
        <a class="sm-item" href="continuation-fade-ticker.html" target="_blank"><span class="sm-item-name">📡 Continuation vs Fade Ticker</span><span class="sm-item-desc">Live decision-zone card: zone quality, continuation %, fade %, confidence — all re-scored as price ticks</span></a>
        <a class="sm-item" href="upcoming-trades.html" target="_blank"><span class="sm-item-name">📋 Upcoming Trades</span><span class="sm-item-desc">Ranked watchlist of every live zone by distance to price — where the ruleset says to look (uncalibrated prior, not a proven signal)</span></a>
        <a class="sm-item" href="trade-cards.html" target="_blank"><span class="sm-item-name">🃏 Trade Cards</span><span class="sm-item-desc">Per-pair card board: nearest zone, TP/SL, confidence and a live chart — an alert board, not an execution system</span></a>
        <a class="sm-item" href="oi-dashboard.html" target="_blank"><span class="sm-item-name">◆ OI Analytics</span><span class="sm-item-desc">Open-interest analytics per instrument: OI levels, dealer walls, COT positioning, hold calibration</span></a>
        <a class="sm-item" href="pattern-lab.html" target="_blank"><span class="sm-item-name">📐 Pattern Lab (live)</span><span class="sm-item-desc">Classical chart-pattern scanner driving the live pattern bot — a scanner, not evidence (no cost model / IS-OOS on the page)</span></a>
        <a class="sm-item" href="range-zones.html" target="_blank"><span class="sm-item-name">📊 Range Zones</span><span class="sm-item-desc">Today's Asia/Monday range zones the live range-line bot is watching — the levels it would trade</span></a>
        <a class="sm-item" href="giveback.html" target="_blank"><span class="sm-item-name">💸 Give-Back</span><span class="sm-item-desc">MFE vs realized exit per bot — how much open profit each bot hands back (exit quality)</span></a>
        <a class="sm-item" href="brief-config.html" target="_blank"><span class="sm-item-name">⚙️ Brief Config</span><span class="sm-item-desc">Configure what the Morning Brief auto-generates each day (runs server-side at the chosen hour)</span></a>
      </div>

      <div class="sm-group" data-group="macrodata">
        <div class="sm-group-hd" style="color:#34d399">Macro Data &amp; Sentiment</div>
        <a class="sm-item" href="macro-scorecard.html" target="_blank"><span class="sm-item-name">🏆 Macro Scorecard</span><span class="sm-item-desc">Aggregated per-currency macro scorecard across all indicator tiles below</span></a>
        <a class="sm-item" href="fomc-sentiment.html" target="_blank"><span class="sm-item-name">🏛 FOMC Sentiment</span><span class="sm-item-desc">FOMC statement hawkish/dovish wording changes per meeting</span></a>
        <a class="sm-item" href="ecb-sentiment.html" target="_blank"><span class="sm-item-name">🇪🇺 ECB Sentiment</span><span class="sm-item-desc">ECB statement/press-conference sentiment per meeting</span></a>
        <a class="sm-item" href="boe-sentiment.html" target="_blank"><span class="sm-item-name">🇬🇧 BoE Sentiment</span><span class="sm-item-desc">Bank of England statement/minutes sentiment per meeting</span></a>
        <a class="sm-item" href="boj-sentiment.html" target="_blank"><span class="sm-item-name">🇯🇵 BoJ Sentiment</span><span class="sm-item-desc">Bank of Japan statement sentiment per meeting</span></a>
        <a class="sm-item" href="rbnz-sentiment.html" target="_blank"><span class="sm-item-name">🇳🇿 RBNZ Sentiment</span><span class="sm-item-desc">RBNZ OCR decision + record of meeting sentiment per meeting</span></a>
        <a class="sm-item" href="rba-sentiment.html" target="_blank"><span class="sm-item-name">🇦🇺 RBA Sentiment</span><span class="sm-item-desc">RBA decision statement, SMP and minutes sentiment per meeting</span></a>
        <a class="sm-item" href="boc-sentiment.html" target="_blank"><span class="sm-item-name">🇨🇦 BoC Sentiment</span><span class="sm-item-desc">Bank of Canada announcement, MPR and deliberations sentiment per meeting</span></a>
        <a class="sm-item" href="snb-sentiment.html" target="_blank"><span class="sm-item-name">🇨🇭 SNB Sentiment</span><span class="sm-item-desc">Swiss National Bank quarterly assessment, introductory remarks and summary of discussion sentiment</span></a>
        <a class="sm-item" href="fiscal-events.html" target="_blank"><span class="sm-item-name">🏛 Fiscal Events</span><span class="sm-item-desc">UK Budget / Spring Forecast and US Quarterly Refunding: the documents captured, gilt and Treasury supply and headroom pulled out, a written read and the first 30 minutes of market reaction</span></a>
        <a class="sm-item" href="beige-book.html" target="_blank"><span class="sm-item-name">📖 Beige Book</span><span class="sm-item-desc">Fed Beige Book release viewer with sentiment scoring and calendar</span></a>
        <a class="sm-item" href="cpi.html" target="_blank"><span class="sm-item-name">📈 CPI / Inflation</span><span class="sm-item-desc">US CPI / inflation release dashboard</span></a>
        <a class="sm-item" href="ppi.html" target="_blank"><span class="sm-item-name">🏭 PPI</span><span class="sm-item-desc">US pipeline inflation read</span></a>
        <a class="sm-item" href="gdp.html" target="_blank"><span class="sm-item-name">📊 GDP / Growth</span><span class="sm-item-desc">Per-currency growth read</span></a>
        <a class="sm-item" href="ism.html" target="_blank"><span class="sm-item-name">🏭 Business Activity</span><span class="sm-item-desc">Per-currency business-activity (ISM/PMI) read</span></a>
        <a class="sm-item" href="labor-market.html" target="_blank"><span class="sm-item-name">💼 Labor Market</span><span class="sm-item-desc">Per-currency labor-market strength read</span></a>
        <a class="sm-item" href="retail-sales.html" target="_blank"><span class="sm-item-name">🛒 Retail Sales</span><span class="sm-item-desc">Per-currency consumer spending read</span></a>
        <a class="sm-item" href="consumer-confidence.html" target="_blank"><span class="sm-item-name">🙂 Consumer Confidence</span><span class="sm-item-desc">US consumer confidence dashboard</span></a>
        <a class="sm-item" href="trade-balance.html" target="_blank"><span class="sm-item-name">⚖️ Trade Balance</span><span class="sm-item-desc">Trade-balance data per currency</span></a>
        <a class="sm-item" href="real-yield.html" target="_blank"><span class="sm-item-name">💰 Real Yield</span><span class="sm-item-desc">Per-currency real yields for macro context</span></a>
        <a class="sm-item" href="yield-curve.html" target="_blank"><span class="sm-item-name">📉 Yield Curve</span><span class="sm-item-desc">Yield curve macro dashboard (distinct from the P3 display panel)</span></a>
        <a class="sm-item" href="rate-matrix.html" target="_blank"><span class="sm-item-name">🧮 Rate Matrix</span><span class="sm-item-desc">Cross-currency rate-differential matrix</span></a>
        <a class="sm-item" href="event-response.html" target="_blank"><span class="sm-item-name">📅 Event Response</span><span class="sm-item-desc">What each scheduled release actually does to each pair — size, timing and the spread of outcomes, measured, with sample sizes</span></a>
      </div>

      <div class="sm-group" data-group="volresearch">
        <div class="sm-group-hd" style="color:#e879f9">Vol-Level Research</div>
        <a class="sm-item" href="vol-forecast-research.html" target="_blank"><span class="sm-item-name">🔬 Vol Forecast Research</span><span class="sm-item-desc">Daily Market Expectation Model — walk-forward evaluation of the forecast itself: calibration, sharpness, skill, regime/VoV/DoW breakdowns, auto-distilled findings</span></a>
        <a class="sm-item" href="vol-research-book.html" target="_blank"><span class="sm-item-name">📖 Vol Research Book</span><span class="sm-item-desc">Browsable research book answering the 7 forecast-quality questions (accuracy, calibration, stability, regime, sessions, expansion, completion) + estimator A/B — aggregated across all pairs, drill down per pair</span></a>
        <a class="sm-item" href="gold-line-system.html" target="_blank"><span class="sm-item-name">🥇 Gold line system</span><span class="sm-item-desc">The full system on the 18 shadow lines: Jordan's gold entry (arm then retest), VWAP ± 0.5σ target, rolling-MAE vs 0.15 × P90 stop; IS/OOS, fake-line placebo, equity curve and chart examples per year. NQ / EURUSD when run</span></a>
        <a class="sm-item" href="line-system-backtest.html" target="_blank"><span class="sm-item-name">📒 Line system backtest</span><span class="sm-item-desc">Standard backtest of the validated gold line system: every trade 2021–Aug 2026, IS/OOS, equity + drawdown, monthly heatmap, breakdowns by line/hour, outliers, Monte Carlo, trade list with candle charts, % / R / $ CSV exports. Portfolio-ready (gold only for now)</span></a>
        <a class="sm-item" href="gold-rolling-mae.html" target="_blank"><span class="sm-item-name">🧥 Rolling MAE stop</span><span class="sm-item-desc">Jordan's jackets test: how many past sessions of MAE set today's stop at the 18 shadow lines (10 windows, IS/OOS, per line vs pooled, σ-scaled), and the fade trade with that stop. Gold first; NQ / EURUSD when run</span></a>
        <a class="sm-item" href="vol-research-inventory.html" target="_blank"><span class="sm-item-name">🗂 Vol Research Inventory</span><span class="sm-item-desc">Consolidated inventory of all vol-forecast, exhaustion, VWAP, futures-vs-CFD and trade-management research mapped to the 30 brief questions (C.OG + Jordan), each finding with a verified quote from its results file</span></a>
        <a class="sm-item" href="cross-pair-research.html" target="_blank"><span class="sm-item-name">🧭 Cross-Pair Research</span><span class="sm-item-desc">The trend spotter — synthesises the per-pair research ACROSS all pairs: forecast-reliability ranking + trust tiers, cross-pair consistency, hidden predictors of forecast misses, within-day session structure, recurring day-types. Analysis, not a strategy</span></a>
        <a class="sm-item" href="forecast-path.html" target="_blank"><span class="sm-item-name">📐 Forecast Path (Cone &amp; Replay)</span><span class="sm-item-desc">The model's claim DRAWN, intraday or daily: M15 "next few hours" cone (per-bar EWMA σ × causal hour-of-day session profile, Gaussian envelopes) or D1 next-N-days cone (same volSigmaSeries → computeBands math as the live forecaster), on a TradingView chart with Monte-Carlo sample paths whose median is the "most-agreed path". Replay slider hindcasts any historical bar — cone drawn from strictly-prior data, then the actual candles revealed inside it — and a calibration tally grades every claim (P50→50%, P75→75%, drift direction vs coin flip) on non-overlapping windows. A calibration viewer, not a strategy</span></a>
        <a class="sm-item" href="swing-map.html" target="_blank"><span class="sm-item-name">🗺 Swing Map</span><span class="sm-item-desc">One instrument's multi-week picture from measured parts, each tagged validated / exploratory / context / untested: swing legs and the live leg, the two paths (bounce/flush first), the weekly/monthly reverting ranges, every CME expiry pinned to its date with its lean, building, gamma, charm and vanna, the option walls/flip/max pain, and a Monte Carlo + most-touched path with the expiry pull (untested; scored by forge/EXPIRY_TRACKER_PREREG.md)</span></a>
        <a class="sm-item" href="forecast-blend.html" target="_blank"><span class="sm-item-name">🔀 Forecast Blend (Model vs Analog)</span><span class="sm-item-desc">Cone A (forecast-path's model-based intraday cone) vs Cone B (analogCone — empirical, no distributional assumption: real historical windows matched by regime × realized-vol state, envelope = the empirical quantile spread of what actually happened next) vs a trailing-pinball-loss-weighted blend of the two (quantile averaging in log space, "BMA in spirit" — not a literal likelihood-weighted posterior). Weights fit in-sample, every calibration number graded out-of-sample. A calibration viewer, not a strategy</span></a>
        <a class="sm-item" href="expected-moves.html" target="_blank"><span class="sm-item-name">📊 Expected Moves (All Pairs)</span><span class="sm-item-desc">Board across the full 26-pair FX+gold universe: forecast-blend's Cone A/B blend (expected move ±p50/±p75 at a chosen horizon) + dayTypeCore's continue-vs-fade read (TREND→CONTINUE, RANGE→FADE) + a GEX call/put-wall proximity modifier from your pasted OI data, one row per pair, sortable by move size or direction conviction. A consolidated decision-support readout, not a validated combined-edge strategy — the GEX layer especially is explicitly folklore-tier per gammaFlow.js</span></a>
        <a class="sm-item" href="reversal-study.html" target="_blank"><span class="sm-item-name">↩️ Reversal-Point Research</span><span class="sm-item-desc">A SEPARATE calc from the vol forecast: extracts where price ACTUALLY reverses intraday (swings that held) and measures them vs the London-open + the running extreme. Shows, per pair, whether reversals cluster before/at/past the median range — the empirical exhaustion distance, split dominant vs minor + median/75th zone occupancy</span></a>
        <a class="sm-item" href="reversal-fade.html" target="_blank"><span class="sm-item-name">🎯 Reversal-Fade Test</span><span class="sm-item-desc">Falsification of the diagnostic above: re-places the dynamic fade line at k×median (k per-pair, self-calibrated from IS dominant reversals) and A/Bs it vs k=1, after cost, OUT-OF-SAMPLE. Confirmation + blind-scalp exits. A win = higher OOS net Sharpe than k=1 with ≥30 trades</span></a>
        <a class="sm-item" href="cog-fade.html" target="_blank"><span class="sm-item-name">🎯 COG-Fade Test</span><span class="sm-item-desc">Fades at COG's OWN reproduced line — the dynamically-projected median (1.56×σ ≈ raw Feller) and 75th (1.93×σ), σ = our YZ-30, per pair, costed, OUT-OF-SAMPLE. The clean confirmatory check at his calibrated placement; confirmation + blind-scalp exits. Result: null on FX (the level fade doesn't clear cost even at his line)</span></a>
        <a class="sm-item" href="cog-level-poc.html" target="_blank"><span class="sm-item-name">🎯 COG-Level POC</span><span class="sm-item-desc">COG's actual forecast levels vs actual price, on the days we have COG reference data (EURUSD / NQ / GOLD): did price reach COG's median / 75th / O-C level, revert or blow through, by how much and how many times. Runs off the stored KV reference exports</span></a>
        <a class="sm-item" href="cog-signal-log.html" target="_blank"><span class="sm-item-name">📝 COG Signal Log</span><span class="sm-item-desc">The primary-source ledger for COG's GATE system (distinct from his vol lines): log his four messages as they arrive — threshold 1, threshold 2 with its stop/risk tiers, the Long/Short fill, the close — and each completed day is resolved against real OANDA M5 bars with real costs. Builds a costed forward record of HIS calls that needs no model of his system, plus the runs test that separates "slow liquidity direction" from "fast pre-open read". Background: COG_OBSERVED_SYSTEM.md</span></a>
        <a class="sm-item" href="cog-reverse-engineer.html" target="_blank"><span class="sm-item-name">🔍 COG Reverse-Engineer</span><span class="sm-item-desc">Infers COG's vol ALGORITHM from his own stored outputs: hl_75÷hl_med reveals his percentile mapping (vs Feller 1.303) with no fitting; ranks candidate σ estimators by implied-constant stability; back-solved constants + reconstruction check + which daily anchor reproduces his published vol. Identifies/reproduces his line — does not create edge</span></a>
        <a class="sm-item" href="forecast-accuracy.html" target="_blank"><span class="sm-item-name">🎯 Forecast Accuracy</span><span class="sm-item-desc">Two lenses on the SAME line. Panel A — volatility (range) accuracy: realized H-L/O-C vs the forecast median (±5% hit + the exceed rate, which shows if a median runs wide/tight vs the ideal 50%), across Feller / COG / recal calibrations vs a naive floor. Panel B — exhaustion/level-fade: where the dominant reversal lands ÷ the median, median-line touch rate, revert vs blow-through. Accuracy of the range ≠ where price reverses</span></a>
        <a class="sm-item" href="reversion-proof.html" target="_blank"><span class="sm-item-name">🔬 Reversion Proof</span><span class="sm-item-desc">The transparent per-day version — no aggregate to trust blind. For one pair, EVERY London day: the median line (R above/below the midnight open), the actual high/low where price reverted, the gap in pips, and a win if within tolerance. Click any day to see the M1 candles with the line drawn on them. The aggregate is just the average of the rows you can read</span></a>
        <a class="sm-item" href="position-sizer.html" target="_blank"><span class="sm-item-name">⚖️ Position Sizer</span><span class="sm-item-desc">The RISK LAYER — turns the calibrated forecast range into vol-based position sizes: same $ risk on every trade regardless of the pair's vol, a stop outside the noise (stop = ×range), and a total-heat cap that scales the book down to fit. Currency-agnostic core (notional = risk% ÷ stop%) so no pip/FX-rate bug. A risk framework, not an alpha source — where the durable retail edge actually lives</span></a>
        <a class="sm-item" href="exhaustion-forecast.html" target="_blank"><span class="sm-item-name">↩️ Exhaustion Forecast</span><span class="sm-item-desc">The fade-back line, separate from the range: forecast distance = k_fade×σ where k_fade = median(dominant-reversal-run ÷ σ) from the IS half — where price is predicted to turn and fade back to open. Panel 1 checks the line's OOS accuracy + shows fade÷median (<1 FX turns early, >1 indices overshoot). Panel 2 runs the walkthrough's range-budget fade (fade the >budget extreme to open, costed OOS) vs an ungated baseline. Panel 3 is the hard falsification: strict marking + slippage + block-bootstrap Sharpe floor + per-year split</span></a>
        <a class="sm-item" href="price-slowdown-lab.html" target="_blank"><span class="sm-item-name">🐢 Price Slowdown Lab</span><span class="sm-item-desc">Decomposes "is price slowing down?" into the TWO volatility budgets a day spends: RANGE (path travelled, runHigh−runLow — what the HL bands model, spent by every move out AND back) vs DISPLACEMENT (distance from open — what the OC bands model, given back on the reach-in). Three real EURUSD days drawn (clean fade / round-trip / trend) show the gap between the curves IS the fade. Evidence over 10y × EUR/GBP/AUD: fading all the way to open is rare (~12%), the tradeable retrace to the OC-median happens ~40%, and a VELOCITY SPIKE into the exhaustion line lifts that from ~30% to ~50% — the kinematics carry the signal, the static range-budget count doesn't. Descriptive diagnostic (no costs / no IS-OOS split), built on computeBands + volSigmaSeries + touchFeatures</span></a>
        <a class="sm-item" href="fill-realism.html" target="_blank"><span class="sm-item-name">🔬 Fill-Realism Ladder</span><span class="sm-item-desc">The honest test of the per-line tearsheet's ~3.1 Sharpe: runs the exact same projected-band fade (computeBands+simulateEntry) on the same sessions at 1/15/60-min resolution — only the intrabar granularity changes. Coarse bars mark-to-close (hiding the outer-line stops, ~44% zero-duration); 1-min resolves real TP/SL touch order. If OOS Sharpe collapses toward 1-min, the edge was the fill, not the market. Shows Sharpe + zero-dur% per step + % retained</span></a>
        <a class="sm-item" href="honest-policy.html" target="_blank"><span class="sm-item-name">📉 Honest-Policy Portfolio</span><span class="sm-item-desc">COG's "Complete Book" reproduced honestly: his per-cell SELECTION (learn fade/follow/skip on the IS half, trade only winners OOS) + multi-pair PORTFOLIO — but on real 1-min TP/SL touch order, no favourable mark-to-close. Nets every instrument's OOS stream into one equity curve, the direct analogue of his Complete Book. If it's flat/negative his selection needs the optimistic marking; if it rises it's a real conditional edge to adopt. Shows portfolio Sharpe/return/DD + curve + per-instrument kept cells</span></a>
        <a class="sm-item" href="news-exhaustion.html" target="_blank"><span class="sm-item-name">🗞️ News-Exhaustion</span><span class="sm-item-desc">The ex-ante, exogenous, non-circular conditioner: the economic calendar (calendar_events.csv, 2014-2026, per-currency, impact-rated). Buckets each session by in-session news — Major (NFP/CPI/FOMC) / minor / none — and measures per bucket, IS/OOS: reached-75% (expansion proxy) + fade vs follow after-cost expectancy. Tests the thesis that news drives continuation (follow) while quiet days revert (fade). Two-step read: does the classifier show (news→more continuation), and does any bucket's fade/follow actually beat cost</span></a>
        <a class="sm-item" href="pooled-fade.html" target="_blank"><span class="sm-item-name">📈 Pooled VuManChu Fade</span><span class="sm-item-desc">The full method validated: VuManChu (WT+VWAP) on the 1-min chart + the trader's real exit (5-pip vol stop → trail from trailR·R toward the day-open target, close EOD) → every confirmed trade across all instruments pooled into ONE equity curve. Confirmed vs blind, OOS, cost ×1/×2/×3 + per-year. The bar: positive pooled Sharpe that beats blind AND survives ×2 cost = a real tradeable edge, the first to clear it. Heavy — streams 1-min M1 per pair</span></a>
        <a class="sm-item" href="forecast-style-fade.html" target="_blank"><span class="sm-item-name">🎯 Forecast-Style Fade</span><span class="sm-item-desc">Which FORECASTER'S lines fade best? The WT+VWAP-confirmed trade run against bands from 6 forecasters — platform (Feller × YZ/GARCH/HV), COG (his tighter constants × HV σ), YZ / GARCH / HV σ-swaps, HAR-RV — × 4 line types (proj High/Low median & 75th AND the tighter Close median & 75th the earlier tests missed) × fade vs follow-to-next-line. Pooled OOS after-cost expectancy matrix, greenest cell wins. Answers: does COG's or any other calc beat the platform's lines, which line type, and should you follow when it isn't fading</span></a>
        <a class="sm-item" href="forward-track.html" target="_blank"><span class="sm-item-name">📡 Forward-Track Fade</span><span class="sm-item-desc">The only test a backtest can't fake: a LIVE post-research record of the confirmed VuManChu fade. Each refresh re-scans every instrument's just-completed sessions and appends the WT+VWAP-confirmed signals (the same detectSessionSignals brick the validated pooled backtest uses — no copy) with realised outcome, persisted in CF KV. Forward Sharpe + ×2/×3 cost + per-instrument forward-vs-backtest expectancy, split at the tracking-start date. The tell: forward tracks the backtest = edge real; forward decays to zero = overfit</span></a>
        <a class="sm-item" href="feed.html" target="_blank"><span class="sm-item-name">📡 The Feed</span><span class="sm-item-desc">C.OG-style one-page feed: options, rates, commodities and liquidity. Treasury curve heat map with picked week/tenor, the Fed balance sheet weekly (TGA, RRP, reserves, net liquidity, SOFR − IORB), rolling S&amp;P / 10y / dollar / crude / gold correlations, sixteen commodities in their two-year range, and the VIX term curve, each with its tested verdict</span></a>
        <a class="sm-item" href="surface-lab.html" target="_blank"><span class="sm-item-name">🧊 Surface Lab</span><span class="sm-item-desc">COG-style live 3D surfaces rebuilt nightly: FX absorption ratio (how much of FX is one dollar trade), persistence by horizon (variance ratio, extend vs give back), vol time (when the day's movement happens) and the Treasury curve with its steepener/flattener label and what followed. Each with linked slice cards and what it means for your systems today</span></a>
        <a class="sm-item" href="daily-read.html" target="_blank"><span class="sm-item-name">📰 Daily Read</span><span class="sm-item-desc">Rebuilt every night: tomorrow's lines tagged CONTINUE / FAIR / EXHAUST from implied vol vs the forecast's own σ, yesterday scored against its ladder with a running reliability tally per tag, and one lesson picked from what the market actually did</span></a>
        <a class="sm-item" href="level-scenarios.html" target="_blank"><span class="sm-item-name">🎯 Level Scenarios</span><span class="sm-item-desc">Every level on the chart scored live: chance price reaches it in 30 min / 1 h / 2 h / 4 h / by 22:00 London, which of the nearest levels above and below comes first, and when. Frozen Phase 2 reach model (calibrated geometry, validated 2022-2026); after a touch is shown as ~50/50 because no reaction edge survived testing. Read-only, forward-logged</span></a>
        <a class="sm-item" href="forecast-line-backtest.html" target="_blank"><span class="sm-item-name">🧪 Forecast Line Backtest</span><span class="sm-item-desc">The Vol Forecast v3 chosen lines (persistence + implied vol) rebuilt point-in-time for every day 2020-08 to 2026-08 on 34 instruments, with rule trades checked on 1-minute bars after costs: equity curve, by-year results, line calibration, and a day browser showing the lines, the trades and what each layer said. Grows as each Forecaster Portfolio lesson adds its check</span></a>
        <a class="sm-item" href="decision-lab.html" target="_blank"><span class="sm-item-name">🧰 Decision Lab</span><span class="sm-item-desc">Workbench beside the locked Forecast Line Backtest: every rule A trade with what was knowable at entry (rates, 10y yield gap, COT positioning, VIX term structure, US surprises, IV÷RV, hour), green-vs-red splits with chance bands, and a filter builder that counts your tries. Exploratory; ideas go to one registered test</span></a>
        <a class="sm-item" href="paper-record.html" target="_blank"><span class="sm-item-name">📒 Rich-Vol Break Record</span><span class="sm-item-desc">Paper forward test of the one rule that passed the Fade/Continue research: breaks of the Vol Forecast lines on days when implied vol is rich vs realised (options-capture IV for FX/gold, CBOE VXN/VIX/VXD/RVX for indices). Flags set the evening before, signals 00:00-10:00 London, every trade scored at 5R/10R; no orders</span></a>
        <a class="sm-item" href="fade-viewer.html" target="_blank"><span class="sm-item-name">🔍 Fade Viewer</span><span class="sm-item-desc">The trust tool: pick a pair + date and see that day's forecast bands + 1-min candle path on a TradingView-style chart, with the engine's read of EVERY level — touched? what WaveTrend + VWAP said at the touch, did it confirm a fade, and where the managed exit landed (marked on the chart + a full table). Check by eye that the engine finds the fades the way you do. Same inspectSession brick as the validated backtest (byte-identical to detectSessionSignals); platform or HAR σ selectable</span></a>
        <a class="sm-item" href="vumanchu-chart.html" target="_blank"><span class="sm-item-name">〰️ VuManChu Pane → Image</span><span class="sm-item-desc">The WaveTrend pane as a shareable PICTURE instead of a sentence: WT1/WT2 + fill, the yellow wt1−wt2 line, and divergence lines drawn on BOTH oscillators, rendered server-side per pair/timeframe. Money flow deliberately excluded. Pick symbol/TF/bars and hit Send to Telegram, or GET /api/vumanchu/chart (png|svg|json) — the level-bot alerts now attach the same image automatically, so a chat reader sees the structure rather than reading "WT BEARISH". Zero-dependency raster (js/pngCanvas.js): no headless browser, ~70ms per pane</span></a>
        <a class="sm-item" href="vumanchu-state.html" target="_blank"><span class="sm-item-name">🎯 VuManChu State &amp; Forward Validation</span><span class="sm-item-desc">The live 1m/5m/15m VuManChu state per instrument, looked up in the FROZEN probability table vumanchuLab/ built over 10 years and 31 instruments — plus the running forward-validation scorecard. Reads are FADE / FOLLOW / NONE, and NONE is the expected answer most of the time (conflicting timeframes are ~2/3 of bars and carry no signal; a cell whose sign did not hold across most years is also treated as no read). The logger writes every read to vmlog_&lt;date&gt; BEFORE the outcome exists and resolves it once the horizon elapses, so the scorecard is genuine out-of-sample evidence rather than another in-sample number. Realised edge is shown against the baseline the table CLAIMED and against the noise band for the current sample size. Live state is asserted byte-identical to the offline panel by js/vumanchuState.test.mjs.</span></a>
        <a class="sm-item" href="backtest-vmc.html" target="_blank"><span class="sm-item-name">🌊 Backtest VMC Test</span><span class="sm-item-desc">Does VuManChu exhaustion at entry separate winning fades? Exploratory (n≈279, one window) — a steer, not proof</span></a>
        <a class="sm-item" href="backtest-exit-study.html" target="_blank"><span class="sm-item-name">🚪 Backtest Exit Study</span><span class="sm-item-desc">Replays bot trades under alternative exits (TP grid / trail / break-even / time stop) — exploratory, gross R</span></a>
      </div>

      <div class="sm-group" data-group="vol">
        <div class="sm-group-hd" style="color:#4f7df0">Vol &amp; Forecast</div>
        <a class="sm-item" href="honest-forecast-harness.html" target="_blank"><span class="sm-item-name">🔬 Honest Harness</span><span class="sm-item-desc">IS/OOS split backtester for vol-band strategies; the canonical OOS validation tool — costs on by default</span></a>
        <a class="sm-item" href="credit-leadlag.html" target="_blank"><span class="sm-item-name">🚨 Credit Lead-Lag</span><span class="sm-item-desc">Does HY credit-spread Δ lead NAS100 realized vol, beyond vol's own persistence? IS/OOS information-coefficient study (creditCore + HMM predictor)</span></a>
        <a class="sm-item" href="vol-backtest.html" target="_blank"><span class="sm-item-name">📊 Vol BT v1</span><span class="sm-item-desc">Original M1 walk-forward vol-band backtest (seven legs); read-only production reference</span></a>
        <a class="sm-item" href="vol-backtest-v2.html" target="_blank"><span class="sm-item-name">📊 Vol BT v2</span><span class="sm-item-desc">Per-horizon orchestration with regime A/B comparison; the active development backtest engine</span></a>
        <a class="sm-item" href="macrofx-zone-backtest.html" target="_blank"><span class="sm-item-name">🎯 Decision-Zone BT</span><span class="sm-item-desc">The 20-doc MacroFXModel price-only core: do confluence Decision Zones (≥2 independent evidence families) beat isolated levels OOS, and does the market-state selector beat a fixed fade/follow? Costed IS/OOS, 3 CSV exports</span></a>
        <a class="sm-item" href="macrofx-decision-backtest.html" target="_blank"><span class="sm-item-name">🧠 Decision Engine BT</span><span class="sm-item-desc">The ASSEMBLED MacroFXModel: on top of the zones, a market-state read directs each trade (follow/fade/stand-aside), a confidence gate makes it selective, and trade management (partial→break-even→trail→time) works the tail. A/B vs the naked v1 skeleton + confidence calibration + exit mix, costed IS/OOS</span></a>
        <a class="sm-item" href="trend-flip-backtest.html" target="_blank"><span class="sm-item-name">🔀 Trend-Flip BT</span><span class="sm-item-desc">HTF-bias-gated discrete flip entry: dayTypeCore (not the nulled EMA-stack idea) reads a daily bias + a lower-timeframe flip from weak into alignment, ATR stop + fixed-RR target walked on real M1, costed IS/OOS. Stage-1 exploratory — not yet OOS-validated</span></a>
        <a class="sm-item" href="weekly-vol-backtest.html" target="_blank"><span class="sm-item-name">📅 Weekly Vol BT</span><span class="sm-item-desc">Same engine as v2 parameterised for weekly horizon (σ × √5 scaling)</span></a>
        <a class="sm-item" href="vol-forecast-bench.html" target="_blank"><span class="sm-item-name">📐 σ Benchmark</span><span class="sm-item-desc">Compares HV20 vs GARCH vs Yang-Zhang volatility forecasts head-to-head for any pair</span></a>
        <a class="sm-item" href="forecast-coverage.html" target="_blank"><span class="sm-item-name">📏 Band Coverage</span><span class="sm-item-desc">Grades the forecast bands as frequencies — does HL75 really contain 75% of days, per year, with tail severity when it breaks</span></a>
        <a class="sm-item" href="analytics-desk.html" target="_blank"><span class="sm-item-name">🖥️ Analytics Desk</span><span class="sm-item-desc">The institutional questions per instrument — expected range, regime, trend vs reversion (Hurst/OU half-life), normality, EVT tail, dealer walls</span></a>
        <a class="sm-item" href="book-stress.html" target="_blank"><span class="sm-item-name">🌊 Book Stress</span><span class="sm-item-desc">Crisis replay — does the effective number of bets collapse in 2018Q4/COVID/2022, plus allocation geometry (equal / inverse-vol / risk parity)</span></a>
        <a class="sm-item" href="rank-ic.html" target="_blank"><span class="sm-item-name">🎯 Rank-IC</span><span class="sm-item-desc">Does a score actually sort the outcome? Spearman rank-IC, true IS/OOS split, IC=0 benchmark. Two modes: D1 classifier scores (live OANDA), and the live star/signalScore vs realized trade pnl (Asia-range, M1 gap-filled)</span></a>
        <a class="sm-item" href="forecaster-backtest.html" target="_blank"><span class="sm-item-name">📈 Forecaster BT</span><span class="sm-item-desc">Backtests the per-line level forecaster; shows hit rates by band, direction and session</span></a>
        <a class="sm-item" href="forecast-analysis.html" target="_blank"><span class="sm-item-name">📊 Level Analyser</span><span class="sm-item-desc">Deep per-level analysis: hit rate, expectancy, timing distribution, by pair and session</span></a>
        <a class="sm-item" href="forecast-book-report.html" target="_blank"><span class="sm-item-name">📄 Book Report</span><span class="sm-item-desc">Summary of the live forecast per-line book — what the bot currently sees for each pair</span></a>
        <a class="sm-item" href="forecast-refresh.html" target="_blank"><span class="sm-item-name">⟳ Data Refresh</span><span class="sm-item-desc">Manually triggers the forecast analyser dataset reload from R2 parquet store</span></a>
        <a class="sm-item" href="yield-coupling.html" target="_blank"><span class="sm-item-name">🧲 Yield Coupling</span><span class="sm-item-desc">FX vs bond-CFD yield-spread coupling, measure-first — context feature, logged-but-inert by design</span></a>
        <a class="sm-item" href="yield-coupling-real.html" target="_blank"><span class="sm-item-name">🏦 Real DE–US Yields</span><span class="sm-item-desc">The coupling/lead-lag study re-run on real FRED+ECB yields — context feature, inert by design</span></a>
        <a class="sm-item" href="forecast-range-timeline.html" target="_blank"><span class="sm-item-name">📏 Range Timeline</span><span class="sm-item-desc">Forecast range size vs realized, day by day over a stretch — Panel A of Forecast Accuracy made sequential (static OOS export)</span></a>
        <a class="sm-item" href="asia-fib-atlas-live.html" target="_blank"><span class="sm-item-name">🌏 Asia Fib Atlas — Live</span><span class="sm-item-desc">Live candlestick chart with today's Asia-range fib-extension ladder overlaid, each rung confidence-scored against the OOS-held reference book (same discipline as Level Atlas, for range-extension lines instead of forecast-ladder lines). Two dimensions — same-day retest persistence and the late-NY/pre-Asia session handoff — were found to hold OOS on all 26 locally-cached pairs and drive the color-coded lean; other real, level-specific reads show in the per-rung detail panel. Descriptive reference read, not a backtested/fitted signal — see LEGO_MODULES.md §1aq</span></a>
        <a class="sm-item" href="asia-fib-atlas-vote-backtest.html" target="_blank"><span class="sm-item-name">🗳 Asia/Monday Fib Atlas Vote Backtest</span><span class="sm-item-desc">Barrier-priced OOS trade backtest (real candles, entry/target/stop markers, full tearsheet, CSV exports) across all 26 pairs and BOTH the Asia range-extension ladder and its Monday-ladder sibling. Fade/follow decided by the two dimensions proven general (prevOutcomeSameDay, sessionHandoff); margin=1 looked strong raw but collapsed under a realistic concurrency cap, margin=2 (both agree) is the one that holds cross-instrument. Now also carries backtestStats' bootstrap/Monte-Carlo outcome-uncertainty battery (CI on Sharpe/total return, P(profitable), shuffled-order worst-case drawdown) — see LEGO_MODULES.md §1aq</span></a>
        <a class="sm-item" href="asia-fib-atlas-vote-portfolio.html" target="_blank"><span class="sm-item-name">🧺 Asia/Monday Fib Atlas Vote Portfolio</span><span class="sm-item-desc">Level Atlas Vote Portfolio's sibling for the fib-ladder engines — combines multiple pairs' own concurrency-capped vote trades into ONE portfolio (equal-weight or risk-parity, fixed-% risk or NAV split, optional cross-pair heat cap + drawdown throttle with real before/after A/B comparisons), same shared combiner as Level Atlas via js/fibAtlasVotePortfolio.js. Non-compounded and compounded views split out explicitly, plus a Performance Summary report and 3-schema CSV export. Asia/Monday toggle; all 26 pairs selectable — no correlated-risk exclusion list yet (that leave-one-out study hasn't been run for this engine), so the page says so plainly rather than implying one exists</span></a>
      </div>

      <div class="sm-group" data-group="fxbt">
        <div class="sm-group-hd" style="color:#8b5cf6">FX Range Backtests</div>
        <a class="sm-item" href="asia-range-backtest.html" target="_blank"><span class="sm-item-name">📐 Asia Range BT</span><span class="sm-item-desc">Asia session range-extension M1 backtest with vol gate, fib targets and session filter</span></a>
        <a class="sm-item" href="asia-range-analysis.html" target="_blank"><span class="sm-item-name">📊 Asia Analysis</span><span class="sm-item-desc">OOS breakdown of Asia range BT results — hit rates by pair, session overlap, range size</span></a>
        <a class="sm-item" href="range-fib-backtest.html" target="_blank"><span class="sm-item-name">📏 Range-Fib BT</span><span class="sm-item-desc">Range + fibonacci projection backtest; stripped-down fast version for iteration</span></a>
        <a class="sm-item" href="range-line-strategy.html" target="_blank"><span class="sm-item-name">🎯 Range-Line</span><span class="sm-item-desc">Range boundary meets vol-band line strategy; fade/follow selector, confluence scored</span></a>
        <a class="sm-item" href="liquidity-backtest.html" target="_blank"><span class="sm-item-name">💧 Liq Levels BT</span><span class="sm-item-desc">Intraday liquidity strategy backtest: volume profile + naked levels + session alignment + OI (forward-only) vs baseline range-line, IS/OOS</span></a>
        <a class="sm-item" href="pivot-spike-backtest.html" target="_blank"><span class="sm-item-name">📍 Pivot Spike BT</span><span class="sm-item-desc">Tests entries on pivot-point spike wicks with mean-reversion target and stop placement</span></a>
        <a class="sm-item" href="regime-backtest.html" target="_blank"><span class="sm-item-name">⚡ Regime BT</span><span class="sm-item-desc">Regime-classified M1 backtest; compares trending vs ranging fill quality head-to-head</span></a>
        <a class="sm-item" href="strategy-lab.html" target="_blank"><span class="sm-item-name">🥊 Strategy Lab</span><span class="sm-item-desc">The 12-strategy famous-retail gauntlet through one honest path. Verdict banked 2026-07-18: 0/12 survive — its standing job is gatekeeping NEW spec ideas</span></a>
        <a class="sm-item" href="backtest-viewer.html" target="_blank"><span class="sm-item-name">▶ BT Viewer</span><span class="sm-item-desc">Replay and visualise any stored backtest run on a chart; inspect individual fills</span></a>
        <a class="sm-item" href="bot-config.html#tab-backtest" target="_blank"><span class="sm-item-name">🖥 BT Monitor</span><span class="sm-item-desc">Live pair-zone monitor + trade journal for the Backtest/MT5 bot — now on the Backtest Bot tab</span></a>
      </div>

      <div class="sm-group" data-group="research">
        <div class="sm-group-hd" style="color:#f59e0b">Macro Research</div>
        <a class="sm-item" href="market-review.html" target="_blank"><span class="sm-item-name">🌐 Weekly Market Review</span><span class="sm-item-desc">The podcast method made generic: 40 markets, which driver is in charge, what the drivers can't explain, crowded positioning, the week's calendar and the written review. Rebuilt weekly from scripts/market-review</span></a>
        <a class="sm-item" href="flow-chain.html" target="_blank"><span class="sm-item-name">⛓ Capital-Flow Chain</span><span class="sm-item-desc">The course's central bank → bonds → FX → equities → credit chain on synced daily charts since 2005: slide a lag, see the lead/lag correlation profile against a chance band and a search-aware line, with the desk's tested verdict on each link beside it. Description, not a test</span></a>
        <a class="sm-item" href="correlations.html" target="_blank"><span class="sm-item-name">⬡ Corr Lab</span><span class="sm-item-desc">Rolling 20/60-day correlation matrix + hedge pair scanner; compares any instrument set</span></a>
        <a class="sm-item" href="cot-extremes.html" target="_blank"><span class="sm-item-name">📋 COT Extremes</span><span class="sm-item-desc">CFTC Commitment of Traders — flags extreme net positioning in FX, commodities and bonds</span></a>
        <a class="sm-item" href="regime-viewer.html" target="_blank"><span class="sm-item-name">🔍 Regime Viewer</span><span class="sm-item-desc">V1 HMM and V2 Baum-Welch regime overlaid on price; compare classifier output and transitions</span></a>
        <a class="sm-item" href="market-sense.html" target="_blank"><span class="sm-item-name">🧪 Market-Sense Studies</span><span class="sm-item-desc">Runs the pre-registered tests in MARKET_SENSE_TESTS.md (S1-S12, S17) by button instead of CLI; needs OANDA, Railway only</span></a>
        <a class="sm-item" href="analysis.html" target="_blank"><span class="sm-item-name">📊 Pattern Lab</span><span class="sm-item-desc">5-year daily pattern analysis — day-of-week, monthly seasonality, session bias stats per pair</span></a>
        <a class="sm-item" href="gold-miner-arb.html" target="_blank"><span class="sm-item-name">⛏️ Gold/GDX Arb</span><span class="sm-item-desc">Owner-spec GDX vs Gold stat-arb: rolling hedge-ratio z-score, cointegration gate, scale-in/out tranches, VIX filter, $ risk sizing — vs a naive baseline, IS/OOS, 3 CSV exports</span></a>
        <a class="sm-item" href="diversification.html" target="_blank"><span class="sm-item-name">🔗 Book Explorer</span><span class="sm-item-desc">Visualises open position book diversification; correlation heatmap of all live trades</span></a>
        <a class="sm-item" href="macro-conditioner.html" target="_blank"><span class="sm-item-name">🌡️ Macro Conditioner</span><span class="sm-item-desc">The honest σ-control: holding forecast σ fixed (tercile bucket), does macroCore's VIX+HY risk regime still move the day's character (expansion rate / day-efficiency)? Grouped bars per σ-bucket × regime, IS/OOS, with the σ-only ablation line — flat within a bucket ⇒ REDUNDANT with σ (expected null), separates ⇒ INCREMENTAL. Plus a risk-off episode strip (the tiny-sample reality) and a VIX+HY regime ribbon. A dispersion/state read for sizing/target-width, never a directional entry</span></a>
        <a class="sm-item" href="range-level-edge.html" target="_blank"><span class="sm-item-name">📐 Range-Level Edge</span><span class="sm-item-desc">Do 5m Asia range levels beat a placebo? Barrier-race bounce-vs-break at real levels vs the same level shifted to the wrong price</span></a>
        <a class="sm-item" href="yield-spread.html" target="_blank"><span class="sm-item-name">🎯 Yield-Spread</span><span class="sm-item-desc">The validated spread-reversion book: 2Y yield-spread z-score entry/exit, publication lags on — OOS 109 trades, PF 2.19, Sharpe ≈1.14, every OOS year positive</span></a>
        <a class="sm-item" href="multi-spread-sleeve.html" target="_blank"><span class="sm-item-name">🎯 Multi-Spread Sleeve</span><span class="sm-item-desc">Generalizes the validated 2Y yield-spread sleeve to a 10Y tenor + diversification diagnostics (z-correlation, trade overlap, equal-risk combined Sharpe) — pre-registered, isolated, no verdict yet (MULTI_SPREAD_SLEEVE.md)</span></a>
        <a class="sm-item" href="trend-basket.html" target="_blank"><span class="sm-item-name">📈 Trend Basket</span><span class="sm-item-desc">Diversified G10 12-month trend basket, inverse-vol sized, weekly rebalance, costs on, IS/OOS — a modest diversifier sleeve, verdict pending (Q5)</span></a>
        <a class="sm-item" href="trend-v2.html" target="_blank"><span class="sm-item-name">⚖️ Trend v2 σ-Sizing A/B</span><span class="sm-item-desc">Sizing trend positions by forecast σ vs trailing vol — read-only research, pre-registered, no result recorded yet</span></a>
        <a class="sm-item" href="touches-backtest.html" target="_blank"><span class="sm-item-name">🧬 Touches Backtest</span><span class="sm-item-desc">Results card for the N-touches structural-motif signal (reads a pre-computed JSON; Python-only signal). Replaced the retired k-NN analog signal</span></a>
        <a class="sm-item" href="mve.html" target="_blank"><span class="sm-item-name">⚖️ Market Valuation</span><span class="sm-item-desc">Market Valuation Engine viewer: synthetic demo + live fair-value/mispricing, and OOS validation (icEdge vs a trailing-mean benchmark, deflated Sharpe, a 2022-24 regime split, a cost overlay), and the Phase 7 book layer (spread-sleeve factor audit) — read-only, feeds no live signal or bot</span></a>
        <a class="sm-item" href="band-fade.html" target="_blank"><span class="sm-item-name">📏 Band Fade (daily)</span><span class="sm-item-desc">Price closes outside a vol / Keltner / Bollinger band → fade back to EMA20 fair value, on DAILY bars across 25 FX pairs + gold. Stage 1 bucket test vs a shuffled-return null, stage 2 vol-targeted book vs a random-entry control, 3 CSVs. Result 2026-09-23: NULL (MD files/BAND_FADE_DAILY.md) — read-only, feeds no signal or bot</span></a>
        <a class="sm-item" href="residual-reversion.html" target="_blank"><span class="sm-item-name">📉 Residual Reversion</span><span class="sm-item-desc">Minimal-DOF PRICE-ONLY residual mean-reversion backtest: AR(1) residual faded at the bare sign, benchmarked against a trailing-mean anchor (icEdge is the real signal, not raw IC). Chronological IS/OOS, costs on, deflated Sharpe, cross-instrument pooling. Independent of the MVE macro-factor NULL — see MD files/RESIDUAL_REVERSION_MINIMAL_TEST.md</span></a>
        <a class="sm-item" href="volatilityExhaustion/analysis-book.html" target="_blank"><span class="sm-item-name">🌡 Vol-Exhaustion Book</span><span class="sm-item-desc">Measurement-first study: does expected vol predict intraday exhaustion/reversion? Active work, runs off local M1 parquet</span></a>
      </div>

      <div class="sm-group" data-group="equity">
        <div class="sm-group-hd" style="color:#06b6d4">NASDAQ / Equity</div>
        <a class="sm-item" href="macro-equity-backtest.html" target="_blank"><span class="sm-item-name">📊 Macro Equity BT</span><span class="sm-item-desc">Macro-regime-driven equity index strategy backtest (SPX / NAS100 / DAX)</span></a>
        <a class="sm-item" href="nasdaq-macro-lead.html" target="_blank"><span class="sm-item-name">🧭 NQ Macro Lead</span><span class="sm-item-desc">Research: walk-forward test of whether a macro-proxy composite leads NAS100 at H4 — not a trading signal</span></a>
        <a class="sm-item" href="nasdaq-threshold-backtest.html" target="_blank"><span class="sm-item-name">🧮 NQ Threshold BT</span><span class="sm-item-desc">Backtests the NASDAQ macro threshold gate strategy; IS/OOS split with cost sensitivity</span></a>
        <a class="sm-item" href="nasdaq-liquidity-continuation.html" target="_blank"><span class="sm-item-name">📈 NQ Liq BT</span><span class="sm-item-desc">NASDAQ liquidity-continuation strategy backtest — enters on GLI-regime-confirmed breakouts</span></a>
        <a class="sm-item" href="liquidity-gate-backtest.html" target="_blank"><span class="sm-item-name">💧 Liq Gate BT</span><span class="sm-item-desc">Liquidity-gate filter backtest — only trades when the GLI macro regime permits entry</span></a>
        <a class="sm-item" href="zscore-backtest.html" target="_blank"><span class="sm-item-name">⚡ Yield Z-Score BT</span><span class="sm-item-desc">US yield z-score vs equity mean-reversion backtest — macro divergence entry signal</span></a>
        <a class="sm-item" href="vix-vol-carry-backtest.html" target="_blank"><span class="sm-item-name">🌋 VIX Vol-Carry BT</span><span class="sm-item-desc">VIX term-structure carry strategy backtest — short vol carry in contango, exit on backwardation</span></a>
        <a class="sm-item" href="qmr-tearsheet.html" target="_blank"><span class="sm-item-name">📈 QMR Tearsheet</span><span class="sm-item-desc">Standard results card for the QMR v2 engine (shared metricsCore definitions) — the honest evidence page for the retired NQ-QMR family</span></a>
      </div>

      <div class="sm-group" data-group="gold">
        <div class="sm-group-hd" style="color:#eab308">Gold</div>
        <a class="sm-item" href="gold.html" target="_blank"><span class="sm-item-name">🥇 Gold Model</span><span class="sm-item-desc">XAU/USD two-layer regime model: macro layer (DXY, yields, risk) + technical layer (Asia range, vol)</span></a>
        <a class="sm-item" href="gold-zones.html" target="_blank"><span class="sm-item-name">🗺 Gold Zones</span><span class="sm-item-desc">Annotated session S/R zones for Gold; updated automatically each session open</span></a>
        <a class="sm-item" href="gold-backtest.html" target="_blank"><span class="sm-item-name">📊 Gold BT</span><span class="sm-item-desc">Gold-specific M1 backtest tuned to XAU/USD microstructure and wider spreads</span></a>
        <a class="sm-item" href="gold-lab.html" target="_blank"><span class="sm-item-name">🔬 Gold Lab</span><span class="sm-item-desc">Experimental Gold strategy research — new ideas before promotion to the live Gold bot</span></a>
        <a class="sm-item" href="system-gold-macro.html" target="_blank"><span class="sm-item-name">📊 P6 Gold Macro</span><span class="sm-item-desc">Portfolio System 6 — Gold macro regime used as a portfolio allocator alongside P1–P5</span></a>
      </div>

      <div class="sm-group" data-group="systems">
        <div class="sm-group-hd" style="color:#14b8a6">Portfolio Systems</div>
        <a class="sm-item" href="hub.html" target="_blank"><span class="sm-item-name">⬡ Risk Hub</span><span class="sm-item-desc">Master portfolio overview — all 6 systems, combined P&amp;L, macro regime, risk gate status</span></a>
        <a class="sm-item" href="system-credit-equity.html" target="_blank"><span class="sm-item-name">📊 P2 Credit-Equity</span><span class="sm-item-desc">Portfolio System 2 — credit spread regime drives equity long/short allocation</span></a>
        <a class="sm-item" href="system-yield-curve.html" target="_blank"><span class="sm-item-name">📊 P3 Yield Curve</span><span class="sm-item-desc">Portfolio System 3 — yield curve shape (2s10s, 2s30s) drives rates and FX positioning</span></a>
        <a class="sm-item" href="system-fx-carry-factor.html" target="_blank"><span class="sm-item-name">💱 FX Carry Factor</span><span class="sm-item-desc">The honest carry factor — rate-differential signal + interest accrual from FRED short rates, inverse-vol sized, IS/OOS, with a live OANDA retail-swap haircut</span></a>
        <a class="sm-item" href="multi-factor-book.html" target="_blank"><span class="sm-item-name">🧱 Multi-Factor Book</span><span class="sm-item-desc">Blends the two replicated factors (time-series trend + FX carry) into one diversified, vol-targeted book — equal-risk, no-lookahead, IS/OOS + factor correlation. The edge is diversification, not the entry; a dead leg drags the blend and the read says so</span></a>
      </div>

      <div class="sm-group" data-group="wip">
        <div class="sm-group-hd" style="color:#64748b">WIP — Work in Progress</div>
        <a class="sm-item" href="fx-factor-v2.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🧪 FX Factor Book v2</span><span class="sm-item-desc">Research-only, pre-registered A/B (FX_FACTOR_V2_TEST.md) of QuantConnect-derived upgrades plugged into the existing trend/carry engines: TSMOM-CF (t-stat signal, Yang–Zhang vol, correlation factor), vol-regime multiplier, residual multi-horizon XS momentum, carry×momentum, VIX/VIX3M risk-off gate, Carver trend+carry — plus Leung–Li OU bands vs ±2σ on FX crosses. Built 2026-09-26, not yet run on real data</span></a>
        <a class="sm-item" href="fx-vol-carry-backtest.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🌪 FX Vol-Carry (VRP)</span><span class="sm-item-desc">Implied-vs-realized-vol gate on the existing fade/follow exhaustion band vs always-fade/always-follow baselines, IS/OOS, 6 FX pairs + Gold (CME CVOL) + NQ (CBOE VXN — CVOL has no index coverage), plus a CBOE GVZ cross-check on the Gold read. Built 2026-08-21/22; first live run (2026-08-22) found the vrp arm firing ZERO trades everywhere — a real bug (CME/CBOE holiday-calendar gaps killed the z-score, fixed 2026-08-26), not a null result. Needs a re-run to confirm the fixed numbers before trusting the verdict badges</span></a>
        <a class="sm-item" href="discipline-map.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🗺 Discipline Map</span><span class="sm-item-desc">Honest audit of the platform against Fundamentals/Technicals/Behavioral/Quantitative, with a live Reflexivity composite board</span></a>
        <a class="sm-item" href="entry-trigger-lab.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🎯 Entry Trigger Lab</span><span class="sm-item-desc">Visual scanner for 5 discretionary entry ideas from the Jordan/Husky transcripts (wick+engulf, midpoint pullback, session-extreme anchor, VWAP tap, ADX regime switch) over the Asia/Monday range-extension ladder — not a Sharpe/OOS backtest, an eyeball-first triage tool</span></a>
        <a class="sm-item" href="impulse-range-lab.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🧭 Impulse Range Lab</span><span class="sm-item-desc">Research-only: does a significant 4H impulse candle work better as a reference RANGE (levels + extensions lower-timeframe price tests for continuation/fade) than as a standalone directional signal, conditioned on Asia/Monday confluence and VWAP — extends Entry Trigger Lab's confluence math, not a separate indicator</span></a>
        <a class="sm-item" href="trade-lab.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🔬 Trade Lab</span><span class="sm-item-desc">Impulse/retracement visual research on Gold &amp; NQ — real candles (frozen archive + live OANDA/Yahoo proxy, Railway-only), Fib pulled-from/to readout, browse other real historical trades with the same shape against the archive-wide pattern</span></a>
        <a class="sm-item" href="live-validation.html" target="_blank" style="opacity:.7"><span class="sm-item-name">🛰 Live Validation Harness</span><span class="sm-item-desc">Runs the impulse/EMA/range engine (baseline + 3 follow-up variants) against the archive gap-filled to NOW via real OANDA M1 (Railway-only), checks whether any signal lines up with Jordan's known trades</span></a>
      </div>


      <div class="sm-group" data-group="learn">
        <div class="sm-group-hd" style="color:#a78bfa">Learn</div>
        <a class="sm-item" href="market-review.html#learn" target="_blank"><span class="sm-item-name">🎙 How Traders Think</span><span class="sm-item-desc">Macro Trading Floor episodes decoded: the eight questions, reasoning patterns, glossary, and their calls scored against prices</span></a>
        <a class="sm-item" href="theory-lab/" target="_blank"><span class="sm-item-name">🎓 Theory Lab</span><span class="sm-item-desc">From-scratch quant curriculum — 114 lessons + glossary, Beginner/Intermediate/Advanced filter. The most active collection in the repo</span></a>
        <a class="sm-item" href="cog/hub.html" target="_blank"><span class="sm-item-name">📊 COG Hub</span><span class="sm-item-desc">12 styled course-note lessons incl. the COG case-study writeups (reverse-engineering + the gated system and its null result)</span></a>
        <a class="sm-item" href="repo-brick-map.html" target="_blank"><span class="sm-item-name">🧩 Repo Brick Map</span><span class="sm-item-desc">Maps Theory Lab concepts to the real internal modules — internal, dashboard only</span></a>
        <a class="sm-item" href="evidence.html?filter=watched" target="_blank"><span class="sm-item-name">👁 Setup Watch</span><span class="sm-item-desc">The Evidence Book filtered to its watched findings: Crown setups and the desk’s own tested rules with a live gauge each — how far today’s reading is from the pre-registered condition, approaching/live, what to look for, and a setup record scored on the study’s own outcome. Rides the desk-watch tick and Telegram. Not a signal.</span></a>
      </div>

      <div class="sm-group" data-group="archived">
        <div class="sm-group-hd" style="color:#6b7280">🗄 Archived — null results, superseded versions, stubs</div>
        <a class="sm-item" href="backtest.html" target="_blank"><span class="sm-item-name">📈 Backtest Engine<span class="sm-tag">LEGACY</span></span><span class="sm-item-desc">Original browser CSV confluence backtester — legacy exploratory, no IS/OOS or cost bricks</span></a>
        <a class="sm-item" href="claude-backtest.html" target="_blank"><span class="sm-item-name">🔬 Claude BT<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">AI-generated strategy sandbox — superseded for rule-based specs by Strategy Lab</span></a>
        <a class="sm-item" href="credit-stress.html" target="_blank"><span class="sm-item-name">🚦 Credit Stress<span class="sm-tag">NULL</span></span><span class="sm-item-desc">CSI risk-overlay gate — banked null 2026-07-18: gated OOS Sharpe −0.15 vs ungated −0.08. Page still works as a read-only stress dashboard</span></a>
        <a class="sm-item" href="econ-trend.html" target="_blank"><span class="sm-item-name">🌍 Econ Trend<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Fundamentals-momentum currency ranking — banked null 2026-07-18 (OOS Sharpe 0.09, placebo 78th pctl). Read-only viewer</span></a>
        <a class="sm-item" href="hurst-bench.html" target="_blank"><span class="sm-item-name">🔬 Hurst A/B<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Resolved 2026-07-25: DROP — neither estimator predicts forward character; featureHurst removed from rangeBiasCore</span></a>
        <a class="sm-item" href="indexv2.html" target="_blank"><span class="sm-item-name">📊 Market State v2<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">Experimental dashboard rework — index.html is canonical; ideas folded into the Market Desk proposal</span></a>
        <a class="sm-item" href="layer2-vol-audit.html" target="_blank"><span class="sm-item-name">🔬 Layer 2 Vol Audit<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Vol-system entries at fixed SL/TP — verdict: net-negative every pair, no stable SL/TP (in-sample noise)</span></a>
        <a class="sm-item" href="macro-direction.html" target="_blank"><span class="sm-item-name">🧭 Macro Direction<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Does the macro direction call lead FX drift? Weak/null — only carry weakly led</span></a>
        <a class="sm-item" href="max-copier-backtest.html" target="_blank"><span class="sm-item-name">🧺 Max Copier BT<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Mechanical proxy of a discretionary impulse basket — null; thresholds were folklore turned into numbers</span></a>
        <a class="sm-item" href="nq-qmr-backtest.html" target="_blank"><span class="sm-item-name">⚡ NQ-QMR<span class="sm-tag">RETIRED</span></span><span class="sm-item-desc">RETIRED 2026-07-29 — system falsified (stops not live until 14:00; honest Sharpe 0.06 vs claimed 1.56). Page is the retirement notice</span></a>
        <a class="sm-item" href="overnight-hold-backtest.html" target="_blank"><span class="sm-item-name">🌙 Overnight Hold BT<span class="sm-tag">NULL</span></span><span class="sm-item-desc">NAS100/XAUUSD overnight-hold study — answered: gross effect exists, net slightly negative after costs on both legs</span></a>
        <a class="sm-item" href="poi-reaction-backtest.html" target="_blank"><span class="sm-item-name">🎯 POI-Reaction BT<span class="sm-tag">NULL</span></span><span class="sm-item-desc">ColezTrades POI-fade backtest — null at both stages (pooled Sharpe −3.4, positive on 1/26 pairs). Evidence pack in education/</span></a>
        <a class="sm-item" href="range-ext-backtest.html" target="_blank"><span class="sm-item-name">📏 Range-Ext BT (brain)<span class="sm-tag">NULL</span></span><span class="sm-item-desc">State-conditioned confidence brain over Asia extensions — honest result: NULL for tradeable edge, intraday and swing</span></a>
        <a class="sm-item" href="sltp-distribution.html" target="_blank"><span class="sm-item-name">🎯 SL/TP Distribution<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Signal-agnostic fixed-SL/TP map — even the best hindsight combo is ≈zero edge everywhere</span></a>
        <a class="sm-item" href="system-fx-carry.html" target="_blank"><span class="sm-item-name">📊 P4 JPY-Cross Spot Proxy<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">Explicitly NOT carry — superseded by FX Carry Factor (real rate signal + accrual)</span></a>
        <a class="sm-item" href="system-fx-momentum.html" target="_blank"><span class="sm-item-name">📊 P5 FX Momentum<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">Display panel — the tested version of FX momentum is now Trend Basket</span></a>
        <a class="sm-item" href="trend-ema-ab.html" target="_blank"><span class="sm-item-name">📈 EMA vs Momentum A/B<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Answered 2026-07: NULL — the cross adds nothing over momentum; beaten by buy&hold on 7/8 markets</span></a>
        <a class="sm-item" href="trend.html" target="_blank"><span class="sm-item-name">📈 Trend-Following<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">Original time-series-momentum backtest — superseded by Trend v2</span></a>
        <a class="sm-item" href="vol-forecast.html" target="_blank"><span class="sm-item-name">📐 Vol Forecast v1<span class="sm-tag">SUPERSEDED</span></span><span class="sm-item-desc">Prior-generation forecaster — superseded by Vol Forecast v2 (still functional; vol math shared with the backtest engine)</span></a>
        <a class="sm-item" href="vwap-reversion.html" target="_blank"><span class="sm-item-name">📉 VWAP Reversion BT<span class="sm-tag">NULL</span></span><span class="sm-item-desc">Is VWAP a tradeable level? Answered 2026-07: NULL/negative — every mode loses ≈ the cost per trade</span></a>
        <a class="sm-item" href="zscore-v2.html" target="_blank"><span class="sm-item-name">⚡ Yield Z-Score v2<span class="sm-tag">NULL</span></span><span class="sm-item-desc">z as a confidence score — null: scoring a zero-edge entry can't create one</span></a>
      </div>
    </div>
  </div>
</div>

<!-- ── API Map Modal ───────────────────────────────────────────────────── -->
<div id="amOverlay" onclick="if(event.target===this)closeApiMap()">
  <div id="amModal">
    <div id="amHeader">
      <h2>🔌 API Map</h2>
      <span class="am-count" id="amCount"></span>
      <input id="amSearch" type="search" placeholder="Filter endpoints…" oninput="amFilter(this.value)" autocomplete="off">
      <button id="amClose" onclick="closeApiMap()">✕</button>
    </div>
    <div id="amBody">
      <div class="am-cat" data-cat="core dashboard &amp; live data">
        <div class="am-cat-hd" style="color:#10b981">Core Dashboard &amp; Live Data</div>
        <div class="am-feat">
          <div class="am-feat-hd">Levels, Regime &amp; Live Forecast</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monitor/status</span><span class="am-desc">Bot status: level counts, last alert, running state, recent errors</span><span class="am-consumers">doc-only reference on index.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm/regimes</span><span class="am-desc">In-memory HMM regime state for all pairs</span><span class="am-consumers">indexv2.html, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/levels</span><span class="am-desc">All loaded price levels per pair with stars/signal/tags</span><span class="am-consumers">today.html, indexv2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/levels/reload</span><span class="am-desc">Full level recompute from OANDA, fires async (~30s)</span><span class="am-consumers">js/main.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/levels/reload-kv</span><span class="am-desc">Re-reads levels from KV into memory, no OANDA hit</span><span class="am-consumers">doc-only reference on index.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast</span><span class="am-desc">Latest computed session vol/range forecast</span><span class="am-consumers">today.html, vol-forecast.html, vol-forecast-v2.html, position-sizer.html, indexv2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/history</span><span class="am-desc">Last 5 computed forecast sessions</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/refresh</span><span class="am-desc">Force-triggers an async vol-forecast recompute</span><span class="am-consumers">vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-brief</span><span class="am-desc">Forecast + hit rates + HMM regime + live price per instrument</span><span class="am-consumers">today.html, vol-forecast-v2.html, vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-stats</span><span class="am-desc">Pre-computed Asia/London/NY session-consumption stats</span><span class="am-consumers">indexv2.html, today.html, vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/session-stats/refresh</span><span class="am-desc">Triggers background recompute of session-consumption stats</span><span class="am-consumers">vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/summary</span><span class="am-desc">Live 4h event-aware forecast cone summary per pair, 15-min cached</span><span class="am-consumers">today.html, position-sizer.html, forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/position-size</span><span class="am-desc">Vol-based position sizing off a supplied forecast range, with heat cap</span><span class="am-consumers">position-sizer.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">AI Analysis &amp; Briefs</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/analysis</span><span class="am-desc">Sends pair/dashboard snapshot to Claude, returns structured AI analysis</span><span class="am-consumers">js/ai.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/analysis-historical</span><span class="am-desc">Sends backtest stats to Claude, returns plain-English coaching advice</span><span class="am-consumers">analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/morning-brief</span><span class="am-desc">Cached AI-generated morning macro brief</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/morning-brief</span><span class="am-desc">Generates + caches a new AI morning macro brief</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-state</span><span class="am-desc">Where each instrument sits on the COT crowding map (crowded/healthy, fading, pulling back as the crowd leaves, against the trend, trimmed) with the registered study's read and ledger id — js/cotState.js</span><span class="am-consumers">today.html, atlas.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-analysis</span><span class="am-desc">Cached AI read on the whole COT board — headline, per-market notes, trade ideas</span><span class="am-consumers">cot-extremes.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cot-analysis</span><span class="am-desc">Generates + caches a new board-wide COT AI analysis (per report date)</span><span class="am-consumers">cot-extremes.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/events</span><span class="am-desc">This week’s ForexFactory economic calendar</span><span class="am-consumers">today.html, js/events.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/brief-auto/config</span><span class="am-desc">Auto-brief scheduler config (enabled pairs, hour)</span><span class="am-consumers">brief-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/brief-auto/config</span><span class="am-desc">Saves auto-brief scheduler config to KV</span><span class="am-consumers">brief-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/brief-auto/run-now</span><span class="am-desc">Manually triggers the auto-brief job immediately</span><span class="am-consumers">brief-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-backtest</span><span class="am-desc">Sends backtest config+results to Claude for verdict/tweak feedback</span><span class="am-consumers">js/backtest.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Cross-Asset Risk</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/futures-quote</span><span class="am-desc">Live CME futures price (or OANDA CFD fallback) for a pair</span><span class="am-consumers">js/oi.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cvol</span><span class="am-desc">EVZ/GVZ implied vol levels + 5y percentiles (FRED)</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/risk-flags</span><span class="am-desc">Cross-asset risk-flag composite (VIX/credit/JPY/EVZ)</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spreads</span><span class="am-desc">LIVE dealing spread for many instruments in ONE OANDA call, 20s cached. Batched sibling of _worker.js's single-symbol /api/spread, which is uncached and unusable on a 25-instrument board</span><span class="am-consumers">today.html (cost chip + attention penalty)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/drill-series</span><span class="am-desc">Six years of daily closes for the drill, as a shared date index plus one numeric array per series (a quarter the bytes of the object form). Cached a day; the client builds every question from it locally</span><span class="am-consumers">drill.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/crack</span><span class="am-desc">Crude and the 3-2-1 crack spread (refining margin, $/bbl) from FRED's EIA spot prices: the level, its normal band since 2010, the 20-session change, a year of history and the C1-C3 verdicts. Cached six hours</span><span class="am-consumers">today.html Crude & the crack card, chain crack node</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/bank-credit</span><span class="am-desc">BIS cross-border bank credit (Locational Banking Statistics): FX-adjusted 4-quarter growth by currency, borrower type, borrower country, yen lent outside Japan and USD lending by bank nationality, plus the date each quarter was first seen. Quarterly; regime context only</span><span class="am-consumers">bank-credit.html, today.html Market read (bank credit line), morning brief</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/funding-read</span><span class="am-desc">Daily/weekly funding &amp; leverage read: Fed swap lines, SOFR−IORB, SOFR volume, ON RRP, reserves, CFTC leveraged-fund net Treasury futures (basis-trade size), foreign banks' net due to head offices, foreign-official Treasury custody; each against its own history (?spark=0 drops the series). Context only</span><span class="am-consumers">today.html Market read funding block, bank-credit.html, morning brief, Desk Watch, Global Read</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/drawdown-shadow</span><span class="am-desc">Research shadow band (drawdown-forecast-error A1): S&amp;P 500 20-day return before the London session, whether the trigger (≤ −2%) is on, today's live vs shadow HL rungs (FX ×1.067, indices ×1.028 on trigger days) and the forward scorecard since 2026-10-23. Read-only; the live ladder is never changed</span><span class="am-consumers">today.html Market read (drawdown shadow line)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/intl-yields</span><span class="am-desc">Daily 10-year gilt (BoE), JGB (Japan MoF) and bund (Bundesbank) yields, three years, cached six hours — the foreign legs of the chain's gap chips (foreign minus Treasury 10Y vs the pair). FRED only mirrors these monthly</span><span class="am-consumers">today.html chain, rates.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/econ-surprise</span><span class="am-desc">Economic surprise index per currency: actual vs CONSENSUS, standardised against each series' own surprise dispersion and decay-weighted. Accumulated from a calendar feed that only exposes one week, so it reports "still collecting" rather than a confident zero</span><span class="am-consumers">today.html, morning brief</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/currency-analysis</span><span class="am-desc">AI read of ONE CURRENCY on its own terms (not as a pair leg): measured move vs model lean, fundamentals, surprise, curve shape, positioning, and which single instrument expresses it most cleanly. The third view finally gets a synthesis</span><span class="am-consumers">today.html currency drawer</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-regime-fx</span><span class="am-desc">What FX has historically done over the next 5/20 days in the macro conditions holding right now (real-yield direction x credit direction x curve shape), from 8y of FRED. Base rates with an OOS split and a sign-stability flag; deliberately NO p-values since forward windows overlap. Also carries turn-of-month and day-of-week base rates with their baselines</span><span class="am-consumers">today.html (Precedent panel), AI brief</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-regime-fx/refresh</span><span class="am-desc">Forces a rebuild of the 8y regime study (~11 sequential FRED calls; runs daily on a timer)</span><span class="am-consumers">manual / scheduler</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/econ-surprise/refresh</span><span class="am-desc">Merges this week's printed releases into the rolling econ_surprise_v1 store (also runs hourly on a timer)</span><span class="am-consumers">manual / scheduler</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Asia session range</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-today</span><span class="am-desc">Today's Asia-session range per instrument versus its 14-day ATR, cached 5 minutes</span><span class="am-consumers">atlas.html, js/feedCoverage.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">CME futures data</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/futures-ohlc</span><span class="am-desc">CME futures OHLC candles for ?pair= via Yahoo Finance proxy</span><span class="am-consumers">oi-dashboard-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Call ledger</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ledger</span><span class="am-desc">Call-ledger summary, or for ?pair= the scored citation and recent rows</span><span class="am-consumers">analysis/lean_trade_rule_study.py, js/deskAccess.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ledger/record</span><span class="am-desc">Upserts the day's desk calls (up to 60) into the call ledger</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ledger/score</span><span class="am-desc">Scores unscored ledger calls against what price did</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Currency strength</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ccy-strength</span><span class="am-desc">Live currency-strength readings from the hourly candle feed</span><span class="am-consumers">js/ccyStrengthCore.js, js/infoMap.js, js/infoMapDerived.js, js/liveLayerCore.js +7 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Daily digest &amp; range calls</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/digest</span><span class="am-desc">Builds the daily digest; dry-run preview unless send=1.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-calls</span><span class="am-desc">Scorecard of past range calls: expected versus realised ATR per instrument over the last N days.</span><span class="am-consumers">js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">End-of-day activity</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/eod-activity</span><span class="am-desc">End-of-day OANDA tick-count activity per instrument versus its 20-day median; cached 30 minutes</span><span class="am-consumers">today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Live layer</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/live-layer</span><span class="am-desc">Combined live-layer snapshot served uncached for the dashboard</span><span class="am-consumers">js/dataFeeds.js, js/deskAlertRules.js, js/deskAlertRulesCore.js, js/infoMap.js +2 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Live tape speed</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/tape-speed</span><span class="am-desc">Tape-speed reading for ?symbol= (required); returns a miss reason on failure</span><span class="am-consumers">today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Signal journal</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/signal-journal</span><span class="am-desc">Signal journal: today's level touches with odds and outcomes, open positions, closed trades and calibration of stated odds</span><span class="am-consumers">daily-plan.html, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Spread extras</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-extras</span><span class="am-desc">Cached extra spread-board data (extras computed by the spread-extras module); 503 if unavailable</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/insightData.js, js/terminal/spreadsCore.js +1 more</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="python bots — plans, state &amp; alerts">
        <div class="am-cat-hd" style="color:#22c55e">Python Bots — Plans, State &amp; Alerts</div>
        <div class="am-feat">
          <div class="am-feat-hd">Regime / HMM bots</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm5m</span><span class="am-desc">Live 1m/5m HMM regime data for all pairs</span><span class="am-consumers">js/main.js + Python bot poll</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm5m-v2</span><span class="am-desc">V2 shadow HMM regime data</span><span class="am-consumers">indexv2.html, js/regime-v2.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm1h-v2</span><span class="am-desc">V2 1h HTF regime data for regime_bot_v2.py</span><span class="am-consumers">bot-only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm30m-v2</span><span class="am-desc">V2 30m MTF regime signal for regime_bot_v7.py</span><span class="am-consumers">bot-only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm2h-v2</span><span class="am-desc">V2 2h HTF confirmation gate for regime_bot_v7.py</span><span class="am-consumers">bot-only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm5m-train-status</span><span class="am-desc">Per-pair V2 Baum-Welch training status</span><span class="am-consumers">js/regime-v2.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/hmm5m-train</span><span class="am-desc">Triggers async V2 Baum-Welch HMM training</span><span class="am-consumers">js/regime-v2.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm5m-train-params</span><span class="am-desc">Trained HMM V2 parameter export</span><span class="am-consumers">js/regime-v2.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-v2/tg-test</span><span class="am-desc">Sends sample V2 regime-bot entry alert via Telegram</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-v7/tg-test</span><span class="am-desc">Sends sample V7 regime-bot entry alert via Telegram</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-append</span><span class="am-desc">Bots POST per-cycle regime state/events into rolling KV arrays</span><span class="am-consumers">RegimeV7/V4/V2 bots, bot/regime_bot.py</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-backfill</span><span class="am-desc">Bulk-merges historical regime records/events for one pair into KV</span><span class="am-consumers">scripts/parse_regime_logs.py</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-backfill-trigger</span><span class="am-desc">Async job wrapper: parses regime bot logs, writes to KV</span><span class="am-consumers">regime-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/regime-backfill-status/:jobId</span><span class="am-desc">Polls the regime-log backfill job</span><span class="am-consumers">regime-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/regime-history</span><span class="am-desc">Merged R2 + local-KV regime records/events for a pair</span><span class="am-consumers">regime-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/regime-history-export</span><span class="am-desc">Uploads local regime-history JSON to R2 (local-only tool)</span><span class="am-consumers">internal tool only</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Volatility-bot / Yield-Spread-bot / Range-Line-bot plans</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/volatility-bot/refresh-plan</span><span class="am-desc">Recomputes + writes the volatility-bot’s daily KV plan</span><span class="am-consumers">volatility_bot.py / manual curl</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/volatility-bot/plan</span><span class="am-desc">Returns the volatility-bot’s current KV plan</span><span class="am-consumers">volatility_bot.py poll</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/volatility-bot/rebuild-book</span><span class="am-desc">Chains gap-fill → dataset refresh → book rebuild → plan refresh</span><span class="am-consumers">manual curl / nightly schedule</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/volatility-bot/session-m1/:pair</span><span class="am-desc">Today’s session M1 candles for one pair (chart modal)</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-drift/:pair</span><span class="am-desc">Compares volatility-bot plan lines vs the reference forecaster</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/yield-spread/refresh-plan</span><span class="am-desc">Recomputes + writes the yield-spread bot’s KV plan</span><span class="am-consumers">Python bot / manual curl</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-spread/plan</span><span class="am-desc">Returns the yield-spread bot’s current KV plan</span><span class="am-consumers">Python bot poll</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-line-bot/refresh-plan</span><span class="am-desc">Async refresh of per-instrument range-line policy plan into KV</span><span class="am-consumers">doc example only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line-bot/plan</span><span class="am-desc">Frozen per-instrument fade/follow/skip policy plan from KV</span><span class="am-consumers">doc example only</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-line-bot/refresh-confluence</span><span class="am-desc">Async recompute of today’s structural confluence levels into KV</span><span class="am-consumers">range-zones.html (error text only)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line-bot/confluence</span><span class="am-desc">Today’s computed confluence levels artifact from KV</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line-bot/zones</span><span class="am-desc">Joins live bot status, plan and confluence into tradeable zones</span><span class="am-consumers">range-zones.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-line-bot/oi</span><span class="am-desc">Saves manually-pasted OI levels for an instrument/date into KV</span><span class="am-consumers">range-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line-bot/oi</span><span class="am-desc">Returns stored OI levels for a date per instrument</span><span class="am-consumers">range-zones.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-line-bot/oi/sync</span><span class="am-desc">Pulls OI analyser data into today’s forward-test OI slot</span><span class="am-consumers">range-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line-bot/oi-audit</span><span class="am-desc">Forward-test audit: trade log vs OI levels, expectancy stats</span><span class="am-consumers">range-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-history</span><span class="am-desc">Per-pair day-over-day OI deltas/stability</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-history/snapshot</span><span class="am-desc">Archives today’s OI-store summary into oi_history artifact</span><span class="am-consumers">cron/internal only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bot/zones</span><span class="am-desc">OI gamma-regime bot’s planned trade zones per instrument</span><span class="am-consumers">doc example only</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-bot/zones/refresh</span><span class="am-desc">Rebuilds the OI-bot’s planned zones from latest OI store</span><span class="am-consumers">doc example only</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-bot/broadcast</span><span class="am-desc">Sends OI-bot’s planned levels + rationale to Telegram</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-levels</span><span class="am-desc">Converts OI analyser store into per-instrument confluence levels</span><span class="am-consumers">none found</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Levels-v2 / Telegram-v2 (learned levels bot)</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/levels-v2/learn</span><span class="am-desc">Offline-learns + freezes per-cell expectancy policy from M1</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/levels-v2/learn-status</span><span class="am-desc">Persistent (KV-backed) learn progress/status, survives restarts</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/levels-v2/status/:jobId</span><span class="am-desc">Polls learn job status (in-memory jobId variant)</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/levels-v2/refresh</span><span class="am-desc">Applies frozen v2 policy to live OANDA bars, writes live entries</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/levels-v2/entries</span><span class="am-desc">Live v2 entries + policy metadata/bands</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/levels-v2/ledger</span><span class="am-desc">Realized-vs-policy ledger stats, per-cell refit candidates</span><span class="am-consumers">telegram-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/levels-v2/confluence-test</span><span class="am-desc">Tags M1 touches by level-source confluence count, measures edge per bucket</span><span class="am-consumers">telegram-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Bot state, trade history &amp; runtime status</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/state</span><span class="am-desc">Aggregates bot_config + regime snapshot for Python bot</span><span class="am-consumers">bot/utils/state_reader.py, gold-zones.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/refresh</span><span class="am-desc">Touches timestamp on ai_entries_* KV keys so bot staleness gate passes</span><span class="am-consumers">bot/utils/state_reader.py</span></div>
          <div class="am-row"><span class="am-method am-put">PUT</span><span class="am-path">/api/bot/status</span><span class="am-desc">Python bot reports runtime status back to dashboard (5-min TTL)</span><span class="am-consumers">bot/utils/state_reader.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-history</span><span class="am-desc">Closed trade history across all bots for a date range</span><span class="am-consumers">bot-config.html, analysis/trade_analyzer.py</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-history/backfill</span><span class="am-desc">One-off backfill of externally-supplied closed trades</span><span class="am-consumers">backtestSystem/backfill_trade_history.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">AnalogML motif bot</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analogml/motif-state</span><span class="am-desc">AnalogML motif-tracker state JSON written by motif_track.py</span><span class="am-consumers">indexv2.html, js/bot-config.js, js/dataFeeds.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analogml/motif-trades</span><span class="am-desc">AnalogML motif-bot trades JSON written by motif_track.py</span><span class="am-consumers">bot-config.html, js/dataFeeds.js, scripts/verify_motif_live_vs_backtest.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">AnalogML paper tracking</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analogml/paper-trades</span><span class="am-desc">AnalogML paper-trade log JSON written by paper_track.py</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analogml/shape-state</span><span class="am-desc">AnalogML shape-matching state JSON written by paper_track.py</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Asia Fib Atlas</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/asia-fib-atlas/diag-frozen-split</span><span class="am-desc">Starts async diagnostic comparing frozen vs live split for a pair's rung checks; poll the job status</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/plan/:instrument</span><span class="am-desc">Live Asia Fib Atlas trade plan zones for one instrument, computed on request; optional margin, cost-ratio and stop-tighten overrides</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Bot Telegram test alerts</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fib-atlas-bot-v2/telegram-test</span><span class="am-desc">Sends a test Telegram alert using the Fib Atlas v2 config.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fib-atlas-bot/telegram-test</span><span class="am-desc">Sends a test Telegram alert using the Fib Atlas bot config.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/signal-copier/telegram-test</span><span class="am-desc">Sends a test Telegram alert using the Signal Copier config.</span><span class="am-consumers">js/bot-config.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Bot audit</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/bot-audit/backtest-curve</span><span class="am-desc">Reference backtest of a bot as a daily R series for the audit page; only the Fib Atlas bot is wired</span><span class="am-consumers">bot-audit.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/bot-audit/daily-reconciliation</span><span class="am-desc">Daily bot-vs-market reconciliation audit; single date or days=N trend from cached results.</span><span class="am-consumers">bot-audit.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Fib Atlas bot</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fib-atlas-bot-v2/trade-log</span><span class="am-desc">Fib Atlas v2 durable closed-trade log for a from/to date range.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fib-atlas-bot/all-lines</span><span class="am-desc">Unfiltered per-rung view of both Fib Atlas ladder engines for the requested pairs.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fib-atlas-bot/refresh-now</span><span class="am-desc">Manually starts Fib Atlas ladder rebuild jobs for the bot's enabled pairs.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fib-atlas-bot/rung-diagnostic</span><span class="am-desc">Read-only aggregation of the Fib Atlas bot decision log by status, pair and rung cluster.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fib-atlas-bot/staleness</span><span class="am-desc">Staleness report of the Fib Atlas ladder plans.</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fib-atlas-bot/trade-log</span><span class="am-desc">Fib Atlas bot durable closed-trade log for a from/to date range.</span><span class="am-consumers">js/bot-config.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forecast path alerts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/alert/config</span><span class="am-desc">Forecast-path surprise-alert config with Telegram credentials masked</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-path/alert/config</span><span class="am-desc">Saves forecast-path surprise-alert config (credentials, thresholds, pairs), keeping existing masked credentials</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-path/alert/scan</span><span class="am-desc">Manually scans for stretched or quiet pairs and sends alerts; dry=1 previews without sending</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-path/alert/test</span><span class="am-desc">Sends a test Telegram ping to verify forecast-path alert credentials</span><span class="am-consumers">forecast-path.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Hedge audit log</div>
          <div class="am-row"><span class="am-method am-get">PATCH</span><span class="am-path">/api/hedge-audit/entries/:ticket</span><span class="am-desc">Records actual hedge close data (prices, closed_at) on an existing hedge-audit entry by ticket</span><span class="am-consumers">bot-config.html, bot/hedge_bot.py, bot/position_hedge_bot.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Level Atlas refresh</div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Monday Fib Atlas</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/book/:instrument</span><span class="am-desc">Full stored Monday Fib Atlas book (every dimension and bucket) for an instrument</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/monday-fib-atlas/diag-frozen-split</span><span class="am-desc">Starts async diagnostic comparing frozen vs live split for Monday Fib Atlas rung checks; poll the job status</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/plan/:instrument</span><span class="am-desc">Live Monday Fib Atlas trade plan zones for one instrument, computed on request; optional margin overrides</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OI bots</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bot/cboe-shadow</span><span class="am-desc">Shadow comparison of the Cboe-sourced OI plan against the live CME plan over the last N days.</span><span class="am-consumers">js/serviceFlags.js, oi-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bot/hold-calibration</span><span class="am-desc">OI bot hold-time calibration from KV, computed on demand if missing.</span><span class="am-consumers">oi-dashboard.html, oi-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bot/size-calibration</span><span class="am-desc">OI bot position-size calibration from KV, computed on demand if missing.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bot/trades-export</span><span class="am-desc">OI bot trades as a plain-text export for Pine; bot=oi, vol or both, src=cboe for the Cboe plan.</span><span class="am-consumers">bot-config.html, js/bot-config.js, oi-zones.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-bots/review</span><span class="am-desc">Review of the three OI bots: executor health, config sanity, plan and forward trade record.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-ripple/log</span><span class="am-desc">OI Ripple forward log: dates accumulated and plan rows per date.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-ripple/refresh</span><span class="am-desc">Rebuilds the OI Ripple shadow plan.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-ripple/zones</span><span class="am-desc">OI Ripple shadow plan (read-only, no bot trades it).</span><span class="am-consumers">js/feedCoverage.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-vol-bot/audit</span><span class="am-desc">Level audit comparing OI bot and OI-Vol bot plans: shared versus single-bot levels with reasons.</span><span class="am-consumers">bot-config.html, js/bot-config.js, oi_vol_bot/oi_vol_bot.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-vol-bot/trades-export</span><span class="am-desc">OI-Vol bot plan as a plain-text trades export.</span><span class="am-consumers">bot-config.html, js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-vol-bot/zones</span><span class="am-desc">OI-Vol bot's current zone plan from KV.</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-vol-bot/zones/refresh</span><span class="am-desc">Rebuilds the OI-Vol bot zone plan.</span><span class="am-consumers">bot-config.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Signal Copier</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/signal-copier/trade-log</span><span class="am-desc">Signal Copier closed-trade log for a date range, each joined to the signal it copied.</span><span class="am-consumers">js/bot-config.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Support/resistance zones</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/sr-zones</span><span class="am-desc">JSON support and resistance zones with notes for one pair or all pairs</span><span class="am-consumers">js/bot-config.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/sr-zones/export</span><span class="am-desc">Plain-text S/R zones export for a pair, full or core mode, for pasting into other tools</span><span class="am-consumers">js/bot-config.js, oi-dashboard-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Telegram alerts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/telegram/master</span><span class="am-desc">Reads the master kill switch state for all Telegram messages</span><span class="am-consumers">js/alerts.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/telegram/master</span><span class="am-desc">Sets the master Telegram kill switch on or off, stored in KV; takes effect immediately</span><span class="am-consumers">js/alerts.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/telegram/senders</span><span class="am-desc">Registry of Telegram senders with on/off state and master switch, for the Alerts modal</span><span class="am-consumers">js/alerts.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Trade plan</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-plan</span><span class="am-desc">Today's display-only trade plan rows in R multiples (stored record or live preview) plus history; not a trading signal</span><span class="am-consumers">js/serviceFlags.js, trade-plan.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-plan/tick</span><span class="am-desc">Manually triggers the trade-plan tick to build and store the plan</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Vol-forecast level alerts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/level-alerts/preview</span><span class="am-desc">Previews the vol-forecast level-alert Telegram text without needing Telegram configured</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Vote Atlas bot</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/bot-enabled</span><span class="am-desc">Which of the given instruments are enabled in the Vote Atlas v2 bot config.</span><span class="am-consumers">vol-forecast-v2.html, vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/vote-state/:instrument</span><span class="am-desc">Combined per-pair Vote Atlas state for today: config, status and decision log for the drawer Systems tab.</span><span class="am-consumers">today.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="vol-forecast platform — archive, alerts &amp; exports">
        <div class="am-cat-hd" style="color:#4f7df0">Vol-Forecast Platform — Archive, Alerts &amp; Exports</div>
        <div class="am-feat">
          <div class="am-feat-hd">Archive, compare, audit, exports</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/export</span><span class="am-desc">Plain-text export of the latest forecast</span><span class="am-consumers">doc link</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/zones</span><span class="am-desc">Text export of confluence zones (Fib/pivots/levels)</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/live</span><span class="am-desc">Intraday live session status vs forecast</span><span class="am-consumers">indexv2.html, vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/session</span><span class="am-desc">Live/historical session status alias for v2 dashboard</span><span class="am-consumers">today.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/session-stats</span><span class="am-desc">Pre-computed session consumption stats</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/session-stats/compute</span><span class="am-desc">Triggers background recompute of session consumption stats</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/live/export</span><span class="am-desc">Plain-text export of the live session status</span><span class="am-consumers">doc link</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/archive</span><span class="am-desc">Lists all stored daily forecast archive entries</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/archive/:date</span><span class="am-desc">Stored daily forecast for a given date</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/by-date</span><span class="am-desc">Query-param alias to fetch a stored forecast by date</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/archive/:date/export</span><span class="am-desc">Plain-text export of a past date’s stored forecast</span><span class="am-consumers">doc text only</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/archive/bulk-export</span><span class="am-desc">Plain-text export of every stored forecast concatenated</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/reference/:date</span><span class="am-desc">Saves a pasted external (COG) reference forecast for a date</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/reference/:date</span><span class="am-desc">Saved external reference forecast for a date</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/compare/:date</span><span class="am-desc">Side-by-side our forecast vs saved reference + shadow estimators</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/audit/:date?</span><span class="am-desc">Saved end-of-day session audit snapshot for a date</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/extended/export</span><span class="am-desc">Extended text export: vol percentile, O-H/O-L legs, weekly/monthly ranges</span><span class="am-consumers">doc link</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/weekly</span><span class="am-desc">Week-to-date range consumption + directional bias vs forecast</span><span class="am-consumers">today.html, vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/weekly/export</span><span class="am-desc">Plain-text export of the weekly range tracker status</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/levels-history</span><span class="am-desc">Per-instrument historical hit rates + median reach time per level</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/intraday-profile</span><span class="am-desc">Per-instrument hourly volatility profile</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/archive/range</span><span class="am-desc">Archived per-day forecast band %s for a pair/date range</span><span class="am-consumers">forecast-replay.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/backtest-range</span><span class="am-desc">Walk-forward regenerates each day’s forecast from D1 history</span><span class="am-consumers">forecast-replay.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Event impact &amp; hit rates</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/event-impact</span><span class="am-desc">Stored event-vs-range-expansion study (FOMC/NFP/CPI)</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/event-impact/refresh</span><span class="am-desc">Triggers background recompute of event vol-impact study</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/level-atlas/run</span><span class="am-desc">Async-job: walks the full M1 history and builds the per-touch reference book for the requested instruments (comprehensive session/time/churn/VWAP/VuManChu context per touch of every fitted-ladder rung)</span><span class="am-consumers">none yet — API built ahead of UI wiring</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/status/:jobId</span><span class="am-desc">Poll a Level Atlas run job</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/card/:instrument</span><span class="am-desc">Compact chip-ready JSON summary per rung/side (lean, out/back%, IS+OOS, tooltip text) — designed for a today.html-style card</span><span class="am-consumers">none yet — API built ahead of UI wiring</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/live/:instrument</span><span class="am-desc">Today's actual touches (if any), each matched against the stored book's OOS-confirmed dimensions — supports/challenges shape, served straight from R2 (no M1 walk per request)</span><span class="am-consumers">none yet — API built ahead of UI wiring</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/book/:instrument</span><span class="am-desc">Full reference book — every dimension × every outcome, IS/OOS, for a drill-down view</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/book/:instrument/text</span><span class="am-desc">Plain-text render of the book (curl-friendly)</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/manifest</span><span class="am-desc">Which instruments have a stored atlas</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/session-path/run</span><span class="am-desc">Async-job: whole-session reference book — given how far today has progressed toward a forecast band and its reversal-aware "shape", does the full session go on to reach it</span><span class="am-consumers">nightly reference-engine-rebuild tick</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-path/status/:jobId</span><span class="am-desc">Poll a Session Path run job</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-path/card/:instrument</span><span class="am-desc">Full stored session-path book straight from R2</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-path/fastlive/:instrument</span><span class="am-desc">Today's live checkpoints per (side, rung), matched against the stored book — warm bounded-window cache, ~0ms once warm</span><span class="am-consumers">today.html (drawer, Vol &amp; Path tab)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-path/manifest</span><span class="am-desc">Which instruments have a stored session-path book</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/session-handoff/run</span><span class="am-desc">Async-job: session-boundary reference book (Asia/London/NY handoffs) — given how the session that just closed behaved (direction, one-sidedness, how much it gave back), does the next session continue (checked: an honest coin-flip) and is it likely to be volatile (checked: a real, OOS-consistent clustering effect)</span><span class="am-consumers">nightly reference-engine-rebuild tick</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-handoff/status/:jobId</span><span class="am-desc">Poll a Session Handoff run job</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-handoff/card/:instrument</span><span class="am-desc">Full stored continuation + vol-cluster books straight from R2</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-handoff/fastlive/:instrument</span><span class="am-desc">The most recently CLOSED handoff per transition, matched against both stored books — warm bounded-window cache</span><span class="am-consumers">today.html (drawer, Vol &amp; Path tab)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-handoff/manifest</span><span class="am-desc">Which instruments have a stored session-handoff book</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/asia-fib-atlas/run</span><span class="am-desc">Async-job: walks the full M1 history and builds the per-touch reference book for the requested instruments' Asia-range fib-extension ladder (range-extension lines, not forecast-ladder lines — see Level Atlas above for that sibling)</span><span class="am-consumers">nightly reference-engine-rebuild tick</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/status/:jobId</span><span class="am-desc">Poll an Asia Fib Atlas run job</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/live/:instrument</span><span class="am-desc">The last /run's stored full ladder (every fib rung, touched or not today), each matched against the book's OOS-confirmed dimensions — served straight from R2, no M1 walk</span><span class="am-consumers">asia-fib-atlas-live.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/fastlive/:instrument</span><span class="am-desc">Same shape as /live, computed from a warm, incrementally-updated 180-day bounded window instead of the last stored /run — meant to be polled every few seconds</span><span class="am-consumers">asia-fib-atlas-live.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/book/:instrument</span><span class="am-desc">Full reference book — every dimension × every outcome, IS/OOS, for a drill-down view</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/book/:instrument/text</span><span class="am-desc">Plain-text render of the book (curl-friendly)</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/vote-trades/:instrument</span><span class="am-desc">Barrier-priced OOS trade list (fade/follow vote decided by prevOutcomeSameDay+sessionHandoff), server-side filtered by ?minMargin (1 or 2)</span><span class="am-consumers">asia-fib-atlas-vote-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/vote-portfolio</span><span class="am-desc">Combines multiple pairs' own Asia vote-trades into ONE portfolio (weighting, concurrency/heat cap, drawdown throttle) via the shared js/fibAtlasVotePortfolio.js core</span><span class="am-consumers">asia-fib-atlas-vote-portfolio.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-fib-atlas/vote-portfolio-combined</span><span class="am-desc">Same combiner core, but each selected pair contributes BOTH its Asia and Monday vote-trades as separate constituents ("EURUSD (Asia)"/"EURUSD (Monday)") sharing one concurrency/heat-cap budget — shows the impact of the same pair having both ladders' trades open at once</span><span class="am-consumers">asia-fib-atlas-vote-portfolio.html ("Both (combined)" toggle)</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/monday-fib-atlas/run</span><span class="am-desc">Async-job: walks the weekly Monday-range fib ladder, builds the vote-margin trade list AND the live-scored book+ladder — the Asia Fib Atlas sibling for the weekly ladder (leaner context set — see js/mondayFibAtlasEngine.js)</span><span class="am-consumers">nightly reference-engine-rebuild tick</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/status/:jobId</span><span class="am-desc">Poll a Monday Fib Atlas run job</span><span class="am-consumers">none yet</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/live/:instrument</span><span class="am-desc">Same shape as Asia's own /live, for the weekly Monday ladder</span><span class="am-consumers">asia-fib-atlas-live.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/fastlive/:instrument</span><span class="am-desc">Same shape as Asia's own /fastlive (warm bounded-window cache), for the weekly Monday ladder</span><span class="am-consumers">asia-fib-atlas-live.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/vote-trades/:instrument</span><span class="am-desc">Same shape as the Asia vote-trades route, for the weekly Monday ladder</span><span class="am-consumers">asia-fib-atlas-vote-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/monday-fib-atlas/vote-portfolio</span><span class="am-desc">Same contract as Asia's own /vote-portfolio, for the weekly Monday ladder, via the same shared core</span><span class="am-consumers">asia-fib-atlas-vote-portfolio.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ladder/path-stats</span><span class="am-desc">Conditional rung chain — P(reach next rung | reached this one), per instrument and side, re-expressed from the ladder's own walk-forward OOS exceedance rates (no second backtest, so it cannot drift from the drawn lines)</span><span class="am-consumers">vol-forecast-v2.html (Path Odds panel)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/hit-rates</span><span class="am-desc">Stored per-level historical hit-rate/reach-time results</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/hit-rates/export.txt</span><span class="am-desc">Downloadable plain-text daily hit-rate log</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/hit-rates/compute</span><span class="am-desc">Triggers background backfill computation of level hit rates</span><span class="am-consumers">vol-forecast.html, vol-forecast-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Level-proximity Telegram alerts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/level-alerts/config</span><span class="am-desc">Level-proximity alert config + dedicated-bot status</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/level-alerts/config</span><span class="am-desc">Saves level-proximity alert config</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/level-alerts/telegram-config</span><span class="am-desc">Whether dedicated vol-level-alert Telegram bot is configured</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/level-alerts/telegram-config</span><span class="am-desc">Saves dedicated vol-level-alert Telegram bot token/chatId</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-delete">DELETE</span><span class="am-path">/api/vol-forecast/level-alerts/telegram-config</span><span class="am-desc">Removes dedicated vol-level-alert Telegram bot credentials</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/level-alerts/test</span><span class="am-desc">Sends test message via dedicated vol-level-alert bot</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast/level-alerts/scan</span><span class="am-desc">Manually triggers one level-proximity alert scan cycle</span><span class="am-consumers">vol-forecast-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Index vol estimators</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/rv-har</span><span class="am-desc">Realized-vol HAR σ (5-min path) per index, cached daily</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/cog-hv</span><span class="am-desc">Close-to-close HV σ reproducing COG’s method per index</span><span class="am-consumers">vol-forecast-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/cog-window-review</span><span class="am-desc">Compares cc-HV lookback windows vs stored COG vol</span><span class="am-consumers">vol-forecast-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Daily regime history</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm-daily-history</span><span class="am-desc">Per-market daily model state history, one character per day for the last 30 days, from the snapshot store</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js +3 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forecast ladder exports</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/iv-ladder/export</span><span class="am-desc">Plain-text IV ladder export built from the latest forecast.</span><span class="am-consumers">vol-forecast-v2.html, vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ivadj-ladder/export</span><span class="am-desc">Plain-text IV-adjusted daily ladder export built from the latest forecast.</span><span class="am-consumers">vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ivadj-ladder/json</span><span class="am-desc">IV-adjusted daily ladders as JSON for the v3 chart; instruments without usable IV are absent.</span><span class="am-consumers">vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ladder/export</span><span class="am-desc">Plain-text forecast ladder export for daily, weekly, monthly or weekly_rev horizon.</span><span class="am-consumers">js/bot-config.js, vol-forecast-v2.html, vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/persist-ladder/export</span><span class="am-desc">Plain-text persistence-adjusted ladder export built from the latest forecast.</span><span class="am-consumers">vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/persist-ladder/json</span><span class="am-desc">Persistence-adjusted forecast ladders as JSON.</span><span class="am-consumers">daily-plan.html, decision-lab.html, js/hedgingPlan.js, js/howMuch.js +3 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forecast path cone</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/forward</span><span class="am-desc">Forward-tracking metadata and summary statistics for forecast cones</span><span class="am-consumers">forecast-path.html, js/deskApp.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-path/forward/refresh</span><span class="am-desc">Refreshes the forward-tracking log of forecast cones, for one pair or all</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/trend-dir</span><span class="am-desc">Trend direction for one pair (pair=) used by the forecast-path cone, cached</span><span class="am-consumers">today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forecast scorecard &amp; audit</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-audit</span><span class="am-desc">Latest forecast audit, built on first call if the scheduled tick has not run yet</span><span class="am-consumers">js/forecastAuditView.js, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-audit/backtest</span><span class="am-desc">Status or result of a forecast-audit backtest by id; without id lists stored runs and options</span><span class="am-consumers">js/forecastAuditView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-audit/backtest</span><span class="am-desc">Starts an async forecast-audit backtest replay over chosen sets and instruments using OANDA history; poll with GET</span><span class="am-consumers">js/forecastAuditView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-audit/history</span><span class="am-desc">Rolling-60 audit snapshot per audited session plus the drift alarm log</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-audit/telegram</span><span class="am-desc">Sets the opt-in flag for Telegram forecast-drift messages (default off)</span><span class="am-consumers">js/forecastAuditView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-scorecard</span><span class="am-desc">Rolled-up forward record of the vol forecast scorecard with verdicts; raw=1 adds per-day rows</span><span class="am-consumers">daily-plan.html, js/serviceFlags.js, live-range.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forge vol-forecast comparison</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/compare-forge/:date</span><span class="am-desc">Forge walk-forward out-of-sample vol forecasts for one date, for comparison with the live engine</span><span class="am-consumers">forecast-range-timeline.html, forge/export_vol_compare.py, vol-forecast-v2.html, vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/compare-forge/range</span><span class="am-desc">Forge comparison for one pair across a date range (pair, from, to), day by day</span><span class="am-consumers">forecast-range-timeline.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Shadow evaluations</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/har-shadow</span><span class="am-desc">HAR volatility-model shadow log with scorecard and travel score; indices=1 includes provisional index days</span><span class="am-consumers">forecaster.html, har-shadow.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ips-shadow</span><span class="am-desc">Logged intraday-probability shadow checkpoints and outcomes for a London date; interim, read-only</span><span class="am-consumers">ips-shadow.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/stress-shadow</span><span class="am-desc">Stress-model shadow log and scorecard, cached and rebuilt periodically</span><span class="am-consumers">js/feedCoverage.js, js/serviceFlags.js, js/volStateVector.js, today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Vol state</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-state</span><span class="am-desc">Current volatility-state vectors per symbol; optional sym narrows to one</span><span class="am-consumers">js/volLayerResearch.js, primary-signal.html, vol-layer-system.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Vol-forecast intelligence</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/intelligence</span><span class="am-desc">Cached per-instrument vol-forecast intelligence summary built from the latest forecast</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/volStateEngine.js +3 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Vol-forecast ladder &amp; level exports</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ladder</span><span class="am-desc">JSON view of the latest daily, weekly and monthly vol-forecast ladders per instrument</span><span class="am-consumers">js/bot-config.js, js/ladderPathStats.js, js/siteApiMap.js, vol-forecast-v2.html +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/ladder/frozen</span><span class="am-desc">Frozen period-start ladder for the chart's weekly or monthly modes (kind=weekly|monthly)</span><span class="am-consumers">js/ladderPathStats.js, vol-forecast-v2.html, vol-forecast-v3.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="vol-level research &amp; falsification harnesses">
        <div class="am-cat-hd" style="color:#e879f9">Vol-Level Research &amp; Falsification Harnesses</div>
        <div class="am-feat">
          <div class="am-feat-hd">Estimator A/B &amp; forecast-quality research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast-research</span><span class="am-desc">Latest stored forecast-quality research (skill, bias, recalibration)</span><span class="am-consumers">vol-research-book.html, vol-forecast-v2.html, vol-forecast-research.html, vol-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast-research/run</span><span class="am-desc">Async walk-forward evaluation of the forecast itself per instrument</span><span class="am-consumers">vol-forecast-research.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast-research/status/:jobId</span><span class="am-desc">Polls the vol-forecast-research job</span><span class="am-consumers">vol-forecast-research.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/estimator-ab</span><span class="am-desc">Latest stored Yang-Zhang vs Realized-Variance+HAR A/B rankings</span><span class="am-consumers">vol-research-book.html, estimator-ab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/estimator-ab/run</span><span class="am-desc">Runs HAR-vs-YZ σ-estimator A/B per pair</span><span class="am-consumers">estimator-ab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/estimator-ab/status/:jobId</span><span class="am-desc">Polls estimator-ab run</span><span class="am-consumers">estimator-ab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-horse-race/run</span><span class="am-desc">Races 8 σ-forecasters vs next-day realized vol (QLIKE/MZ), OOS</span><span class="am-consumers">vol-horse-race.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-horse-race/status/:jobId</span><span class="am-desc">Polls vol-horse-race job</span><span class="am-consumers">vol-horse-race.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG comparison / reverse-engineering</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-level-poc</span><span class="am-desc">Reversion at COG’s forecast levels vs ours on matched days</span><span class="am-consumers">cog-level-poc.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-reverse-engineer</span><span class="am-desc">Infers COG’s vol estimator/daily anchor from his published vol</span><span class="am-consumers">cog-reverse-engineer.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-fade/run</span><span class="am-desc">Fades COG’s reproduced median/75th σ line, costed IS/OOS</span><span class="am-consumers">cog-fade.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-fade/status/:jobId</span><span class="am-desc">Polls cog-fade job</span><span class="am-consumers">cog-fade.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Reversal / reversion / exhaustion studies</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/reversal-study/run</span><span class="am-desc">Extracts intraday reversal swings vs London-open/running-extreme</span><span class="am-consumers">reversal-study.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/reversal-study/status/:jobId</span><span class="am-desc">Polls reversal-study job</span><span class="am-consumers">reversal-study.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/reversal-fade/run</span><span class="am-desc">Fades k×median reversal (IS-fit k) vs plain median, costed OOS</span><span class="am-consumers">reversal-fade.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/reversal-fade/status/:jobId</span><span class="am-desc">Polls reversal-fade job</span><span class="am-consumers">reversal-fade.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-accuracy/run</span><span class="am-desc">Range-magnitude hit/exceed accuracy + fade panel</span><span class="am-consumers">forecast-accuracy.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-accuracy/status/:jobId</span><span class="am-desc">Polls forecast-accuracy job</span><span class="am-consumers">forecast-accuracy.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/reversion-proof/run</span><span class="am-desc">Per-day transparent reversion-vs-line numbers for one pair</span><span class="am-consumers">reversion-proof.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/reversion-proof/status/:jobId</span><span class="am-desc">Polls reversion-proof job</span><span class="am-consumers">reversion-proof.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/reversion-proof/day</span><span class="am-desc">One London day’s M1 candles to plot the line/price path</span><span class="am-consumers">reversion-proof.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/exhaustion-forecast/run</span><span class="am-desc">Fade-back line (k_fade×σ) + range-budget-gated fade, IS/OOS</span><span class="am-consumers">exhaustion-forecast.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/exhaustion-forecast/status/:jobId</span><span class="am-desc">Polls exhaustion-forecast job</span><span class="am-consumers">exhaustion-forecast.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">News, WaveTrend-confirmed &amp; pooled fades</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/news-exhaustion/run</span><span class="am-desc">Buckets sessions by news impact, tests fade/follow expectancy</span><span class="am-consumers">news-exhaustion.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/news-exhaustion/status/:jobId</span><span class="am-desc">Polls news-exhaustion job</span><span class="am-consumers">news-exhaustion.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/chart</span><span class="am-desc">Renders the WaveTrend pane per symbol/timeframe as png|svg|json (WT1/WT2 + fill, yellow wt1−wt2, divergence lines on both)</span><span class="am-consumers">vumanchu-chart.html, Telegram photo alerts</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/state</span><span class="am-desc">Live 1m/5m/15m VuManChu state per instrument + its historical P(revert) from the frozen table (FADE|FOLLOW|NONE, with n, baseline and year-band)</span><span class="am-consumers">vumanchu-state.html, the vmlog forward logger</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/log</span><span class="am-desc">The forward-validation record: every logged prediction, its resolved outcome, and the realised edge vs the baseline the table claimed</span><span class="am-consumers">vumanchu-state.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vumanchu/chart/send</span><span class="am-desc">Pushes the rendered pane to Telegram as a photo with auto-caption</span><span class="am-consumers">vumanchu-chart.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/mtf</span><span class="am-desc">Two timeframes of the WaveTrend on one pane — slow wave step-held CAUSALLY onto the fast grid, plus an agreement % vs its own re-phasing baseline</span><span class="am-consumers">vumanchu-chart.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vumanchu/mtf/send</span><span class="am-desc">Pushes the multi-timeframe overlay to Telegram</span><span class="am-consumers">vumanchu-chart.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/mtf-stack</span><span class="am-desc">N timeframes (2–6) of one directional series as labelled up/down ribbon rows + an alignment score; non-native granularities (M3) resampled from M1; degenerate series self-flagged</span><span class="am-consumers">vumanchu-chart.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vumanchu/mtf-stack/send</span><span class="am-desc">Pushes the MTF stack to Telegram</span><span class="am-consumers">vumanchu-chart.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-style-fade/run</span><span class="am-desc">Ranks which forecaster’s lines (6 forecasters × 4 line types) fade best</span><span class="am-consumers">forecast-style-fade.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-style-fade/status/:jobId</span><span class="am-desc">Polls forecast-style-fade job</span><span class="am-consumers">forecast-style-fade.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/pooled-fade/run</span><span class="am-desc">Full VuManChu-fade method on 1-min bars, pooled equity curve, cost ×1/2/3</span><span class="am-consumers">pooled-fade.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pooled-fade/status/:jobId</span><span class="am-desc">Polls pooled-fade job</span><span class="am-consumers">pooled-fade.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/pooled-fade/volcompare</span><span class="am-desc">A/Bs pooled fade under platform σ vs HAR σ (indices+gold)</span><span class="am-consumers">sigma-fade-ab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pooled-fade/volcompare/status/:jobId</span><span class="am-desc">Polls pooled-fade volcompare job</span><span class="am-consumers">sigma-fade-ab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fade-inspect/run</span><span class="am-desc">Inspects one session: bands, candle path, engine’s read of every level touch</span><span class="am-consumers">fade-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fade-inspect/status/:jobId</span><span class="am-desc">Polls fade-inspect job</span><span class="am-consumers">fade-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forward-track/refresh</span><span class="am-desc">Scans newly completed sessions, appends confirmed fade signals to forward KV log</span><span class="am-consumers">forward-track.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forward-track/refresh/status/:jobId</span><span class="am-desc">Polls forward-track refresh job</span><span class="am-consumers">forward-track.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forward-track</span><span class="am-desc">Pooled forward-tracking stats split at tracking-start vs pre-tracking</span><span class="am-consumers">forward-track.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/feed</span><span class="am-desc">The Feed build: weekly liquidity table, cross-asset rolling correlations and the sixteen-commodity range map; ?panel= for one (KV feed_v1)</span><span class="am-consumers">feed.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/feed/notes</span><span class="am-desc">The Feed's weekly notebook: every week's three lines and its right / partly / wrong mark (KV feed_notes_v1)</span><span class="am-consumers">feed.html</span></div>
          <div class="am-row"><span class="am-method am-post">PUT</span><span class="am-path">/api/feed/notes/:week</span><span class="am-desc">Saves (merges) one week's note: moved, meaning, wrong, outcome, verdict</span><span class="am-consumers">feed.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/feed/rebuild</span><span class="am-desc">Starts a Feed rebuild now (about 1 minute)</span><span class="am-consumers">feed.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/surface-lab</span><span class="am-desc">Surface Lab build: absorption, persistence, vol time and rates surfaces with their "now" readings (KV surface_lab_v1)</span><span class="am-consumers">surface-lab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/surface-lab/rebuild</span><span class="am-desc">Starts a Surface Lab rebuild now (about 1-2 minutes)</span><span class="am-consumers">surface-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-read</span><span class="am-desc">Daily Read: per-day setup tags, scores, lessons and the running tally per tag (KV daily_read_v1)</span><span class="am-consumers">daily-read.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-scenario-shadow</span><span class="am-desc">S3 shadow: logged level-reach predictions per checkpoint and outcomes for a date (R2 shadow/reach_v1, write-once)</span><span class="am-consumers">research</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/daily-read/tick</span><span class="am-desc">Runs one Daily Read update now (same as the 5-min job)</span><span class="am-consumers">daily-read.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/paper-record</span><span class="am-desc">Rich-vol break paper record: daily flags, trades, scores, job health (KV paper_record_v1)</span><span class="am-consumers">paper-record.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/paper-record/tick</span><span class="am-desc">Runs one paper-record check now (same as the 5-min job)</span><span class="am-consumers">paper-record.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vix-capture</span><span class="am-desc">1-minute VIX/VXN recorder status: days captured per symbol, last bar, errors (R2 vix_m1/)</span><span class="am-consumers">paper-record.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Fill realism &amp; honest policy</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fill-realism/run</span><span class="am-desc">Projected-band fade at 1/15/60-min bar ladder, tests fill-artifact risk</span><span class="am-consumers">fill-realism.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fill-realism/status/:jobId</span><span class="am-desc">Polls fill-realism job</span><span class="am-consumers">fill-realism.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/honest-policy/run</span><span class="am-desc">Reproduces COG’s cell-selection + multi-pair portfolio, honest 1-min fills</span><span class="am-consumers">honest-policy.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/honest-policy/status/:jobId</span><span class="am-desc">Polls honest-policy job</span><span class="am-consumers">honest-policy.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Intraday / cross-pair / forecast-path research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/intraday-research</span><span class="am-desc">Latest persisted intraday-research (expansion/touch stats) file</span><span class="am-consumers">today.html, vol-research-book.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/intraday-research/run</span><span class="am-desc">Runs expansion-curve + level-touch/excursion research, all horizons</span><span class="am-consumers">vol-research-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/intraday-research/status/:jobId</span><span class="am-desc">Polls intraday-research job</span><span class="am-consumers">vol-research-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cross-pair-research</span><span class="am-desc">Synthesizes cross-pair consistency/trust-tiers from persisted research JSON</span><span class="am-consumers">cross-pair-research.html, vol-research-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/reach</span><span class="am-desc">Calibrated probability price touches a target within a window (Monte-Carlo)</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-path/iv</span><span class="am-desc">Daily implied-vol history (FRED) for the cone’s width-conditioner A/B</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/calendar-events</span><span class="am-desc">Calendar events (CSV + live top-up) filtered by date/pair/impact</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekly-vol-backtest/d1/:pair</span><span class="am-desc">OANDA D1 candles for a pair/date-range (cone chart viewer)</span><span class="am-consumers">forecast-path.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekly-vol-backtest/m15/:pair</span><span class="am-desc">Paginated OANDA M15 candles for a pair/date-range</span><span class="am-consumers">forecast-path.html, weekly-vol-backtest.html, forecast-blend.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekly-vol-backtest/m5/:pair</span><span class="am-desc">Paginated OANDA M5 candles for a pair/date-range</span><span class="am-consumers">forecast-path.html, forecast-blend.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/expected-moves/run</span><span class="am-desc">Runs the Cone A/B blend + dayTypeScore + GEX wall read across all (or selected) pairs, background job</span><span class="am-consumers">expected-moves.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/expected-moves/status/:jobId</span><span class="am-desc">Polls the expected-moves job; returns per-pair results when done</span><span class="am-consumers">expected-moves.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Credit lead-lag study</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/credit-leadlag/run</span><span class="am-desc">Credit-spread-vs-realized-vol lead-lag study</span><span class="am-consumers">credit-leadlag.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/credit-leadlag/targets</span><span class="am-desc">Allowlist of credit-leadlag study target instruments</span><span class="am-consumers">credit-leadlag.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/credit-leadlag/status/:jobId</span><span class="am-desc">Polls the credit-leadlag study job</span><span class="am-consumers">credit-leadlag.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="fx range backtest engines">
        <div class="am-cat-hd" style="color:#8b5cf6">FX Range Backtest Engines</div>
        <div class="am-feat">
          <div class="am-feat-hd">Vol-Backtest core (v1) &amp; diagnostics</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest</span><span class="am-desc">Full stats (Sharpe, equity curves, by regime/dow/session) for latest backtest</span><span class="am-consumers">vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/decision-audit</span><span class="am-desc">Browser-written rolling decision-engine proximity/gate audit log</span><span class="am-consumers">backtest-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/trades</span><span class="am-desc">Every filled trade (cached) for the Backtest Viewer</span><span class="am-consumers">backtest-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-backtest/run</span><span class="am-desc">Async daily vol-range backtest job with strategy/SL/regime options</span><span class="am-consumers">vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/status/:jobId</span><span class="am-desc">Polls vol-backtest job</span><span class="am-consumers">vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-backtest/level-analysis</span><span class="am-desc">Job-queued level-hit analysis across instruments</span><span class="am-consumers">vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/level-analysis/status/:jobId</span><span class="am-desc">Polls level-analysis job</span><span class="am-consumers">vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/m1-status</span><span class="am-desc">How many M1 parquet pairs are cached locally + Drive IDs</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/diagnose</span><span class="am-desc">Env vars, R2 connectivity and OANDA connectivity diagnostic</span><span class="am-consumers">forecaster-backtest.html, regime-backtest.html (linked)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest/candles/:pair</span><span class="am-desc">M1 candles for a pair/date range (chart rendering)</span><span class="am-consumers">forecaster-backtest.html, gold-zones.html, backtest-viewer.html, asia-range-backtest.html, range-fib-backtest.html, regime-viewer.html, regime-backtest.html, vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/version</span><span class="am-desc">Which build is running: commit, branch, build and start time (js/buildInfo.js), plus the older version tag and R2 flag</span><span class="am-consumers">Desk Terminal Info map tab</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ci-status</span><span class="am-desc">Is main's Tests workflow green, when it last finished and which test fails (public GitHub Actions API, cached 10 minutes). Owner only</span><span class="am-consumers">Desk Terminal Info map tab</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Market-Sense Studies</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/market-sense/studies</span><span class="am-desc">Catalog of S1-S17 (S13-S16 flagged disabled -- harness code not currently in the file)</span><span class="am-consumers">market-sense.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/market-sense/last</span><span class="am-desc">Last written analysis/output/market_sense_studies.json, no run triggered</span><span class="am-consumers">market-sense.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/market-sense/run</span><span class="am-desc">Spawns analysis/market_sense_studies.mjs as a child process for the selected studies</span><span class="am-consumers">market-sense.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/market-sense/status/:jobId</span><span class="am-desc">Polls a market-sense run: live log + parsed result once done</span><span class="am-consumers">market-sense.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Honest-Forecast / VWAP / Trend-EMA A/B / Rank-IC / v2 / Bench / Strategy Lab</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/honest-forecast/run</span><span class="am-desc">Re-tests the forecast under honest fills/costs/IS-OOS split</span><span class="am-consumers">honest-forecast-harness.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/honest-forecast/status/:jobId</span><span class="am-desc">Polls honest-forecast job</span><span class="am-consumers">honest-forecast-harness.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vwap-reversion/run</span><span class="am-desc">Tests VWAP fade/bounce/follow modes on real M1, IS/OOS</span><span class="am-consumers">vwap-reversion.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vwap-reversion/status/:jobId</span><span class="am-desc">Polls vwap-reversion job</span><span class="am-consumers">vwap-reversion.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trend-ema-ab/run</span><span class="am-desc">A/B of EMA-crossover vs momentum signal in the trend engine</span><span class="am-consumers">trend-ema-ab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trend-ema-ab/status/:jobId</span><span class="am-desc">Polls trend-ema-ab job</span><span class="am-consumers">trend-ema-ab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rank-ic/run</span><span class="am-desc">Spearman rank-IC test of day-type score vs forward returns</span><span class="am-consumers">rank-ic.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rank-ic/status/:jobId</span><span class="am-desc">Polls rank-ic job</span><span class="am-consumers">rank-ic.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rank-ic-live/run</span><span class="am-desc">Rank-IC test of live entry-grade scores vs realized trade pnl</span><span class="am-consumers">rank-ic.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rank-ic-live/status/:jobId</span><span class="am-desc">Polls rank-ic-live job</span><span class="am-consumers">rank-ic.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-forecast-bench/run</span><span class="am-desc">OOS scorecard comparing σ estimators (EWMA/HV/YZ/GARCH/HAR-RV)</span><span class="am-consumers">vol-forecast-bench.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-coverage/run</span><span class="am-desc">interval-coverage card — realized range vs hl50/hl75, |close−open| vs ocMed/oc75, per year + GPD tail severity</span><span class="am-consumers">forecast-coverage.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analytics-desk/:pair</span><span class="am-desc">desk-view snapshot — bands, regime, day-type T, Hurst, OU half-life, range z, entropy shift, EVT tail</span><span class="am-consumers">analytics-desk.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/hurst-bench/run</span><span class="am-desc">Hurst estimator A/B — reading distribution, live-threshold vote share, disagreement, forward rank IC (IS/OOS)</span><span class="am-consumers">hurst-bench.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/book-stress/run</span><span class="am-desc">crisis-window replay + allocation geometry from posted sleeve return series</span><span class="am-consumers">book-stress.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/book-stress/market-sleeves</span><span class="am-desc">buy-and-hold D1 return series per instrument (market backdrop, not strategy returns)</span><span class="am-consumers">book-stress.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast-bench/status/:jobId</span><span class="am-desc">Polls vol-forecast-bench job</span><span class="am-consumers">vol-forecast-bench.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vol-backtest-v2/run</span><span class="am-desc">Horizon-agnostic backtest of adaptive day-type selector vs fixed legs</span><span class="am-consumers">vol-backtest-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-backtest-v2/status/:jobId</span><span class="am-desc">Polls vol-backtest-v2 job</span><span class="am-consumers">vol-backtest-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/strategy-lab/run</span><span class="am-desc">Runs the 12-strategy gauntlet + benchmark on chosen universe</span><span class="am-consumers">strategy-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/strategy-lab/status/:jobId</span><span class="am-desc">Polls strategy-lab job</span><span class="am-consumers">strategy-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/strategy-lab/specs</span><span class="am-desc">Catalogue of gauntlet strategy specs and defaults</span><span class="am-consumers">strategy-lab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trend-flip/run</span><span class="am-desc">HTF-bias-gated discrete flip entry + ATR stop/fixed-RR, walked on real M1, costed IS/OOS</span><span class="am-consumers">trend-flip-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trend-flip/status/:jobId</span><span class="am-desc">Polls trend-flip job</span><span class="am-consumers">trend-flip-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Weekly Vol Backtest</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekly-vol-backtest</span><span class="am-desc">Full stats (by instrument/level/regime/velocity/fill-day) for latest weekly backtest</span><span class="am-consumers">weekly-vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/weekly-vol-backtest/run</span><span class="am-desc">Async weekly-horizon backtest job with strategy/exit/filter options</span><span class="am-consumers">weekly-vol-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekly-vol-backtest/status/:jobId</span><span class="am-desc">Polls weekly-vol-backtest job</span><span class="am-consumers">weekly-vol-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Asia-Range / Range-Fib / Range-Line / Range-Level-Edge / Pivot-Spike</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/asia-range-backtest/run</span><span class="am-desc">Asia/Monday-range Fibonacci confluence backtest</span><span class="am-consumers">asia-range-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-range-backtest/status/:jobId</span><span class="am-desc">Polls asia-range-backtest job</span><span class="am-consumers">asia-range-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/asia-range-backtest/trades</span><span class="am-desc">Latest persisted Asia-range backtest trade list</span><span class="am-consumers">asia-range-backtest.html, asia-range-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-fib/meta</span><span class="am-desc">Supported instruments + fib-level list for the stripped range-fib backtest</span><span class="am-consumers">range-fib-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-fib/run</span><span class="am-desc">Bare range-extension backtest (no confluence/indicators) for one pair</span><span class="am-consumers">range-fib-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-line/run</span><span class="am-desc">Learns fade/follow/skip per (line×approach) cell, triple-barrier exit</span><span class="am-consumers">range-line-strategy.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-line/status/:jobId</span><span class="am-desc">Polls range-line job</span><span class="am-consumers">range-line-strategy.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/liquidity-backtest/run</span><span class="am-desc">Liquidity levels A/B: range-line vs range-line + volume profile + naked + alignment + OI (forward)</span><span class="am-consumers">liquidity-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-backtest/status/:jobId</span><span class="am-desc">Polls liquidity-backtest job</span><span class="am-consumers">liquidity-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-level-edge/defaults</span><span class="am-desc">Range-level-edge backtest default params + pair list</span><span class="am-consumers">range-level-edge.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-level-edge/run</span><span class="am-desc">Tests standalone edge of 5m range levels vs placebo</span><span class="am-consumers">range-level-edge.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-level-edge/status/:jobId</span><span class="am-desc">Polls range-level-edge job</span><span class="am-consumers">range-level-edge.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/pivot-spike/run</span><span class="am-desc">Pivot-spike touch/SL backtest with IS/OOS split</span><span class="am-consumers">pivot-spike-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pivot-spike/status/:jobId</span><span class="am-desc">Polls pivot-spike job</span><span class="am-consumers">pivot-spike-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Z-Score &amp; Macro-Direction backtests</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/zscore-backtest/run</span><span class="am-desc">Backtests USDJPY/EURUSD mean-reversion into Asia range on yield-spread z-score</span><span class="am-consumers">zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest/status/:jobId</span><span class="am-desc">Polls z-score v1 backtest job</span><span class="am-consumers">zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest</span><span class="am-desc">Latest saved z-score backtest per-pair/combined results</span><span class="am-consumers">zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest/trades</span><span class="am-desc">Trade list from latest z-score backtest results file</span><span class="am-consumers">backtest-viewer.html, zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest/candles/:pair</span><span class="am-desc">M1 candles for a pair/date range (chart rendering)</span><span class="am-consumers">backtest-viewer.html, zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest/diagnose</span><span class="am-desc">FRED/R2 key presence + which pairs have cached M1 data</span><span class="am-consumers">zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-backtest/pairs</span><span class="am-desc">Configured z-score pairs with labels/default thresholds</span><span class="am-consumers">zscore-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-v2/defaults</span><span class="am-desc">Z-score v2 default backtest params + pair list</span><span class="am-consumers">zscore-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/zscore-v2/run</span><span class="am-desc">A/B v1 (hard z-gate) vs v2 (confidence-scored) backtest</span><span class="am-consumers">zscore-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/zscore-v2/status/:jobId</span><span class="am-desc">Polls z-score v2 A/B job</span><span class="am-consumers">zscore-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-direction/defaults</span><span class="am-desc">Macro-direction backtest default params + pair list</span><span class="am-consumers">macro-direction.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-conditioner/run</span><span class="am-desc">σ-controlled: does VIX+HY risk regime move day-character beyond σ? FRED VIX+HY + London-daily, IS/OOS, pooled FX</span><span class="am-consumers">macro-conditioner.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-conditioner/status/:jobId</span><span class="am-desc">Polls macro-conditioner job</span><span class="am-consumers">macro-conditioner.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-direction/run</span><span class="am-desc">Tests whether macro direction call predicts FX drift</span><span class="am-consumers">macro-direction.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-direction/status/:jobId</span><span class="am-desc">Polls macro-direction job</span><span class="am-consumers">macro-direction.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="nasdaq / equity backtests">
        <div class="am-cat-hd" style="color:#06b6d4">NASDAQ / Equity Backtests</div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro-Equity / VIX Vol-Carry</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-equity-backtest/trades</span><span class="am-desc">Stores uploaded macro-equity backtest trades in memory</span><span class="am-consumers">populated by macro_equity_backtest.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-equity-backtest/trades</span><span class="am-desc">Returns stored macro-equity backtest trades</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-equity-backtest/results</span><span class="am-desc">Stores macro-equity backtest results summary</span><span class="am-consumers">populated by macro_equity_backtest.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-equity-backtest/results</span><span class="am-desc">Returns stored macro-equity backtest results summary</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-equity-backtest/run</span><span class="am-desc">Runs the JS macro-equity engine as an async job</span><span class="am-consumers">macro-equity-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-equity-backtest/status/:jobId</span><span class="am-desc">Polls macro-equity backtest job</span><span class="am-consumers">macro-equity-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vix-vol-carry-backtest/trades</span><span class="am-desc">Stores uploaded VIX vol-carry backtest trades</span><span class="am-consumers">populated by vix_vol_carry_backtest.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vix-vol-carry-backtest/trades</span><span class="am-desc">Returns stored VIX vol-carry backtest trades</span><span class="am-consumers">vix-vol-carry-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vix-vol-carry-backtest/results</span><span class="am-desc">Stores VIX vol-carry backtest results summary</span><span class="am-consumers">populated by python script</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vix-vol-carry-backtest/results</span><span class="am-desc">Returns stored VIX vol-carry backtest results</span><span class="am-consumers">vix-vol-carry-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Nasdaq Macro Lead</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nasdaq-macro-lead/summary</span><span class="am-desc">Candles + walk-forward OOS projected-line series + honesty stats, refreshed every 4h by NasdaqMacroLead/dashboard_export.py</span><span class="am-consumers">nasdaq-macro-lead.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Global Liquidity backtests</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/global-liquidity/backtest/run</span><span class="am-desc">Runs the global-liquidity FX backtest as an async job</span><span class="am-consumers">global-liquidity.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/global-liquidity/backtest/status/:jobId</span><span class="am-desc">Polls global-liquidity backtest job</span><span class="am-consumers">global-liquidity.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/global-liquidity/nq-backtest/run</span><span class="am-desc">Runs the global-liquidity-vs-NQ timing test as an async job</span><span class="am-consumers">global-liquidity.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/global-liquidity/nq-backtest/status/:jobId</span><span class="am-desc">Polls global-liquidity NQ backtest job</span><span class="am-consumers">global-liquidity.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">NQ-QMR</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/backtest</span><span class="am-desc">Runs the NQ-QMR H1 backtest for a chosen instrument/config</span><span class="am-consumers">nq-qmr-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/m5-candles</span><span class="am-desc">NAS100 M5 candles for one date (trade replay)</span><span class="am-consumers">nq-qmr-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/optimize</span><span class="am-desc">Grid-searches NQ-QMR parameters, returns top-5 configs</span><span class="am-consumers">nq-qmr-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/walkforward-retrain</span><span class="am-desc">Walk-forward IS/OOS retrain of NQ-QMR parameters</span><span class="am-consumers">nq-qmr-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">NASDAQ Liquidity Continuation / COG Threshold / COG V2</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/nasdaq-liquidity/run</span><span class="am-desc">4-gate NASDAQ liquidity-continuation backtest + reports</span><span class="am-consumers">nasdaq-liquidity-continuation.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nasdaq-liquidity/config</span><span class="am-desc">Whether FRED_KEY is configured (real-data eligibility)</span><span class="am-consumers">nasdaq-liquidity-continuation.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nasdaq-liquidity/status/:jobId</span><span class="am-desc">Polls NASDAQ liquidity job</span><span class="am-consumers">nasdaq-liquidity-continuation.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nasdaq-liquidity/results</span><span class="am-desc">Latest saved NASDAQ liquidity backtest results</span><span class="am-consumers">nasdaq-liquidity-continuation.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-threshold/run</span><span class="am-desc">4-gate COG threshold backtest (daily or event engine)</span><span class="am-consumers">nasdaq-threshold-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-threshold/status/:jobId</span><span class="am-desc">Polls COG threshold job</span><span class="am-consumers">nasdaq-threshold-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-threshold/results</span><span class="am-desc">Latest saved COG threshold backtest results</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-threshold/config</span><span class="am-desc">Gate/exit/execution config/thresholds the UI renders</span><span class="am-consumers">nasdaq-threshold-backtest.html, nasdaq-threshold-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-threshold/live</span><span class="am-desc">Live synthetic-dataset snapshot: gate states + open trade</span><span class="am-consumers">nasdaq-threshold-engine.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-v2/run</span><span class="am-desc">COG V2 persistent-state-machine backtest on synthetic data</span><span class="am-consumers">cog-v2-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-v2/status/:jobId</span><span class="am-desc">Polls COG V2 job</span><span class="am-consumers">cog-v2-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-v2/results</span><span class="am-desc">Latest saved COG V2 backtest results</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-v2/run-historical</span><span class="am-desc">COG V2 backtest on real OANDA M5 + macro data</span><span class="am-consumers">cog-v2-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-v2/config</span><span class="am-desc">Setup/risk/trigger/confidence config the V2 UI renders</span><span class="am-consumers">cog-v2-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-v2/live</span><span class="am-desc">Live synthetic-dataset snapshot: setup/risk/trigger state + open trade</span><span class="am-consumers">cog-v2-engine.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Liquidity gate &amp; diversification</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-gate/backtest</span><span class="am-desc">Net-liquidity/curve/credit-gated backtest for one instrument</span><span class="am-consumers">liquidity-gate-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-gate/sweep</span><span class="am-desc">Liquidity-gate backtest run across all instruments</span><span class="am-consumers">liquidity-gate-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-gate/live</span><span class="am-desc">Today’s live liquidity-gate signal per instrument</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-pulse/data</span><span class="am-desc">RRP/TGA liquidity-pulse vs NQ return correlation data</span><span class="am-consumers">liquidity-pulse.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="gold">
        <div class="am-cat-hd" style="color:#eab308">Gold</div>
        <div class="am-feat">
          <div class="am-feat-hd">Gold backtest &amp; trades</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/gold-backtest/trades</span><span class="am-desc">Stores uploaded gold backtest trades for the viewer</span><span class="am-consumers">js/gold-backtest-app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gold-backtest/trades</span><span class="am-desc">Returns stored gold backtest trades</span><span class="am-consumers">backtest-viewer.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gold/trades</span><span class="am-desc">Live gold trade journal, CSV converted to JSON</span><span class="am-consumers">gold-zones.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="macro / portfolio systems">
        <div class="am-cat-hd" style="color:#14b8a6">Macro / Portfolio Systems</div>
        <div class="am-feat">
          <div class="am-feat-hd">Factor &amp; trend research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trend/backtest</span><span class="am-desc">Diversified time-series-momentum trend-following backtest, broad basket</span><span class="am-consumers">trend.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trend-v2/backtest</span><span class="am-desc">A/B trend sizing test: trailing stdev vs forecaster σ</span><span class="am-consumers">trend-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trend-basket</span><span class="am-desc">Diversified G10 FX time-series momentum basket backtest</span><span class="am-consumers">trend-basket.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/econ-trend</span><span class="am-desc">Cross-sectional fundamentals-only currency trend backtest vs placebo</span><span class="am-consumers">econ-trend.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/credit-stress</span><span class="am-desc">CSI credit/VIX risk-overlay gate backtest on the trend basket</span><span class="am-consumers">credit-stress.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fx-carry</span><span class="am-desc">Honest FX carry factor backtest with FRED-priced accrual</span><span class="am-consumers">system-fx-carry-factor.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fx-factor-v2/run</span><span class="am-desc">Pre-registered A/B of 8 trend/carry upgrades vs the incumbent baskets (worker thread, one run at a time, 6h reuse, ?force=1); poll /api/fx-factor-v2/status/:jobId</span><span class="am-consumers">fx-factor-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ou-pairs/run</span><span class="am-desc">Leung–Li OU optimal bands vs ±2σ on AUD/NZD, EUR/CHF, EUR/GBP, AUD/CAD (body {betaMode:'fixed1'|'loglik', exits:'v2'|'v21', universe:'core4'|'all21'}); poll /api/ou-pairs/status/:jobId</span><span class="am-consumers">fx-factor-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/multi-factor/run</span><span class="am-desc">Blend trend + carry into one diversified vol-targeted book (equal-risk, IS/OOS, factor correlation); poll /status</span><span class="am-consumers">multi-factor-book.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Yield coupling &amp; MVE (null result, kept as reference)</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-coupling</span><span class="am-desc">FX price vs bond-yield-spread overlay + coupling stats</span><span class="am-consumers">yield-coupling.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-coupling-real</span><span class="am-desc">Real FRED/ECB daily-yield divergence-fade backtest, IS/OOS</span><span class="am-consumers">yield-coupling-real.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-context</span><span class="am-desc">Lightweight per-pair rates-coupling regime reading</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve</span><span class="am-desc">Lists MVE-supported instruments</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve/:sym</span><span class="am-desc">Live MVE fair-value/mispricing for one instrument</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-validate/:sym</span><span class="am-desc">Walk-forward OOS validation of MVE mispricing vs forward returns</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-validate-full/:sym</span><span class="am-desc">mve-validate/:sym's report plus a 2022-24 regime split and a cost overlay (RESIDUAL_REVERSION_FX_TEST.md)</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-validate-mechanical/:sym</span><span class="am-desc">Kalman mechanical-anchor OOS validation, price-only, no FRED_KEY needed</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-validate-all</span><span class="am-desc">Pooled MVE OOS validation across all supported instruments</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/mve-book/run</span><span class="am-desc">MVE Phase 7 book layer: factor audit of the 2Y/10Y spread sleeves in currency space, raw vs factor-neutral (async job, 6h cache)</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-book/status/:jobId</span><span class="am-desc">Poll a book-layer job</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-book/forward</span><span class="am-desc">MVE book-layer forward paper tracker: frozen manifest, status vs pre-registered kill/review rules, current book, recent closes</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/mve-book/forward/run</span><span class="am-desc">Run today's forward-tracker tick now (idempotent; also runs daily 07:15 London)</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/band-fade/run</span><span class="am-desc">Daily band fade to fair value: stage 1 bucket test + shuffled null, stage 2 vol-targeted book + random-entry control (async job, 6h cache; reads M1, writes nothing)</span><span class="am-consumers">band-fade.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/band-fade/status/:jobId</span><span class="am-desc">Poll a band-fade job</span><span class="am-consumers">band-fade.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/mve-book/system/run</span><span class="am-desc">MVE book layer sized system backtest: hedged spread book at a 10% vol target — CAGR/Sharpe/DD/trade list vs audit hedge and raw (async job, 6h cache)</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-book/system/status/:jobId</span><span class="am-desc">Poll a system-backtest job</span><span class="am-consumers">mve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/residual-reversion/:sym</span><span class="am-desc">Minimal-DOF AR(1) residual reversion OOS validation, price-only, no FRED_KEY</span><span class="am-consumers">residual-reversion.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/residual-reversion-all</span><span class="am-desc">Pooled cross-instrument residual-reversion consistency</span><span class="am-consumers">residual-reversion.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/multi-spread-sleeve/defaults</span><span class="am-desc">Spread-type/pair defaults for the multi-spread sleeve</span><span class="am-consumers">multi-spread-sleeve.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/multi-spread-sleeve/run</span><span class="am-desc">Runs the y2+y10 books plus diversification diagnostics (async job)</span><span class="am-consumers">multi-spread-sleeve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/multi-spread-sleeve/status/:jobId</span><span class="am-desc">Poll a multi-spread-sleeve run/sweep job</span><span class="am-consumers">multi-spread-sleeve.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/multi-spread-sleeve/sweep</span><span class="am-desc">y10 robustness sweep — entry |z| × z-window grid (async job)</span><span class="am-consumers">multi-spread-sleeve.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Diversification, correlation &amp; beta infra</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/diversification/data</span><span class="am-desc">FRED + Yahoo data for the diversification backtest</span><span class="am-consumers">diversification.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beta-history</span><span class="am-desc">Downsampled beta history records for correlation dashboard</span><span class="am-consumers">correlations.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/beta/rebuild</span><span class="am-desc">Triggers background rebuild of beta estimates from OANDA data</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/corr-history/rebuild</span><span class="am-desc">Triggers background rebuild of 5-year correlation history</span><span class="am-consumers">correlations.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/corr-history/progress</span><span class="am-desc">Polls in-progress correlation history build progress</span><span class="am-consumers">correlations.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/corr-history/status</span><span class="am-desc">Correlation history file existence/age/staleness</span><span class="am-consumers">correlations.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/corr-history</span><span class="am-desc">Full (or lite) correlation history JSON</span><span class="am-consumers">correlations.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Hedge overlay v1/v2 &amp; audit</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedge-alerts</span><span class="am-desc">Compact avg/std correlation + last beta summary for dashboard</span><span class="am-consumers">bot-config.html, index.html, today.html, js/levels.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedge-signals</span><span class="am-desc">RETIRED 2026-11-06: answers { retired: true, reason, signals: [] }; the hedge signals are no longer computed</span><span class="am-consumers">bot/hedge_bot.py (old links)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedge-signals/prices</span><span class="am-desc">Live prices + vol ATR estimates (named for the retired hedge signals; a generic price feed)</span><span class="am-consumers">bot-config.html, terminal.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedge-audit</span><span class="am-desc">Logged advisory hedge-suggestion audit entries</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/hedge-audit/entries</span><span class="am-desc">Appends new hedge-suggestion audit entries (dedup by ticket)</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedge-signals-v2</span><span class="am-desc">RETIRED 2026-11-06: answers { retired: true, reason, signals: [] }; the hedge signals are no longer computed</span><span class="am-consumers">bot/hedge_bot.py (old links)</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/gold-miner-arb/run</span><span class="am-desc">GDX/Gold stat-arb: full spec vs naive baseline IS/OOS A/B</span><span class="am-consumers">gold-miner-arb.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gold-miner-arb/status/:jobId</span><span class="am-desc">Polls gold-miner-arb backtest job</span><span class="am-consumers">gold-miner-arb.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fx-vol-carry/run</span><span class="am-desc">CME CVOL VRP-gated selector vs always-fade/always-follow, IS/OOS, 6 FX pairs + Gold</span><span class="am-consumers">fx-vol-carry-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fx-vol-carry/status/:jobId</span><span class="am-desc">Polls fx-vol-carry backtest job</span><span class="am-consumers">fx-vol-carry-backtest.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="trade decision engine">
        <div class="am-cat-hd" style="color:#f97316">Trade Decision Engine</div>
        <div class="am-feat">
          <div class="am-feat-hd">Meta-labeling go/skip/size scorer</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/decide</span><span class="am-desc">Fast-loop per-event go/skip/size score for a pair+price touch</span><span class="am-consumers">trade-decision-engine.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/score-positions</span><span class="am-desc">Shadow-scores every open bot position read-only, logs for calibration</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/shadow-book</span><span class="am-desc">Reads the durable shadow-scoring book, optionally by ticket ids</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/state/:pair</span><span class="am-desc">Inspects a pair’s cached feature snapshot (regime, zones, staleness)</span><span class="am-consumers">trade-decision-engine.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/refresh</span><span class="am-desc">Runs the slow loop (OANDA+macro) to rebuild snapshot(s)</span><span class="am-consumers">trade-decision-engine.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/log</span><span class="am-desc">Recent logged decide() calls/results</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/health</span><span class="am-desc">Model version, weights, calibration flag, snapshot summary</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/backfill/run</span><span class="am-desc">Replays M1 history through decide() to build labeled log</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/backfill/status/:jobId</span><span class="am-desc">Polls TDE backfill job</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/backfill/report</span><span class="am-desc">Last completed TDE backfill report</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/macro-verdict/run</span><span class="am-desc">Computes macro-alignment bucket + ablation verdict</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/macro-verdict</span><span class="am-desc">Last computed macro-verdict result</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/config</span><span class="am-desc">TDE runtime config (backfill schedule, gap-fill flag)</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-decision/config</span><span class="am-desc">Updates TDE runtime config in KV</span><span class="am-consumers">trade-decision-engine.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-decision/zone-duel</span><span class="am-desc">One call per tick: continuation vs fade probabilities, zone quality, confidence and WATCHING/APPROACHING/TESTING/CONFIRMED state at the live price</span><span class="am-consumers">continuation-fade-ticker.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="forecast analysis (js/analyserroutes.js)">
        <div class="am-cat-hd" style="color:#a78bfa">Forecast Analysis (js/analyserRoutes.js)</div>
        <div class="am-feat">
          <div class="am-feat-hd">Auth &amp; dataset</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-analysis/login</span><span class="am-desc">Checks password, sets analyser_pw cookie, returns access level</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/whoami</span><span class="am-desc">Current access level (admin/view/null) from supplied password</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-analysis/refresh</span><span class="am-desc">Admin: async job recomputing the analyser dataset</span><span class="am-consumers">forecast-analysis.html, forecast-refresh.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/refresh/status/:jobId</span><span class="am-desc">Admin: polls refresh job status/log/result</span><span class="am-consumers">forecast-analysis.html, forecast-refresh.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/pairs</span><span class="am-desc">Lists discoverable pairs in the dataset</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/manifest</span><span class="am-desc">Dataset manifest (pairs/horizons/build info)</span><span class="am-consumers">forecast-analysis.html, forecast-refresh.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/aggregates</span><span class="am-desc">Cross-pair aggregate stats</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/pair/:pair/:horizon</span><span class="am-desc">Raw stored records for one pair/horizon</span><span class="am-consumers">none found</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Per-line confidence book &amp; studies</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/forecast-analysis/per-line/run</span><span class="am-desc">Admin: async job building the per-line book</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/per-line/status/:jobId</span><span class="am-desc">Admin: polls per-line build job</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/per-line/:horizon</span><span class="am-desc">The built per-line confidence book</span><span class="am-consumers">forecast-analysis.html, forecast-book-report.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/per-line/:horizon/trades/:pair</span><span class="am-desc">Trade log for one pair’s per-line book</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/per-line/:horizon/chart/:pair/:date</span><span class="am-desc">M1 chart + forecast geometry for one trade’s session</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/exit-study/:horizon</span><span class="am-desc">Fixed vs chandelier vs walk-forward stop study, IS/OOS</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/daytype-study/:horizon</span><span class="am-desc">A/B: trend-day gate vs velocity-only policy</span><span class="am-consumers">forecast-analysis.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-analysis/stop-study/:horizon</span><span class="am-desc">Per-pair optimal stop-loss from winners’-MAE distribution</span><span class="am-consumers">forecast-analysis.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="infrastructure &amp; shared data">
        <div class="am-cat-hd" style="color:#64748b">Infrastructure &amp; Shared Data</div>
        <div class="am-feat">
          <div class="am-feat-hd">Background services</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/services</span><span class="am-desc">Every background job: on/off flag, what decided it, and measured <code>today</code>/<code>window</code>/<code>sinceBoot</code> runs + ms. Day totals persist to R2, so they survive a redeploy. <code>?on=1</code> for enabled only. Registry: js/serviceFlags.js</span><span class="am-consumers">ops — MD files/RAILWAY_SERVICE_FLAGS.md</span></div>
          <div class="am-feat-hd">KV, config &amp; R2</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/kv-health</span><span class="am-desc">KV persistence backend status + round-trip probe of critical keys</span><span class="am-consumers">js/bot-config.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nav-layout</span><span class="am-desc">Saved dashboard nav dropdown ordering from KV</span><span class="am-consumers">index.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/nav-layout</span><span class="am-desc">Saves the dashboard nav dropdown ordering/layout to KV</span><span class="am-consumers">index.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/scratchpad</span><span class="am-desc">User’s free-text scratchpad notes from KV</span><span class="am-consumers">js/scratchpad.js (index.html, indexv2.html, today.html)</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/scratchpad</span><span class="am-desc">Saves the user’s free-text scratchpad notes to KV</span><span class="am-consumers">js/scratchpad.js (index.html, indexv2.html, today.html)</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/r2/list</span><span class="am-desc">Lists R2 bucket object keys under a prefix</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/config</span><span class="am-desc">Which API keys/KV are configured (booleans only)</span><span class="am-consumers">js/main.js, js/caps.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/config/caps</span><span class="am-desc">Proximity-cap config (FX/gold/NAS100) from KV, merged with defaults</span><span class="am-consumers">js/caps.js, js/gold-app.js</span></div>
          <div class="am-row"><span class="am-method am-put">PUT</span><span class="am-path">/api/config/caps</span><span class="am-desc">Saves proximity-cap + confluence-mode config to KV</span><span class="am-consumers">js/caps.js, js/gold-app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/kv/get</span><span class="am-desc">Generic key-value read — used broadly by dashboard pages &amp; pylego/ bots</span><span class="am-consumers">_worker.js; also live on Railway via server.js catch-all</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/kv/set</span><span class="am-desc">Generic key-value write — used broadly by dashboard pages &amp; pylego/ bots</span><span class="am-consumers">_worker.js; also live on Railway via server.js catch-all</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/dyn-anchor-forecast</span><span class="am-desc">Dynamic-anchor EMA/slope forecast per pair, cached to KV</span><span class="am-consumers">none found</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda-instruments</span><span class="am-desc">Lists OANDA account instruments, optionally filtered</span><span class="am-consumers">none found</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OANDA market-data proxy (_worker.js, also live on Railway)</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/quote</span><span class="am-desc">Latest mid price for a symbol via OANDA M1 candle</span><span class="am-consumers">today.html, js/gold-app.js, js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ohlc</span><span class="am-desc">120 days of D1 OHLC bars via OANDA</span><span class="am-consumers">today.html, js/gold-app.js, js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_ohlc5m</span><span class="am-desc">M5 OHLC bars, KV-cached 4 min</span><span class="am-consumers">vol-forecast-v2.html, today.html, gold-zones.html, range-zones.html, js/gold-app.js, js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_ohlc15m</span><span class="am-desc">M15 OHLC bars, KV-cached 12 min</span><span class="am-consumers">js/gold-app.js, js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_ohlc30m</span><span class="am-desc">M30 OHLC bars, KV-cached 22 min</span><span class="am-consumers">js/gold-app.js, js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_ohlc1m</span><span class="am-desc">M1 bars for one trading date (journal replay)</span><span class="am-consumers">bot-config.html, js/zone-audit.js, js/journal-app.js, js/journal-replay-worker.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ohlc-range</span><span class="am-desc">Paginated OHLC candles over an explicit date window</span><span class="am-consumers">forecast-replay.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_stream</span><span class="am-desc">SSE live OANDA price stream (proxied via Cloudflare worker)</span><span class="am-consumers">js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda_book</span><span class="am-desc">OANDA positionBook — retail long/short distribution proxy</span><span class="am-consumers">js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread</span><span class="am-desc">Live bid/ask spread from OANDA pricing, uncached</span><span class="am-consumers">js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/regime-candles</span><span class="am-desc">Historical OANDA M5 candles for a pair/date range</span><span class="am-consumers">none found</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro / rates data proxy</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fred</span><span class="am-desc">KV-read-only VIX/GS10/NFCI/TIPS etc (server.js does the FRED fetch)</span><span class="am-consumers">today.html, js/gold-app.js, js/levels.js, js/main.js, rate-matrix.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fredhistory</span><span class="am-desc">Historical FRED/yield series for spread chart &amp; gold-lab, KV-cached</span><span class="am-consumers">today.html, js/globalLiquidityEngine.js, global-liquidity.html, js/compass.js, js/gold-lab-app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecbsdw</span><span class="am-desc">ECB SDW daily EUR rates (€STR, DE 10Y), KV-cached 12h</span><span class="am-consumers">js/levels.js, js/main.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/events</span><span class="am-desc">Finnhub economic calendar, next 3 days (worker-level variant)</span><span class="am-consumers">today.html, js/events.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/surprise</span><span class="am-desc">Finnhub calendar past 30 days, actual-vs-estimate for Surprise Index</span><span class="am-consumers">js/events.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COT &amp; sentiment</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot/urls</span><span class="am-desc">Stored CFTC report URLs per asset class</span><span class="am-consumers">js/cot.js</span></div>
          <div class="am-row"><span class="am-method am-put">PUT</span><span class="am-path">/api/cot/urls</span><span class="am-desc">Saves CFTC report URLs (validated as cftc.gov links)</span><span class="am-consumers">js/cot.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot</span><span class="am-desc">Fetches + parses CFTC COT reports (TFF/gold disagg) into per-pair data</span><span class="am-consumers">js/gold-app.js, js/cot.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-extremes</span><span class="am-desc">3yr weekly COT history, percentile/z-score extremes across 35+ instruments</span><span class="am-consumers">js/main.js, cot-extremes.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cot-backfill/run</span><span class="am-desc">full CFTC Socrata history (2006→) for the 8 factor-test contracts, OI-normalised + publication-lagged — the frozen input to COT_POSITIONING_FACTOR_TEST.md (NOT the display cache)</span><span class="am-consumers">cot-extremes.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-backfill/status</span><span class="am-desc">backfill heartbeat (phase + last log lines)</span><span class="am-consumers">cot-extremes.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/financing/capture-now</span><span class="am-desc">snapshot today's OANDA long/short financing (swap) rates — the one series that cannot be backfilled; runs daily on its own, this forces it</span><span class="am-consumers">scheduler, manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/financing/history</span><span class="am-desc">captured swap-rate history (summary; ?full=1 for every row) — the input FX carry has been deferred on</span><span class="am-consumers">future carry test</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-backfill/series</span><span class="am-desc">the backfilled per-instrument weekly series (share/z/pct + tradableFrom)</span><span class="am-consumers">cot-extremes.html, factor test</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/sentiment</span><span class="am-desc">Myfxbook community retail long/short outlook, KV-cached 30 min</span><span class="am-consumers">js/main.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Telegram (shared v1 bot)</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/telegram/config</span><span class="am-desc">Whether Telegram bot token/chatId are stored (never the token)</span><span class="am-consumers">js/alerts.js</span></div>
          <div class="am-row"><span class="am-method am-put">PUT</span><span class="am-path">/api/telegram/config</span><span class="am-desc">Saves Telegram bot token + chat ID to KV</span><span class="am-consumers">js/alerts.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/telegram</span><span class="am-desc">Sends a message via the configured Telegram bot</span><span class="am-consumers">js/alerts.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/telegram/test-server</span><span class="am-desc">Sends a test Telegram message from the server</span><span class="am-consumers">js/alerts.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">AI config &amp; spend</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-ab</span><span class="am-desc">Runs an A/B comparison of a task's last prompt against another provider</span><span class="am-consumers">atlas.html, bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-ab/ready</span><span class="am-desc">Per AI task, whether a last call is held and ready for an A/B run</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-config</span><span class="am-desc">Which model runs each AI task, provider settings and token usage; cost only where prices are configured</span><span class="am-consumers">atlas.html, bot-config.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-config</span><span class="am-desc">Changes which model and provider run each AI task; login and same-origin required</span><span class="am-consumers">atlas.html, bot-config.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-jobs</span><span class="am-desc">Lists switchable AI jobs with schedule, pause state and last run time</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-jobs</span><span class="am-desc">Pauses or resumes one AI job by id</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-models</span><span class="am-desc">Lists available models for an AI provider; no key is returned</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-spend</span><span class="am-desc">Per-day model call spend summaries with daily cap, alert settings and list prices; days param</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-spend/alert</span><span class="am-desc">Sets the Telegram spend-alert step in pounds (0 = no alerts)</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ai-spend/anthropic</span><span class="am-desc">Anthropic's own daily cost figures via Admin API key, cached; reports not-configured without a key</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ai-spend/cap</span><span class="am-desc">Sets the daily Anthropic spend cap in USD (0 = off), stored in KV</span><span class="am-consumers">bot-config.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Agents</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/agents</span><span class="am-desc">Agents board: AI task and job status with model configuration for the agents page</span><span class="am-consumers">js/agentRegistry.js, js/agentsApi.js, js/agentsTab.js, js/deskAccess.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/agents/toggle</span><span class="am-desc">Toggles an agent or AI job on or off; login and same-origin required</span><span class="am-consumers">js/agentsTab.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Data archive</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/data-archive/run</span><span class="am-desc">Runs the daily data archive job now; auth required</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/data-archive/status</span><span class="am-desc">Status of the R2 data archive: archived days per source and stored series ids</span><span class="am-consumers">js/dataFeeds.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Data health &amp; catalogue</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/data-catalogue</span><span class="am-desc">Data Map catalogue of every feed, where it is used and how fresh; summary=1 returns only the count.</span><span class="am-consumers">js/commandHub.js, js/dataMap.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/data-health</span><span class="am-desc">Data-feed health report with freshness per feed, cached for five minutes.</span><span class="am-consumers">js/dataFeeds.js, js/dataMap.js, roe/cli.py, roe/inputs.py +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Egress meter &amp; audit</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/egress-audit</span><span class="am-desc">Ranked outbound bytes by destination since boot; limit param</span><span class="am-consumers">js/deskAccess.js, js/egressMeter.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/x/:pair</span><span class="am-desc">Not a real route: comment example of an Express route template used to label outbound-byte metering</span><span class="am-consumers">js/egressMeter.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Execution costs</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-profile</span><span class="am-desc">Spread profile report from the built-in per-instrument spread table.</span><span class="am-consumers">analysis/features/build_features.py, daily-plan.html, js/dataFeeds.js, js/serviceFlags.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Footprint order flow</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/footprint/day</span><span class="am-desc">Returns one symbol's footprint data for a given day (sym, day=YYYY-MM-DD)</span><span class="am-consumers">footprint.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/footprint/days</span><span class="am-desc">Lists available footprint days per symbol from the committed index, R2 and live data</span><span class="am-consumers">footprint.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/footprint/push</span><span class="am-desc">Receives a footprint (order-flow) document pushed from the laptop; requires X-Auth-Token when a secret is set</span><span class="am-consumers">js/footprintCore.js, scripts/footprint/build_footprint.py, scripts/footprint/footprint_capture.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OANDA history fetch</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda-fetch/instruments</span><span class="am-desc">Lists instruments available for OANDA history fetch</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oanda-fetch/run</span><span class="am-desc">Starts an async OANDA history fetch job; one at a time, poll status by jobId</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda-fetch/status/:jobId</span><span class="am-desc">Status and log of an OANDA fetch job</span><span class="am-consumers">bot-config.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OANDA order-book history</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oanda-book/history</span><span class="am-desc">Stored daily OANDA order-book history, optionally for one ?instrument</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js, js/deskAccess.js, js/feedCoverage.js +5 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oanda-book/history/import</span><span class="am-desc">Backfills daily order-book rows for one instrument; requires X-Auth-Token when a write secret is set</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oanda-book/history/record</span><span class="am-desc">Records today's OANDA order-book snapshot into the history store</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">VIX capture</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/vix-capture/run</span><span class="am-desc">Manually triggers a VIX M1 capture tick, storing data to R2</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="desk &amp; terminal">
        <div class="am-cat-hd" style="color:#38bdf8">Desk &amp; Terminal</div>
        <div class="am-feat">
          <div class="am-feat-hd">Analyst scorecard</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/analyst-scorecard</span><span class="am-desc">Running per-analyst scorecard (hit rate, calibration, edge); date returns one day in full</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/analyst-scorecard/backfill</span><span class="am-desc">Background backfill scoring every stored desk day with a closed window; force and refetch options</span><span class="am-consumers">js/dataFeeds.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Chain read</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/chain-live</span><span class="am-desc">Live OANDA-based chain read of the cross-asset chain, anchored to now or the session open</span><span class="am-consumers">js/feedCoverage.js, js/macroChain.js, js/terminal/chainBoard.js, js/terminal/terminalTabs.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/chain-read</span><span class="am-desc">Reads the stored shared chain read for a window without generating</span><span class="am-consumers">atlas.html, js/deskSharedReads.js, js/feedCoverage.js, js/terminal/chainBoard.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/chain-read</span><span class="am-desc">Generates the shared daily chain read per window (1, 5, 20, live); first press of the London day writes it</span><span class="am-consumers">atlas.html, js/deskSharedReads.js, js/feedCoverage.js, js/terminal/chainBoard.js +2 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Correlation terminal</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/corr-terminal</span><span class="am-desc">Correlation terminal panel, or a build-in-progress status if not yet computed</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/corrMath.js, js/terminal/corrView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Daily snapshot</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-snapshot</span><span class="am-desc">Daily snapshot store: last N days of recorded desk state</span><span class="am-consumers">js/dataFeeds.js, js/serviceFlags.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/daily-snapshot/plan</span><span class="am-desc">Stores the page's forward plan for the day in the daily snapshot; first post of the day wins</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/daily-snapshot/tick</span><span class="am-desc">Manually triggers the daily snapshot tick</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Office</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-journal</span><span class="am-desc">Desk Office You-tab journal of recent days, cached 10 minutes; days and refresh params</span><span class="am-consumers">desk-office.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Pack</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-pack</span><span class="am-desc">Latest or dated Desk Pack of analyst evidence feeds; optional skill slice or summary-only</span><span class="am-consumers">desk-run.html, js/serviceFlags.js, roe/cli.py, roe/inputs.py +2 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-pack/build</span><span class="am-desc">Starts an async Desk Pack build (1-3 minutes); poll /api/desk-pack/status</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-pack/feeds</span><span class="am-desc">Desk Pack skills, universe and expanded feed definitions</span><span class="am-consumers">desk-run.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-pack/index</span><span class="am-desc">Index of saved Desk Pack days</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-pack/status</span><span class="am-desc">Desk Pack build job state and latest pack summary</span><span class="am-consumers">js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Run</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-run</span><span class="am-desc">Today's or a saved day's desk run; summary=1 returns headlines and ratings only</span><span class="am-consumers">atlas.html, desk-office.html, desk-run.html, desk-terminal.html +10 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-run</span><span class="am-desc">Starts async desk run of model analysts and debate (quick or full mode); poll /api/desk-run/status</span><span class="am-consumers">atlas.html, desk-office.html, desk-run.html, desk-terminal.html +10 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-run/index</span><span class="am-desc">Index of saved desk run days</span><span class="am-consumers">desk-run.html, js/deskAccess.js, js/deskViewerView.js, js/serviceFlags.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-run/roles</span><span class="am-desc">Desk analyst roles with prompt sizes</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-run/status</span><span class="am-desc">Current desk run job status</span><span class="am-consumers">desk-run.html, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Score</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-memory</span><span class="am-desc">Last five days of desk reflections for the morning evidence clerk</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-score</span><span class="am-desc">A day's scored desk row with every card; defaults to latest scored day</span><span class="am-consumers">atlas.html, desk-office.html, desk-terminal.html, js/deskAccess.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-score/record</span><span class="am-desc">Running interim record over all scored desk days with attribution</span><span class="am-consumers">atlas.html, desk-office.html, desk-terminal.html, js/newsletterDesk.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-score/run</span><span class="am-desc">Scores a desk day in the background once its 21:00 London window has closed</span><span class="am-consumers">atlas.html, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Snapshots</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-snapshots</span><span class="am-desc">Time series of desk snapshot points over a window, selectable fields, step and max points</span><span class="am-consumers">js/dataFeeds.js, js/deskAccess.js, js/deskViewerView.js, js/infoMap.js +8 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-snapshots/capture</span><span class="am-desc">Owner-only: captures a snapshot point now, or the day's full snapshot with full=1</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-snapshots/full</span><span class="am-desc">One London day's full desk snapshot, optionally with named feeds</span><span class="am-consumers">js/dataFeeds.js, js/deskViewerView.js, js/serviceFlags.js, js/terminal/asofClock.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-snapshots/index</span><span class="am-desc">Index of available desk snapshot days</span><span class="am-consumers">js/dataFeeds.js, js/terminal/asofClock.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-snapshots/status</span><span class="am-desc">Desk snapshot capture status</span><span class="am-consumers">js/dataFeeds.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal AI reads</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-ask</span><span class="am-desc">Owner-only: answers a question using only the desk's analyst reports, evening reviews and Evidence Book; capped at 60 a day</span><span class="am-consumers">desk-terminal.html, js/deskSharedReads.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-asset-analyse</span><span class="am-desc">Newest shared single-market analysis for an instrument (today's, else yesterday's) without generating a new one</span><span class="am-consumers">js/deskAccess.js, js/deskSharedReads.js, js/terminal/assetAnalysisView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-asset-analyse</span><span class="am-desc">Runs an on-demand analysis of one market (inst) and stores it as the day's shared read; force and audience optional</span><span class="am-consumers">js/deskAccess.js, js/deskSharedReads.js, js/terminal/assetAnalysisView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-shared-reads</span><span class="am-desc">Lists which shared reads exist, who may generate them and their current status</span><span class="am-consumers">js/deskAccess.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal access</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-access</span><span class="am-desc">Surface ids the current session may see; owners also get saved switches</span><span class="am-consumers">desk-admin.html, js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-access</span><span class="am-desc">Saves Desk Terminal visibility switches per surface; owner only</span><span class="am-consumers">desk-admin.html, js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-session</span><span class="am-desc">Current session role (owner, viewer or none) and whether desk login and auth are enabled</span><span class="am-consumers">desk-admin.html, js/deskAccess.js, js/terminal/access.js, js/terminal/asofBoot.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal alert rules</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-alert-rules</span><span class="am-desc">Reads Desk Terminal alert rules and how many were sent today</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-alert-rules</span><span class="am-desc">Adds, deletes, mutes, unmutes or renames a Desk Terminal alert rule</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +2 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal data</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-bars</span><span class="am-desc">OHLC bars for a desk instrument by timeframe and day span, cached</span><span class="am-consumers">desk-terminal.html, js/asofCore.js, js/deskAccess.js, js/newsletterTermV2.js +6 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/terminal/stress-snap</span><span class="am-desc">Records and returns the world-stress snapshot against the previous one for the terminal's what-changed view</span><span class="am-consumers">js/terminal/terminalTabs.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal history</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-history</span><span class="am-desc">One compact row per desk day (currency ranking, biases, tone, score) for the Desk Terminal analytics; days param</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js, js/deskViewerView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal layouts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-layouts</span><span class="am-desc">Shared Desk Terminal panel layouts per tab, readable by desk login.</span><span class="am-consumers">js/terminal/layoutView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-layouts</span><span class="am-desc">Owner-only: saves a validated shared Desk Terminal panel layout for a tab.</span><span class="am-consumers">js/terminal/layoutView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal monitors</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-monitors</span><span class="am-desc">Reads the Desk Terminal monitor watch-lists</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/monitorState.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-monitors</span><span class="am-desc">Saves or deletes a monitor watch-list; owner only</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/monitorState.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal news searches</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-news-searches</span><span class="am-desc">Reads saved Desk Terminal news searches</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/newsSearchView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-news-searches</span><span class="am-desc">Saves or deletes a saved news search; owner only</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/newsSearchView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal quality</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-quality</span><span class="am-desc">Data quality officer's read of the day's desk data pack, plus post-run results</span><span class="am-consumers">desk-office.html, desk-terminal.html, js/deskAccess.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk Terminal workspaces</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-workspaces</span><span class="am-desc">Reads the Desk Terminal saved workspaces</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/workspaceState.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-workspaces</span><span class="am-desc">Saves or deletes Desk Terminal workspaces</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/workspaceState.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk alerts</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-alerts</span><span class="am-desc">Desk alert log (sent and held), watched states and last check; n limits rows</span><span class="am-consumers">js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-alerts/run</span><span class="am-desc">Manually runs the desk-alerts check now; owner only</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk bias process</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/bias-engine</span><span class="am-desc">Bias-engine record for a date, or the index of stored days.</span><span class="am-consumers">desk-terminal.html, js/deskSnapshot.js, js/deskViewerView.js, js/serviceFlags.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-bias-process</span><span class="am-desc">Desk bias process records for a date, or the index of stored days (dump=1 for all).</span><span class="am-consumers">js/deskAccess.js, js/deskSnapshot.js, js/deskViewerView.js, js/serviceFlags.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-bias-process/h2h</span><span class="am-desc">Head-to-head comparison of desk bias process records, cached 30 minutes.</span><span class="am-consumers">js/deskAccess.js, js/serviceFlags.js, js/terminal/deskBiasProcessView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/direction-ledger</span><span class="am-desc">Direction-ledger issues archive from R2; sameday=1 returns the same-day bias score route.</span><span class="am-consumers">atlas.html, js/deskEvidence.js, js/feedCoverage.js, js/serviceFlags.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fundabias-log</span><span class="am-desc">Fundamental-bias log rows for a date, today plus the index, or all days with all=1.</span><span class="am-consumers">js/biasForecasters.js, js/deskSnapshot.js, js/storeRegistry.js, js/terminal/deskBiasProcessView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fundabias-log</span><span class="am-desc">Owner-only: logs today's fundamental bias call for a market.</span><span class="am-consumers">js/biasForecasters.js, js/deskSnapshot.js, js/storeRegistry.js, js/terminal/deskBiasProcessView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk daily editions</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-claims</span><span class="am-desc">The claims check of the desk edition for a date</span><span class="am-consumers">atlas.html, desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-claims/run</span><span class="am-desc">Starts the claims check of the day's desk edition (async, 202)</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-cos/send</span><span class="am-desc">Sends the morning or evening desk note now and returns its text</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-dayfc</span><span class="am-desc">The day's desk forecast and, once scored, how it did, with the running record</span><span class="am-consumers">desk-office.html, desk-terminal.html, js/deskAccess.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-dayfc/run</span><span class="am-desc">Runs the desk day forecast for today (London date) now</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-season</span><span class="am-desc">Seasonality stats for a desk instrument (inst)</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js, js/terminal/terminalTabs.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-volcheck</span><span class="am-desc">Vol check of a desk instrument against its realised ranges (inst)</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-weekly</span><span class="am-desc">Latest weekly view from the desk strategist (also the Desk Pack feed)</span><span class="am-consumers">atlas.html, desk-terminal.html, js/deskAccess.js, js/deskViewerView.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-weekly/run</span><span class="am-desc">Starts the desk strategist writing the weekly view (async, 202)</span><span class="am-consumers">atlas.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pair-select</span><span class="am-desc">How the morning's currency view is best expressed as a pair, for a date</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-watch</span><span class="am-desc">Today's trade-watch plan, each card's status and the events so far</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk news &amp; channel</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-news</span><span class="am-desc">The desk news wire, filtered by hours, tier and currency; pack=1 gives the Desk Pack feed</span><span class="am-consumers">atlas.html, desk-terminal.html, js/dataFeeds.js, js/deskAccess.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-news/record</span><span class="am-desc">Track record of tier-1/2 headlines followed by the move the read implied</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-news/run</span><span class="am-desc">Runs one desk-news ingest and read cycle now</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-delete">DELETE</span><span class="am-path">/api/news-channel</span><span class="am-desc">Disconnects and removes the news-channel configuration</span><span class="am-consumers">js/terminal/newsChannelView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/news-channel</span><span class="am-desc">Returns the news-channel (Telegram) configuration, last send time, last error and master switch</span><span class="am-consumers">js/terminal/newsChannelView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/news-channel</span><span class="am-desc">Validates and saves the news-channel configuration, read back from the store</span><span class="am-consumers">js/terminal/newsChannelView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/news-channel/preview</span><span class="am-desc">Preview of the HTML message members would receive for a headline</span><span class="am-consumers">js/terminal/newsChannelView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/news-channel/test</span><span class="am-desc">Sends a real note marked TEST to the news channel from the latest headline or a sample</span><span class="am-consumers">js/terminal/newsChannelView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk paper trades</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-paper</span><span class="am-desc">A day's desk paper trades, stored after the day or live and cached before</span><span class="am-consumers">desk-run.html, js/deskAccess.js, js/terminal/terminalTabs.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-paper/backfill</span><span class="am-desc">Background backfill of paper trades for past days with a book; force or date options</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-paper/history</span><span class="am-desc">Per-day paper-trade summaries and running total</span><span class="am-consumers">desk-run.html, js/terminal/terminalTabs.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk risk</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/book-risk</span><span class="am-desc">Book factor exposure, VaR/ES, concentration, top contributors and standard-scenario P&amp;L; betas=1 adds betas</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-risk</span><span class="am-desc">Risk readings for the day's desk book from OANDA daily bars, cached per book</span><span class="am-consumers">desk-office.html, desk-terminal.html, js/deskAccess.js, js/deskViewerView.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/scenario</span><span class="am-desc">Runs one custom shock scenario on the day's book or supplied cards</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/scenarios</span><span class="am-desc">Standard and historical-replay scenarios applied to the day's book in full</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js, js/terminal/bookIntel.js, js/terminal/bookPanels.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk session updates</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-update</span><span class="am-desc">The day's session updates (London, NY) and the live view of the book with updates applied</span><span class="am-consumers">desk-office.html, desk-terminal.html, js/deskAccess.js, js/deskViewerView.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-update/run</span><span class="am-desc">Starts a London or NY session update now (slot param) once its slot has opened; returns 202 job</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Desk watch</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/claim-watch</span><span class="am-desc">Setup Watch readings and forward record for the Crown claim register, cut from the desk watch store</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-watch</span><span class="am-desc">Desk early-warning states, gauges and recent log from the desk watch store</span><span class="am-consumers">atlas.html, evidence.html, js/atlasPosition.js, js/deskAccess.js +6 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-watch/tick</span><span class="am-desc">Manually runs the desk watch tick; silent=1 suppresses alerts</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">EOD review</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/eod-review</span><span class="am-desc">Last stored end-of-day review regardless of age, with staleness flag and earlier hooks</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/eod-review</span><span class="am-desc">Generates and stores an AI end-of-day review from a posted market snapshot</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Global read</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/global-read</span><span class="am-desc">Latest global market read, built if absent; refresh=1 forces a rebuild</span><span class="am-consumers">atlas.html, js/atlasPosition.js, js/directionRead.js, js/feedCoverage.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/global-read/record</span><span class="am-desc">Scored record of past global reads with summary; days param</span><span class="am-consumers">js/serviceFlags.js, js/terminal/terminalTabs.js, scripts/macro-h4-blend/blend.py, today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Morning brief</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/morning-brief/status</span><span class="am-desc">Status of the async morning-brief job, including the finished brief payload</span><span class="am-consumers">atlas.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Release calls</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/release-call</span><span class="am-desc">Records a higher/lower-than-consensus call before a release print; changeable until release time</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-calls</span><span class="am-desc">Release calls and their scored results over the last N days with scorecard</span><span class="am-consumers">event-response.html, fiscal-events.html, js/infoMap.js, js/infoMapDerived.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/release-scorecard/tick</span><span class="am-desc">Manually runs the release scorecard tick to score calls</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Thesis vs reality</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/thesis-reality</span><span class="am-desc">A day's morning thesis against its evening outcome, with the running tally</span><span class="am-consumers">js/dataFeeds.js, js/deskAccess.js, js/terminal/bookPanels.js, js/terminal/rankReality.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/thesis-reality/backfill</span><span class="am-desc">Background backfill building thesis-vs-reality for every day with an evening score</span><span class="am-consumers">js/dataFeeds.js</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="macro &amp; central banks">
        <div class="am-cat-hd" style="color:#f59e0b">Macro &amp; Central Banks</div>
        <div class="am-feat">
          <div class="am-feat-hd">Bank credit &amp; funding</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/bank-credit/tick</span><span class="am-desc">Runs the bank-credit data refresh tick now; silent=1 suppresses alerts</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/funding-read/tick</span><span class="am-desc">Runs the funding-read refresh tick now and returns its flags</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Beige Book engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/calendar</span><span class="am-desc">Beige Book release calendar plus releases currently pending analysis</span><span class="am-consumers">beige-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/clear-stale</span><span class="am-desc">Clears a stale Beige Book KV entry (idempotent, narrowly scoped); GET twin of the POST route</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/beigebook/clear-stale</span><span class="am-desc">Clears a stale Beige Book KV entry (idempotent, narrowly scoped)</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/debug-fetch</span><span class="am-desc">Read-only diagnostic: fetches the Beige Book for ?date= (release date) and reports what came back</span><span class="am-consumers">js/beigeBookFetch.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/beigebook/fetch-now</span><span class="am-desc">Triggers a manual Beige Book check and analysis; reports started or already running</span><span class="am-consumers">beige-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/fetch-status</span><span class="am-desc">Whether a Beige Book check is running, plus the last fetch log</span><span class="am-consumers">beige-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/history</span><span class="am-desc">Recent Beige Book headline, hawkish score and regime per release; ?n sets count (1-24)</span><span class="am-consumers">beige-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/latest</span><span class="am-desc">Latest Beige Book sentiment analysis from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/policyWeek.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/beigebook/release/:date</span><span class="am-desc">Stored Beige Book analysis for one release date</span><span class="am-consumers">beige-book.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Business activity engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ism</span><span class="am-desc">Latest business-activity (PMI/ISM) scores by currency from KV</span><span class="am-consumers">ism.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ism/refresh</span><span class="am-desc">Starts an async rebuild of the business-activity (PMI/ISM) scores by currency; poll refresh-status</span><span class="am-consumers">ism.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ism/refresh-status</span><span class="am-desc">Status of the in-progress or last business-activity (PMI/ISM) scores by currency refresh</span><span class="am-consumers">ism.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COT freshness</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-source</span><span class="am-desc">Compares the CFTC's newest published COT report to the expected and served one, to tell whether staleness is ours</span><span class="am-consumers">atlas.html, js/cotSource.js, js/dataFeeds.js, js/dataFreshness.js +3 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">CPI engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cpi</span><span class="am-desc">Latest CPI inflation scores by currency from KV</span><span class="am-consumers">atlas.html, cpi.html, js/dataFeeds.js, js/feedCoverage.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cpi/refresh</span><span class="am-desc">Starts an async rebuild of the CPI inflation scores by currency; poll refresh-status</span><span class="am-consumers">cpi.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cpi/refresh-status</span><span class="am-desc">Status of the in-progress or last CPI inflation scores by currency refresh</span><span class="am-consumers">cpi.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Central-bank board</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cb-board</span><span class="am-desc">Central-bank board: per-bank meetings, latest reads, rates and status, cached briefly</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/cbBoardCore.js, js/terminal/cbBoardView.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Central-bank rate paths</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cb-path/boe</span><span class="am-desc">Bank of England market-implied policy path and history from KV, cached, fetched on first demand.</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fed-path</span><span class="am-desc">Market-implied fed funds path odds from the stored Atlanta Fed Market Probability Tracker capture.</span><span class="am-consumers">atlas.html, fed-path.html, js/atlasPosition.js, js/deskAlertRules.js +12 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Central-bank sentiment engines</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/calendar</span><span class="am-desc">BoC meeting calendar with pending meetings</span><span class="am-consumers">boc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/debug-fetch</span><span class="am-desc">Read-only diagnostic: runs each BoC fetcher for ?date= and reports status, errors and text snippets; no KV writes</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/boc/fetch-now</span><span class="am-desc">undefined</span><span class="am-consumers">boc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/fetch-status</span><span class="am-desc">Whether the BoC document check is running, plus the last fetch log from KV</span><span class="am-consumers">boc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/history</span><span class="am-desc">Recent BoC meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, boc-sentiment.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/latest</span><span class="am-desc">Latest BoC policy analysis from KV</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boc/meeting/:date</span><span class="am-desc">BoC analyses for the meeting on the given date</span><span class="am-consumers">boc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boe/calendar</span><span class="am-desc">BoE meeting calendar with pending meetings</span><span class="am-consumers">boe-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/boe/fetch-now</span><span class="am-desc">Starts a background check for new BoE releases; returns whether it started</span><span class="am-consumers">boe-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boe/fetch-status</span><span class="am-desc">Whether a BoE fetch is running and the last fetch log</span><span class="am-consumers">boe-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boe/history</span><span class="am-desc">Recent BoE meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, boe-sentiment.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boe/latest</span><span class="am-desc">Latest BoE analysis from KV</span><span class="am-consumers">atlas.html, js/cbLatestMeeting.js, js/dataFeeds.js, js/feedCoverage.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boe/meeting/:date</span><span class="am-desc">BoE analyses for the meeting on the given date</span><span class="am-consumers">boe-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/calendar</span><span class="am-desc">BoJ meeting calendar with pending meetings</span><span class="am-consumers">boj-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/debug-fetch</span><span class="am-desc">Diagnostic: tries direct BoJ statement, outlook and opinions URLs for a date and reports what came back</span><span class="am-consumers">js/bojFetch.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/boj/fetch-now</span><span class="am-desc">Starts a background check for new BoJ releases; returns whether it started</span><span class="am-consumers">boj-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/fetch-status</span><span class="am-desc">Whether a BoJ fetch is running and the last fetch log</span><span class="am-consumers">boj-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/history</span><span class="am-desc">Recent BoJ meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, boj-sentiment.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/latest</span><span class="am-desc">Latest BoJ analysis from KV</span><span class="am-consumers">atlas.html, js/cbLatestMeeting.js, js/dataFeeds.js, js/feedCoverage.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/boj/meeting/:date</span><span class="am-desc">BoJ analyses for the meeting on the given date</span><span class="am-consumers">boj-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/calendar</span><span class="am-desc">ECB meeting calendar with pending meetings</span><span class="am-consumers">ecb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/debug-index</span><span class="am-desc">Diagnostic: shows how the ECB website index is parsed, kept from the scraping debug pass</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ecb/fetch-now</span><span class="am-desc">Starts a background check for new ECB releases; returns whether it started</span><span class="am-consumers">ecb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/fetch-status</span><span class="am-desc">Whether an ECB fetch is running and the last fetch log</span><span class="am-consumers">ecb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/history</span><span class="am-desc">Recent ECB meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, ecb-sentiment.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/latest</span><span class="am-desc">Latest ECB analysis from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ecb/meeting/:date</span><span class="am-desc">ECB analyses for the meeting on the given date</span><span class="am-consumers">ecb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc/calendar</span><span class="am-desc">FOMC meeting calendar with pending meetings</span><span class="am-consumers">atlas.html, fomc-sentiment.html, js/feedCoverage.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fomc/fetch-now</span><span class="am-desc">Starts a background check for new FOMC releases; returns whether it started</span><span class="am-consumers">fomc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc/fetch-status</span><span class="am-desc">Whether an FOMC fetch is running and the last fetch log</span><span class="am-consumers">fomc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc/history</span><span class="am-desc">Last N FOMC meetings' statement scores for the timeline strip</span><span class="am-consumers">atlas.html, fomc-sentiment.html, js/dataFeeds.js, js/feedCoverage.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc/latest</span><span class="am-desc">Latest FOMC statement analysis (hawkish/dovish scoring) from KV</span><span class="am-consumers">atlas.html, js/cbLatestMeeting.js, js/dataFeeds.js, js/feedCoverage.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc/meeting/:date</span><span class="am-desc">FOMC analyses for the meeting on the given date</span><span class="am-consumers">fomc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/calendar</span><span class="am-desc">RBA meeting calendar with pending meetings</span><span class="am-consumers">rba-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/debug-fetch</span><span class="am-desc">Read-only diagnostic: runs each RBA fetcher for ?date= and reports status, errors and text snippets; no KV writes</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rba/fetch-now</span><span class="am-desc">undefined</span><span class="am-consumers">rba-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/fetch-status</span><span class="am-desc">Whether the RBA document check is running, plus the last fetch log from KV</span><span class="am-consumers">rba-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/history</span><span class="am-desc">Recent RBA meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, js/feedCoverage.js, rba-sentiment.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/latest</span><span class="am-desc">Latest RBA policy analysis from KV</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rba/meeting/:date</span><span class="am-desc">RBA analyses for the meeting on the given date</span><span class="am-consumers">rba-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/calendar</span><span class="am-desc">RBNZ meeting calendar with pending meetings</span><span class="am-consumers">rbnz-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/debug-fetch</span><span class="am-desc">Read-only diagnostic: runs each RBNZ fetcher for ?date= and reports status, errors and text snippets; no KV writes</span><span class="am-consumers">js/rbnzFetch.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/decisions</span><span class="am-desc">RBNZ OCR decisions (level, direction, size) parsed from RSS headlines, cached 6 hours; ?refresh=1 forces reload</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, rbnz-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rbnz/fetch-now</span><span class="am-desc">undefined</span><span class="am-consumers">rbnz-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/fetch-status</span><span class="am-desc">Whether the RBNZ document check is running, plus the last fetch log from KV</span><span class="am-consumers">js/rbnzFetch.js, rbnz-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/history</span><span class="am-desc">Recent RBNZ meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, js/feedCoverage.js, rbnz-sentiment.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/latest</span><span class="am-desc">Latest RBNZ policy analysis from KV</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rbnz/meeting/:date</span><span class="am-desc">RBNZ analyses for the meeting on the given date</span><span class="am-consumers">rbnz-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/calendar</span><span class="am-desc">SNB meeting calendar with pending meetings</span><span class="am-consumers">snb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/debug-fetch</span><span class="am-desc">Read-only diagnostic: runs each SNB fetcher for ?date= and reports status, errors and text snippets; no KV writes</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/snb/fetch-now</span><span class="am-desc">Triggers a manual check for new SNB policy documents and sentiment analysis; reports whether it started or is already running</span><span class="am-consumers">snb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/fetch-status</span><span class="am-desc">Whether the SNB document check is running, plus the last fetch log from KV</span><span class="am-consumers">snb-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/history</span><span class="am-desc">Recent SNB meetings' scores and headlines for the history strip</span><span class="am-consumers">atlas.html, js/feedCoverage.js, snb-sentiment.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/latest</span><span class="am-desc">Latest SNB policy analysis from KV</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/snb/meeting/:date</span><span class="am-desc">SNB analyses for the meeting on the given date</span><span class="am-consumers">snb-sentiment.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Central-bank speech reader</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cb-speeches</span><span class="am-desc">Central-bank speech log (scored, skipped, failed), newest first; bank and n filters</span><span class="am-consumers">js/dataFeeds.js, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cb-speeches/run</span><span class="am-desc">Manually triggers a central-bank speech reader run</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/speech-drift</span><span class="am-desc">Per bank, how its speakers sound against its last statement, plus scored speeches of the last 14 days</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Consumer confidence engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/consumer-confidence</span><span class="am-desc">Latest consumer-confidence scores by currency from KV</span><span class="am-consumers">atlas.html, consumer-confidence.html, js/dataFeeds.js, js/feedCoverage.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/consumer-confidence/refresh</span><span class="am-desc">Starts an async rebuild of the consumer-confidence scores by currency; poll refresh-status</span><span class="am-consumers">consumer-confidence.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/consumer-confidence/refresh-status</span><span class="am-desc">Status of the in-progress or last consumer-confidence scores by currency refresh</span><span class="am-consumers">consumer-confidence.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Credit quality engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/credit-quality</span><span class="am-desc">Latest Baa-Aaa credit quality spread z-score from FRED from KV</span><span class="am-consumers">js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/credit-quality/refresh</span><span class="am-desc">Starts an async rebuild of the Baa-Aaa credit quality spread z-score from FRED; poll refresh-status</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/credit-quality/refresh-status</span><span class="am-desc">Status of the in-progress or last Baa-Aaa credit quality spread z-score from FRED refresh</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Economic calendars</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/calendar-ahead</span><span class="am-desc">Upcoming economic calendar rows for the next nine days, cached six hours</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/calendar-feed</span><span class="am-desc">Cached economic calendar feed, refreshed every 30 minutes</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +5 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Economic surprise store</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/econ-surprise/backfill</span><span class="am-desc">Merges the bundled economic-surprise backfill file into the store; force re-merges.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/econ-surprise/backfill-nasdaq</span><span class="am-desc">Status of the Nasdaq economic-surprise backfill job.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/econ-surprise/backfill-nasdaq</span><span class="am-desc">Starts a Nasdaq economic-surprise backfill job over the last N days.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-history</span><span class="am-desc">Past releases of one economic event for a country (country and event required), with surprise history.</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/releaseHistory.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">FOMC lexicon backfill</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fomc-backfill/run</span><span class="am-desc">Starts the FOMC historical lexicon-score backfill job; llm=1 adds model analysis</span><span class="am-consumers">fomc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc-backfill/scores</span><span class="am-desc">Stored FOMC lexicon scores from the backfill, per meeting</span><span class="am-consumers">fomc-sentiment.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fomc-backfill/status</span><span class="am-desc">Running state and last log of the FOMC backfill job</span><span class="am-consumers">fomc-sentiment.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Fiscal events tracker</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fiscal/events</span><span class="am-desc">Fiscal events (budgets, statements) with fetch status, parsed rows and AI analysis</span><span class="am-consumers">atlas.html, fiscal-events.html, js/dataFeeds.js, js/feedCoverage.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/fiscal/fetch-now</span><span class="am-desc">Runs the fiscal-event document check now (optionally one ?id) and returns the result</span><span class="am-consumers">fiscal-events.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">GDP engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gdp</span><span class="am-desc">Latest GDP growth scores by currency from KV</span><span class="am-consumers">atlas.html, gdp.html, js/dataFeeds.js, js/feedCoverage.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/gdp/refresh</span><span class="am-desc">Starts an async rebuild of the GDP growth scores by currency; poll refresh-status</span><span class="am-consumers">gdp.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gdp/refresh-status</span><span class="am-desc">Status of the in-progress or last GDP growth scores by currency refresh</span><span class="am-consumers">gdp.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Geopolitical risk engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gpr</span><span class="am-desc">Latest geopolitical-risk index score from KV</span><span class="am-consumers">desk-terminal.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/gpr/refresh</span><span class="am-desc">Starts an async rebuild of the geopolitical-risk index score; poll refresh-status</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gpr/refresh-status</span><span class="am-desc">Status of the in-progress or last geopolitical-risk index score refresh</span><span class="am-consumers">today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Gold ETF flow</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/gold-etf-flow</span><span class="am-desc">Combined GLD and IAU gold ETF AUM flow series.</span><span class="am-consumers">js/dataFeeds.js, js/feedCoverage.js, js/goldEtfFlowCore.js, js/goldEtfSources.js +6 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">HMM hourly regimes</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hmm-hourly</span><span class="am-desc">Hourly HMM regime windows per pair over the last N days (default 2)</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/serviceFlags.js +2 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Labor market engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/labor-market</span><span class="am-desc">Latest labor market strength composite (payrolls, wages, unemployment, participation) from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/labor-market/refresh</span><span class="am-desc">Starts an async rebuild of the labor market strength composite (payrolls, wages, unemployment, participation); poll refresh-status</span><span class="am-consumers">labor-market.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/labor-market/refresh-status</span><span class="am-desc">Status of the in-progress or last labor market strength composite (payrolls, wages, unemployment, participation) refresh</span><span class="am-consumers">labor-market.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro chain</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/chain-extra</span><span class="am-desc">Extra chain-link series (SMH, XLE, XLRE, MOVE, CCC) from the drill bundle, cached six hours</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +6 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/chain-stats</span><span class="am-desc">Chain transmission statistics per link (correlation, lead/lag, divergence, trend); link= selects one</span><span class="am-consumers">js/dataFeeds.js, js/deskAlerts.js, js/serviceFlags.js, js/terminal/chainStatsView.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/chain-stats/run</span><span class="am-desc">Forces a rebuild of the chain transmission statistics</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro changes</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-changes</span><span class="am-desc">Macro series change table: latest rows and change windows</span><span class="am-consumers">atlas.html, js/atlasPosition.js, js/dataFeeds.js, js/feedCoverage.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro engines board</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-engines-board</span><span class="am-desc">Currency-by-indicator board: latest release vs consensus from the surprise store beside engine readings; cached 10 minutes</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/ccyMacroStrip.js, js/terminal/macroEngines.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro market boards</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cb-expectations</span><span class="am-desc">What short-rate futures price for each central bank versus its policy rate</span><span class="am-consumers">desk-terminal.html, js/biasEngine.js, js/cbMeetingPath.js, js/dataFeeds.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-cot-history</span><span class="am-desc">Speculators' net share of open interest by week per market from COT history (weeks param)</span><span class="am-consumers">desk-terminal.html, js/deskAccess.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/em-gauges</span><span class="am-desc">Emerging-market gauges board, cached 2 hours</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/liveLayerCore.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fx-fair-value/log</span><span class="am-desc">Log of the daily FX fair-value readings stored in KV</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/options-skew</span><span class="am-desc">Risk reversals, butterflies and ATM vol from the laptop's IBKR options pull</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/terminalTabs.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/policy-rates</span><span class="am-desc">Current central-bank policy rates</span><span class="am-consumers">atlas.html, desk-terminal.html, js/dataFeeds.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/world-rates</span><span class="am-desc">World policy and short-rate board built from FRED, cached 12 hours</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/mapLayers.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/world-stress</span><span class="am-desc">One-line world-stress reading across all the macro boards</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/xccy-basis</span><span class="am-desc">Cross-currency basis from the laptop's futures pull in KV</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, scripts/rates_line/refresh_xccy_basis.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro regime &amp; rates</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/flow-chain</span><span class="am-desc">Cached flow-chain dataset linking macro flows across assets.</span><span class="am-consumers">flow-chain.html, js/infoMap.js, js/infoMapDerived.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nowcast</span><span class="am-desc">Macro nowcast series with its test notes, refreshed daily.</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rates</span><span class="am-desc">Latest rates series with levels and changes over several horizons, refreshed every six hours.</span><span class="am-consumers">desk-terminal.html, js/dataCatalogueCore.js, js/dataFeeds.js, js/infoMap.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rates-board</span><span class="am-desc">Rates board payload built from the cached rates series.</span><span class="am-consumers">js/dataFeeds.js, js/fedPathYieldsCore.js, js/infoMap.js, js/infoMapDerived.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/regime</span><span class="am-desc">Macro regime history, regime shares and per-pair regime differential (aligned or diverging).</span><span class="am-consumers">atlas.html, desk-terminal.html, js/atlasPosition.js, js/dataFeeds.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/weekmap</span><span class="am-desc">Weekly week-map dataset, refreshed daily.</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, today.html +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield2y</span><span class="am-desc">Stored 2-year yield series per currency with source status; refresh=1 refetches.</span><span class="am-consumers">js/serviceFlags.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Macro scorecard</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-scorecard</span><span class="am-desc">Current composite macro scorecard built from the macro engines, rebuilt per request</span><span class="am-consumers">atlas.html, desk-terminal.html, indexv2.html, js/biasEngine.js +10 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macro-scorecard/history</span><span class="am-desc">Daily macro scorecard history; with ?ccy and ?field returns that currency's series</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macro-scorecard/history/record</span><span class="am-desc">Records the end-of-day macro scorecard state (idempotent per UTC day)</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Market calendars</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/earnings-ahead</span><span class="am-desc">Upcoming earnings releases over the next nine days</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/earningsReported.js, js/feedCoverage.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/earnings-reported</span><span class="am-desc">Reported EPS and revenue against consensus for mega-caps and key Nasdaq names</span><span class="am-consumers">js/dataFeeds.js, js/earningsReported.js, js/feedCoverage.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fed-speakers</span><span class="am-desc">Upcoming Fed speakers and events from the Federal Reserve calendar</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/treasury-auctions</span><span class="am-desc">Upcoming US Treasury auctions from TreasuryDirect</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Nasdaq macro lead</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/nasdaq-macro-lead/refresh</span><span class="am-desc">Manually runs the Nasdaq macro-lead refresh now instead of waiting for the 4-hour tick; synchronous</span><span class="am-consumers">nasdaq-macro-lead.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">PPI engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ppi</span><span class="am-desc">Latest PPI producer-price scores by currency from KV</span><span class="am-consumers">js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/ppi/refresh</span><span class="am-desc">Starts an async rebuild of the PPI producer-price scores by currency; poll refresh-status</span><span class="am-consumers">ppi.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ppi/refresh-status</span><span class="am-desc">Status of the in-progress or last PPI producer-price scores by currency refresh</span><span class="am-consumers">ppi.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Rate differential engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rate-diff</span><span class="am-desc">Latest interest-rate differential data from KV</span><span class="am-consumers">desk-terminal.html, js/biasEngine.js, js/dataFeeds.js, js/feedCoverage.js +5 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rate-diff/refresh</span><span class="am-desc">Starts an async rebuild of the interest-rate differential data; poll refresh-status</span><span class="am-consumers">volatility-intelligence.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rate-diff/refresh-status</span><span class="am-desc">Status of the in-progress or last interest-rate differential data refresh</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Rates regime</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rates-regime</span><span class="am-desc">Latest rates-regime state and read, from durable storage</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js, rates.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/rates-regime/tick</span><span class="am-desc">Runs the rates-regime refresh tick now; silent=1 suppresses alerts</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Real yield engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/real-yield</span><span class="am-desc">Latest real-yield scores by currency from KV</span><span class="am-consumers">atlas.html, desk-terminal.html, js/biasEngine.js, js/dataFeeds.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/real-yield/refresh</span><span class="am-desc">Starts an async rebuild of the real-yield scores by currency; poll refresh-status</span><span class="am-consumers">real-yield.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/real-yield/refresh-status</span><span class="am-desc">Status of the in-progress or last real-yield scores by currency refresh</span><span class="am-consumers">real-yield.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Release surprises &amp; reactions</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-reactions</span><span class="am-desc">Live post-release moves, study backfill and summary by release family; n and pack options</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/newsletterTermV2.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/release-reactions/run</span><span class="am-desc">Manually runs the release-reaction measurement tick</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-surprises</span><span class="am-desc">Last high-impact releases read live with surprise versus consensus and z-score; n limits rows</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +2 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Replay</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/curve</span><span class="am-desc">Treasury yield-curve replay: one curve frame per day from the in-memory rates series; days param</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/newsletterTermV2.js, js/replayVizCore.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Retail sales engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/retail-sales</span><span class="am-desc">Latest retail sales scores by currency from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/retail-sales/refresh</span><span class="am-desc">Starts an async rebuild of the retail sales scores by currency; poll refresh-status</span><span class="am-consumers">retail-sales.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/retail-sales/refresh-status</span><span class="am-desc">Status of the in-progress or last retail sales scores by currency refresh</span><span class="am-consumers">retail-sales.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Trade balance engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-balance</span><span class="am-desc">Latest trade balance scores by currency from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-balance/refresh</span><span class="am-desc">Starts an async rebuild of the trade balance scores by currency; poll refresh-status</span><span class="am-consumers">trade-balance.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-balance/refresh-status</span><span class="am-desc">Status of the in-progress or last trade balance scores by currency refresh</span><span class="am-consumers">trade-balance.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Yield curve engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-curve</span><span class="am-desc">Latest yield-curve shape scores by currency from KV</span><span class="am-consumers">atlas.html, js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/yield-curve/refresh</span><span class="am-desc">Starts an async rebuild of the yield-curve shape scores by currency; poll refresh-status</span><span class="am-consumers">yield-curve.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-curve/refresh-status</span><span class="am-desc">Status of the in-progress or last yield-curve shape scores by currency refresh</span><span class="am-consumers">yield-curve.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Yield-shape regime</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-shape-regime</span><span class="am-desc">Yield-curve shape regime signals store with hit-rate stats per instrument and last tick</span><span class="am-consumers">js/dataFeeds.js, js/serviceFlags.js, yield-shape-regime.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/yield-shape-regime/tick</span><span class="am-desc">Manually triggers a yield-shape regime tick</span><span class="am-consumers">yield-shape-regime.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="options, oi &amp; vol surface">
        <div class="am-cat-hd" style="color:#a78bfa">Options, OI &amp; Vol Surface</div>
        <div class="am-feat">
          <div class="am-feat-hd">Cboe options data</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cboe-chain</span><span class="am-desc">Cboe options chain-derived data for an FX pair's mapped index (pair required).</span><span class="am-consumers">js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cboe-intraday</span><span class="am-desc">Cboe intraday snapshots: index of stored days, or snapshots for a sym and date.</span><span class="am-consumers">js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cboe-intraday/capture</span><span class="am-desc">Forces an immediate Cboe intraday snapshot capture.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cboe-raw</span><span class="am-desc">Archived raw Cboe chains: index of days, or one symbol's chain for a date.</span><span class="am-consumers">js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cboe-raw/capture</span><span class="am-desc">Forces an immediate raw Cboe chain archive capture.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cboe-snapshots</span><span class="am-desc">Stored Cboe snapshots book, optionally for one pair.</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js, oi-dashboard-v2.html +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Dealer hedging</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cboe-contracts</span><span class="am-desc">Per-contract Cboe option book for the dealer-hedging map (pair, window, maxDte).</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/smileChart.js, js/terminal/terrainPanel.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-forward</span><span class="am-desc">Hedging forward-test records from R2: counts per day, or one date's record.</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-plan</span><span class="am-desc">Today's dealer-hedging trade plan payload; fresh=1 rebuilds.</span><span class="am-consumers">js/hedgingPlanExport.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-plan-oi</span><span class="am-desc">Today's OI-based dealer-hedging plan payload; fresh=1 rebuilds.</span><span class="am-consumers">js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-plan-oi/export</span><span class="am-desc">OI-based hedging plan as a text block for the OI Bot Trades Pine script, with live order states.</span><span class="am-consumers">js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-plan-oi/record</span><span class="am-desc">Counts and descriptive R of the OI and old hedging plans per asset class and regime.</span><span class="am-consumers">js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-plan/export</span><span class="am-desc">Today's hedging plan as a text block for the Pine script, with live order states.</span><span class="am-consumers">oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hedging-summary</span><span class="am-desc">Dealer-hedging summary across markets, cached 20 minutes; fresh=1 rebuilds.</span><span class="am-consumers">js/hedgingBooks.js, js/serviceFlags.js, js/terminal/optionsView.js, js/terminal/terminalTabs.js +1 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Expiry tracking</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/expiry-track</span><span class="am-desc">Expiry-tracking series of option OI per pair and expiry; needs R2</span><span class="am-consumers">swing-map.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/expiry-track/run</span><span class="am-desc">Runs the expiry-track fold, optionally rebuilding from scratch; auth required</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OI history &amp; store</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-history-raw</span><span class="am-desc">Raw per-strike OI ladder archive: index without pair, a pair's day-by-day ladders with pair.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-history/backfill</span><span class="am-desc">Rebuilds oi_history from the per-day raw archives; dry run unless commit=1.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-store</span><span class="am-desc">The stored OI data with each instrument's gamma profile self-healed; cmdty=1 adds commodities.</span><span class="am-consumers">cot-extremes.html, indexv2.html, js/dataFeeds.js, js/infoMap.js +7 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi/auto-target</span><span class="am-desc">Whether the OI feed target is live (oi_store) or the Python store (oi_store_py).</span><span class="am-consumers">js/oi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi/auto-target</span><span class="am-desc">Switches the OI feed target live or back; only boolean true arms live.</span><span class="am-consumers">js/oi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi/reanalyse</span><span class="am-desc">Re-analyses every stored pair from the OI data already in oi_store.</span><span class="am-consumers">js/oiLevelExport.js, oi-dashboard.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi/sweep-alert</span><span class="am-desc">Receives the nightly OI sweep heartbeat and sends a Telegram alert on failure.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/options-history</span><span class="am-desc">Options-tab history per market: put/call OI ratio and total call/put open interest over time, from oi_history.</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/optionsView.js, js/terminal/terminalTabs.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">OI levels</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-profile/export</span><span class="am-desc">Confluence-zones export: multi-layer technical levels (Fibonacci, OI and others) per instrument; pair= filters</span><span class="am-consumers">js/serviceFlags.js, oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-reachability</span><span class="am-desc">Probability price touches each option-OI wall within 1h/4h, first-touch race and visit density for ?pair=</span><span class="am-consumers">oi-dashboard-v2.html, oi-dashboard.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-tiers/export</span><span class="am-desc">Text export of OI tiers per instrument, built from the latest vol forecast and stored OI</span><span class="am-consumers">oi-dashboard-v2.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/oi-today</span><span class="am-desc">Today's OI levels payload, optionally with price-reach statistics (reach=0 disables), cached.</span><span class="am-consumers">atlas.html, js/atlasPosition.js, js/dataFeeds.js, js/feedCoverage.js +10 more</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Replay</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/ghosts</span><span class="am-desc">Ghost-walk replay for an option-OI market on a London date: past-day paths over n days; inst, date, n params</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/ghostWalk.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/oi-days</span><span class="am-desc">Days with stored option-OI captures for an inst, from the oi_history store, for the replay picker</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/oiDrillCore.js, js/terminal/oiDrill.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/path-days</span><span class="am-desc">Days available for the path replay of an instrument, built from stored walk history and price bars</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/oiTime.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/smile</span><span class="am-desc">Option smile replay from the R2 chain archive: symbol's held dates, or one date's smile, daily or intraday</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/smileView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Surface Lab</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/today-reads</span><span class="am-desc">Today's reads computed by Surface Lab; error if it has not built yet</span><span class="am-consumers">today.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="research &amp; backtests">
        <div class="am-cat-hd" style="color:#f472b6">Research &amp; Backtests</div>
        <div class="am-feat">
          <div class="am-feat-hd">Bot &amp; signal backtests</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/backtest-exit-study</span><span class="am-desc">Exit-strategy study over the enriched backtest trades file, cached 30 minutes.</span><span class="am-consumers">backtest-exit-study.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/backtest-vmc</span><span class="am-desc">Backtest of the VMC oscillator exhaustion signal for a timeframe and band, cached 30 minutes.</span><span class="am-consumers">backtest-vmc.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/giveback</span><span class="am-desc">Profit giveback analysis across bots' trade logs, cached five minutes.</span><span class="am-consumers">giveback.html, js/deskApp.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">C.OG signal log</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-signals</span><span class="am-desc">Returns the full C.OG observed-signals log of daily entries.</span><span class="am-consumers">cog-signal-log.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-signals</span><span class="am-desc">Upserts one day's C.OG signal entry into the log; date (YYYY-MM-DD) required.</span><span class="am-consumers">cog-signal-log.html</span></div>
          <div class="am-row"><span class="am-method am-delete">DELETE</span><span class="am-path">/api/cog-signals/:date</span><span class="am-desc">Deletes the C.OG signal log entry for the given date.</span><span class="am-consumers">cog-signal-log.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-signals/resolve</span><span class="am-desc">Resolves unresolved TRADE days in the C.OG log against OANDA bars; force re-resolves existing outcomes.</span><span class="am-consumers">cog-signal-log.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG chart page</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-chart/candles</span><span class="am-desc">OHLC candles for a chosen asset and timeframe from OANDA for the COG chart page</span><span class="am-consumers">cog-chart.html, js/terminal/legChartView.js, scratchpad/chart_stub.py, scripts/h4-trend-hold/backtest.py +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-chart/leg</span><span class="am-desc">Price series for one futures contract leg or yield leg by name for the COG chart</span><span class="am-consumers">cog-chart.html, js/feedCoverage.js, js/terminal/legChartView.js, scratchpad/chart_stub.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-chart/meta</span><span class="am-desc">Metadata for the chart page: available assets, timeframes, futures legs and archived contracts</span><span class="am-consumers">cog-chart.html, js/terminal/legChartView.js, scratchpad/chart_debug.py, scratchpad/chart_leglist_test.py +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-chart/nq-rates</span><span class="am-desc">Rolling past-only regression of daily Nasdaq (or SPX/US30) against the US 2y and 10y-2y slope; context only</span><span class="am-consumers">cog-chart.html, js/terminal/legChartView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG rates line</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line</span><span class="am-desc">Synthetic COG rates line series and bars over the last N days with formula and legs</span><span class="am-consumers">js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js, rates.html +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line/chart</span><span class="am-desc">Chart feed for the Rates card: the COG line overlaid with Nasdaq M15 candles, cached 2 minutes</span><span class="am-consumers">rates.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line/export</span><span class="am-desc">Plain-text export of the COG line series for the last N days</span><span class="am-consumers">rates.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line/history</span><span class="am-desc">Historical COG line dataset from the committed JSON file, cached for an hour</span><span class="am-consumers">rates.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line/indicator</span><span class="am-desc">Returns the pasted Pine Script indicator source for the COG line</span><span class="am-consumers">rates.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-line/read</span><span class="am-desc">Live read: COG line trend vs Nasdaq trend, whether they agree, and last-hour attribution; cached 5 minutes</span><span class="am-consumers">rates.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG reference research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-dow</span><span class="am-desc">COG day-of-week weighting probe: reference forecast metrics versus realised, by weekday</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-overlay-test</span><span class="am-desc">Tests overlaying COG reference forecasts against realised OANDA ranges</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-forecast/reference-dump</span><span class="am-desc">Dumps all stored COG reference forecasts, keyed by date, as one JSON</span><span class="am-consumers">cog-replay.html, cog-standalone/cog-replay.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG replication</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-rep/oi-signal-check</span><span class="am-desc">Checks whether the archived OI history carries the COG signal for ?pair=</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-rep/shadow</span><span class="am-desc">Logged COG shadow-test entries (gates G1-G3)</span><span class="am-consumers">bot-config.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-rep/shadow/run/:stage</span><span class="am-desc">Manually fires a COG shadow stage (g1, g2 or g3) and returns the latest entries</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COG v3 backtest</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/cog-v3/run</span><span class="am-desc">Starts an async COG v3 backtest job using macro and H1 data; returns a jobId</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cog-v3/status/:jobId</span><span class="am-desc">Status and result of a COG v3 job</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">COT positioning factor test</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-backfill/probe</span><span class="am-desc">Diagnostic: probes COT datasets for contract names matching a query (q param)</span><span class="am-consumers">js/cotFactorCore.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/cot-factor-test/run</span><span class="am-desc">Runs the COT positioning factor test over the stored backfilled COT history</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Daily-open Fib</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-open-fib</span><span class="am-desc">Recent daily-open Fibonacci sessions (days param) with their rows and statistics</span><span class="am-consumers">daily-open-fib.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-open-fib/chart</span><span class="am-desc">One session's bid candles and ask close for the chart, through 90 minutes past the time exit</span><span class="am-consumers">daily-open-fib.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/daily-open-fib/tick</span><span class="am-desc">Runs one daily-open Fib refresh tick now and reports last tick time and row count</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/daily-open-fib/tune</span><span class="am-desc">On-demand parameter tuning of the daily-open Fib rule for one instrument, with bounded inputs and caching</span><span class="am-consumers">daily-open-fib.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Exhaustion ladder</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/exhaustion-ladder</span><span class="am-desc">Latest fitted exhaustion-ladder results, from disk or the KV fallback</span><span class="am-consumers">asia-npoc-confluence.html, forecast-reversion.html, js/feedCoverage.js, js/infoMap.js +3 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/exhaustion-ladder/run</span><span class="am-desc">Starts an async exhaustion-ladder fit for one pair or all; poll status</span><span class="am-consumers">asia-npoc-confluence.html, forecast-reversion.html, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/exhaustion-ladder/status/:jobId</span><span class="am-desc">Status or result of an exhaustion-ladder job</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">FX factor &amp; OU pairs</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fx-factor-v2/status/:jobId</span><span class="am-desc">Status and result of an FX factor v2 test job</span><span class="am-consumers">fx-factor-v2.html, js/siteApiMap.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/ou-pairs/status/:jobId</span><span class="am-desc">Status and result of an OU pairs backtest job</span><span class="am-consumers">fx-factor-v2.html, js/siteApiMap.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Factor &amp; vol research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/combine/mom-rev</span><span class="am-desc">Momentum and reversal combined-factor blend for a horizon, cached six hours.</span><span class="am-consumers">trend.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/factor-blend/run</span><span class="am-desc">Starts an async factor-blend backtest job (vol target, cost params); poll the status route.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/factor-blend/status/:jobId</span><span class="am-desc">Poll status or result of a factor-blend backtest job.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/multi-factor/status/:jobId</span><span class="am-desc">Poll status or result of a multi-factor backtest job.</span><span class="am-consumers">multi-factor-book.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/mve-book/defaults</span><span class="am-desc">Default sleeve configuration for the MVE multi-sleeve book audit.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vol-reversion/:sym</span><span class="am-desc">Volatility mean-reversion study for one symbol from daily price history, cached six hours.</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Forecast coverage</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/forecast-coverage/status/:jobId</span><span class="am-desc">Status or result of a forecast-coverage async job</span><span class="am-consumers">forecast-coverage.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Hurst benchmark</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/hurst-bench/status/:jobId</span><span class="am-desc">Status or result of a Hurst benchmark async job</span><span class="am-consumers">hurst-bench.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Jump-diffusion model</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/jump-diffusion/live</span><span class="am-desc">Live intraday jump-diffusion reading for ?pair= (default eurusd)</span><span class="am-consumers">js/feedCoverage.js, jump-diffusion.html, vol-forecast-v3.html, volatilityExhaustion/jump_momentum_ignition.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/jump-diffusion/state</span><span class="am-desc">Precomputed jump-diffusion state table, re-read from disk at most every 5 minutes</span><span class="am-consumers">jump-diffusion.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Level Atlas</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/fastlive/:instrument</span><span class="am-desc">Incrementally-updated live Level Atlas touches and pending levels for an instrument, with vote decision; warming flag when cold</span><span class="am-consumers">today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/hl-vote-portfolio</span><span class="am-desc">Backtest of the dynamic high/low early-reaction vote signal as a portfolio across pairs, checkpoint and bands</span><span class="am-consumers">js/hlSignalCore.js, level-atlas-hl-signal-portfolio.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/m1-tail/:instrument</span><span class="am-desc">Trimmed, guaranteed-fresh recent M1 bar slice for an instrument from the warm live cache; days and since params</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/spread-check</span><span class="am-desc">Measures real per-instrument OANDA spreads for ?instruments= to set Level Atlas max-spread overrides</span><span class="am-consumers">pylego/costs.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/vote-portfolio</span><span class="am-desc">Portfolio backtest of Level Atlas vote trades across pairs with margin, concurrency, weighting, sizing and target-vol options</span><span class="am-consumers">js/fibAtlasVotePortfolio.js, js/voteAtlasDriftAudit.js, level-atlas-vote-portfolio-v2.html, level-atlas-vote-portfolio.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/vote-preview</span><span class="am-desc">Batched unfiltered fade/follow vote preview for several instruments from live Level Atlas data</span><span class="am-consumers">js/bot-config.js, vol-forecast-v2.html, vol-forecast-v3.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/level-atlas/vote-trades/:instrument</span><span class="am-desc">Barrier-priced out-of-sample vote trade list for an instrument, optionally filtered by minMargin</span><span class="am-consumers">level-atlas-vote-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Liquidity analysis</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/global-liquidity/regression/run</span><span class="am-desc">Starts an async global-liquidity regression job (needs FRED key); returns a jobId</span><span class="am-consumers">global-liquidity.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/global-liquidity/regression/status/:jobId</span><span class="am-desc">Status and result of the global-liquidity regression job, falling back to cache</span><span class="am-consumers">global-liquidity.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/liquidity-analysis/net-liquidity-nq/run</span><span class="am-desc">Starts an async net-liquidity vs NQ analysis job (needs FRED key); returns a jobId</span><span class="am-consumers">js/dataFeeds.js, liquidity-net-regression.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-analysis/net-liquidity-nq/status/:jobId</span><span class="am-desc">Status and result of the net-liquidity vs NQ job, falling back to cache</span><span class="am-consumers">liquidity-net-regression.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/liquidity-backtest/status/:id</span><span class="am-desc">Status, progress or result of a liquidity backtest job</span><span class="am-consumers">js/siteApiMap.js, liquidity-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Live validation</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/live-validation/run</span><span class="am-desc">Starts an async live-validation job for gold or nq using live OANDA data; poll status</span><span class="am-consumers">live-validation.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/live-validation/status/:jobId</span><span class="am-desc">Status, log and result of a live-validation job</span><span class="am-consumers">live-validation.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">MacroFX zone &amp; decision backtests</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macrofx-decision/run</span><span class="am-desc">Starts an async MacroFX decision backtest on OANDA D1 data; poll status</span><span class="am-consumers">macrofx-decision-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macrofx-decision/status/:jobId</span><span class="am-desc">Status or result of a MacroFX decision backtest job</span><span class="am-consumers">macrofx-decision-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/macrofx-zone/run</span><span class="am-desc">Starts an async MacroFX zone backtest on OANDA D1 data; poll status</span><span class="am-consumers">macrofx-zone-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/macrofx-zone/status/:jobId</span><span class="am-desc">Status or result of a MacroFX zone backtest job</span><span class="am-consumers">macrofx-zone-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Max-copier backtest</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/max-copier/run</span><span class="am-desc">Starts an async Max-copier backtest for one pair or all instruments; poll status</span><span class="am-consumers">max-copier-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/max-copier/status/:jobId</span><span class="am-desc">Status or result of a Max-copier backtest job</span><span class="am-consumers">max-copier-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/max-copier/trace</span><span class="am-desc">Chart-replay trace of Max-copier trades for one instrument over a window, shares the job status endpoint</span><span class="am-consumers">max-copier-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">News outcomes</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/news-outcome</span><span class="am-desc">News outcome scoring for a day (today or snapshot of a past day): how markets moved after headlines</span><span class="am-consumers">js/dataFeeds.js, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/news-outcome/backfill</span><span class="am-desc">Manually triggers backfill of news-outcome scoring for the week instead of waiting for the hourly kick</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Overnight-hold backtest</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/overnight-hold-v1/m1/:instrument</span><span class="am-desc">M1 bar slice (?from, ?to epoch, max 7 days) for gold, NQ, GBPUSD or USDJPY</span><span class="am-consumers">overnight-hold-backtest.html, overnight-hold-real-costs.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/overnight-hold-v1/run</span><span class="am-desc">Starts an async overnight-hold backtest job for gold and/or NQ; returns a jobId</span><span class="am-consumers">overnight-hold-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/overnight-hold-v1/status/:jobId</span><span class="am-desc">Status and result of an overnight-hold backtest job</span><span class="am-consumers">overnight-hold-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">POI reaction backtest</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/poi-reaction/run</span><span class="am-desc">Starts an async POI-reaction backtest (entry timeframe, tolerance, confluence settings); poll status</span><span class="am-consumers">poi-reaction-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/poi-reaction/status/:jobId</span><span class="am-desc">Status and progress (pairs done) or result of a POI-reaction job</span><span class="am-consumers">poi-reaction-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Pattern Lab</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pattern-lab/candles/:pair</span><span class="am-desc">Aggregated M1 candles for a pair at a chosen timeframe and from/to range</span><span class="am-consumers">pattern-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pattern-lab/instruments</span><span class="am-desc">Lists Pattern Lab instruments and which have precomputed results</span><span class="am-consumers">pattern-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pattern-lab/live-candles/:pair</span><span class="am-desc">Live OANDA candles for a pair at a chosen timeframe</span><span class="am-consumers">asia-fib-atlas-live.html, levelEngine/live_watch.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/pattern-lab/scan/:pair</span><span class="am-desc">Pattern scan for a pair and timeframe, cached; refresh forces a rescan</span><span class="am-consumers">indexv2.html, pattern-lab.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">QMR backtests</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/hold-to-target</span><span class="am-desc">QMR hold-to-target test: removes the time exit, holds to target with financing and a max-hold cap</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/nq-qmr/m1-validate</span><span class="am-desc">Starts an async M1-level QMR validation job (both-sides or directional); returns a jobId</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/m1-validate/status/:jobId</span><span class="am-desc">Status and result of a QMR M1 validation job</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/spread-check</span><span class="am-desc">Measures real OANDA spread as % of price at entry and exit hours to set the QMR cost floor</span><span class="am-consumers">js/qmrV2Engine.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/nq-qmr/tearsheet</span><span class="am-desc">Shareable QMR tearsheet with full results, equity and per-trade MAE for an instrument</span><span class="am-consumers">qmr-tearsheet.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/qmr-v2/run</span><span class="am-desc">Starts an async QMR v2 backtest on M1 data for an instrument; returns a jobId</span><span class="am-consumers">nq-qmr-backtest.html, qmr-tearsheet.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/qmr-v2/status/:jobId</span><span class="am-desc">Status and result of a QMR v2 job</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Range extension backtest</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/range-ext/run</span><span class="am-desc">Starts an async range-extension backtest (date range, direction, confidence settings); poll status</span><span class="am-consumers">range-ext-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-ext/status/:jobId</span><span class="am-desc">Status, progress or result of a range-extension backtest job</span><span class="am-consumers">range-ext-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/range-ext/trades</span><span class="am-desc">Trades from the most recent saved range-extension backtest result file</span><span class="am-consumers">range-ext-backtest.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Release layers</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/event-day</span><span class="am-desc">Event-day lines for upcoming and recent releases, optionally filtered by currency, with front-end rates context</span><span class="am-consumers">atlas.html, js/eventDayContext.js, js/feedCoverage.js, js/infoMap.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-layer1</span><span class="am-desc">Release layer 1 rows: price reactions around macro releases, merging the laptop's live rebuild over the committed base</span><span class="am-consumers">js/eventReplayCore.js, js/infoMap.js, js/infoMapDerived.js, js/terminal/eventReplay.js +4 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-layer1/checks</span><span class="am-desc">Plain-text layer 1 validation checks document</span><span class="am-consumers">release-reaction.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-layer1/paths</span><span class="am-desc">Price paths around one release by id from the live push or committed paths file</span><span class="am-consumers">js/eventReplayCore.js, js/terminal/eventReplay.js, release-reaction.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/release-layer2</span><span class="am-desc">Release layer 2 factor analysis, from KV push with committed factors.json as fallback</span><span class="am-consumers">release-why.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Replay</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/day</span><span class="am-desc">Full replay of one market on a London date: M1 bars, option OI, forecast and dawn context</span><span class="am-consumers">js/deskAlertRules.js, js/deskAlertRulesCore.js, js/infoMap.js, js/infoMapDerived.js +5 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/meta</span><span class="am-desc">Replay metadata for a market: earliest data, option-OI days, forecast days and desk-run and snapshot days available</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/replayCore.js, js/terminal/replayView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/notable</span><span class="am-desc">Notable replay days for a market from recent daily bars and OI, plus recent release events</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/terminal/replayView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/replay/strength</span><span class="am-desc">Currency-strength replay for a London date from M5, hourly and daily bars across pairs</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, js/replayVizCore.js, js/terminal/replayView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research quick test</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/quick-test</span><span class="am-desc">Lists saved quick tests, or one by id</span><span class="am-consumers">desk-office.html, js/quickTestView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/quick-test</span><span class="am-desc">Runs a quick test of whether X leads Y over a horizon (optionally conditional) on whitelisted series</span><span class="am-consumers">desk-office.html, js/quickTestView.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Session research</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/session-research/summary</span><span class="am-desc">Session-research dashboard summary JSON exported by SessionResearch</span><span class="am-consumers">js/serviceFlags.js, today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Spread episodes</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-episodes</span><span class="am-desc">Current spread-episode detector state with recent events and stored record</span><span class="am-consumers">js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js, js/serviceFlags.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-episodes/history</span><span class="am-desc">Precomputed chart JSON for spread-episode case1 or case2 (case param)</span><span class="am-consumers">spread-episodes.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-episodes/live</span><span class="am-desc">Chart feed for the live spread-episode window: spread and price series plus events</span><span class="am-consumers">js/infoMap.js, js/infoMapDerived.js, spread-episodes.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/spread-episodes/results</span><span class="am-desc">Backtest results summary for the spread-episode study, cached 15 minutes</span><span class="am-consumers">spread-episodes.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/spread-episodes/tick</span><span class="am-desc">Runs one spread-episode detection tick now; silent=1 suppresses alerts</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Swing map</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/swing-map</span><span class="am-desc">Swing map for an instrument (default GOLD) with live price attached outside the cache</span><span class="am-consumers">forecast-path.html, js/pathSources.js, js/terminal/optionsView.js, js/terminal/terminalTabs.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/swing-walk-track</span><span class="am-desc">Swing-walk tracking record for an instrument (default GOLD), cached 30 minutes</span><span class="am-consumers">swing-map.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">System backtests</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/residual-fx8-forward</span><span class="am-desc">Forward paper record of the FX8 residual book</span><span class="am-consumers">residual-fx8-forward.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-backtest</span><span class="am-desc">Returns one system's backtest in full with its validation gates</span><span class="am-consumers">forge/system_exports.py, system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-backtest/csv</span><span class="am-desc">Downloads a system's trades as CSV (percent, R, cash or terminal format)</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-backtests</span><span class="am-desc">Lists every backtested system with its standard outputs</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/systems/job</span><span class="am-desc">Status of the current systems backtest job plus whether results are stored in R2 or memory</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">System review &amp; live checks</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/allocation</span><span class="am-desc">Latest capital-allocation result across systems and the job state</span><span class="am-consumers">desk-office.html, js/deskAccess.js, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/allocation/run</span><span class="am-desc">Starts an async rebuild of the allocation analysis (202)</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/bot-system-map</span><span class="am-desc">Returns which backtested system each bot trades</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/bot-system-map</span><span class="am-desc">Sets or clears the backtested system mapped to a bot</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/fleet-portfolio</span><span class="am-desc">Combined fleet portfolio of the bots' logs over a window (days, R or profit unit), cached 10 min</span><span class="am-consumers">desk-office.html, js/deskAccess.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/rules-keeper</span><span class="am-desc">Rules keeper: every bot's mode and heartbeat against the research behind its idea, with flags</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/shadows</span><span class="am-desc">Lists active shadow rules (scored from start) per bot</span><span class="am-consumers">desk-office.html, js/deskAccess.js, system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/shadows</span><span class="am-desc">Starts a shadow of a bot slice or rule, scored from now on</span><span class="am-consumers">desk-office.html, js/deskAccess.js, system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/shadows/stop</span><span class="am-desc">Stops and deletes a shadow by id</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-live</span><span class="am-desc">Live check of a bot's trades against its mapped backtested system</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-overview</span><span class="am-desc">Every system with its headline, decay trend and the review panel's verdicts</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/system-review</span><span class="am-desc">Returns a system's diagnostics, the review panel's verdicts and the review job state</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/system-review/run</span><span class="am-desc">Starts the AI review panel over one system or all systems (async)</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/validation/harness</span><span class="am-desc">Validation desk's automatic gates on every harness output in the deployed repo</span><span class="am-consumers">desk-office.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Systems store</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/systems/rebuild</span><span class="am-desc">Starts background rebuild of backfilled trading systems from stored study outputs; optional ids</span><span class="am-consumers">system-backtest.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/systems/upload</span><span class="am-desc">Uploads a study's trades into the systems store and starts a build</span><span class="am-consumers">forge/system_exports.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Trade Lab</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-lab/candles</span><span class="am-desc">Candles for a gold or NQ time window for the Trade Lab research page</span><span class="am-consumers">trade-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-lab/geometry</span><span class="am-desc">Cached precomputed trade-geometry data for gold or NQ</span><span class="am-consumers">trade-lab.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/trade-lab/geometry-window</span><span class="am-desc">Runs impulse/retracement geometry detection on a posted instrument and time window</span><span class="am-consumers">trade-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-lab/similar-trades</span><span class="am-desc">Historical archive trades similar to a given gold/NQ setup, filtered by direction and outcome</span><span class="am-consumers">trade-lab.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/trade-lab/strategy-trades</span><span class="am-desc">Paged strategy trade list for gold or NQ, filterable by outcome and sort</span><span class="am-consumers">trade-lab.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">VuManChu analysis</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/health</span><span class="am-desc">Health check: fails unless the VuManChu logger has written recently</span><span class="am-consumers">js/serviceFlags.js, vumanchu-state.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/vumanchu/transitions</span><span class="am-desc">VuManChu multi-timeframe alignment transition probabilities for ?symbol=</span><span class="am-consumers">vumanchu-chart.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Yield-spread backtest</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-spread/defaults</span><span class="am-desc">Default yield-spread backtest parameters and available pair labels</span><span class="am-consumers">yield-spread.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/yield-spread/run</span><span class="am-desc">Starts an async yield-spread z-score backtest using FRED data; poll status</span><span class="am-consumers">yield-spread.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/yield-spread/status/:jobId</span><span class="am-desc">Status or result of a yield-spread backtest job</span><span class="am-consumers">yield-spread.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/yield-spread/sweep</span><span class="am-desc">Starts an async robustness sweep across entry threshold and z-window for the yield-spread strategy</span><span class="am-consumers">yield-spread.html</span></div>
        </div>
      </div>
      <div class="am-cat" data-cat="education, research pod &amp; newsletter">
        <div class="am-cat-hd" style="color:#2dd4bf">Education, Research Pod &amp; Newsletter</div>
        <div class="am-feat">
          <div class="am-feat-hd">Market-reading drill</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/chapters</span><span class="am-desc">Chapter data for the learning/market-reading pages, cached for twelve hours.</span><span class="am-consumers">chapters.html, js/chapterSpec.js, js/dataFeeds.js, js/infoMap.js +2 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/drill-question</span><span class="am-desc">One reading-drill question generated from today's real data board; optional topic, seeded by the day.</span><span class="am-consumers">js/dataFeeds.js, js/drillChart.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/drill-series/stamp</span><span class="am-desc">Date stamp and size of the drill series bundle, for cache checks.</span><span class="am-consumers">theory-lab/market-reading.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/wider-market</span><span class="am-desc">Wider-market computation from the drill data bundle, cached hourly.</span><span class="am-consumers">js/dataFeeds.js, js/infoMap.js, js/infoMapDerived.js, today.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Newsletter</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/newsletter/archive</span><span class="am-desc">Lists archived newsletter issues with their scores, scoring any that are due</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/newsletter/archive</span><span class="am-desc">Saves a newsletter issue (html plus snapshot) to the archive; terminal v2 is owner-only</span><span class="am-consumers">atlas.html, js/feedCoverage.js, js/infoMap.js, js/infoMapDerived.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/newsletter/issue</span><span class="am-desc">Serves one archived newsletter issue's static HTML by id in a sandbox</span><span class="am-consumers">atlas.html, desk-office.html, desk-run.html, js/infoMap.js +1 more</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/newsletter/telegram</span><span class="am-desc">Owner-only: sends an archived newsletter issue to the configured Telegram chat</span><span class="am-consumers">atlas.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/newsletter/telegram-file</span><span class="am-desc">Owner-only: sends a PNG or PDF of the terminal newsletter to Telegram on an explicit click</span><span class="am-consumers">atlas.html, js/infoMap.js, js/infoMapDerived.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Plain-English explainers</div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/explain</span><span class="am-desc">Owner-only: AI explanation of a read in plain words, with a glossary of terms for beginners</span><span class="am-consumers">js/deskSharedReads.js, today.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/oi-explain</span><span class="am-desc">Owner-only: AI plain-English explanation of an open-interest panel from its title and evidence; cached, capped at 80 a day</span><span class="am-consumers">js/deskSharedReads.js, oi-dashboard-v2.html</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research Ops Engine</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-ops</span><span class="am-desc">Research housekeeping: stale register rows, preregs without verdict, results ready to bank</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/roe/push</span><span class="am-desc">Token-authenticated push endpoint recording a research-engine run into the registry and R2; recording only</span><span class="am-consumers">roe/push.py, roe/tests/test_push.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/roe/questions</span><span class="am-desc">Research question board grouped by topic with related papers from the library</span><span class="am-consumers">js/roeBoard.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/roe/runs</span><span class="am-desc">List of recorded research-engine runs</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/roe/status</span><span class="am-desc">Research-engine board status from the run registry</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research hub intake</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-hub</span><span class="am-desc">Research hub overview: intake queue, library, backlog, concepts, rules registry and evidence state</span><span class="am-consumers">js/research/app.js, js/research/hubView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-hub/drop</span><span class="am-desc">Adds a dropped text or link item to the research intake queue</span><span class="am-consumers">js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-hub/drop/image</span><span class="am-desc">Uploads a dropped screenshot to R2 for the research intake queue</span><span class="am-consumers">js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-shared/image</span><span class="am-desc">Serves an intake-queue picture by id from R2 for the shared reader</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-shared/paper</span><span class="am-desc">Returns one library paper's notes, optionally with its full extracted text</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-shared/papers</span><span class="am-desc">Searches the paper library for the shared reader and returns matching papers</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-shared/queue</span><span class="am-desc">Lists research intake queue items for the shared reader, filtered by status (default queued)</span><span class="am-consumers">js/storeRegistry.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-shared/queue/done</span><span class="am-desc">Marks an intake queue item done or otherwise updated, with a note</span><span class="am-consumers">js/storeRegistry.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-shared/rooms</span><span class="am-desc">Lists research rooms with status, question and round counts for the shared reader</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research pod cases</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod</span><span class="am-desc">Overview of the research pod: cases, latest sessions, the proposal library with owner marks</span><span class="am-consumers">desk-office.html, js/dataFeeds.js, js/deskSharedReads.js, js/library/api.js +13 more</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/card</span><span class="am-desc">Returns a proposal's build card, its review and the prereg draft (format=md for the draft)</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/card</span><span class="am-desc">Starts the architect writing a build card for a proposal (async, 202); poll the job</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/case</span><span class="am-desc">Returns one research case in full with its job and the Head's plan as a quick-test proposal</span><span class="am-consumers">desk-office.html, js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/case/from-dossier</span><span class="am-desc">Opens a research case from a literature dossier (an idea or paper review)</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/case/library-preview</span><span class="am-desc">Preview of which library papers would be fed to a case's researchers</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/case/library-preview</span><span class="am-desc">Preview of which library papers would be fed to a case's researchers (POST variant)</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/case/reply</span><span class="am-desc">Posts the owner's reply to a case, starting the next round of researcher answers</span><span class="am-consumers">desk-office.html, js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/case/review</span><span class="am-desc">Sends a case to the Head of Research for review</span><span class="am-consumers">desk-office.html, js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/case/status</span><span class="am-desc">Sets a case's status to open, parked or closed</span><span class="am-consumers">desk-office.html, js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/cases</span><span class="am-desc">Lists every research case (summary rows, newest first) and the running jobs</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/feedback</span><span class="am-desc">Records the owner's verdict on a proposal: shortlist, build, park or reject, with a note</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/image</span><span class="am-desc">Serves a stored research-pod image by id, for thumbnails and full view</span><span class="am-consumers">desk-office.html, js/research/app.js, js/researchImages.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/image</span><span class="am-desc">Uploads a pasted chart image (PNG, JPEG or WebP, size-limited) for a research case and returns its image id</span><span class="am-consumers">desk-office.html, js/research/app.js, js/researchImages.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/link</span><span class="am-desc">Links a pod proposal to a register entry and sets its stage (paper, live, retired)</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/run</span><span class="am-desc">Starts a new research case now from an optional brief and chosen lenses (quant, macro, flow)</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/thread</span><span class="am-desc">Returns the follow-up conversation thread for a research item and whether the researcher is answering</span><span class="am-consumers">desk-office.html, js/deskSharedReads.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/thread</span><span class="am-desc">Owner posts a message in a research thread, triggering the researcher's answer</span><span class="am-consumers">desk-office.html, js/deskSharedReads.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research pod literature library</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/backlog</span><span class="am-desc">Returns the reading backlog (seeded from repo files on first call) and the reading job's state</span><span class="am-consumers">desk-office.html, js/dataFeeds.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/backlog</span><span class="am-desc">Starts the literature desk reading the next backlog items (1-12 model calls)</span><span class="am-consumers">desk-office.html, js/dataFeeds.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/concepts</span><span class="am-desc">Status of the concept-extraction job for a library slice (default candles-sessions)</span><span class="am-consumers">js/libraryApi.js, roe/concepts.py, roe/tests/test_concepts.py</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/concepts</span><span class="am-desc">Starts the concept-extraction job for a library slice (calls budget, gated)</span><span class="am-consumers">js/libraryApi.js, roe/concepts.py, roe/tests/test_concepts.py</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/concepts/cards</span><span class="am-desc">Returns the generated concept cards from the library</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/dossier</span><span class="am-desc">Returns one literature dossier in full by id</span><span class="am-consumers">desk-office.html, js/researchCase.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/dossier/adopt</span><span class="am-desc">Puts a dossier's proposal into the research pod's proposal library</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/dossiers</span><span class="am-desc">Lists every literature dossier (newest first, summaries) and the job status</span><span class="am-consumers">desk-office.html, js/dataFeeds.js, js/literature.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/figs</span><span class="am-desc">Status of the figure and table notes job: papers done and model calls used</span><span class="am-consumers">js/libraryApi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/figs</span><span class="am-desc">Starts the figure and table notes job over library papers (calls budget)</span><span class="am-consumers">js/libraryApi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/investigate</span><span class="am-desc">Starts async research on an idea: librarian, search, reading, then a dossier</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/librarian</span><span class="am-desc">Returns the usage and hard-cap status of the library librarian's model calls</span><span class="am-consumers">js/library/api.js, js/library/librarianView.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/librarian</span><span class="am-desc">Runs just the librarian on a free-text question and returns the best-matching library papers (q, n)</span><span class="am-consumers">js/library/api.js, js/library/librarianView.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/math</span><span class="am-desc">Status of the equations-extraction job: papers done and model calls used against the cap</span><span class="am-consumers">js/libraryApi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/math</span><span class="am-desc">Starts the equations-extraction job over library papers (calls budget)</span><span class="am-consumers">js/libraryApi.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/paper</span><span class="am-desc">Starts async review of one paper (arXiv id, URL, DOI, SSRN, PDF or page)</span><span class="am-consumers">desk-office.html</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/papers</span><span class="am-desc">Returns the paper library with notes, cross-references and linked dossiers and proposals</span><span class="am-consumers">desk-office.html, js/dataFeeds.js, js/terminal/terminalTabs.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/upload</span><span class="am-desc">Uploads a PDF from the laptop (raw body) into the paper library</span><span class="am-consumers">desk-office.html, js/dataFeeds.js, js/research/app.js, scripts/research/push_papers.py</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/upload/dedupe</span><span class="am-desc">De-duplicates uploaded papers against the library and the reading backlog</span><span class="am-consumers">no page caller — bot / cron / manual</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/upload/have</span><span class="am-desc">Lists the paper ids and file names the server already holds, so the laptop uploader can skip them</span><span class="am-consumers">js/dataFeeds.js, scripts/research/push_papers.py</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Research room</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-pod/brief</span><span class="am-desc">Status of the research brief translator service</span><span class="am-consumers">js/research/app.js, js/roeIdea.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-pod/brief</span><span class="am-desc">Translates a plain-text research request into a structured research brief</span><span class="am-consumers">js/research/app.js, js/roeIdea.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-room</span><span class="am-desc">Returns one research room: conversation, table, stage line and who it waits on</span><span class="am-consumers">js/research/app.js, js/roeIdea.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-room/list</span><span class="am-desc">Lists every case as a research room row, sorted by who it is waiting on</span><span class="am-consumers">js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/research-room/onfile</span><span class="am-desc">Finds Evidence Book entries most related to some text (code only, no model cost)</span><span class="am-consumers">js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-room/open</span><span class="am-desc">Opens a new research room from a translated brief</span><span class="am-consumers">js/research/app.js, js/roeIdea.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-room/seat</span><span class="am-desc">Changes who sits at a room's table: accept, remove, dismiss, bench or unbench a seat</span><span class="am-consumers">js/research/app.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/research-room/talk</span><span class="am-desc">Sends a message to a research room and starts the chosen seat's reply</span><span class="am-consumers">js/research/app.js</span></div>
        </div>
        <div class="am-feat">
          <div class="am-feat-hd">Theory desk</div>
          <div class="am-row"><span class="am-method am-get">GET</span><span class="am-path">/api/desk-theory</span><span class="am-desc">Latest week's theory-desk research proposals and job state</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
          <div class="am-row"><span class="am-method am-post">POST</span><span class="am-path">/api/desk-theory/run</span><span class="am-desc">Starts async writing of the theory desk's weekly proposals</span><span class="am-consumers">desk-office.html, js/serviceFlags.js</span></div>
        </div>
      </div>
    </div>
  </div>
</div>
`);
  }

  window.openSiteMap=function(){
    document.getElementById('smOverlay').classList.add('open');
    document.getElementById('smSearch').value='';
    smFilter('');
    setTimeout(function(){document.getElementById('smSearch').focus();},80);
  };
  window.closeSiteMap=function(){document.getElementById('smOverlay').classList.remove('open');};
  window.openApiMap=function(){
    document.getElementById('amOverlay').classList.add('open');
    document.getElementById('amSearch').value='';
    var n=document.querySelectorAll('#amBody .am-row').length;
    document.getElementById('amCount').textContent=n+' endpoints';
    amFilter('');
    setTimeout(function(){document.getElementById('amSearch').focus();},80);
  };
  window.closeApiMap=function(){document.getElementById('amOverlay').classList.remove('open');};
  window.amFilter=function(q){
    var s=q.trim().toLowerCase();
    document.querySelectorAll('#amBody .am-row').forEach(function(el){
      var txt=(el.textContent||'').toLowerCase();
      el.classList.toggle('am-hidden',s.length>0&&txt.indexOf(s)<0);
    });
    document.querySelectorAll('#amBody .am-feat').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.am-row')).some(function(i){return!i.classList.contains('am-hidden');});
      g.style.display=visible?'':'none';
    });
    document.querySelectorAll('#amBody .am-cat').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.am-row')).some(function(i){return!i.classList.contains('am-hidden');});
      g.style.display=visible?'':'none';
    });
  };
  window.smFilter=function(q){
    var s=q.trim().toLowerCase();
    document.querySelectorAll('#smBody .sm-item').forEach(function(el){
      var txt=(el.textContent||'').toLowerCase();
      el.classList.toggle('sm-hidden',s.length>0&&txt.indexOf(s)<0);
    });
    document.querySelectorAll('#smBody .sm-group').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.sm-item')).some(function(i){return!i.classList.contains('sm-hidden');});
      g.style.display=visible?'':'none';
    });
  };
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){closeSiteMap();closeApiMap();}
  });
})();
