// js/commandHub.js — the shared 'Command Hub' top nav: dropdown menus (Live / Vol·FX·Gold /
// Macro / Bots / Research / Learn / Null / Retired; see plans/archive/NAV_REVIEW_2026-11-15.md), starred Favourites, and the
// drag-to-reorder 'Edit Nav' modal (layout synced server-side via /api/nav-layout, so
// it follows you across pages/devices).
//
// Extracted 2026-08-15 from index.html/indexv2.html, which had silently drifted apart
// — indexv2 was missing the whole 'Archived' category (and therefore items filed under
// it), exactly the failure mode CLAUDE.md's Lego Principle 1 warns about ('the moment
// two copies drift, ... silently disagree'). This is the one copy now; every consumer
// (index.html, indexv2.html, today.html, ...) gets identical menus and one shared
// favourites/layout record instead of three that can disagree.
//
// Usage — a page just needs:
//   <div id="commandHub"></div>
//   <script src="js/commandHub.js"></script>
// This script injects its own CSS and the #navEditOverlay modal automatically; nothing
// else to wire up. Safe to omit entirely on a page that shouldn't show the nav.

(function () {
  if (!document.getElementById('chubStyles')) {
    var style = document.createElement('style');
    style.id = 'chubStyles';
    style.textContent = `
/* ── Command Hub (dropdown bar) ────────────────────────────────────────────── */
#commandHub{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:6px 14px;background:var(--s1,#111827);border-bottom:2px solid var(--border,#1e2a3a);}
.chub-dd{position:relative;display:inline-block}
.chub-btn{background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text2,#94a3b8);font-size:11px;font-weight:600;cursor:pointer;padding:4px 10px;font-family:'DM Sans',sans-serif;transition:background .1s,border-color .1s;white-space:nowrap}
.chub-btn:hover,.chub-dd.open .chub-btn{background:var(--s2,#161b27)}
.chub-menu{display:none;position:absolute;top:calc(100% + 3px);left:0;z-index:300;min-width:195px;max-height:72vh;overflow-y:auto;background:var(--s1,#111827);border:1px solid var(--border,#1e2a3a);border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.55)}
.chub-dd.open .chub-menu{display:block}
.chub-item{display:flex;align-items:center;justify-content:space-between;text-decoration:none;color:var(--text2,#94a3b8);font-size:12px;padding:6px 8px;border-radius:5px;line-height:1.25;transition:background .1s,color .1s}
.chub-item:hover{background:var(--s2,#161b27);color:var(--text,#e2e8f0)}
.ci-txt{flex:1;min-width:0}
.chub-star{background:none;border:none;cursor:pointer;font-size:11px;color:var(--text3,#4b5563);padding:0 0 0 8px;line-height:1;opacity:.2;transition:opacity .1s,color .1s;flex-shrink:0}
.chub-item:hover .chub-star{opacity:.7}
.chub-star:hover{opacity:1!important;color:#f59e0b!important}
.chub-star.starred{color:#f59e0b!important;opacity:1!important}
#chubFavDD{display:none}
/* Search (2026-12-21): every page by name, with the date it was added and last changed (js/navDates.json, built by scripts/build_nav_dates.mjs) */
#chubSearch{position:relative;margin-left:auto;display:flex;gap:4px;align-items:center}
#chubLatestBtn{background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text2,#94a3b8);font-size:11px;font-weight:600;cursor:pointer;padding:4px 10px;font-family:'DM Sans',sans-serif;white-space:nowrap}
#chubLatestBtn:hover{background:var(--s2,#161b27);color:var(--text,#e2e8f0)}
#chubSearch + #chubHealthBtn{margin-left:0}
#chubSearchIn{width:190px;background:var(--s2,#161b27);border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text,#e2e8f0);font-size:11px;padding:4px 9px;font-family:'DM Sans',sans-serif;outline:none}
#chubSearchIn:focus{border-color:#60a5fa;width:260px}
#chubSearchRes{display:none;position:absolute;top:calc(100% + 3px);right:0;z-index:310;width:520px;max-width:92vw;max-height:72vh;overflow-y:auto;background:var(--s1,#111827);border:1px solid var(--border,#1e2a3a);border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.5)}
#chubSearchRes.open{display:block}
.chs-head{display:flex;gap:6px;align-items:center;padding:5px 8px 6px;font-size:10px;color:var(--text3,#64748b);font-family:'DM Sans',sans-serif}
.chs-head button{background:none;border:1px solid var(--border,#1e2a3a);border-radius:10px;color:var(--text2,#94a3b8);font-size:10px;padding:1px 8px;cursor:pointer}
.chs-head button.on{border-color:#60a5fa;color:#60a5fa}
.chs-row{display:block;text-decoration:none;padding:6px 8px;border-radius:5px;font-family:'DM Sans',sans-serif}
.chs-row:hover,.chs-row.sel{background:var(--s2,#161b27)}
.chs-t{display:block;font-size:12px;color:var(--text,#e2e8f0);line-height:1.3}
.chs-m{display:block;font-size:10px;color:var(--text3,#64748b);margin-top:2px;font-family:'DM Mono',monospace}
.chs-m b{font-weight:500;color:var(--text2,#94a3b8)}
.chs-none{padding:10px 8px;font-size:11px;color:var(--text3,#64748b);font-family:'DM Sans',sans-serif}
#scratchBtn{background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text3,#4b5563);font-size:11px;font-weight:600;cursor:pointer;padding:4px 10px;font-family:'DM Sans',sans-serif;white-space:nowrap}
#scratchBtn:hover{background:var(--s2,#161b27);color:var(--text2,#94a3b8)}
/* Data Map pill: same shape as Notes / Edit Nav. The dot carries the state; the count
   only appears when something needs eyes, so a healthy desk shows a quiet grey pill. */
#chubHealthBtn{display:inline-flex;align-items:center;gap:6px;background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text2,#94a3b8);font-size:11px;font-weight:600;cursor:pointer;padding:4px 10px;font-family:'DM Sans',sans-serif;white-space:nowrap;line-height:1.2}
#chubHealthBtn:hover{background:var(--s2,#161b27);color:var(--text,#e2e8f0)}
#chubHealthBtn .chd{width:7px;height:7px;border-radius:50%;background:#64748b;flex-shrink:0}
#chubHealthBtn .chn{display:none;min-width:16px;padding:0 5px;border-radius:999px;font-size:10px;font-weight:700;line-height:16px;text-align:center;color:#fff}
#chubHealthBtn.alarm .chn{display:inline-block}
#navEditBtn{background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text3,#4b5563);font-size:11px;font-weight:600;cursor:pointer;padding:4px 10px;font-family:'DM Sans',sans-serif;white-space:nowrap}
#navEditBtn:hover{background:var(--s2,#161b27);color:var(--text2,#94a3b8)}
#navEditOverlay{display:none;position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.6);align-items:center;justify-content:center;padding:24px}
#navEditOverlay.open{display:flex}
#navEditModal{background:var(--s1,#111827);border:1px solid var(--border,#1e2a3a);border-radius:10px;width:100%;max-width:1240px;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#navEditHead{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid var(--border,#1e2a3a)}
#navEditHead h3{margin:0;font-size:14px;color:var(--text,#e2e8f0);font-family:'DM Sans',sans-serif}
#navEditHint{font-size:11px;color:var(--text3,#4b5563);font-family:'DM Sans',sans-serif;text-align:right}
#navEditBody{display:flex;gap:10px;padding:14px 18px;overflow-x:auto;overflow-y:hidden;flex:1;min-height:0}
.ne-col{flex:0 0 195px;display:flex;flex-direction:column;background:var(--s2,#161b27);border:1px solid var(--border,#1e2a3a);border-radius:8px;min-height:0}
.ne-col-hd{font-size:11px;font-weight:700;padding:8px 10px;border-bottom:1px solid var(--border,#1e2a3a);font-family:'DM Sans',sans-serif}
.ne-col-list{flex:1;overflow-y:auto;padding:6px;min-height:80px}
.ne-item{background:var(--s1,#111827);border:1px solid var(--border,#1e2a3a);border-radius:5px;padding:6px 8px;font-size:11px;color:var(--text2,#94a3b8);margin-bottom:4px;cursor:grab;font-family:'DM Sans',sans-serif;line-height:1.3;user-select:none}
.ne-item.dragging{opacity:.35}
#navEditFoot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid var(--border,#1e2a3a)}
.ne-btn{background:none;border:1px solid var(--border,#1e2a3a);border-radius:6px;color:var(--text2,#94a3b8);font-size:12px;font-weight:600;cursor:pointer;padding:6px 14px;font-family:'DM Sans',sans-serif}
.ne-btn:hover{background:var(--s2,#161b27)}
.ne-btn.primary{background:#4f7df0;border-color:#4f7df0;color:#fff}
.ne-btn.primary:hover{background:#3d68d8}
.ne-btn.danger{color:#ef4444;border-color:rgba(239,68,68,.35);margin-right:auto}
`;
    document.head.appendChild(style);
  }

  var mount = document.getElementById('commandHub');
  if (mount) {
    mount.innerHTML = `

  <!-- Favourites (shown when any starred) -->
  <div class="chub-dd" id="chubFavDD">
    <button class="chub-btn" style="color:#f59e0b;border-color:rgba(245,158,11,.4)" onclick="chubToggleDD(event,'chubFavDD')">★ Favs ▾</button>
    <div class="chub-menu" id="chubFavMenu"></div>
  </div>

  <!-- Live: The pages used every day. Star the ones you open most. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDlive">
    <button class="chub-btn" style="color:#10b981;border-color:rgba(16,185,129,.35)" onclick="chubToggleDD(event,'chubDDlive')">Live ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="desk-terminal.html" target="_blank" data-href="desk-terminal.html"><span class="ci-txt">🖥 Desk Terminal</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-terminal.html')" data-href="desk-terminal.html">☆</button></a>
      <a class="chub-item" href="desk-terminal.html#media" target="_blank" data-href="desk-terminal.html#media"><span class="ci-txt">🎬 Media (H.E.L.I.X. videos + podcast)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-terminal.html#media')" data-href="desk-terminal.html#media">☆</button></a>
      <a class="chub-item" href="today.html" target="_blank" data-href="today.html"><span class="ci-txt">☀️ Daily Brief</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('today.html')" data-href="today.html">☆</button></a>
      <a class="chub-item" href="state.html" target="_blank" data-href="state.html"><span class="ci-txt">🧭 Market State</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('state.html')" data-href="state.html">☆</button></a>
      <a class="chub-item" href="atlas.html" target="_blank" data-href="atlas.html"><span class="ci-txt">🌐 Desk Atlas (v2 preview)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('atlas.html')" data-href="atlas.html">☆</button></a>
      <a class="chub-item" href="vol-forecast-v3.html" target="_blank" data-href="vol-forecast-v3.html"><span class="ci-txt">📐 Vol Forecast v3</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-forecast-v3.html')" data-href="vol-forecast-v3.html">☆</button></a>
      <a class="chub-item" href="live-range.html" target="_blank" data-href="live-range.html"><span class="ci-txt">⏱ Live Range</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('live-range.html')" data-href="live-range.html">☆</button></a>
      <a class="chub-item" href="daily-plan.html" target="_blank" data-href="daily-plan.html"><span class="ci-txt">🗒 Daily Plan</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('daily-plan.html')" data-href="daily-plan.html">☆</button></a>
      <a class="chub-item" href="forecaster.html" target="_blank" data-href="forecaster.html"><span class="ci-txt">📋 Forecaster Sheet</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecaster.html')" data-href="forecaster.html">☆</button></a>
      <a class="chub-item" href="oi-dashboard-v2.html" target="_blank" data-href="oi-dashboard-v2.html"><span class="ci-txt">◆ OI Lab (v2)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-dashboard-v2.html')" data-href="oi-dashboard-v2.html">☆</button></a>
      <a class="chub-item" href="oi-replay.html" target="_blank" data-href="oi-replay.html"><span class="ci-txt">🧲 OI Replay (every OI line, day by day)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-replay.html')" data-href="oi-replay.html">☆</button></a>
      <a class="chub-item" href="oi-profile-lines.html" target="_blank" data-href="oi-profile-lines.html"><span class="ci-txt">◆ OI Profile Lines: do they hold?</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-profile-lines.html')" data-href="oi-profile-lines.html">☆</button></a>
      <a class="chub-item" href="swing-map.html" target="_blank" data-href="swing-map.html"><span class="ci-txt">🗺 Swing Map (paths, ranges, option pull)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('swing-map.html')" data-href="swing-map.html">☆</button></a>
      <a class="chub-item" href="three-steps.html" target="_blank" data-href="three-steps.html"><span class="ci-txt">🪜 Macro, Fundamentals, Technicals (one market, side by side)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('three-steps.html')" data-href="three-steps.html">☆</button></a>
      <a class="chub-item" href="swing-pulls.html" target="_blank" data-href="swing-pulls.html"><span class="ci-txt">📐 Swing Pulls (check the fib swings on a chart)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('swing-pulls.html')" data-href="swing-pulls.html">☆</button></a>
      <a class="chub-item" href="agent-desk.html" target="_blank" data-href="agent-desk.html"><span class="ci-txt">🧭 Agent Desk (ten seats, what each may claim, and the risk gate)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('agent-desk.html')" data-href="agent-desk.html">☆</button></a>
      <a class="chub-item" href="swing-book.html" target="_blank" data-href="swing-book.html"><span class="ci-txt">🌙 Swing Book (midnight bias: FX, indices, metals, energy)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('swing-book.html')" data-href="swing-book.html">☆</button></a>
      <a class="chub-item" href="swing-explained.html" target="_blank" data-href="swing-explained.html"><span class="ci-txt">🔎 Swing bias, explained (pick a market: its data, today's values, how buy / sell / entry is set)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('swing-explained.html')" data-href="swing-explained.html">☆</button></a>
      <a class="chub-item" href="macro-outlook.html" target="_blank" data-href="macro-outlook.html"><span class="ci-txt">🧭 Macro Outlook (20 / 5 / 1-day: environment, catalysts, bias)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macro-outlook.html')" data-href="macro-outlook.html">☆</button></a>
      <a class="chub-item" href="day-card.html" target="_blank" data-href="day-card.html"><span class="ci-txt">🃏 Day Card (bias, weighting, day map and plan per market)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('day-card.html')" data-href="day-card.html">☆</button></a>
      <a class="chub-item" href="asset-bias.html" target="_blank" data-href="asset-bias.html"><span class="ci-txt">🎯 Asset Bias (one bias per market: layers, economies, price state, what changed)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('asset-bias.html')" data-href="asset-bias.html">☆</button></a>
      <a class="chub-item" href="release-reaction.html" target="_blank" data-href="release-reaction.html"><span class="ci-txt">⏱ Release reaction (live)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('release-reaction.html')" data-href="release-reaction.html">☆</button></a>
      <a class="chub-item" href="evidence.html" target="_blank" data-href="evidence.html"><span class="ci-txt">📗 Evidence Book</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('evidence.html')" data-href="evidence.html">☆</button></a>
      <a class="chub-item" href="desk-office.html" target="_blank" data-href="desk-office.html"><span class="ci-txt">🗂 Desk Office (internal analysis)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-office.html')" data-href="desk-office.html">☆</button></a>
      <a class="chub-item" href="desk-run.html" target="_blank" data-href="desk-run.html"><span class="ci-txt">🧠 Desk Run (analysts → newsletter)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-run.html')" data-href="desk-run.html">☆</button></a>
      <a class="chub-item" href="core-brain.html" target="_blank" data-href="core-brain.html"><span class="ci-txt">🧬 Core Brain: migration check</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('core-brain.html')" data-href="core-brain.html">☆</button></a>
    </div>
  </div>

  <!-- Vol · FX · Gold: Vol forecast tools, options/OI, FX and gold. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDvol">
    <button class="chub-btn" style="color:#4f7df0;border-color:rgba(79,125,240,.35)" onclick="chubToggleDD(event,'chubDDvol')">Vol · FX · Gold ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="har-shadow.html" target="_blank" data-href="har-shadow.html"><span class="ci-txt">🧪 HAR Shadow Ladder</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('har-shadow.html')" data-href="har-shadow.html">☆</button></a>
      <a class="chub-item" href="live-range-shadow.html" target="_blank" data-href="live-range-shadow.html"><span class="ci-txt">⏱ Live Range Shadow</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('live-range-shadow.html')" data-href="live-range-shadow.html">☆</button></a>
      <a class="chub-item" href="ips-shadow.html" target="_blank" data-href="ips-shadow.html"><span class="ci-txt">🧪 Intraday Probability Shadow</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ips-shadow.html')" data-href="ips-shadow.html">☆</button></a>
      <a class="chub-item" href="forecast-path.html" target="_blank" data-href="forecast-path.html"><span class="ci-txt">📐 Forecast Path (Cone &amp; Replay)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-path.html')" data-href="forecast-path.html">☆</button></a>
      <a class="chub-item" href="expected-moves.html" target="_blank" data-href="expected-moves.html"><span class="ci-txt">📊 Expected Moves (All Pairs)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('expected-moves.html')" data-href="expected-moves.html">☆</button></a>
      <a class="chub-item" href="forecast-blend.html" target="_blank" data-href="forecast-blend.html"><span class="ci-txt">🔀 Forecast Blend (Model vs Analog)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-blend.html')" data-href="forecast-blend.html">☆</button></a>
      <a class="chub-item" href="jump-diffusion.html" target="_blank" data-href="jump-diffusion.html"><span class="ci-txt">⚡ Jump vs Diffusion</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('jump-diffusion.html')" data-href="jump-diffusion.html">☆</button></a>
      <a class="chub-item" href="volatility-intelligence.html" target="_blank" data-href="volatility-intelligence.html"><span class="ci-txt">🧠 Volatility Intelligence</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('volatility-intelligence.html')" data-href="volatility-intelligence.html">☆</button></a>
      <a class="chub-item" href="vol-layer-day.html" target="_blank" data-href="vol-layer-day.html"><span class="ci-txt">🗓️ Vol layer: a trading day (how to use it)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-layer-day.html')" data-href="vol-layer-day.html">☆</button></a>
      <a class="chub-item" href="research-board.html" target="_blank" data-href="research-board.html"><span class="ci-txt">🗂️ Research board: theories, status, next steps</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('research-board.html')" data-href="research-board.html">☆</button></a>
      <a class="chub-item" href="vol-term-structure.html" target="_blank" data-href="vol-term-structure.html"><span class="ci-txt">📐 Vol term structure: Phase 1 (study)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-term-structure.html')" data-href="vol-term-structure.html">☆</button></a>
      <a class="chub-item" href="vol-line-conditions.html" target="_blank" data-href="vol-line-conditions.html"><span class="ci-txt">🔎 Vol line conditions: does a higher %, or the touch number, make the call righter? (study)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-line-conditions.html')" data-href="vol-line-conditions.html">☆</button></a>
      <a class="chub-item" href="vol-line-odds.html" target="_blank" data-href="vol-line-odds.html"><span class="ci-txt">🎯 Vol line odds: replay (study)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-line-odds.html')" data-href="vol-line-odds.html">☆</button></a>
      <a class="chub-item" href="letter.html" target="_blank" data-href="letter.html"><span class="ci-txt">📰 The Helix Letter: the written morning and evening edition</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('letter.html')" data-href="letter.html">☆</button></a>
      <a class="chub-item" href="event-odds.html" target="_blank" data-href="event-odds.html"><span class="ci-txt">🎲 Release odds: what the prediction markets priced</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('event-odds.html')" data-href="event-odds.html">☆</button></a>
      <a class="chub-item" href="ask-review.html" target="_blank" data-href="ask-review.html"><span class="ci-txt">🗣 Ask review: your thumbs on Helix answers and the evaluation runs</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ask-review.html')" data-href="ask-review.html">☆</button></a>
      <a class="chub-item" href="multiverse.html" target="_blank" data-href="multiverse.html"><span class="ci-txt">🌊 The river: the rest of today from past sessions like it</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('multiverse.html')" data-href="multiverse.html">☆</button></a>
      <a class="chub-item" href="vol-line-live.html" target="_blank" data-href="vol-line-live.html"><span class="ci-txt">📈 Vol line live: chart, touches, big-move odds</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-line-live.html')" data-href="vol-line-live.html">☆</button></a>
      <a class="chub-item" href="exhaustion-surface.html" target="_blank" data-href="exhaustion-surface.html"><span class="ci-txt">🧊 Exhaustion Surface</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('exhaustion-surface.html')" data-href="exhaustion-surface.html">☆</button></a>
      <a class="chub-item" href="daily-read.html" target="_blank" data-href="daily-read.html"><span class="ci-txt">📰 Daily Read</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('daily-read.html')" data-href="daily-read.html">☆</button></a>
      <a class="chub-item" href="surface-lab.html" target="_blank" data-href="surface-lab.html"><span class="ci-txt">🧊 Surface Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('surface-lab.html')" data-href="surface-lab.html">☆</button></a>
      <a class="chub-item" href="vix-calculus.html" target="_blank" data-href="vix-calculus.html"><span class="ci-txt">∫ VIX calculus suite</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vix-calculus.html')" data-href="vix-calculus.html">☆</button></a>
      <a class="chub-item" href="footprint.html" target="_blank" data-href="footprint.html"><span class="ci-txt">▦ Volume footprint</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('footprint.html')" data-href="footprint.html">☆</button></a>
      <a class="chub-item" href="oi-level-lab.html" target="_blank" data-href="oi-level-lab.html"><span class="ci-txt">◆ OI Level Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-level-lab.html')" data-href="oi-level-lab.html">☆</button></a>
      <a class="chub-item" href="oi-all-lines.html" target="_blank" data-href="oi-all-lines.html"><span class="ci-txt">◆ Every OI line (all expiries)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-all-lines.html')" data-href="oi-all-lines.html">☆</button></a>
      <a class="chub-item" href="level-scenarios.html" target="_blank" data-href="level-scenarios.html"><span class="ci-txt">🎯 Level Scenarios</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('level-scenarios.html')" data-href="level-scenarios.html">☆</button></a>
      <a class="chub-item" href="path-map.html" target="_blank" data-href="path-map.html"><span class="ci-txt">🗺 Path Map</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('path-map.html')" data-href="path-map.html">☆</button></a>
      <a class="chub-item" href="market-stats.html" target="_blank" data-href="market-stats.html"><span class="ci-txt">📊 Market Stats</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-stats.html')" data-href="market-stats.html">☆</button></a>
      <a class="chub-item" href="position-sizer.html" target="_blank" data-href="position-sizer.html"><span class="ci-txt">⚖️ Position Sizer</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('position-sizer.html')" data-href="position-sizer.html">☆</button></a>
      <a class="chub-item" href="trade-plan.html" target="_blank" data-href="trade-plan.html"><span class="ci-txt">📐 Trade plan (direction + vol shadow)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trade-plan.html')" data-href="trade-plan.html">☆</button></a>
      <a class="chub-item" href="paper-record.html" target="_blank" data-href="paper-record.html"><span class="ci-txt">📒 Rich-Vol Break Record</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('paper-record.html')" data-href="paper-record.html">☆</button></a>
      <a class="chub-item" href="forecast-line-backtest.html" target="_blank" data-href="forecast-line-backtest.html"><span class="ci-txt">🧪 Forecast Line Backtest</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-line-backtest.html')" data-href="forecast-line-backtest.html">☆</button></a>
      <a class="chub-item" href="residual-fx8-forward.html" target="_blank" data-href="residual-fx8-forward.html"><span class="ci-txt">🔁 FX8 residual book (forward)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('residual-fx8-forward.html')" data-href="residual-fx8-forward.html">☆</button></a>
      <a class="chub-item" href="residual-fx8-paper-layers.html" target="_blank" data-href="residual-fx8-paper-layers.html"><span class="ci-txt">🧱 FX8 residual + paper layers (backtest)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('residual-fx8-paper-layers.html')" data-href="residual-fx8-paper-layers.html">☆</button></a>
      <a class="chub-item" href="g10-2y-gap-momentum.html" target="_blank" data-href="g10-2y-gap-momentum.html"><span class="ci-txt">📉 G10 rate-gap momentum (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('g10-2y-gap-momentum.html')" data-href="g10-2y-gap-momentum.html">☆</button></a>
      <a class="chub-item" href="fred-untested-range.html" target="_blank" data-href="fred-untested-range.html"><span class="ci-txt">📊 FRED backlog vs next-week range (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fred-untested-range.html')" data-href="fred-untested-range.html">☆</button></a>
      <a class="chub-item" href="yield-shape-regime.html" target="_blank" data-href="yield-shape-regime.html"><span class="ci-txt">📉 Yield-Shape Regime</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-shape-regime.html')" data-href="yield-shape-regime.html">☆</button></a>
      <a class="chub-item" href="drift.html" target="_blank" data-href="drift.html"><span class="ci-txt">📈 Drift Anatomy</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('drift.html')" data-href="drift.html">☆</button></a>
      <a class="chub-item" href="rate-matrix.html" target="_blank" data-href="rate-matrix.html"><span class="ci-txt">🧮 Rate Matrix</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rate-matrix.html')" data-href="rate-matrix.html">☆</button></a>
      <a class="chub-item" href="analytics-desk.html" target="_blank" data-href="analytics-desk.html"><span class="ci-txt">🖥️ Analytics Desk</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('analytics-desk.html')" data-href="analytics-desk.html">☆</button></a>
      <a class="chub-item" href="levels.html" target="_blank" data-href="levels.html"><span class="ci-txt">🎯 Entry Lens (old)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('levels.html')" data-href="levels.html">☆</button></a>
      <a class="chub-item" href="gold.html" target="_blank" data-href="gold.html"><span class="ci-txt">🥇 Gold Model</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold.html')" data-href="gold.html">☆</button></a>
      <a class="chub-item" href="gold-zones.html" target="_blank" data-href="gold-zones.html"><span class="ci-txt">🗺 Gold Zones</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-zones.html')" data-href="gold-zones.html">☆</button></a>
    </div>
  </div>

  <!-- Macro: Rates, central banks, data releases, regime: the macro read. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDmacro">
    <button class="chub-btn" style="color:#06b6d4;border-color:rgba(6,182,212,.35)" onclick="chubToggleDD(event,'chubDDmacro')">Macro ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="rates.html" target="_blank" data-href="rates.html"><span class="ci-txt">📉 Rates &amp; Policy</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rates.html')" data-href="rates.html">☆</button></a>
      <a class="chub-item" href="rates.html#rr" target="_blank" data-href="rates.html#rr"><span class="ci-txt">🎚 Rates vs Nasdaq</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rates.html#rr')" data-href="rates.html#rr">☆</button></a>
      <a class="chub-item" href="fed-path.html" target="_blank" data-href="fed-path.html"><span class="ci-txt">🏦 Fed Path Odds</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fed-path.html')" data-href="fed-path.html">☆</button></a>
      <a class="chub-item" href="yield-curve.html" target="_blank" data-href="yield-curve.html"><span class="ci-txt">📉 Yield Curve</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-curve.html')" data-href="yield-curve.html">☆</button></a>
      <a class="chub-item" href="real-yield.html" target="_blank" data-href="real-yield.html"><span class="ci-txt">💰 Real Yield</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('real-yield.html')" data-href="real-yield.html">☆</button></a>
      <a class="chub-item" href="cog-chart.html" target="_blank" data-href="cog-chart.html"><span class="ci-txt">📈 Rate legs vs price (chart)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-chart.html')" data-href="cog-chart.html">☆</button></a>
      <a class="chub-item" href="release-why.html" target="_blank" data-href="release-why.html"><span class="ci-txt">🧭 Release why (Layer 2)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('release-why.html')" data-href="release-why.html">☆</button></a>
      <a class="chub-item" href="surprise-size.html" target="_blank" data-href="surprise-size.html"><span class="ci-txt">📏 Surprise size vs release range (study)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('surprise-size.html')" data-href="surprise-size.html">☆</button></a>
      <a class="chub-item" href="fomc-sentiment.html" target="_blank" data-href="fomc-sentiment.html"><span class="ci-txt">🏛 FOMC Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fomc-sentiment.html')" data-href="fomc-sentiment.html">☆</button></a>
      <a class="chub-item" href="ecb-sentiment.html" target="_blank" data-href="ecb-sentiment.html"><span class="ci-txt">🇪🇺 ECB Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ecb-sentiment.html')" data-href="ecb-sentiment.html">☆</button></a>
      <a class="chub-item" href="boe-sentiment.html" target="_blank" data-href="boe-sentiment.html"><span class="ci-txt">🇬🇧 BoE Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('boe-sentiment.html')" data-href="boe-sentiment.html">☆</button></a>
      <a class="chub-item" href="boj-sentiment.html" target="_blank" data-href="boj-sentiment.html"><span class="ci-txt">🇯🇵 BoJ Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('boj-sentiment.html')" data-href="boj-sentiment.html">☆</button></a>
      <a class="chub-item" href="rbnz-sentiment.html" target="_blank" data-href="rbnz-sentiment.html"><span class="ci-txt">🇳🇿 RBNZ Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rbnz-sentiment.html')" data-href="rbnz-sentiment.html">☆</button></a>
      <a class="chub-item" href="rba-sentiment.html" target="_blank" data-href="rba-sentiment.html"><span class="ci-txt">🇦🇺 RBA Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rba-sentiment.html')" data-href="rba-sentiment.html">☆</button></a>
      <a class="chub-item" href="boc-sentiment.html" target="_blank" data-href="boc-sentiment.html"><span class="ci-txt">🇨🇦 BoC Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('boc-sentiment.html')" data-href="boc-sentiment.html">☆</button></a>
      <a class="chub-item" href="snb-sentiment.html" target="_blank" data-href="snb-sentiment.html"><span class="ci-txt">🇨🇭 SNB Sentiment</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('snb-sentiment.html')" data-href="snb-sentiment.html">☆</button></a>
      <a class="chub-item" href="beige-book.html" target="_blank" data-href="beige-book.html"><span class="ci-txt">📖 Beige Book</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('beige-book.html')" data-href="beige-book.html">☆</button></a>
      <a class="chub-item" href="fiscal-events.html" target="_blank" data-href="fiscal-events.html"><span class="ci-txt">🏛 Fiscal Events (Budget / Refunding)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fiscal-events.html')" data-href="fiscal-events.html">☆</button></a>
      <a class="chub-item" href="cpi.html" target="_blank" data-href="cpi.html"><span class="ci-txt">📈 CPI / Inflation</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cpi.html')" data-href="cpi.html">☆</button></a>
      <a class="chub-item" href="ppi.html" target="_blank" data-href="ppi.html"><span class="ci-txt">🏭 PPI</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ppi.html')" data-href="ppi.html">☆</button></a>
      <a class="chub-item" href="gdp.html" target="_blank" data-href="gdp.html"><span class="ci-txt">📊 GDP / Growth</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gdp.html')" data-href="gdp.html">☆</button></a>
      <a class="chub-item" href="ism.html" target="_blank" data-href="ism.html"><span class="ci-txt">🏭 Business Activity</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ism.html')" data-href="ism.html">☆</button></a>
      <a class="chub-item" href="labor-market.html" target="_blank" data-href="labor-market.html"><span class="ci-txt">💼 Labor Market (jobs reports)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('labor-market.html')" data-href="labor-market.html">☆</button></a>
      <a class="chub-item" href="retail-sales.html" target="_blank" data-href="retail-sales.html"><span class="ci-txt">🛒 Retail Sales</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('retail-sales.html')" data-href="retail-sales.html">☆</button></a>
      <a class="chub-item" href="trade-balance.html" target="_blank" data-href="trade-balance.html"><span class="ci-txt">⚖️ Trade Balance</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trade-balance.html')" data-href="trade-balance.html">☆</button></a>
      <a class="chub-item" href="consumer-confidence.html" target="_blank" data-href="consumer-confidence.html"><span class="ci-txt">🙂 Consumer Confidence</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('consumer-confidence.html')" data-href="consumer-confidence.html">☆</button></a>
      <a class="chub-item" href="macro-scorecard.html" target="_blank" data-href="macro-scorecard.html"><span class="ci-txt">🏆 Macro Scorecard</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macro-scorecard.html')" data-href="macro-scorecard.html">☆</button></a>
      <a class="chub-item" href="world-economies.html" target="_blank" data-href="world-economies.html"><span class="ci-txt">🌍 The Economies</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('world-economies.html')" data-href="world-economies.html">☆</button></a>
      <a class="chub-item" href="weekmap.html" target="_blank" data-href="weekmap.html"><span class="ci-txt">🗺 The Week, Scored</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('weekmap.html')" data-href="weekmap.html">☆</button></a>
      <a class="chub-item" href="market-view.html" target="_blank" data-href="market-view.html"><span class="ci-txt">🌐 Market View</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-view.html')" data-href="market-view.html">☆</button></a>
      <a class="chub-item" href="bank-credit.html" target="_blank" data-href="bank-credit.html"><span class="ci-txt">🏦 Bank credit &amp; funding</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bank-credit.html')" data-href="bank-credit.html">☆</button></a>
      <a class="chub-item" href="feed.html" target="_blank" data-href="feed.html"><span class="ci-txt">📡 The Feed</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('feed.html')" data-href="feed.html">☆</button></a>
      <a class="chub-item" href="chapters.html" target="_blank" data-href="chapters.html"><span class="ci-txt">📖 Chapters</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('chapters.html')" data-href="chapters.html">☆</button></a>
      <a class="chub-item" href="flow-chain.html" target="_blank" data-href="flow-chain.html"><span class="ci-txt">⛓ Capital-Flow Chain</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('flow-chain.html')" data-href="flow-chain.html">☆</button></a>
      <a class="chub-item" href="cot-extremes.html" target="_blank" data-href="cot-extremes.html"><span class="ci-txt">📋 COT Extremes</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cot-extremes.html')" data-href="cot-extremes.html">☆</button></a>
      <a class="chub-item" href="event-response.html" target="_blank" data-href="event-response.html"><span class="ci-txt">📅 Event Response</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('event-response.html')" data-href="event-response.html">☆</button></a>
      <a class="chub-item" href="market-review.html" target="_blank" data-href="market-review.html"><span class="ci-txt">🌐 Weekly Market Review (40 markets)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-review.html')" data-href="market-review.html">☆</button></a>
    </div>
  </div>

  <!-- Bots: Bot control, audit, performance, journals. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDbots">
    <button class="chub-btn" style="color:#14b8a6;border-color:rgba(20,184,166,.35)" onclick="chubToggleDD(event,'chubDDbots')">Bots ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="bot-config.html" target="_blank" data-href="bot-config.html"><span class="ci-txt">🤖 Bot Config</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bot-config.html')" data-href="bot-config.html">☆</button></a>
      <a class="chub-item" href="site-settings.html" target="_blank" data-href="site-settings.html"><span class="ci-txt">⚙ Site settings</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('site-settings.html')" data-href="site-settings.html">☆</button></a>
      <a class="chub-item" href="index.html" target="_blank" data-href="index.html"><span class="ci-txt">📋 Old front page (OI paste, journal, AI Analyse)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('index.html')" data-href="index.html">☆</button></a>
      <a class="chub-item" href="bot-config.html#tab-agents" target="_blank" data-href="bot-config.html#tab-agents"><span class="ci-txt">🕸 Agents &amp; switches</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bot-config.html#tab-agents')" data-href="bot-config.html#tab-agents">☆</button></a>
      <a class="chub-item" href="bot-config.html#tab-backtest" target="_blank" data-href="bot-config.html#tab-backtest"><span class="ci-txt">🖥 BT Monitor</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bot-config.html#tab-backtest')" data-href="bot-config.html#tab-backtest">☆</button></a>
      <a class="chub-item" href="bot-audit.html" target="_blank" data-href="bot-audit.html"><span class="ci-txt">📉 Bot Audit (live tearsheet)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bot-audit.html')" data-href="bot-audit.html">☆</button></a>
      <a class="chub-item" href="performance.html" target="_blank" data-href="performance.html"><span class="ci-txt">📊 Performance</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('performance.html')" data-href="performance.html">☆</button></a>
      <a class="chub-item" href="journal.html" target="_blank" data-href="journal.html"><span class="ci-txt">📒 Journal</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('journal.html')" data-href="journal.html">☆</button></a>
      <a class="chub-item" href="giveback.html" target="_blank" data-href="giveback.html"><span class="ci-txt">💸 Give-Back (exit quality)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('giveback.html')" data-href="giveback.html">☆</button></a>
      <a class="chub-item" href="telegram-v2.html" target="_blank" data-href="telegram-v2.html"><span class="ci-txt">📡 Telegram v2</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('telegram-v2.html')" data-href="telegram-v2.html">☆</button></a>
      <a class="chub-item" href="system-backtest.html" target="_blank" data-href="system-backtest.html"><span class="ci-txt">📊 System Backtest (every system + post-mortem)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-backtest.html')" data-href="system-backtest.html">☆</button></a>
      <a class="chub-item" href="desk-admin.html" target="_blank" data-href="desk-admin.html"><span class="ci-txt">🔑 Desk Terminal access (what the desk login sees)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-admin.html')" data-href="desk-admin.html">☆</button></a>
      <a class="chub-item" href="brief-config.html" target="_blank" data-href="brief-config.html"><span class="ci-txt">⚙ Morning Brief config</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('brief-config.html')" data-href="brief-config.html">☆</button></a>
      <a class="chub-item" href="cog-v2-engine.html" target="_blank" data-href="cog-v2-engine.html"><span class="ci-txt">⚙ COG v2</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-v2-engine.html')" data-href="cog-v2-engine.html">☆</button></a>
      <a class="chub-item" href="cog-signal-log.html" target="_blank" data-href="cog-signal-log.html"><span class="ci-txt">📝 COG Signal Log</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-signal-log.html')" data-href="cog-signal-log.html">☆</button></a>
      <a class="chub-item" href="backtest-viewer.html" target="_blank" data-href="backtest-viewer.html"><span class="ci-txt">▶ BT Viewer</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('backtest-viewer.html')" data-href="backtest-viewer.html">☆</button></a>
      <a class="chub-item" href="range-zones.html" target="_blank" data-href="range-zones.html"><span class="ci-txt">📊 Range Zones</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('range-zones.html')" data-href="range-zones.html">☆</button></a>
      <a class="chub-item" href="range-line-strategy.html" target="_blank" data-href="range-line-strategy.html"><span class="ci-txt">🎯 Range-Line</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('range-line-strategy.html')" data-href="range-line-strategy.html">☆</button></a>
      <a class="chub-item" href="oi-zones.html" target="_blank" data-href="oi-zones.html"><span class="ci-txt">🎯 OI Zones</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oi-zones.html')" data-href="oi-zones.html">☆</button></a>
      <a class="chub-item" href="pattern-lab.html" target="_blank" data-href="pattern-lab.html"><span class="ci-txt">📐 Pattern Lab (live pattern bot)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('pattern-lab.html')" data-href="pattern-lab.html">☆</button></a>
      <a class="chub-item" href="vumanchu-state.html" target="_blank" data-href="vumanchu-state.html"><span class="ci-txt">🎯 VuManChu State &amp; Forward Validation</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vumanchu-state.html')" data-href="vumanchu-state.html">☆</button></a>
      <a class="chub-item" href="vumanchu-chart.html" target="_blank" data-href="vumanchu-chart.html"><span class="ci-txt">〰️ VuManChu Pane → Image</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vumanchu-chart.html')" data-href="vumanchu-chart.html">☆</button></a>
      <a class="chub-item" href="forward-track.html" target="_blank" data-href="forward-track.html"><span class="ci-txt">📡 Forward-Track Fade</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forward-track.html')" data-href="forward-track.html">☆</button></a>
      <a class="chub-item" href="decision-lab.html" target="_blank" data-href="decision-lab.html"><span class="ci-txt">🧰 Decision Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('decision-lab.html')" data-href="decision-lab.html">☆</button></a>
      <a class="chub-item" href="backtest-exit-study.html" target="_blank" data-href="backtest-exit-study.html"><span class="ci-txt">🚪 Backtest Exit Study (TP/trail/time)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('backtest-exit-study.html')" data-href="backtest-exit-study.html">☆</button></a>
      <a class="chub-item" href="backtest-vmc.html" target="_blank" data-href="backtest-vmc.html"><span class="ci-txt">🌊 Backtest VMC Test (entry quality)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('backtest-vmc.html')" data-href="backtest-vmc.html">☆</button></a>
    </div>
  </div>

  <!-- Research: Research hub, open studies, underpowered results and backtests with no banked verdict. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDresearch">
    <button class="chub-btn" style="color:#f59e0b;border-color:rgba(245,158,11,.35)" onclick="chubToggleDD(event,'chubDDresearch')">Research ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="research.html" target="_blank" data-href="research.html"><span class="ci-txt">🧭 Research Hub (drop in, questions, rooms, tests, verdicts)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('research.html')" data-href="research.html">☆</button></a>
      <a class="chub-item" href="gold-line-system.html" target="_blank" data-href="gold-line-system.html"><span class="ci-txt">🥇 Gold line system (lines → gold entry → VWAP)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-line-system.html')" data-href="gold-line-system.html">☆</button></a>
      <a class="chub-item" href="jordan-line-system.html" target="_blank" data-href="jordan-line-system.html"><span class="ci-txt">🧭 Jordan line system: all assets (config, assets, portfolio, trades, steps)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('jordan-line-system.html')" data-href="jordan-line-system.html">☆</button></a>
      <a class="chub-item" href="line-system-backtest.html" target="_blank" data-href="line-system-backtest.html"><span class="ci-txt">📒 Line system backtest (trades, candles, CSV exports)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('line-system-backtest.html')" data-href="line-system-backtest.html">☆</button></a>
      <a class="chub-item" href="gold-night-range-backtest.html" target="_blank" data-href="gold-night-range-backtest.html"><span class="ci-txt">🌙 Gold night-range breakout backtest (NULL; trades, candles, CSV exports)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-night-range-backtest.html')" data-href="gold-night-range-backtest.html">☆</button></a>
      <a class="chub-item" href="gold-rolling-mae.html" target="_blank" data-href="gold-rolling-mae.html"><span class="ci-txt">🧥 Rolling MAE stop (Jordan window test)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-rolling-mae.html')" data-href="gold-rolling-mae.html">☆</button></a>
      <a class="chub-item" href="roe.html" target="_blank" data-href="roe.html"><span class="ci-txt">🔎 Research Opportunities (scanner questions, concept cards)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('roe.html')" data-href="roe.html">☆</button></a>
      <a class="chub-item" href="research-log.html" target="_blank" data-href="research-log.html"><span class="ci-txt">🗂 Research Log (what's been done)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('research-log.html')" data-href="research-log.html">☆</button></a>
      <a class="chub-item" href="yield-trigonometry-paper.html" target="_blank" data-href="yield-trigonometry-paper.html"><span class="ci-txt">📐 Paper: Trigonometry on yields (cycles, curve angles; underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-trigonometry-paper.html')" data-href="yield-trigonometry-paper.html">☆</button></a>
      <a class="chub-item" href="bias-evidence.html" target="_blank" data-href="bias-evidence.html"><span class="ci-txt">🔬 Bias Evidence (why each verdict holds)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('bias-evidence.html')" data-href="bias-evidence.html">☆</button></a>
      <a class="chub-item" href="evidence.html?filter=watched" target="_blank" data-href="evidence.html?filter=watched"><span class="ci-txt">👁 Setup Watch (watched findings)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('evidence.html?filter=watched')" data-href="evidence.html?filter=watched">☆</button></a>
      <a class="chub-item" href="market-sense.html" target="_blank" data-href="market-sense.html"><span class="ci-txt">🧪 Market-Sense Studies</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-sense.html')" data-href="market-sense.html">☆</button></a>
      <a class="chub-item" href="vol-layer-system.html" target="_blank" data-href="vol-layer-system.html"><span class="ci-txt">🧱 Vol-Layer System (research)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-layer-system.html')" data-href="vol-layer-system.html">☆</button></a>
      <a class="chub-item" href="futures-research.html" target="_blank" data-href="futures-research.html"><span class="ci-txt">📈 Futures Line Research (MAE/MFE at the vol lines, exhaustion + VWAP test)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('futures-research.html')" data-href="futures-research.html">☆</button></a>
      <a class="chub-item" href="tpo-research.html" target="_blank" data-href="tpo-research.html"><span class="ci-txt">▤ TPO Research (initial balance, order flow, candles)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('tpo-research.html')" data-href="tpo-research.html">☆</button></a>
      <a class="chub-item" href="forecaster-system.html" target="_blank" data-href="forecaster-system.html"><span class="ci-txt">🧱 Forecaster System (layer build)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecaster-system.html')" data-href="forecaster-system.html">☆</button></a>
      <a class="chub-item" href="portfolio-book.html" target="_blank" data-href="portfolio-book.html"><span class="ci-txt">📚 Portfolio Book (5 sleeves)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('portfolio-book.html')" data-href="portfolio-book.html">☆</button></a>
      <a class="chub-item" href="volatilityExhaustion/analysis-book.html" target="_blank" data-href="volatilityExhaustion/analysis-book.html"><span class="ci-txt">🌡 Vol-Exhaustion Book</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('volatilityExhaustion/analysis-book.html')" data-href="volatilityExhaustion/analysis-book.html">☆</button></a>
      <a class="chub-item" href="overnight-hold-real-costs.html" target="_blank" data-href="overnight-hold-real-costs.html"><span class="ci-txt">🌙 Overnight Hold (underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('overnight-hold-real-costs.html')" data-href="overnight-hold-real-costs.html">☆</button></a>
      <a class="chub-item" href="noise-area-momentum.html" target="_blank" data-href="noise-area-momentum.html"><span class="ci-txt">📶 Noise-area momentum (underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('noise-area-momentum.html')" data-href="noise-area-momentum.html">☆</button></a>
      <a class="chub-item" href="noise-area-build.html" target="_blank" data-href="noise-area-build.html"><span class="ci-txt">🧪 Noise-area strategy builder (1,440 designs)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('noise-area-build.html')" data-href="noise-area-build.html">☆</button></a>
      <a class="chub-item" href="noise-area-fx-book.html" target="_blank" data-href="noise-area-fx-book.html"><span class="ci-txt">💱 Noise-area FX, gold + 21-system book (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('noise-area-fx-book.html')" data-href="noise-area-fx-book.html">☆</button></a>
      <a class="chub-item" href="nq-forecast-target.html" target="_blank" data-href="nq-forecast-target.html"><span class="ci-txt">🎯 NQ forecast target (underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('nq-forecast-target.html')" data-href="nq-forecast-target.html">☆</button></a>
      <a class="chub-item" href="multi-spread-sleeve.html" target="_blank" data-href="multi-spread-sleeve.html"><span class="ci-txt">🎯 Multi-Spread Sleeve</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('multi-spread-sleeve.html')" data-href="multi-spread-sleeve.html">☆</button></a>
      <a class="chub-item" href="yield-spread.html" target="_blank" data-href="yield-spread.html"><span class="ci-txt">🎯 Yield-Spread</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-spread.html')" data-href="yield-spread.html">☆</button></a>
      <a class="chub-item" href="diversification.html" target="_blank" data-href="diversification.html"><span class="ci-txt">🔗 Book Explorer</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('diversification.html')" data-href="diversification.html">☆</button></a>
      <a class="chub-item" href="forecast-accuracy.html" target="_blank" data-href="forecast-accuracy.html"><span class="ci-txt">🎯 Forecast Accuracy</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-accuracy.html')" data-href="forecast-accuracy.html">☆</button></a>
      <a class="chub-item" href="forecast-coverage.html" target="_blank" data-href="forecast-coverage.html"><span class="ci-txt">📏 Band Coverage</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-coverage.html')" data-href="forecast-coverage.html">☆</button></a>
      <a class="chub-item" href="forecast-range-timeline.html" target="_blank" data-href="forecast-range-timeline.html"><span class="ci-txt">📏 Range Timeline (forecast vs realised)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-range-timeline.html')" data-href="forecast-range-timeline.html">☆</button></a>
      <a class="chub-item" href="vol-forecast-research.html" target="_blank" data-href="vol-forecast-research.html"><span class="ci-txt">🔬 Vol Forecast Research</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-forecast-research.html')" data-href="vol-forecast-research.html">☆</button></a>
      <a class="chub-item" href="vol-research-book.html" target="_blank" data-href="vol-research-book.html"><span class="ci-txt">📖 Vol Research Book</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-research-book.html')" data-href="vol-research-book.html">☆</button></a>
      <a class="chub-item" href="vol-research-inventory.html" target="_blank" data-href="vol-research-inventory.html"><span class="ci-txt">🗂 Vol Research Inventory</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-research-inventory.html')" data-href="vol-research-inventory.html">☆</button></a>
      <a class="chub-item" href="estimator-ab.html" target="_blank" data-href="estimator-ab.html"><span class="ci-txt">⚖️ Vol Estimator A/B</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('estimator-ab.html')" data-href="estimator-ab.html">☆</button></a>
      <a class="chub-item" href="vol-horse-race.html" target="_blank" data-href="vol-horse-race.html"><span class="ci-txt">🏇 Vol Horse Race</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-horse-race.html')" data-href="vol-horse-race.html">☆</button></a>
      <a class="chub-item" href="vol-forecast-bench.html" target="_blank" data-href="vol-forecast-bench.html"><span class="ci-txt">📐 σ Benchmark</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-forecast-bench.html')" data-href="vol-forecast-bench.html">☆</button></a>
      <a class="chub-item" href="sigma-fade-ab.html" target="_blank" data-href="sigma-fade-ab.html"><span class="ci-txt">🔬 σ Fade A/B</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('sigma-fade-ab.html')" data-href="sigma-fade-ab.html">☆</button></a>
      <a class="chub-item" href="cross-pair-research.html" target="_blank" data-href="cross-pair-research.html"><span class="ci-txt">🧭 Cross-Pair Research</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cross-pair-research.html')" data-href="cross-pair-research.html">☆</button></a>
      <a class="chub-item" href="forecast-analysis.html" target="_blank" data-href="forecast-analysis.html"><span class="ci-txt">📊 Level Analyser</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-analysis.html')" data-href="forecast-analysis.html">☆</button></a>
      <a class="chub-item" href="forecast-refresh.html" target="_blank" data-href="forecast-refresh.html"><span class="ci-txt">⟳ Data Refresh</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-refresh.html')" data-href="forecast-refresh.html">☆</button></a>
      <a class="chub-item" href="honest-forecast-harness.html" target="_blank" data-href="honest-forecast-harness.html"><span class="ci-txt">🔬 Honest Harness</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('honest-forecast-harness.html')" data-href="honest-forecast-harness.html">☆</button></a>
      <a class="chub-item" href="forecast-book-report.html" target="_blank" data-href="forecast-book-report.html"><span class="ci-txt">📄 Book Report</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-book-report.html')" data-href="forecast-book-report.html">☆</button></a>
      <a class="chub-item" href="forecaster-backtest.html" target="_blank" data-href="forecaster-backtest.html"><span class="ci-txt">📈 Forecaster BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecaster-backtest.html')" data-href="forecaster-backtest.html">☆</button></a>
      <a class="chub-item" href="vol-backtest.html" target="_blank" data-href="vol-backtest.html"><span class="ci-txt">📊 Vol BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-backtest.html')" data-href="vol-backtest.html">☆</button></a>
      <a class="chub-item" href="vol-backtest-v2.html" target="_blank" data-href="vol-backtest-v2.html"><span class="ci-txt">📊 Vol BT v2</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vol-backtest-v2.html')" data-href="vol-backtest-v2.html">☆</button></a>
      <a class="chub-item" href="weekly-vol-backtest.html" target="_blank" data-href="weekly-vol-backtest.html"><span class="ci-txt">📅 Weekly Vol BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('weekly-vol-backtest.html')" data-href="weekly-vol-backtest.html">☆</button></a>
      <a class="chub-item" href="rank-ic.html" target="_blank" data-href="rank-ic.html"><span class="ci-txt">🎯 Rank-IC</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('rank-ic.html')" data-href="rank-ic.html">☆</button></a>
      <a class="chub-item" href="book-stress.html" target="_blank" data-href="book-stress.html"><span class="ci-txt">🌊 Book Stress</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('book-stress.html')" data-href="book-stress.html">☆</button></a>
      <a class="chub-item" href="trend-v2.html" target="_blank" data-href="trend-v2.html"><span class="ci-txt">⚖️ Trend v2 σ-Sizing A/B</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trend-v2.html')" data-href="trend-v2.html">☆</button></a>
      <a class="chub-item" href="trend-flip-backtest.html" target="_blank" data-href="trend-flip-backtest.html"><span class="ci-txt">🔀 Trend-Flip BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trend-flip-backtest.html')" data-href="trend-flip-backtest.html">☆</button></a>
      <a class="chub-item" href="analysis.html" target="_blank" data-href="analysis.html"><span class="ci-txt">📊 Pattern Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('analysis.html')" data-href="analysis.html">☆</button></a>
      <a class="chub-item" href="strategy-lab.html" target="_blank" data-href="strategy-lab.html"><span class="ci-txt">🥊 Strategy Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('strategy-lab.html')" data-href="strategy-lab.html">☆</button></a>
      <a class="chub-item" href="range-level-edge.html" target="_blank" data-href="range-level-edge.html"><span class="ci-txt">📐 Range-Level Edge</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('range-level-edge.html')" data-href="range-level-edge.html">☆</button></a>
      <a class="chub-item" href="touches-backtest.html" target="_blank" data-href="touches-backtest.html"><span class="ci-txt">🧬 Touches Backtest</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('touches-backtest.html')" data-href="touches-backtest.html">☆</button></a>
      <a class="chub-item" href="forecast-replay.html" target="_blank" data-href="forecast-replay.html"><span class="ci-txt">📊 Forecast Replay</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-replay.html')" data-href="forecast-replay.html">☆</button></a>
      <a class="chub-item" href="cog-replay.html" target="_blank" data-href="cog-replay.html"><span class="ci-txt">📊 COG Replay</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-replay.html')" data-href="cog-replay.html">☆</button></a>
      <a class="chub-item" href="forecast-reversion.html" target="_blank" data-href="forecast-reversion.html"><span class="ci-txt">📈 Forecast Reversion</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-reversion.html')" data-href="forecast-reversion.html">☆</button></a>
      <a class="chub-item" href="fade-viewer.html" target="_blank" data-href="fade-viewer.html"><span class="ci-txt">🔍 Fade Viewer</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fade-viewer.html')" data-href="fade-viewer.html">☆</button></a>
      <a class="chub-item" href="reversal-study.html" target="_blank" data-href="reversal-study.html"><span class="ci-txt">↩️ Reversal-Point Research</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('reversal-study.html')" data-href="reversal-study.html">☆</button></a>
      <a class="chub-item" href="reversion-proof.html" target="_blank" data-href="reversion-proof.html"><span class="ci-txt">🔬 Reversion Proof</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('reversion-proof.html')" data-href="reversion-proof.html">☆</button></a>
      <a class="chub-item" href="reversal-fade.html" target="_blank" data-href="reversal-fade.html"><span class="ci-txt">🎯 Reversal-Fade Test</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('reversal-fade.html')" data-href="reversal-fade.html">☆</button></a>
      <a class="chub-item" href="cog-fade.html" target="_blank" data-href="cog-fade.html"><span class="ci-txt">🎯 COG-Fade Test</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-fade.html')" data-href="cog-fade.html">☆</button></a>
      <a class="chub-item" href="cog-level-poc.html" target="_blank" data-href="cog-level-poc.html"><span class="ci-txt">🎯 COG-Level POC</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-level-poc.html')" data-href="cog-level-poc.html">☆</button></a>
      <a class="chub-item" href="cog-reverse-engineer.html" target="_blank" data-href="cog-reverse-engineer.html"><span class="ci-txt">🔍 COG Reverse-Engineer</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog-reverse-engineer.html')" data-href="cog-reverse-engineer.html">☆</button></a>
      <a class="chub-item" href="forecast-style-fade.html" target="_blank" data-href="forecast-style-fade.html"><span class="ci-txt">🎯 Forecast-Style Fade</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('forecast-style-fade.html')" data-href="forecast-style-fade.html">☆</button></a>
      <a class="chub-item" href="pooled-fade.html" target="_blank" data-href="pooled-fade.html"><span class="ci-txt">📈 Pooled Fade</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('pooled-fade.html')" data-href="pooled-fade.html">☆</button></a>
      <a class="chub-item" href="fill-realism.html" target="_blank" data-href="fill-realism.html"><span class="ci-txt">🔬 Fill-Realism Ladder</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fill-realism.html')" data-href="fill-realism.html">☆</button></a>
      <a class="chub-item" href="honest-policy.html" target="_blank" data-href="honest-policy.html"><span class="ci-txt">📉 Honest-Policy Portfolio</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('honest-policy.html')" data-href="honest-policy.html">☆</button></a>
      <a class="chub-item" href="exhaustion-forecast.html" target="_blank" data-href="exhaustion-forecast.html"><span class="ci-txt">↩️ Exhaustion Forecast</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('exhaustion-forecast.html')" data-href="exhaustion-forecast.html">☆</button></a>
      <a class="chub-item" href="price-slowdown-lab.html" target="_blank" data-href="price-slowdown-lab.html"><span class="ci-txt">🐢 Price Slowdown Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('price-slowdown-lab.html')" data-href="price-slowdown-lab.html">☆</button></a>
      <a class="chub-item" href="impulse-range-lab.html" target="_blank" data-href="impulse-range-lab.html"><span class="ci-txt">🧭 Impulse Range Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('impulse-range-lab.html')" data-href="impulse-range-lab.html">☆</button></a>
      <a class="chub-item" href="trade-lab.html" target="_blank" data-href="trade-lab.html"><span class="ci-txt">🧪 Trade Lab (impulse/retracement)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trade-lab.html')" data-href="trade-lab.html">☆</button></a>
      <a class="chub-item" href="live-validation.html" target="_blank" data-href="live-validation.html"><span class="ci-txt">✅ Live Validation Harness</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('live-validation.html')" data-href="live-validation.html">☆</button></a>
      <a class="chub-item" href="entry-trigger-lab.html" target="_blank" data-href="entry-trigger-lab.html"><span class="ci-txt">🎯 Entry Trigger Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('entry-trigger-lab.html')" data-href="entry-trigger-lab.html">☆</button></a>
      <a class="chub-item" href="asia-npoc-confluence.html" target="_blank" data-href="asia-npoc-confluence.html"><span class="ci-txt">🧭 Asia NPOC Confluence</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('asia-npoc-confluence.html')" data-href="asia-npoc-confluence.html">☆</button></a>
      <a class="chub-item" href="asia-range-analysis.html" target="_blank" data-href="asia-range-analysis.html"><span class="ci-txt">📊 Asia Analysis</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('asia-range-analysis.html')" data-href="asia-range-analysis.html">☆</button></a>
      <a class="chub-item" href="asia-range-backtest.html" target="_blank" data-href="asia-range-backtest.html"><span class="ci-txt">📐 Asia Range BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('asia-range-backtest.html')" data-href="asia-range-backtest.html">☆</button></a>
      <a class="chub-item" href="range-fib-backtest.html" target="_blank" data-href="range-fib-backtest.html"><span class="ci-txt">📏 Range-Fib BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('range-fib-backtest.html')" data-href="range-fib-backtest.html">☆</button></a>
      <a class="chub-item" href="pivot-spike-backtest.html" target="_blank" data-href="pivot-spike-backtest.html"><span class="ci-txt">📍 Pivot Spike BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('pivot-spike-backtest.html')" data-href="pivot-spike-backtest.html">☆</button></a>
      <a class="chub-item" href="macro-equity-backtest.html" target="_blank" data-href="macro-equity-backtest.html"><span class="ci-txt">📊 Macro Eq BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macro-equity-backtest.html')" data-href="macro-equity-backtest.html">☆</button></a>
      <a class="chub-item" href="liquidity-gate-backtest.html" target="_blank" data-href="liquidity-gate-backtest.html"><span class="ci-txt">💧 Liq Gate BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('liquidity-gate-backtest.html')" data-href="liquidity-gate-backtest.html">☆</button></a>
      <a class="chub-item" href="nasdaq-threshold-backtest.html" target="_blank" data-href="nasdaq-threshold-backtest.html"><span class="ci-txt">🧮 NQ Threshold BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('nasdaq-threshold-backtest.html')" data-href="nasdaq-threshold-backtest.html">☆</button></a>
      <a class="chub-item" href="system-gold-macro.html" target="_blank" data-href="system-gold-macro.html"><span class="ci-txt">📊 P6 Gold Macro</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-gold-macro.html')" data-href="system-gold-macro.html">☆</button></a>
    </div>
  </div>

  <!-- Learn: Theory Lab, library, COG hub, explainers. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDlearn">
    <button class="chub-btn" style="color:#a78bfa;border-color:rgba(167,139,250,.35)" onclick="chubToggleDD(event,'chubDDlearn')">Learn ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="education-terminal.html" target="_blank" data-href="education-terminal.html"><span class="ci-txt">🏫 Education Terminal (everything to learn from, in one place)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('education-terminal.html')" data-href="education-terminal.html">☆</button></a>
      <a class="chub-item" href="ghost.html" target="_blank" data-href="ghost.html"><span class="ci-txt">👻 Meet Your Ghost (a copy of you trades 27 years)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ghost.html')" data-href="ghost.html">☆</button></a>
      <a class="chub-item" href="prophet.html" target="_blank" data-href="prophet.html"><span class="ci-txt">🔮 The Perfect Prophet (how a perfect record is made)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('prophet.html')" data-href="prophet.html">☆</button></a>
      <a class="chub-item" href="wall.html" target="_blank" data-href="wall.html"><span class="ci-txt">🧱 You Are the Wall (hedge options by hand)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('wall.html')" data-href="wall.html">☆</button></a>
      <a class="chub-item" href="tank.html" target="_blank" data-href="tank.html"><span class="ci-txt">🐟 The Tank (what happens when everyone copies)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('tank.html')" data-href="tank.html">☆</button></a>
      <a class="chub-item" href="thousand.html" target="_blank" data-href="thousand.html"><span class="ci-txt">👥 A Thousand Yous (same decisions, different luck)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('thousand.html')" data-href="thousand.html">☆</button></a>
      <a class="chub-item" href="theory-lab/" target="_blank" data-href="theory-lab/"><span class="ci-txt">🎓 Theory Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('theory-lab/')" data-href="theory-lab/">☆</button></a>
      <a class="chub-item" href="library.html" target="_blank" data-href="library.html"><span class="ci-txt">📚 Library (papers: search, read, listen)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('library.html')" data-href="library.html">☆</button></a>
      <a class="chub-item" href="paper-synthesis.html" target="_blank" data-href="paper-synthesis.html"><span class="ci-txt">🧬 Paper cross-analysis (every paper vs every other → system blueprints)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('paper-synthesis.html')" data-href="paper-synthesis.html">☆</button></a>
      <a class="chub-item" href="cog/hub.html" target="_blank" data-href="cog/hub.html"><span class="ci-txt">📊 COG Hub</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog/hub.html')" data-href="cog/hub.html">☆</button></a>
      <a class="chub-item" href="cog/state-checklist.html" target="_blank" data-href="cog/state-checklist.html"><span class="ci-txt">🧭 State Checklist (the 13 lessons as 11 states)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('cog/state-checklist.html')" data-href="cog/state-checklist.html">☆</button></a>
      <a class="chub-item" href="market-review.html#learn" target="_blank" data-href="market-review.html#learn"><span class="ci-txt">🎙 How Traders Think (podcast decodes)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-review.html#learn')" data-href="market-review.html#learn">☆</button></a>
      <a class="chub-item" href="primary-signal.html" target="_blank" data-href="primary-signal.html"><span class="ci-txt">🧭 The primary signal (explainer)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('primary-signal.html')" data-href="primary-signal.html">☆</button></a>
      <a class="chub-item" href="morning-replay.html" target="_blank" data-href="morning-replay.html"><span class="ci-txt">🎬 The Morning, Replayed (walk a stored desk run, step by step)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('morning-replay.html')" data-href="morning-replay.html">☆</button></a>
      <a class="chub-item" href="morning-sim.html" target="_blank" data-href="morning-sim.html"><span class="ci-txt">🖥️ The Morning, Live (sit at the desk in 3D while it reads the morning)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('morning-sim.html')" data-href="morning-sim.html">☆</button></a>
      <a class="chub-item" href="evidence-game.html" target="_blank" data-href="evidence-game.html"><span class="ci-txt">🃏 Believe It or Bin It (call the verdict on a real study before it opens)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('evidence-game.html')" data-href="evidence-game.html">☆</button></a>
      <a class="chub-item" href="evidence-galaxy.html" target="_blank" data-href="evidence-galaxy.html"><span class="ci-txt">🌌 The Evidence Galaxy (every banked test as a star you can fly to)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('evidence-galaxy.html')" data-href="evidence-galaxy.html">☆</button></a>
      <a class="chub-item" href="courtroom.html" target="_blank" data-href="courtroom.html"><span class="ci-txt">⚖️ The Courtroom (a banked study or a paper on trial, read from the book)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('courtroom.html')" data-href="courtroom.html">☆</button></a>
      <a class="chub-item" href="oracle-ledger.html" target="_blank" data-href="oracle-ledger.html"><span class="ci-txt">📒 The Oracle Ledger (every dated call on file and what was written down after)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('oracle-ledger.html')" data-href="oracle-ledger.html">☆</button></a>
      <a class="chub-item" href="market-radio.html" target="_blank" data-href="market-radio.html"><span class="ci-txt">📻 Market Radio (the live session as sound)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('market-radio.html')" data-href="market-radio.html">☆</button></a>
      <a class="chub-item" href="challenge-run.html" target="_blank" data-href="challenge-run.html"><span class="ci-txt">🎲 Challenge Run (a prop challenge on real past days; one breach ends it)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('challenge-run.html')" data-href="challenge-run.html">☆</button></a>
      <a class="chub-item" href="day-dna.html" target="_blank" data-href="day-dna.html"><span class="ci-txt">🧬 Day DNA (every trading day as a small creature; decoration)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('day-dna.html')" data-href="day-dna.html">☆</button></a>
      <a class="chub-item" href="who-moves-first.html" target="_blank" data-href="who-moves-first.html"><span class="ci-txt">🕸 Who Moves First (the lead-lag grid as a web of markets)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('who-moves-first.html')" data-href="who-moves-first.html">☆</button></a>
      <a class="chub-item" href="desk-day.html" target="_blank" data-href="desk-day.html"><span class="ci-txt">⏱ Desk Day (replay a real session, with what the macro drivers were doing)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('desk-day.html')" data-href="desk-day.html">☆</button></a>
      <a class="chub-item" href="drill.html" target="_blank" data-href="drill.html"><span class="ci-txt">🎯 The Drill</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('drill.html')" data-href="drill.html">☆</button></a>
      <a class="chub-item" href="discipline-map.html" target="_blank" data-href="discipline-map.html"><span class="ci-txt">🗺 Discipline Map</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('discipline-map.html')" data-href="discipline-map.html">☆</button></a>
      <a class="chub-item" href="repo-brick-map.html" target="_blank" data-href="repo-brick-map.html"><span class="ci-txt">🧩 Repo Brick Map</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('repo-brick-map.html')" data-href="repo-brick-map.html">☆</button></a>
    </div>
  </div>

  <!-- Null: Tested and failed: null, falsified or no edge. Kept so nobody re-tests them. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDnull">
    <button class="chub-btn" style="color:#ef4444;border-color:rgba(239,68,68,.35)" onclick="chubToggleDD(event,'chubDDnull')">∅ Null ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="band-fade.html" target="_blank" data-href="band-fade.html" style="opacity:.7"><span class="ci-txt">📏 Band Fade (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('band-fade.html')" data-href="band-fade.html">☆</button></a>
      <a class="chub-item" href="daily-open-fib.html" target="_blank" data-href="daily-open-fib.html" style="opacity:.7"><span class="ci-txt">🌙 Daily-open fib (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('daily-open-fib.html')" data-href="daily-open-fib.html">☆</button></a>
      <a class="chub-item" href="delta-at-line.html" target="_blank" data-href="delta-at-line.html" style="opacity:.7"><span class="ci-txt">▦ Delta at the lines (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('delta-at-line.html')" data-href="delta-at-line.html">☆</button></a>
      <a class="chub-item" href="spread-episodes.html" target="_blank" data-href="spread-episodes.html" style="opacity:.7"><span class="ci-txt">🔀 Spread-turn episodes (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('spread-episodes.html')" data-href="spread-episodes.html">☆</button></a>
      <a class="chub-item" href="trend-basket.html" target="_blank" data-href="trend-basket.html" style="opacity:.7"><span class="ci-txt">📈 Trend Basket (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trend-basket.html')" data-href="trend-basket.html">☆</button></a>
      <a class="chub-item" href="trade-decision-engine.html" target="_blank" data-href="trade-decision-engine.html" style="opacity:.7"><span class="ci-txt">🎯 Trade Decision (zones null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trade-decision-engine.html')" data-href="trade-decision-engine.html">☆</button></a>
      <a class="chub-item" href="trade-cards.html" target="_blank" data-href="trade-cards.html" style="opacity:.7"><span class="ci-txt">🃏 Trade Cards (zones null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trade-cards.html')" data-href="trade-cards.html">☆</button></a>
      <a class="chub-item" href="upcoming-trades.html" target="_blank" data-href="upcoming-trades.html" style="opacity:.7"><span class="ci-txt">📋 Upcoming Trades (zones null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('upcoming-trades.html')" data-href="upcoming-trades.html">☆</button></a>
      <a class="chub-item" href="continuation-fade-ticker.html" target="_blank" data-href="continuation-fade-ticker.html" style="opacity:.7"><span class="ci-txt">📡 Continuation/Fade (zones null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('continuation-fade-ticker.html')" data-href="continuation-fade-ticker.html">☆</button></a>
      <a class="chub-item" href="dax-ifo.html" target="_blank" data-href="dax-ifo.html" style="opacity:.7"><span class="ci-txt">🇩🇪 DAX IFO (null, toolkit CSVs)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('dax-ifo.html')" data-href="dax-ifo.html">☆</button></a>
      <a class="chub-item" href="ema9-vwap-backtest.html" target="_blank" data-href="ema9-vwap-backtest.html" style="opacity:.7"><span class="ci-txt">✂ EMA9 × VWAP trade book (null + underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('ema9-vwap-backtest.html')" data-href="ema9-vwap-backtest.html">☆</button></a>
      <a class="chub-item" href="credit-stress.html" target="_blank" data-href="credit-stress.html" style="opacity:.7"><span class="ci-txt">🚦 Credit Stress (null gate)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('credit-stress.html')" data-href="credit-stress.html">☆</button></a>
      <a class="chub-item" href="econ-trend.html" target="_blank" data-href="econ-trend.html" style="opacity:.7"><span class="ci-txt">🌍 Econ Trend (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('econ-trend.html')" data-href="econ-trend.html">☆</button></a>
      <a class="chub-item" href="fx-factor-v2.html" target="_blank" data-href="fx-factor-v2.html" style="opacity:.7"><span class="ci-txt">📊 FX Factor Book v2 (underpowered)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fx-factor-v2.html')" data-href="fx-factor-v2.html">☆</button></a>
      <a class="chub-item" href="hurst-bench.html" target="_blank" data-href="hurst-bench.html" style="opacity:.7"><span class="ci-txt">🔬 Hurst A/B (dropped)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('hurst-bench.html')" data-href="hurst-bench.html">☆</button></a>
      <a class="chub-item" href="layer2-vol-audit.html" target="_blank" data-href="layer2-vol-audit.html" style="opacity:.7"><span class="ci-txt">🔬 Layer 2 Vol Audit (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('layer2-vol-audit.html')" data-href="layer2-vol-audit.html">☆</button></a>
      <a class="chub-item" href="macro-direction.html" target="_blank" data-href="macro-direction.html" style="opacity:.7"><span class="ci-txt">🧭 Macro Direction (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macro-direction.html')" data-href="macro-direction.html">☆</button></a>
      <a class="chub-item" href="max-copier-backtest.html" target="_blank" data-href="max-copier-backtest.html" style="opacity:.7"><span class="ci-txt">🧺 Max Copier BT (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('max-copier-backtest.html')" data-href="max-copier-backtest.html">☆</button></a>
      <a class="chub-item" href="poi-reaction-backtest.html" target="_blank" data-href="poi-reaction-backtest.html" style="opacity:.7"><span class="ci-txt">🎯 POI-Reaction BT (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('poi-reaction-backtest.html')" data-href="poi-reaction-backtest.html">☆</button></a>
      <a class="chub-item" href="range-ext-backtest.html" target="_blank" data-href="range-ext-backtest.html" style="opacity:.7"><span class="ci-txt">📏 Range-Ext BT brain (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('range-ext-backtest.html')" data-href="range-ext-backtest.html">☆</button></a>
      <a class="chub-item" href="residual-reversion.html" target="_blank" data-href="residual-reversion.html" style="opacity:.7"><span class="ci-txt">🔁 Residual Reversion (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('residual-reversion.html')" data-href="residual-reversion.html">☆</button></a>
      <a class="chub-item" href="sltp-distribution.html" target="_blank" data-href="sltp-distribution.html" style="opacity:.7"><span class="ci-txt">🎯 SL/TP Distribution (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('sltp-distribution.html')" data-href="sltp-distribution.html">☆</button></a>
      <a class="chub-item" href="trend-ema-ab.html" target="_blank" data-href="trend-ema-ab.html" style="opacity:.7"><span class="ci-txt">📈 EMA vs Momentum A/B (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trend-ema-ab.html')" data-href="trend-ema-ab.html">☆</button></a>
      <a class="chub-item" href="vwap-reversion.html" target="_blank" data-href="vwap-reversion.html" style="opacity:.7"><span class="ci-txt">📉 VWAP Reversion BT (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vwap-reversion.html')" data-href="vwap-reversion.html">☆</button></a>
      <a class="chub-item" href="zscore-v2.html" target="_blank" data-href="zscore-v2.html" style="opacity:.7"><span class="ci-txt">⚡ Yield Z-Score v2 (null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('zscore-v2.html')" data-href="zscore-v2.html">☆</button></a>
    </div>
  </div>

  <!-- Retired: Superseded by a newer page or version, moved, or abandoned. Nothing is deleted. (restructured 2026-11-15, plans/archive/NAV_REVIEW_2026-11-15.md) -->
  <div class="chub-dd" id="chubDDretired">
    <button class="chub-btn" style="color:#6b7280;border-color:rgba(107,114,128,.35)" onclick="chubToggleDD(event,'chubDDretired')">🗃 Retired ▾</button>
    <div class="chub-menu">
      <a class="chub-item" href="correlations.html" target="_blank" data-href="correlations.html" style="opacity:.7"><span class="ci-txt">⬡ Corr Lab (→ Desk Terminal)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('correlations.html')" data-href="correlations.html">☆</button></a>
      <a class="chub-item" href="hub.html" target="_blank" data-href="hub.html" style="opacity:.7"><span class="ci-txt">⬡ Risk Hub (old link index)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('hub.html')" data-href="hub.html">☆</button></a>
      <a class="chub-item" href="trend.html" target="_blank" data-href="trend.html" style="opacity:.7"><span class="ci-txt">📈 Trend-Following (→ Trend v2)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('trend.html')" data-href="trend.html">☆</button></a>
      <a class="chub-item" href="system-fx-carry.html" target="_blank" data-href="system-fx-carry.html" style="opacity:.7"><span class="ci-txt">📊 P4 JPY Spot Proxy (→ Carry Factor)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-fx-carry.html')" data-href="system-fx-carry.html">☆</button></a>
      <a class="chub-item" href="system-fx-momentum.html" target="_blank" data-href="system-fx-momentum.html" style="opacity:.7"><span class="ci-txt">📊 P5 FX Momentum (→ Trend Basket)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-fx-momentum.html')" data-href="system-fx-momentum.html">☆</button></a>
      <a class="chub-item" href="backtest.html" target="_blank" data-href="backtest.html" style="opacity:.7"><span class="ci-txt">📈 Backtest Engine (legacy)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('backtest.html')" data-href="backtest.html">☆</button></a>
      <a class="chub-item" href="claude-backtest.html" target="_blank" data-href="claude-backtest.html" style="opacity:.7"><span class="ci-txt">🔬 Claude BT (→ Strategy Lab)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('claude-backtest.html')" data-href="claude-backtest.html">☆</button></a>
      <a class="chub-item" href="overnight-hold-backtest.html" target="_blank" data-href="overnight-hold-backtest.html" style="opacity:.7"><span class="ci-txt">🌙 Overnight Hold BT (old costs)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('overnight-hold-backtest.html')" data-href="overnight-hold-backtest.html">☆</button></a>
      <a class="chub-item" href="fx-vol-carry-backtest.html" target="_blank" data-href="fx-vol-carry-backtest.html" style="opacity:.7"><span class="ci-txt">📊 FX Vol Carry BT (unbanked)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('fx-vol-carry-backtest.html')" data-href="fx-vol-carry-backtest.html">☆</button></a>
      <a class="chub-item" href="liquidity-net-regression.html" target="_blank" data-href="liquidity-net-regression.html" style="opacity:.7"><span class="ci-txt">🌊 Net Liquidity Regression (unbanked)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('liquidity-net-regression.html')" data-href="liquidity-net-regression.html">☆</button></a>
      <a class="chub-item" href="regime.html" target="_blank" data-href="regime.html" style="opacity:.7"><span class="ci-txt">🧭 Regime, US quadrant only (→ Asset Bias: all eight economies)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('regime.html')" data-href="regime.html">☆</button></a>
      <a class="chub-item" href="regime-viewer.html" target="_blank" data-href="regime-viewer.html" style="opacity:.7"><span class="ci-txt">🔍 Regime Viewer, HMM bot (bot off; → Asset Bias price state)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('regime-viewer.html')" data-href="regime-viewer.html">☆</button></a>
      <a class="chub-item" href="regime-backtest.html" target="_blank" data-href="regime-backtest.html" style="opacity:.7"><span class="ci-txt">⚡ Regime BT, HMM bot (regime-picks-rule: null)</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('regime-backtest.html')" data-href="regime-backtest.html">☆</button></a>
      <a class="chub-item" href="credit-leadlag.html" target="_blank" data-href="credit-leadlag.html" style="opacity:.7"><span class="ci-txt">🚨 Credit Lead-Lag</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('credit-leadlag.html')" data-href="credit-leadlag.html">☆</button></a>
      <a class="chub-item" href="global-liquidity.html" target="_blank" data-href="global-liquidity.html" style="opacity:.7"><span class="ci-txt">🌊 Global Liq</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('global-liquidity.html')" data-href="global-liquidity.html">☆</button></a>
      <a class="chub-item" href="gold-backtest.html" target="_blank" data-href="gold-backtest.html" style="opacity:.7"><span class="ci-txt">📊 Gold BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-backtest.html')" data-href="gold-backtest.html">☆</button></a>
      <a class="chub-item" href="gold-lab.html" target="_blank" data-href="gold-lab.html" style="opacity:.7"><span class="ci-txt">🔬 Gold Lab</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-lab.html')" data-href="gold-lab.html">☆</button></a>
      <a class="chub-item" href="gold-miner-arb.html" target="_blank" data-href="gold-miner-arb.html" style="opacity:.7"><span class="ci-txt">⛏️ Gold/GDX Arb</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('gold-miner-arb.html')" data-href="gold-miner-arb.html">☆</button></a>
      <a class="chub-item" href="liquidity-backtest.html" target="_blank" data-href="liquidity-backtest.html" style="opacity:.7"><span class="ci-txt">💧 Liq Levels BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('liquidity-backtest.html')" data-href="liquidity-backtest.html">☆</button></a>
      <a class="chub-item" href="liquidity-pulse.html" target="_blank" data-href="liquidity-pulse.html" style="opacity:.7"><span class="ci-txt">💧 Liq Pulse</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('liquidity-pulse.html')" data-href="liquidity-pulse.html">☆</button></a>
      <a class="chub-item" href="macro-conditioner.html" target="_blank" data-href="macro-conditioner.html" style="opacity:.7"><span class="ci-txt">🌡️ Macro Conditioner</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macro-conditioner.html')" data-href="macro-conditioner.html">☆</button></a>
      <a class="chub-item" href="macrofx-decision-backtest.html" target="_blank" data-href="macrofx-decision-backtest.html" style="opacity:.7"><span class="ci-txt">🧠 Decision Engine BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macrofx-decision-backtest.html')" data-href="macrofx-decision-backtest.html">☆</button></a>
      <a class="chub-item" href="macrofx-zone-backtest.html" target="_blank" data-href="macrofx-zone-backtest.html" style="opacity:.7"><span class="ci-txt">🎯 Decision-Zone BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('macrofx-zone-backtest.html')" data-href="macrofx-zone-backtest.html">☆</button></a>
      <a class="chub-item" href="multi-factor-book.html" target="_blank" data-href="multi-factor-book.html" style="opacity:.7"><span class="ci-txt">🧱 Multi-Factor Book</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('multi-factor-book.html')" data-href="multi-factor-book.html">☆</button></a>
      <a class="chub-item" href="mve.html" target="_blank" data-href="mve.html" style="opacity:.7"><span class="ci-txt">⚖️ Market Valuation</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('mve.html')" data-href="mve.html">☆</button></a>
      <a class="chub-item" href="nasdaq-liquidity-continuation.html" target="_blank" data-href="nasdaq-liquidity-continuation.html" style="opacity:.7"><span class="ci-txt">📈 NQ Liq BT</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('nasdaq-liquidity-continuation.html')" data-href="nasdaq-liquidity-continuation.html">☆</button></a>
      <a class="chub-item" href="nasdaq-macro-lead.html" target="_blank" data-href="nasdaq-macro-lead.html" style="opacity:.7"><span class="ci-txt">🧭 NQ Macro Lead</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('nasdaq-macro-lead.html')" data-href="nasdaq-macro-lead.html">☆</button></a>
      <a class="chub-item" href="nasdaq-threshold-engine.html" target="_blank" data-href="nasdaq-threshold-engine.html" style="opacity:.7"><span class="ci-txt">📡 NQ Gate Live</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('nasdaq-threshold-engine.html')" data-href="nasdaq-threshold-engine.html">☆</button></a>
      <a class="chub-item" href="news-exhaustion.html" target="_blank" data-href="news-exhaustion.html" style="opacity:.7"><span class="ci-txt">🗞️ News-Exhaustion</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('news-exhaustion.html')" data-href="news-exhaustion.html">☆</button></a>
      <a class="chub-item" href="system-credit-equity.html" target="_blank" data-href="system-credit-equity.html" style="opacity:.7"><span class="ci-txt">📊 P2 Credit-Equity</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-credit-equity.html')" data-href="system-credit-equity.html">☆</button></a>
      <a class="chub-item" href="system-fx-carry-factor.html" target="_blank" data-href="system-fx-carry-factor.html" style="opacity:.7"><span class="ci-txt">💱 FX Carry Factor</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-fx-carry-factor.html')" data-href="system-fx-carry-factor.html">☆</button></a>
      <a class="chub-item" href="system-yield-curve.html" target="_blank" data-href="system-yield-curve.html" style="opacity:.7"><span class="ci-txt">📊 P3 Yield Curve</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('system-yield-curve.html')" data-href="system-yield-curve.html">☆</button></a>
      <a class="chub-item" href="vix-vol-carry-backtest.html" target="_blank" data-href="vix-vol-carry-backtest.html" style="opacity:.7"><span class="ci-txt">🌋 VIX Vol-Carry</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('vix-vol-carry-backtest.html')" data-href="vix-vol-carry-backtest.html">☆</button></a>
      <a class="chub-item" href="yield-coupling-real.html" target="_blank" data-href="yield-coupling-real.html" style="opacity:.7"><span class="ci-txt">🏦 Real DE–US Yields</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-coupling-real.html')" data-href="yield-coupling-real.html">☆</button></a>
      <a class="chub-item" href="yield-coupling.html" target="_blank" data-href="yield-coupling.html" style="opacity:.7"><span class="ci-txt">🧲 Yield Coupling</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('yield-coupling.html')" data-href="yield-coupling.html">☆</button></a>
      <a class="chub-item" href="zscore-backtest.html" target="_blank" data-href="zscore-backtest.html" style="opacity:.7"><span class="ci-txt">⚡ Yield Z-Score</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav('zscore-backtest.html')" data-href="zscore-backtest.html">☆</button></a>
    </div>
  </div>

  <div id="chubSearch"><input id="chubSearchIn" type="search" placeholder="Search pages  ( / )" autocomplete="off" spellcheck="false" aria-label="Search pages"><button type="button" id="chubLatestBtn" title="The pages changed most recently">🕘 Latest</button><div id="chubSearchRes"></div></div>
  <button id="chubHealthBtn" onclick="chubHealthOpen()" title="Data Map — every data feed, where it is used and when it last updated"><span class="chd"></span>🗄 Data Map<span class="chn"></span></button>
  <button id="scratchBtn" onclick="scratchOpen()" title="Personal notes, synced across devices">📝 Notes</button>
  <button id="navEditBtn" onclick="navEditOpen()" title="Drag shortcuts between categories">✏️ Edit Nav</button>

`;
  }


/* ── Data Map pill ───────────────────────────────────────────────────────────
   The nav's door into the 🗄 Data Map (js/dataMap.js): every feed, what it is for,
   where it is used and when it last updated. The pill itself stays a glance -- a dot
   coloured by the worst feed that needs eyes, and a count only when there is one.

   Staleness here was never a missing flag -- /api/cvol knew EVZ had been dead for 570
   days and the brief narrated it anyway. It was a flag nobody looked at, so the dot is
   on every page the hub is on. A static file or a cache still loading after a deploy
   never colours it: a badge that is always amber is a badge nobody reads. */
var CHUB_HEALTH_COLOUR = { current: '#10b981', behind: '#f59e0b', stale: '#f87171', dead: '#ef4444', loading: '#64748b', file: '#64748b', untracked: '#64748b' };

// On window: js/dataMap.js repaints the pill with the fresher summary it loads.
window.chubHealthPaint = function (sm) {
  var b = document.getElementById('chubHealthBtn');
  if (!b || !sm) return;
  var c = CHUB_HEALTH_COLOUR[sm.worst] || '#64748b';
  var alarm = sm.needsEyes > 0;
  b.querySelector('.chd').style.background = alarm ? c : (sm.worst === 'current' ? '#10b981' : '#64748b');
  var n = b.querySelector('.chn'); n.textContent = alarm ? sm.needsEyes : ''; n.style.background = c;
  b.classList.toggle('alarm', alarm);
  b.style.borderColor = alarm ? c + '66' : '';
  b.title = 'Data Map — ' + (sm.text || 'every data feed, where it is used and when it last updated');
};

// On window, not a bare declaration: this file is one big IIFE, so an inline onclick
// cannot see a local function. Every other handler here is assigned the same way.
window.chubHealthLoad = function () {
  fetch('/api/data-catalogue?summary=1').then(function (r) { return r.json(); }).then(function (j) {
    if (j && j.ok) window.chubHealthPaint(j.summary);
  }).catch(function () { /* the pill just stays grey */ });
};

// The map is ~20KB nobody needs until they ask, so it is fetched on the first click.
window.chubHealthOpen = function () {
  var go = function () { window.openDataMap(); };
  if (window.openDataMap) return go();
  var s = document.createElement('script');
  s.src = 'js/dataMap.js'; s.onload = go;
  document.head.appendChild(s);
};

  try { window.chubHealthLoad(); } catch (e) { /* the pill stays grey */ }

  if (!document.getElementById('navEditOverlay')) {
    document.body.insertAdjacentHTML('beforeend', `
<div id="navEditOverlay" onclick="if(event.target===this)navEditClose()">
  <div id="navEditModal">
    <div id="navEditHead">
      <h3>Edit Nav</h3>
      <span id="navEditHint">Drag shortcuts to reorder or move to another category · saves to your account, same layout on every device</span>
    </div>
    <div id="navEditBody"></div>
    <div id="navEditFoot">
      <button class="ne-btn danger" onclick="navEditReset()">Reset to Default</button>
      <button class="ne-btn" onclick="navEditClose()">Cancel</button>
      <button class="ne-btn primary" id="navEditSaveBtn" onclick="navEditSave()">Save</button>
    </div>
  </div>
</div>
`);
  }

  var FAV_KEY='macrofx_favs';
  var LAYOUT_CACHE_KEY='macrofx_nav_layout_cache';
  function cGet(){try{return JSON.parse(localStorage.getItem(FAV_KEY)||'[]')}catch(e){return[]}}
  function cSet(f){try{localStorage.setItem(FAV_KEY,JSON.stringify(f))}catch(e){}}

  window.chubToggleDD=function(e,id){
    e.stopPropagation();
    document.querySelectorAll('#commandHub .chub-dd.open').forEach(function(d){if(d.id!==id)d.classList.remove('open');});
    document.getElementById(id).classList.toggle('open');
  };
  document.addEventListener('click',function(){
    document.querySelectorAll('#commandHub .chub-dd.open').forEach(function(d){d.classList.remove('open');});
  });

  window.chubToggleFav=function(href){
    var f=cGet(),i=f.indexOf(href);
    if(i>=0)f.splice(i,1);else f.push(href);
    cSet(f);cStars();cFavs();
  };

  function cStars(){
    var f=cGet();
    document.querySelectorAll('#commandHub .chub-star[data-href]').forEach(function(b){
      var s=f.indexOf(b.dataset.href)>=0;
      b.textContent=s?'★':'☆';b.classList.toggle('starred',s);
    });
  }

  function cFavs(){
    var f=cGet();
    var dd=document.getElementById('chubFavDD');
    var menu=document.getElementById('chubFavMenu');
    if(!dd||!menu)return;
    if(!f.length){dd.style.display='none';return;}
    dd.style.display='inline-block';
    var data={};
    document.querySelectorAll('#commandHub .chub-dd:not(#chubFavDD) .chub-item[data-href]').forEach(function(a){
      var h=a.dataset.href;
      if(h&&!data[h]){var t=a.querySelector('.ci-txt');data[h]={href:h,text:t?t.textContent:h};}
    });
    menu.innerHTML=f.map(function(h){
      var d=data[h];if(!d)return'';
      return'<a class="chub-item" href="'+h+'" target="_blank" data-href="'+h+'"><span class="ci-txt">'+d.text+'</span><button class="chub-star starred" onclick="event.preventDefault();event.stopPropagation();chubToggleFav(\''+h+'\')" data-href="'+h+'">★</button></a>';
    }).filter(Boolean).join('');
  }

  // ── Reorganizable nav layout ────────────────────────────────────────────
  // The HTML above is the DEFAULT grouping. A user can drag shortcuts between
  // categories via "Edit Nav"; the resulting {category -> [href,...]} map is
  // saved to KV (server.js /api/nav-layout) so it follows the user across
  // browsers/devices, with a localStorage copy for instant paint + offline use.
  var CATS=['chubDDlive','chubDDvol','chubDDmacro','chubDDbots','chubDDresearch','chubDDlearn','chubDDnull','chubDDretired'];
  var CAT_META={
    chubDDlive:{label:'Live',color:'#10b981'},
    chubDDvol:{label:'Vol · FX · Gold',color:'#4f7df0'},
    chubDDmacro:{label:'Macro',color:'#06b6d4'},
    chubDDbots:{label:'Bots',color:'#14b8a6'},
    chubDDresearch:{label:'Research',color:'#f59e0b'},
    chubDDlearn:{label:'Learn',color:'#a78bfa'},
    chubDDnull:{label:'∅ Null',color:'#ef4444'},
    chubDDretired:{label:'🗃 Retired',color:'#6b7280'}
  };
  var NAV_LAYOUT_VERSION=2; // bump when the tabs are restructured; older saved layouts are then ignored once
  // Pages moved to another tab since layouts were first saved (see resolveLayout). Add a row with the next v when a page is retired or moved.
  var NAV_MOVES=[
    {v:1,href:'regime.html'},{v:1,href:'regime-viewer.html'},{v:1,href:'regime-backtest.html'} // 2026-12-19: retired, Asset Bias took over
  ];
  var NAV_MOVES_VERSION=1;
  var registry={};       // href -> {text}
  var defaultLayout={};  // catId -> [href,...] as hardcoded above
  var curLayout=null;    // catId -> [href,...] currently rendered

  function scrapeDefaults(){
    CATS.forEach(function(catId){
      var menu=document.querySelector('#'+catId+' .chub-menu');
      defaultLayout[catId]=[];
      if(!menu)return;
      menu.querySelectorAll('.chub-item[data-href]').forEach(function(a){
        var href=a.dataset.href;
        var t=a.querySelector('.ci-txt');
        registry[href]={text:t?t.textContent:href};
        defaultLayout[catId].push(href);
      });
    });
  }

  // Saved layout wins for hrefs it still knows about; any href that's new
  // (added to the page since the layout was last saved) or unrecognised in
  // the saved map falls back to its hardcoded default category.
  function resolveLayout(saved){
    // Restructure 2026-11-15 (plans/archive/NAV_REVIEW_2026-11-15.md): the tabs became Live / Vol·FX·Gold / Macro /
    // Bots / Research / Learn / Null / Retired. A layout saved before that (no _v, or an older _v) would put the
    // old 118-item Live tab straight back, so it is ignored once and the new defaults show. The next "Edit Nav"
    // save writes _v and from then on the owner's own placement wins again.
    if(saved&&saved._v!==NAV_LAYOUT_VERSION)saved=null;
    // Retirements after a layout was saved: a saved layout wins for pages it knows, so a page moved to another tab in the defaults would stay where
    // it was. Pages in NAV_MOVES are dropped from a layout saved before that move, once, so they fall to their new default tab; the rest of the
    // owner's layout is kept. The next save writes _m.
    if(saved&&(saved._m||0)<NAV_MOVES_VERSION){
      var moved={};NAV_MOVES.forEach(function(m){if(m.v>(saved._m||0))moved[m.href]=true;});
      var kept={_v:saved._v,_m:saved._m};
      CATS.forEach(function(catId){kept[catId]=(saved[catId]||[]).filter(function(h){return !moved[h];});});
      saved=kept;
    }
    var placed={},result={};
    CATS.forEach(function(catId){
      result[catId]=((saved&&saved[catId])||[]).filter(function(h){return registry[h]&&!placed[h];});
      result[catId].forEach(function(h){placed[h]=true;});
    });
    // A page new to the saved layout goes next to the page it follows in the default menu (e.g. Desk Run right after
    // Desk Atlas), when that page sits in the same tab; otherwise at the end of its tab. Appending every new page to the
    // end hid it under a long custom list (2026-11-03: the owner could not find Desk Run in Live).
    CATS.forEach(function(catId){
      var def=defaultLayout[catId];
      def.forEach(function(h,i){
        if(placed[h])return;
        var at=-1;
        for(var j=i-1;j>=0&&at<0;j--){var k=result[catId].indexOf(def[j]);if(k>=0)at=k+1;}
        if(at<0&&i===0)result[catId].unshift(h);else if(at<0)result[catId].push(h);else result[catId].splice(at,0,h);
        placed[h]=true;
      });
    });
    return result;
  }

  function itemHtml(href){
    var d=registry[href];if(!d)return'';
    return '<a class="chub-item" href="'+href+'" target="_blank" data-href="'+href+'"><span class="ci-txt">'+d.text+'</span><button class="chub-star" onclick="event.preventDefault();event.stopPropagation();chubToggleFav(\''+href.replace(/'/g,"\\'")+'\')" data-href="'+href+'">☆</button></a>';
  }

  function renderMenus(layout){
    curLayout=layout;
    CATS.forEach(function(catId){
      var menu=document.querySelector('#'+catId+' .chub-menu');
      if(!menu)return;
      menu.innerHTML=(layout[catId]||[]).map(itemHtml).join('');
    });
    cStars();cFavs();
  }

  function cacheLayout(l){try{localStorage.setItem(LAYOUT_CACHE_KEY,JSON.stringify(l))}catch(e){}}
  function cachedLayout(){try{return JSON.parse(localStorage.getItem(LAYOUT_CACHE_KEY)||'null')}catch(e){return null}}

  async function loadAndRender(){
    scrapeDefaults();
    renderMenus(resolveLayout(cachedLayout()));
    try{
      var r=await fetch('/api/nav-layout');
      var j=await r.json();
      if(j&&j.ok){
        renderMenus(resolveLayout(j.layout));
        cacheLayout(j.layout||null);
      }
    }catch(e){/* offline — keep cached/default rendering above */}
  }

  // ── Edit-mode modal (drag shortcuts between category columns) ───────────
  var dragEl=null;

  function buildEditBody(layout){
    var body=document.getElementById('navEditBody');
    body.innerHTML='';
    CATS.forEach(function(catId){
      var meta=CAT_META[catId];
      var col=document.createElement('div');
      col.className='ne-col';
      col.dataset.cat=catId;
      col.innerHTML='<div class="ne-col-hd" style="color:'+meta.color+'">'+meta.label+'</div><div class="ne-col-list"></div>';
      var list=col.querySelector('.ne-col-list');
      (layout[catId]||[]).forEach(function(href){
        var d=registry[href];if(!d)return;
        var it=document.createElement('div');
        it.className='ne-item';
        it.draggable=true;
        it.dataset.href=href;
        it.textContent=d.text;
        it.addEventListener('dragstart',function(e){
          dragEl=it;
          e.dataTransfer.effectAllowed='move';
          e.dataTransfer.setData('text/plain',href);
          setTimeout(function(){it.classList.add('dragging');},0);
        });
        it.addEventListener('dragend',function(){it.classList.remove('dragging');dragEl=null;});
        list.appendChild(it);
      });
      list.addEventListener('dragover',function(e){
        e.preventDefault();
        if(!dragEl)return;
        var after=Array.from(list.querySelectorAll('.ne-item:not(.dragging)')).find(function(el){
          var r=el.getBoundingClientRect();
          return e.clientY<r.top+r.height/2;
        });
        if(after)list.insertBefore(dragEl,after);
        else list.appendChild(dragEl);
      });
      body.appendChild(col);
    });
  }

  window.navEditOpen=function(){
    buildEditBody(curLayout||resolveLayout(null));
    document.getElementById('navEditOverlay').classList.add('open');
  };
  window.navEditClose=function(){
    document.getElementById('navEditOverlay').classList.remove('open');
  };
  window.navEditReset=function(){
    buildEditBody(defaultLayout);
  };
  window.navEditSave=async function(){
    var layout={_v:NAV_LAYOUT_VERSION,_m:NAV_MOVES_VERSION};
    document.querySelectorAll('#navEditBody .ne-col').forEach(function(col){
      layout[col.dataset.cat]=Array.from(col.querySelectorAll('.ne-item')).map(function(it){return it.dataset.href;});
    });
    renderMenus(layout);
    cacheLayout(layout);
    navEditClose();
    var btn=document.getElementById('navEditBtn');
    try{
      var r=await fetch('/api/nav-layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({layout:layout})});
      var j=await r.json();
      if(!j||!j.ok)throw new Error(j&&j.error||'save failed');
    }catch(e){
      console.error('[nav-layout] sync to server failed, saved locally only:',e);
      var orig=btn.textContent;
      btn.textContent='⚠️ synced locally only';
      btn.style.color='#ef4444';
      setTimeout(function(){btn.textContent=orig;btn.style.color='';},4000);
    }
  };

  // ── Search (2026-12-21, owner: "add a search to the command shortcut bar ... see date the files were added and modified") ──
  // Looks through every shortcut in the menus (by its label) and every other page of the site (by its title and file name).
  // Dates are git commit dates from js/navDates.json, fetched once on first use; without the file the search still works, with no dates.
  var chsDates=null,chsLoading=false,chsSort='match',chsSel=0,chsRows=[],chsTop=40;
  function chsEsc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function chsFile(href){var h=href.split('#')[0].split('?')[0];return /\/$/.test(h)?h+'index.html':h;}
  function chsLoad(done){
    if(chsDates||chsLoading)return;
    chsLoading=true;
    fetch('js/navDates.json').then(function(r){return r.ok?r.json():{files:{}};}).catch(function(){return{files:{}};})
      .then(function(j){chsDates=(j&&j.files)||{};chsLoading=false;done();});
  }
  function chsIndex(){
    var out=[],seen={};
    CATS.forEach(function(catId){
      ((curLayout&&curLayout[catId])||[]).forEach(function(href){
        var d=registry[href];if(!d||seen[chsFile(href)])return;
        seen[chsFile(href)]=true;
        out.push({href:href,file:chsFile(href),text:d.text,where:CAT_META[catId]?CAT_META[catId].label:''});
      });
    });
    Object.keys(chsDates||{}).forEach(function(f){
      if(seen[f])return;
      out.push({href:f,file:f,text:(chsDates[f][2]||f),where:'not in a menu'});
    });
    return out;
  }
  function chsRender(){
    var box=document.getElementById('chubSearchRes'),inp=document.getElementById('chubSearchIn');
    if(!box||!inp)return;
    var q=inp.value.trim().toLowerCase(),words=q?q.split(/\s+/):[];
    var rows=chsIndex().map(function(r){
      var dt=(chsDates&&chsDates[r.file])||null;
      r.added=dt?dt[0]:'';r.changed=dt?dt[1]:'';
      var hay=(r.text+' '+r.file).toLowerCase(),lab=r.text.toLowerCase();
      r.hit=words.every(function(w){return hay.indexOf(w)>=0;});
      r.rank=!q?0:(lab.indexOf(q)===0?0:lab.indexOf(q)>0?1:words.every(function(w){return lab.indexOf(w)>=0;})?2:3)+(r.where==='not in a menu'?4:0);
      return r;
    }).filter(function(r){return r.hit;});
    var mode=(!q&&chsSort==='match')?'added':chsSort;
    rows.sort(function(a,b){
      if(mode==='added')return (b.added||'').localeCompare(a.added||'')||a.text.localeCompare(b.text);
      if(mode==='changed')return (b.changed||'').localeCompare(a.changed||'')||a.text.localeCompare(b.text);
      return a.rank-b.rank||a.text.localeCompare(b.text);
    });
    var total=rows.length,cap=q?40:chsTop;rows=rows.slice(0,cap);chsRows=rows;if(chsSel>=rows.length)chsSel=0;
    var top=function(n){return '<button type="button" data-chstop="'+n+'" class="'+(chsTop===n?'on':'')+'">'+n+'</button>';};
    var btn=function(k,l){return '<button type="button" data-chs="'+k+'" class="'+(mode===k?'on':'')+'">'+l+'</button>';};
    box.innerHTML='<div class="chs-head"><span>'+(q?total+' found'+(total>40?', first 40 shown':''):(mode==='changed'?'Last changed pages':'Newest pages')+' · show '+top(10)+top(15)+top(40))+'</span><span style="margin-left:auto">sort</span>'+(q?btn('match','best match'):'')+btn('added','newest')+btn('changed','last changed')+'</div>'+
      (rows.length?rows.map(function(r,i){
        return '<a class="chs-row'+(i===chsSel?' sel':'')+'" href="'+chsEsc(r.href)+'" target="_blank"><span class="chs-t">'+chsEsc(r.text)+'</span><span class="chs-m">'+chsEsc(r.where)+' · '+chsEsc(r.file)+(r.added?' · added <b>'+r.added+'</b> · changed <b>'+r.changed+'</b>':(chsDates?' · no date held':' · loading dates'))+'</span></a>';
      }).join(''):'<div class="chs-none">No page matches.</div>');
    box.classList.add('open');
  }
  function chsOpen(){chsLoad(chsRender);chsRender();}
  function chsClose(){var b=document.getElementById('chubSearchRes');if(b)b.classList.remove('open');}
  document.addEventListener('input',function(e){if(e.target&&e.target.id==='chubSearchIn'){chsSel=0;chsOpen();}});
  document.addEventListener('focusin',function(e){if(e.target&&e.target.id==='chubSearchIn')chsOpen();});
  document.addEventListener('click',function(e){
    var t=e.target;
    if(t&&t.getAttribute&&t.getAttribute('data-chs')){e.preventDefault();e.stopPropagation();chsSort=t.getAttribute('data-chs');chsSel=0;chsRender();return;}
    if(t&&t.getAttribute&&t.getAttribute('data-chstop')){e.preventDefault();e.stopPropagation();chsTop=+t.getAttribute('data-chstop');chsSel=0;chsRender();return;}
    if(t&&t.id==='chubLatestBtn'){e.stopPropagation();var si=document.getElementById('chubSearchIn');if(si)si.value='';chsSort='changed';chsTop=15;chsSel=0;chsOpen();return;}
    if(t&&t.closest&&t.closest('#chubSearch'))return;
    chsClose();
  });
  document.addEventListener('keydown',function(e){
    var inp=document.getElementById('chubSearchIn');if(!inp)return;
    var el=document.activeElement,typing=el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable);
    if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();inp.focus();inp.select();return;}
    if(el!==inp)return;
    if(e.key==='Escape'){chsClose();inp.blur();}
    else if(e.key==='ArrowDown'){e.preventDefault();chsSel=Math.min(chsSel+1,chsRows.length-1);chsRender();}
    else if(e.key==='ArrowUp'){e.preventDefault();chsSel=Math.max(chsSel-1,0);chsRender();}
    else if(e.key==='Enter'&&chsRows[chsSel]){window.open(chsRows[chsSel].href,'_blank');}
  });

  document.addEventListener('DOMContentLoaded',loadAndRender);
})();
