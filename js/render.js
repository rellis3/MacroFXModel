// js/render.js: Draws the Dashboard (index.html): the confluence list, the pivots and every card, from the state the other Dashboard modules compute.
import { S } from './state.js';
import { getDigits, getPipSize, getConfluenceThreshold, fred, fmt, filterTradingDays, toMyfxbSym } from './utils.js';
import { TYPICAL_SPREADS, PAIRS } from './config.js';
import { calculateTierScores, computeDollarRegime, computeMacroRegime, computeBayesianScore } from './macro.js';
import { calculateVolRegime, calculateOTCForecast, calcPositionSize, calculateRiskSentiment, getForeignCurves, calculatePivots, calculateDivergence, computeDCCCorrelation } from './vol.js';
import { computeRegimeTransition, renderARMAAndTransition, computeARMAForecast } from './arma.js';
import { filterConfluences, enhanceConfluences, detectCrossSessionClusters, mergeCrossSources } from './confluences.js';
import { renderOISidebar } from './oi.js';
import { lessonLinkHTML } from './lessonLinks.js';
import { loadAndRenderCompass } from './compass.js';
import { renderSignalAndEntries } from './signal.js';
import { aiRenderCardOnUpdate } from './ai.js';
import { renderCOTCard, renderCOTCrossPair } from './cot.js';
import { sessionBadgeHTML } from './session.js';
import { eventRiskBadgeHTML, surpriseIndexHTML, getPairSurpriseScore } from './events.js';
import { buildMarketNarrative } from './market-narrative.js';
import { renderDecisionBanner } from '../DecisionEngine/decisionUI.js';
import { collectDecisionInputs } from '../DecisionEngine/decisionInputs.js';
import { runDecisionEngine } from '../DecisionEngine/decisionEngine.js';
import { getSuppressedLog, loadAlertCfg } from './alerts.js';
import { resolveEntry, getAllStats } from './winrate.js';

// Expose win-rate outcome resolution for inline onclick handlers
window._wrResolve = (id, outcome) => {
  if (!id) return;
  resolveEntry(id, outcome);
  window.renderAll?.();
};

let _confSortMode = (() => { try { return localStorage.getItem('conf_sort_mode') || 'stars'; } catch(e) { return 'stars'; } })();
window.setConfSortMode = (mode) => {
  _confSortMode = mode;
  try { localStorage.setItem('conf_sort_mode', mode); } catch(e) {}
  window.renderAll?.();
};

let _showAllZones = (() => { try { return localStorage.getItem('levelmap_show_all') === '1'; } catch(e) { return false; } })();
window.toggleShowAllZones = () => {
  _showAllZones = !_showAllZones;
  try { localStorage.setItem('levelmap_show_all', _showAllZones ? '1' : '0'); } catch(e) {}
  window.renderAll?.();
};

export function renderAll() {
  try {
    return renderAllInner();
  } catch (err) {
    console.error('Render error:', err);
    document.getElementById('mainContent').innerHTML = `
      <div class="card" style="border-color:var(--red);background:var(--red-bg)">
        <div style="color:var(--red);font-weight:600;font-size:14px;margin-bottom:8px">⚠️ Render error</div>
        <div style="color:var(--text2);font-size:12px;font-family:'DM Mono',monospace;line-height:1.6">${err.message}</div>
        <div style="color:var(--text3);font-size:11px;margin-top:10px">Try clearing localStorage and reloading: open dev tools (F12) → Application → Local Storage → Clear All</div>
        <details style="margin-top:10px;font-size:10px;color:var(--text3)">
          <summary style="cursor:pointer">Stack trace</summary>
          <pre style="font-size:10px;margin-top:8px;white-space:pre-wrap;font-family:'DM Mono',monospace">${err.stack || err.message}</pre>
        </details>
      </div>
    `;
  }
}

function getYesterdayLevels() {
  const bars = filterTradingDays(S.ohlcData[S.currentPair.symbol]?.values);
  if (!bars || bars.length < 2) return { high: null, low: null };
  return {
    high:  parseFloat(bars[1].high),
    low:   parseFloat(bars[1].low),
    open:  parseFloat(bars[1].open),
  };
}

function getPrevWeekLevels() {
  const bars = S.ohlc30m[S.currentPair.symbol]?.values;
  if (!bars?.length) return { high: null, low: null };

  function weekKey(bar) {
    const d = new Date(bar.datetime.replace(' ', 'T') + 'Z');
    const day = d.getUTCDay() || 7;
    const mon = new Date(d);
    mon.setUTCDate(d.getUTCDate() - (day - 1));
    return mon.toISOString().split('T')[0];
  }

  const weeks = {};
  bars.forEach(bar => {
    const wk = weekKey(bar);
    if (!weeks[wk]) weeks[wk] = { high: -Infinity, low: Infinity };
    const h = parseFloat(bar.high), l = parseFloat(bar.low);
    if (h > weeks[wk].high) weeks[wk].high = h;
    if (l < weeks[wk].low)  weeks[wk].low  = l;
  });

  const sorted = Object.keys(weeks).sort().reverse();
  if (sorted.length < 2) return { high: null, low: null };
  const prevWeek = weeks[sorted[1]];
  return {
    high: prevWeek.high,
    low:  prevWeek.low,
    weekDate: sorted[1],
  };
}

function getRoundNumberLevels(price, symbol) {
  if (!price) return [];
  const pipSize = getPipSize(symbol);
  const isGold   = symbol.includes('XAU');
  const isJPY    = symbol.includes('JPY');
  const isEquity = S.currentPair?.isEquity ?? false;
  const spacing  = isGold ? 5.0 : isEquity ? 50.0 : isJPY ? 0.5 : 0.005;
  const decPlcs  = isGold || isEquity ? 0 : isJPY ? 2 : 4;
  const base = Math.floor(price / spacing) * spacing;
  const levels = [];
  for (let i = -3; i <= 3; i++) {
    const lvl = parseFloat((base + i * spacing).toFixed(decPlcs));
    if (Math.abs(lvl - price) > 0.0001) levels.push(lvl);
  }
  return levels;
}

function getCalendarContext() {
  const now   = new Date();
  const day   = now.getDate();
  const month = now.getMonth();
  const dow   = now.getDay();
  const year  = now.getFullYear();

  const warnings = [];
  let level = 'none';

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  if (day >= daysInMonth - 3 && day <= daysInMonth) {
    warnings.push('📅 Month-end: pension/fund rebalancing flows dominant — reduce confluence conviction');
    level = 'caution';
  }

  let friCount = 0, thirdFriday = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(year, month, d).getDay() === 5) {
      friCount++;
      if (friCount === 3) { thirdFriday = d; break; }
    }
  }
  if (thirdFriday) {
    const opexFriDate   = new Date(year, month, thirdFriday);
    const opexMonDate   = new Date(opexFriDate); opexMonDate.setDate(thirdFriday - 4);
    const todayMidnight = new Date(year, month, day);
    if (todayMidnight >= opexMonDate && todayMidnight <= opexFriDate) {
      warnings.push('⚙️ OpEx week: gamma hedging flows may override technical setups — wait for clean breaks');
      level = level === 'none' ? 'caution' : 'warning';
    }
  }

  if ([2, 5, 8, 11].includes(month) && day >= daysInMonth - 7) {
    warnings.push('📊 Quarter-end: institutional rebalancing and window-dressing — expect erratic flows');
    level = 'warning';
  }

  return { warnings, level };
}

function renderAllInner() {
  const quote = window._latestQuote;
  if (!quote || !S.fredData) return; // not ready yet — another render fires once data arrives

  const tierData = calculateTierScores();
  const volRegime = calculateVolRegime();
  const otcForecast = calculateOTCForecast(
    filterTradingDays(S.ohlcData[S.currentPair.symbol]?.values),
    volRegime, tierData.totalScore, S.currentPair.symbol
  );
  // Attach GARCH hl_median from server forecast so deriveRangeUtil uses the
  // properly BM-scaled P50 range rather than falling back to ci68Range (1σ).
  const _GARCH_INSTRUMENT = {
    'EUR/USD': 'EURUSD', 'GBP/USD': 'GBPUSD', 'USD/JPY': 'USDJPY',
    'XAU/USD': 'GOLD',   'NAS100_USD': 'NQ',
  };
  const _garchInstr   = _GARCH_INSTRUMENT[S.currentPair.symbol];
  const _garchMedian  = _garchInstr ? S.garchForecast?.[_garchInstr]?.hl_median : null;
  if (otcForecast && _garchMedian) otcForecast.hl_median = _garchMedian;
  S.otcForecast = otcForecast;

  // Compute decision state once here so entry scanner and level map can both use it
  window._lastDecisionState = (() => {
    try { return runDecisionEngine(collectDecisionInputs(volRegime, otcForecast, quote)); }
    catch (_) { return null; }
  })();

  const pivots = calculatePivots();
  const asia = S.asiaRangeData[S.currentPair.symbol] || { today: null, yesterday: null, confluences: [] };
  const monday = S.mondayRangeData[S.currentPair.symbol] || { current: null, previous: null, confluences: [] };
  const sentiment = calculateRiskSentiment();
  const curves = getForeignCurves();

  let transitionRisk = null;
  const _trBars = filterTradingDays(S.ohlcData[S.currentPair.symbol]?.values);
  if (_trBars && _trBars.length >= 30) {
    const _trChron = [..._trBars].reverse();
    const _trTRs = [];
    for (let i = 1; i < _trChron.length; i++) {
      const h = parseFloat(_trChron[i].high), l = parseFloat(_trChron[i].low), pc = parseFloat(_trChron[i-1].close);
      _trTRs.push(Math.max(h-l, Math.abs(h-pc), Math.abs(l-pc)));
    }
    transitionRisk = computeRegimeTransition(_trTRs.reverse());
  }

  const divergence = calculateDivergence(tierData.totalScore, volRegime);

  const dccCorr = (() => {
    try { return computeDCCCorrelation(); } catch { return null; }
  })();

  const armaForecast = (() => {
    try { return computeARMAForecast(S.compassData[S.currentPair.symbol] || null); } catch(e) { return null; }
  })();

  const yesterdayLvls  = getYesterdayLevels();
  const prevWeekLvls   = getPrevWeekLevels();
  const roundNums      = getRoundNumberLevels(quote.price, S.currentPair.symbol);
  const calendarCtx    = getCalendarContext();

  // Approach direction from recent 5m bars (newest-first; index 0 = forming, 1 = last closed).
  const approachArrow = (() => {
    const bars = S.ohlc5m?.[S.currentPair.symbol]?.values;
    if (!bars || bars.length < 6) return '→';
    const gc = b => parseFloat(b.close ?? b.mid?.c ?? b.c);
    const r = gc(bars[1]);
    const o = gc(bars[Math.min(5, bars.length - 1)]);
    if (isNaN(r) || isNaN(o)) return '→';
    return r > o ? '↗' : r < o ? '↘' : '→';
  })();

  const macroBias = tierData.totalScore > 4 ? 'LONG' : tierData.totalScore < -4 ? 'SHORT' : 'NEUTRAL';
  const _rawSize      = calcPositionSize(tierData.totalScore, volRegime, transitionRisk);
  const _sessionConf  = S.sessionData?.confidence ?? 1.0;
  const _eventMult    = S.eventRisk?.sizeMult ?? 1.0;
  const positionSize  = Math.max(10, Math.round(_rawSize * _sessionConf * _eventMult));

  const _asiaConfs   = (asia.confluences   || []).map(c => ({...c, source: 'asia'}));
  const _mondayConfs = (monday.confluences || []).map(c => ({...c, source: 'monday'}));
  detectCrossSessionClusters(_asiaConfs, _mondayConfs, S.currentPair.symbol);
  const allConfluences = mergeCrossSources([..._asiaConfs, ..._mondayConfs], S.currentPair.symbol);
  const filtered = filterConfluences(allConfluences);
  const _keyLevels = {
    pdhHigh: yesterdayLvls.high ?? null,
    pdhLow:  yesterdayLvls.low  ?? null,
    pwhHigh: prevWeekLvls.high  ?? null,
    pwhLow:  prevWeekLvls.low   ?? null,
  };
  const enhanced = enhanceConfluences(filtered, quote.price, macroBias, pivots, volRegime, tierData.totalScore, _keyLevels);
  enhanced.sort((a, b) => {
    if (b.stars !== a.stars) return b.stars - a.stars;
    return a.distance - b.distance;
  });

  // Post-enhancement proximity filter: drop zones beyond 4× daily ATR from price.
  // This removes deep-extension fibs (-9.5 to -2, +2 to +10.5) that are structurally
  // valid confluences but have no practical trading relevance for the current session.
  // Also cap the displayed list to avoid overwhelming the level map.
  const _zoneWindowPips = volRegime.atrPips * 4;
  const _MAX_ZONES = 14;
  const _rawZoneCount = enhanced.length;
  const enhancedFiltered = _showAllZones
    ? enhanced.slice()
    : enhanced.filter(z => z.distance <= _zoneWindowPips).slice(0, _MAX_ZONES);
  const _zoneCountLabel = `${enhancedFiltered.length}${!_showAllZones && _rawZoneCount > enhancedFiltered.length ? ` / ${_rawZoneCount}` : ''}`;
  // Re-use `enhanced` reference downstream (avoids touching all template renders)
  enhanced.length = 0;
  enhancedFiltered.forEach(z => enhanced.push(z));

  const biasClass = macroBias === 'LONG' ? 'b-bull' : macroBias === 'SHORT' ? 'b-bear' : 'b-neu';
  const biasText = macroBias === 'LONG' ? '↑ ' : macroBias === 'SHORT' ? '↓ ' : '— ';
  const digits = getDigits(S.currentPair.symbol);
  const pipSize = getPipSize(S.currentPair.symbol);

  // New feature data
  const usdStrength   = S.usdStrength ?? null;
  const dollarRegime  = S.dollarRegime || computeDollarRegime();
  const pairSurprise  = getPairSurpriseScore();
  const sessionBadge  = sessionBadgeHTML(S.sessionData, quote.price);
  const eventBadge    = eventRiskBadgeHTML(S.eventRisk);
  const surpriseBadge = (S.surpriseIndex && Object.keys(S.surpriseIndex).length > 0)
    ? surpriseIndexHTML(S.surpriseIndex, pairSurprise) : '';

  // Vol impulse pill for display in header
  const volImpulsePill = (() => {
    const vi = volRegime.volImpulse;
    if (!vi) return '';
    const col = vi.bias === 'expanding' ? 'var(--red)' : vi.bias === 'contracting' ? 'var(--blue)' : 'var(--text3)';
    const icon = vi.bias === 'expanding' ? '↑' : vi.bias === 'contracting' ? '↓' : '→';
    return ` · Vol Impulse ${icon} ${vi.bias} (${vi.pct >= 0 ? '+' : ''}${vi.pct.toFixed(0)}%)`;
  })();

  // Dollar regime pill
  const dregPill = dollarRegime
    ? ` · DXY ${dollarRegime.label}`
    : '';

  // Macro quadrant regime (Goldilocks / Reflation / Stagflation / Deflation)
  const macroQuadrant = computeMacroRegime();
  S.macroQuadrant = macroQuadrant;

  const narrativePanel = buildMarketNarrative({
    tierData,
    volRegime,
    transitionRisk,
    sentiment,
    macroBias,
    session:       S.sessionData,
    positionSize,
    divergence,
    macroQuadrant,
    pair:          S.currentPair,
    calendarCtx,
    dollarRegime:  S.dollarRegime || computeDollarRegime(),
    otcForecast,
    armaForecast,
  });

  // Suppressed alerts banner — shows when suppressBlocked is on and there are silenced entries
  const suppressedBanner = (() => {
    try {
      const cfg = loadAlertCfg();
      if (!cfg.suppressBlocked) return '';
      const log = getSuppressedLog();
      if (!log.length) return `<div style="font-size:10px;color:var(--text3);background:var(--s2);border:1px solid var(--border);border-radius:6px;padding:5px 10px;margin-bottom:6px">🔇 Suppress NOT PERMITTED: on — no suppressions yet this session</div>`;
      const chips = log.slice(0, 5).map(r => {
        const dir = r.direction === 'long' ? '↑' : '↓';
        return `<span style="font-size:9px;padding:1px 6px;border-radius:4px;background:rgba(239,68,68,0.10);color:var(--red);border:1px solid rgba(239,68,68,0.25);white-space:nowrap">${r.sym} ${dir} ${r.price} — ${(r.decisionMode ?? 'BLOCKED').replace(/_/g,' ')}</span>`;
      }).join(' ');
      return `<div style="display:flex;align-items:center;gap:6px;font-size:10px;background:rgba(239,68,68,0.05);border:1px solid rgba(239,68,68,0.20);border-radius:6px;padding:5px 10px;margin-bottom:6px;flex-wrap:wrap">
        <span style="font-weight:700;color:var(--red);flex-shrink:0">🔇 ${log.length} suppressed</span>
        ${chips}
        <a href="backtest-viewer.html?source=decision" target="_blank" style="margin-left:auto;font-size:9px;color:var(--text3);text-decoration:none;flex-shrink:0">View audit →</a>
      </div>`;
    } catch { return ''; }
  })();

  const setupsHtml = `
    <div class="sec-lbl">
      Trade Setups
      <span class="sec-badge green">MULTI-LAYER</span>
      <span id="entryScannerCount" class="count-badge" style="display:none"></span>
    </div>
    <div class="hint" style="margin-bottom:8px">
      <strong>How entry stars work:</strong> ★ Fib confluence · +★ tight · +★ macro bias · +★ pivot · +★ OI wall · +★ signal aligned · +★ gamma flip / range boundary. Max 5★. More sources = higher probability.
    </div>
    <div id="entryScannerCard"></div>

    <div class="sec-lbl">
      Level Map
      <span class="sec-badge purple">TIER 2</span>
      <span class="count-badge" title="${!_showAllZones && _rawZoneCount > enhanced.length ? `${_rawZoneCount} total zones — ${_rawZoneCount - enhanced.length} removed (outside 4× ATR window or weak density)` : ''}">${_zoneCountLabel}</span>
      <span onclick="window.toggleShowAllZones()" style="cursor:pointer;font-size:10px;font-weight:500;color:${_showAllZones ? 'var(--orange,#f59e0b)' : 'var(--text3)'};margin-left:6px;user-select:none" title="${_showAllZones ? 'Showing all zones — click to filter to 4× ATR window' : 'Click to show all zones beyond 4× ATR window'}">${_showAllZones ? '▲ Filter' : '▼ Show all'}</span>
    </div>
    ${(() => {
      const ds = window._lastDecisionState;
      if (!ds || ds.mode === 'NO_TRADE') return ds ? `<div style="font-size:10px;color:var(--text3);background:var(--s2);border:1px solid var(--border);border-radius:6px;padding:5px 10px;margin-bottom:8px">⛔ Decision Engine: NO TRADE — ${ds.reasons[0] ?? 'conditions not met'}</div>` : '';
      const modeCol = ds.mode === 'TREND_CONTINUATION' ? 'var(--green)' : ds.mode === 'MEAN_REVERSION' ? 'var(--blue)' : ds.mode === 'EXHAUSTION' ? 'var(--red)' : '#f59e0b';
      const p = ds.permissions;
      const chips = [
        p.long     ? '<span style="color:var(--green);font-weight:700">↑L</span>' : '<span style="color:var(--text3);text-decoration:line-through">↑L</span>',
        p.short    ? '<span style="color:var(--red);font-weight:700">↓S</span>'   : '<span style="color:var(--text3);text-decoration:line-through">↓S</span>',
        p.breakout ? '<span style="color:#f59e0b;font-weight:700">BRK</span>'     : '<span style="color:var(--text3);text-decoration:line-through">BRK</span>',
        p.fade     ? '<span style="color:var(--blue);font-weight:700">FADE</span>': '<span style="color:var(--text3);text-decoration:line-through">FADE</span>',
      ].join(' · ');
      return `<div style="display:flex;align-items:center;gap:8px;font-size:10px;background:${modeCol}08;border:1px solid ${modeCol}33;border-radius:6px;padding:5px 10px;margin-bottom:8px;flex-wrap:wrap">
        <span style="font-weight:700;color:${modeCol}">${ds.mode.replace(/_/g,' ')}</span>
        <span style="color:var(--border2)">·</span>
        <span style="color:var(--text3)">${ds.participation}</span>
        <span style="color:var(--border2)">·</span>
        ${chips}
        <span style="color:var(--border2)">·</span>
        <span style="color:var(--text3)">Risk ${ds.riskMult.toFixed(2)}×</span>
      </div>`;
    })()}

    <div class="hint">
      <strong>How stars work:</strong> ★ Fib confluence · +★ tight · +★ macro bias · +★ pivot/OI · +★ PDH/PDL · +★ PWH/PWL · +★ daily Fib · +★ structural Fib · +★ RSI/WT divergence. Max 5★. Tight levels (🟢) overlap two sessions — highest-probability zones.
    </div>

    <div class="legend">
      <div class="lg-item"><div class="lg-bar green"></div>Tight (<${(getConfluenceThreshold(S.currentPair.symbol) * 0.1).toFixed(1)} ${S.currentPair.isEquity ? 'pts' : 'pips'})</div>
      <div class="lg-item"><div class="lg-bar orange"></div>Normal (<${getConfluenceThreshold(S.currentPair.symbol)} ${S.currentPair.isEquity ? 'pts' : 'pips'})</div>
      <div class="lg-item">📍 Asia · 🗓️ Monday</div>
    </div>

    <div class="conf-sort-bar">
      ${['stars','price','proximity'].map(m => `<button
        class="conf-sort-btn${_confSortMode === m ? ' active' : ''}"
        onclick="window.setConfSortMode('${m}')">${m === 'stars' ? '★ Stars' : m === 'price' ? '$ Price' : '📍 Proximity'}</button>`).join('')}
    </div>

    <div class="card">
      ${enhanced.length > 0 ? renderConfluences(sortConfluences(enhanced, _confSortMode), quote.price, pipSize, digits, tierData, approachArrow) :
        `<div class="empty-state">
          <div class="em-icon">🎯</div>
          <div>No confluences detected for this session.</div>
          <div style="font-size:11px;margin-top:5px">Asia/Monday session ranges may be too narrow, or OHLC data not yet loaded.</div>
        </div>`}
    </div>
  `;

  const html = `
<!-- SUPPRESSED ALERTS BANNER -->
${suppressedBanner}

<!-- DECISION ENGINE BANNER -->
<div id="decisionBannerCard"></div>

<!-- SESSION BADGE -->
${sessionBadge}

<!-- MARKET ANALYST NARRATIVE -->
${narrativePanel}

<!-- RISK SENTIMENT TRAFFIC LIGHT -->
<div class="risk-bar">
  <div class="risk-card ${sentiment.audjpy.status}">
    <div class="rc-light">${sentiment.audjpy.status === 'on' ? '🟢' : sentiment.audjpy.status === 'off' ? '🔴' : '🟡'}</div>
    <div class="rc-body">
      <div class="rc-title">AUD/JPY Carry</div>
      <div class="rc-status ${sentiment.audjpy.status}">${sentiment.audjpy.text}</div>
      <div class="rc-detail">${sentiment.audjpy.trend >= 0 ? '+' : ''}${sentiment.audjpy.trend.toFixed(2)}% — risk-on/off proxy</div>
    </div>
  </div>
  <div class="risk-card ${sentiment.hy.status}">
    <div class="rc-light">${sentiment.hy.status === 'on' ? '🟢' : sentiment.hy.status === 'off' ? '🔴' : '🟡'}</div>
    <div class="rc-body">
      <div class="rc-title">HY Credit Spreads</div>
      <div class="rc-status ${sentiment.hy.status}">${sentiment.hy.text}</div>
      <!-- Not "credit leads equities": credit-leads-equities is banked NULL (2026-10-19,
           22 years of Moody's spreads, 1-20 sessions, direction and vol). The two move
           in the same window; neither goes first. -->
      <div class="rc-detail">${sentiment.hy.change >= 0 ? '+' : ''}${sentiment.hy.change.toFixed(0)}bp — credit and equities move together</div>
    </div>
  </div>
  <div class="risk-card ${sentiment.composite}">
    <div class="rc-light">${sentiment.composite === 'on' ? '🟢' : sentiment.composite === 'off' ? '🔴' : '🟡'}</div>
    <div class="rc-body">
      <div class="rc-title">Composite Risk</div>
      <div class="rc-status ${sentiment.composite}">${sentiment.status}</div>
      <div class="rc-detail">${sentiment.text}</div>
    </div>
  </div>
</div>

<!-- DIVERGENCE FLAG -->
${divergence ? `
<div class="div-flag show">
  <div class="df-icon">⚠️</div>
  <div>
    <div class="df-title">${divergence.title}</div>
    <div class="df-text">${divergence.text}</div>
  </div>
</div>` : ''}

<!-- CALENDAR CONTEXT BANNER -->
${calendarCtx.warnings.length > 0 ? `
<div style="background:var(--amber-bg);border:1.5px solid var(--amber-bd);border-radius:var(--r);padding:9px 14px;margin-bottom:12px;display:flex;align-items:flex-start;gap:10px">
  <div style="font-size:18px;line-height:1;flex-shrink:0">🗓️</div>
  <div style="flex:1">
    ${calendarCtx.warnings.map(w => `<div style="font-size:11.5px;color:var(--amber);font-weight:500;line-height:1.5">${w}</div>`).join('')}
  </div>
</div>` : ''}

<div class="main-grid">

  <!-- LEFT COLUMN -->
  <div>
    <!-- HEADER CARD -->
    <div class="card card-lg">
      <div class="hd-top">
        <div>
          <div class="pair-title">${S.currentPair.isEquity ? S.currentPair.name : S.currentPair.symbol.split('/')[0] + '<span class="q">/</span>' + (S.currentPair.symbol.split('/')[1] || '')}</div>
          <div class="pair-meta">Vol: ${volRegime.regime} (${volRegime.percentile}th pct) · ATR ${volRegime.atrPips.toFixed(0)}${S.currentPair.isEquity ? 'pts' : 'p'}${volRegime.garch ? ' · GARCH ' + volRegime.garch.pips.toFixed(0) + (S.currentPair.isEquity ? 'pts' : 'p') + ' [68%: ' + volRegime.ci68Pips.toFixed(0) + (S.currentPair.isEquity ? 'pts' : 'p') + ']' : ''}${volImpulsePill}${dregPill} · ${tierData.agreeCount}/7 tiers agree${tierData.pcaActive ? ' · PCA on' : ''}</div>
          ${dccCorr ? `<div class="pair-meta" style="margin-top:2px;font-size:10px" title="DCC-GARCH: EWMA correlation of GARCH(1,1) residuals vs ${dccCorr.refSym}. Aligned = macro/USD driver; decoupled = pair-specific move.">${dccCorr.label}</div>` : ''}
          <div class="bias-badge ${biasClass}">${biasText}${macroBias} · ${Math.abs(tierData.totalScore) >= 9 ? 'HIGH' : Math.abs(tierData.totalScore) >= 5 ? 'MED' : 'LOW'} CONVICTION</div>
          ${(() => {
            const sym = S.currentPair.symbol;
            const rows = [];

            // SESSION QUALITY — OANDA live spread
            if (S.hasOanda) {
              const sd = S.spreadData[sym];
              if (sd && !sd.error && sd.spreadPips != null) {
                const cls = sd.classification;
                const dotCol = cls === 'EXTREME' ? 'var(--red)' : cls === 'WIDE' ? 'var(--amber)' : 'var(--green)';
                const note   = cls === 'EXTREME' ? ' — Do not enter, spread extreme'
                             : cls === 'WIDE'    ? ' — Spread elevated, consider waiting' : '';
                rows.push(`<div style="display:flex;align-items:center;gap:5px;margin-top:5px;flex-wrap:wrap">
                  <span style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:.06em">SESSION</span>
                  <span style="font-size:8px;color:${dotCol}">&#9679;</span>
                  <span style="font-size:10.5px;font-weight:700;color:${dotCol}">${cls}</span>
                  <span style="font-size:10px;color:var(--text3)">${sd.spreadPips.toFixed(1)} pip</span>
                  ${note ? `<span style="font-size:10px;color:${dotCol}">${note}</span>` : ''}
                </div>`);
              }
            }

            // RETAIL CROWD — Myfxbook sentiment
            if (S.hasMyfxbook) {
              const mfxKey = toMyfxbSym(sym);
              const sent   = S.myfxSentiment[mfxKey];
              if (sent && !sent.error) {
                const isContrarian = (macroBias === 'LONG'  && sent.sentiment === 'SHORT_HEAVY') ||
                                     (macroBias === 'SHORT' && sent.sentiment === 'LONG_HEAVY');
                const sigLabel = isContrarian
                  ? 'CONTRARIAN ' + macroBias + ' SIGNAL'
                  : sent.sentiment === 'BALANCED' ? 'CROWD BALANCED' : 'CROWD ALIGNED';
                const sigCol   = isContrarian ? 'var(--green)'
                               : sent.sentiment === 'BALANCED' ? 'var(--text3)' : 'var(--amber)';
                const extremeTag = sent.crowding === 'EXTREME'
                  ? `<span style="font-size:9px;color:var(--red);padding:1px 4px;background:var(--red-bg);border:1px solid var(--red-bd);border-radius:3px;font-weight:700">EXTREME CROWD</span>` : '';
                rows.push(`<div style="display:flex;align-items:center;gap:5px;margin-top:3px;flex-wrap:wrap">
                  <span style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:.06em">RETAIL</span>
                  <span style="font-size:10px;color:var(--text2)">${sent.longPct}% long / ${sent.shortPct}% short</span>
                  <span style="font-size:10.5px;font-weight:700;color:${sigCol}">${sigLabel}</span>
                  ${extremeTag}
                </div>`);
              }
            }

            return rows.length ? rows.join('') : '';
          })()}
          ${macroQuadrant ? (() => {
            const mq = macroQuadrant;
            const qCol  = mq.color === 'green' ? 'var(--green)'  : mq.color === 'amber' ? 'var(--amber)'  : mq.color === 'red' ? 'var(--red)'  : 'var(--blue)';
            const qBg   = mq.color === 'green' ? 'var(--green-bg)' : mq.color === 'amber' ? 'var(--amber-bg)' : mq.color === 'red' ? 'var(--red-bg)' : 'var(--blue-bg)';
            const qBd   = mq.color === 'green' ? 'var(--green-bd)' : mq.color === 'amber' ? 'var(--amber-bd)' : mq.color === 'red' ? 'var(--red-bd)' : 'var(--blue-bd)';
            const confCol = mq.confidence === 'HIGH' ? 'var(--green)' : mq.confidence === 'LOW' ? 'var(--text3)' : 'var(--amber)';
            const arrow = mq.growthBull ? '↑G' : '↓G';
            const infArrow = mq.inflationBull ? '↑π' : '↓π';
            const bflyStr = mq.butterfly != null
              ? ` · fly ${mq.butterfly >= 0 ? '+' : ''}${mq.butterfly.toFixed(2)}%`
              : '';
            const bflyCol = mq.butterfly == null ? 'var(--text3)'
              : mq.butterfly < -0.1 ? 'var(--red)' : mq.butterfly > 0.1 ? 'var(--green)' : 'var(--text3)';
            return `<div style="display:flex;align-items:center;gap:6px;margin-top:5px;flex-wrap:wrap">
              <span style="font-size:11px;font-weight:700;padding:2px 9px;border-radius:8px;background:${qBg};color:${qCol};border:1px solid ${qBd};letter-spacing:.04em">${mq.regime}</span>
              <span style="font-size:9.5px;color:var(--text3);font-family:'DM Mono',monospace">${arrow} ${infArrow}</span>
              <span style="font-size:9.5px;color:var(--text2)">${mq.strategyType}</span>
              ${mq.butterfly != null ? `<span style="font-size:9px;font-family:'DM Mono',monospace;color:${bflyCol}" title="Yield butterfly: 2×5Y − 2Y − 10Y. Negative = flight-to-safety stress.">fly${bflyStr.replace(' · fly','')}</span>` : ''}
              <span style="font-size:8.5px;padding:1px 5px;border-radius:5px;background:var(--s2);border:1px solid var(--border);color:${confCol}">${mq.confidence}</span>
            </div>`;
          })() : ''}
        </div>
        <div class="hd-right">
          ${(() => {
            const sc = tierData.totalScore;
            const mx = tierData.maxScore;
            const col = sc > 0 ? 'var(--green)' : sc < 0 ? 'var(--red)' : 'var(--amber)';
            const markerPct = Math.round((sc + mx) / (2 * mx) * 100);
            const tailwind = sc >= 9 ? 'Strong tailwind' : sc >= 5 ? 'Moderate tailwind' :
              sc >= 1 ? 'Mild tailwind' : sc === 0 ? 'Neutral' :
              sc >= -4 ? 'Mild headwind' : sc >= -8 ? 'Moderate headwind' : 'Strong headwind';
            return `<div class="score-gauge-wrap">
              <div class="score-gauge-header">
                <span class="score-gauge-bear">Bear</span>
                <span class="score-gauge-num" style="color:${col}">${sc > 0 ? '+' : ''}${sc}</span>
                <span class="score-gauge-bull">Bull</span>
              </div>
              <div class="score-gauge-track">
                <div class="score-gauge-marker" style="left:${markerPct}%"></div>
              </div>
              <div class="score-gauge-label" style="color:${col}">${tailwind}</div>
              <div class="score-sub">out of ±${mx}</div>
            </div>`;
          })()}
          <div class="live-lbl">Live Price</div>
          <div class="price-num">${quote.price.toFixed(digits)}</div>
        </div>
      </div>

      <!-- POSITION SIZE BAR -->
      <div class="size-section">
        <div class="size-row">
          <span class="size-lbl">Recommended Size</span>
          <span class="size-pct" style="color:${positionSize >= 75 ? 'var(--green)' : positionSize >= 50 ? 'var(--blue)' : positionSize >= 25 ? 'var(--amber)' : 'var(--red)'}">${positionSize}%</span>
        </div>
        <div class="size-track">
          <div class="size-fill" style="width:${positionSize}%;background:${positionSize >= 75 ? 'var(--green)' : positionSize >= 50 ? 'var(--blue)' : positionSize >= 25 ? 'var(--amber)' : 'var(--red)'}"></div>
        </div>
        <div class="size-desc">
          ${tierData.totalScore >= 13 ? 'Maximum conviction — full size justified' :
            tierData.totalScore >= 9 ? 'High conviction — strong setup' :
            tierData.totalScore >= 5 ? 'Medium conviction — moderate size' :
            tierData.totalScore >= -4 && tierData.totalScore <= 4 ? 'Low conviction — minimum exposure or skip' :
            tierData.totalScore <= -13 ? 'Maximum conviction (short) — full size justified' :
            tierData.totalScore <= -9 ? 'High conviction (short) — strong setup' :
            'Medium conviction (short) — moderate size'}
          ${volRegime.regime === 'HIGH' ? ' · Vol HIGH → reduced 40%' : volRegime.regime === 'LOW' ? ' · Vol LOW' : ' · Vol normal'}
          ${_sessionConf < 0.85 ? ` · ${S.sessionData?.name ?? 'Session'} → ${Math.round(_sessionConf*100)}% conf` : ''}
          ${_eventMult < 1.0 ? ` · Event risk → ${Math.round(_eventMult*100)}%` : ''}
        </div>
      </div>

      <!-- COHERENCE DOTS -->
      <div class="coh-row">
        <span class="coh-lbl">Tier coherence</span>
        <div class="coh-dots">
          ${tierData.tiers.map(t => `<div class="cdot ${t.score > 0 ? 'bull' : t.score < 0 ? 'bear' : 'neu'}" title="${t.name}: ${t.score >= 0 ? '+' : ''}${t.score}">${t.tier.replace('T','')}</div>`).join('')}
        </div>
        <div class="coh-note">${tierData.agreeCount}/7 ${tierData.coherenceBonus !== 0 ? '(+1 bonus)' : ''}</div>
      </div>
    </div>

    <!-- BAYESIAN PROBABILITY BANNER -->
    ${(() => {
      const bayes = computeBayesianScore(tierData.tiers);
      if (!bayes) return '';
      const col = bayes.dir === 'long' ? 'var(--green)' : bayes.dir === 'short' ? 'var(--red)' : 'var(--amber)';
      const bg  = bayes.dir === 'long' ? 'var(--green-bg)' : bayes.dir === 'short' ? 'var(--red-bg)' : 'var(--amber-bg)';
      const bd  = bayes.dir === 'long' ? 'var(--green-bd)' : bayes.dir === 'short' ? 'var(--red-bd)' : 'var(--amber-bd)';
      const dirLabel = bayes.dir === 'long' ? 'Long Continuation' : bayes.dir === 'short' ? 'Short Continuation' : 'Mixed Regime';
      return `<div class="bayes-banner" style="background:${bg};border-color:${bd}">
        <div class="bayes-left">
          <div class="bayes-pct" style="color:${col}">${bayes.pct}%</div>
          <div class="bayes-label" style="color:${col}">${dirLabel}</div>
          <div class="bayes-sub">Bayesian · T1–T8 evidence</div>
        </div>
        <div class="bayes-bar-wrap">
          <div class="bayes-bar-track">
            <div class="bayes-bar-fill" style="width:${bayes.pct}%;background:${col}"></div>
            <div class="bayes-bar-midline"></div>
          </div>
          <div class="bayes-bar-labels">
            <span style="color:var(--red)">0% Short</span>
            <span>50%</span>
            <span style="color:var(--green)">100% Long</span>
          </div>
        </div>
      </div>`;
    })()}

    <!-- KEY INDICATOR SUMMARY ROW -->
    ${(() => {
      const tips  = fred('tips');
      const dxy   = fred('dxy');
      const bei   = fred('bei');
      const vix   = fred('vix');
      const dxyPrev = S.fredData?.dxy?.prev ?? null;
      const dxyDelta = dxy != null && dxyPrev != null ? dxy - dxyPrev : null;
      const beiPrev  = S.fredData?.bei?.prev  ?? null;
      const beiDelta = bei != null && beiPrev  != null ? bei - beiPrev : null;
      const kpis = [
        { lbl: '10Y TIPS', val: tips != null ? tips.toFixed(2) + '%' : '—', delta: null, col: tips != null ? (tips < 1 ? 'var(--green)' : tips > 2 ? 'var(--red)' : 'var(--text)') : 'var(--text3)' },
        { lbl: 'DXY', val: dxy != null ? dxy.toFixed(2) : '—', delta: dxyDelta != null ? (dxyDelta >= 0 ? '+' : '') + dxyDelta.toFixed(2) : null, col: 'var(--text)' },
        { lbl: 'Breakeven', val: bei != null ? bei.toFixed(2) + '%' : '—', delta: beiDelta != null ? (beiDelta >= 0 ? '+' : '') + beiDelta.toFixed(2) : null, col: bei != null ? (bei > 2.5 ? 'var(--amber)' : 'var(--text)') : 'var(--text3)' },
        { lbl: 'VIX', val: vix != null ? vix.toFixed(1) : '—', delta: null, col: vix != null ? (vix > 25 ? 'var(--red)' : vix < 15 ? 'var(--green)' : 'var(--text)') : 'var(--text3)', why: vix != null && vix > 25 ? 'vixElevated' : null },
      ];
      return `<div class="kpi-row">${kpis.map(k => `
        <div class="kpi-cell">
          <div class="kpi-lbl">${k.lbl}</div>
          <div class="kpi-val" style="color:${k.col}">${k.val}</div>
          ${k.delta != null ? `<div class="kpi-delta" style="color:${k.delta.startsWith('+') ? 'var(--green)' : 'var(--red)'}">${k.delta}</div>` : ''}
          ${k.why ? `<div>${lessonLinkHTML(k.why)}</div>` : ''}
        </div>`).join('')}
      </div>`;
    })()}

    <!-- 7-TIER BREAKDOWN -->
    <div class="sec-lbl">
      Macro Score Breakdown
      <span class="sec-badge">7 TIERS</span>
    </div>

    <!-- FACTOR BAR CHART -->
    <div class="card" style="margin-bottom:8px">
      <div class="factor-chart">
        ${tierData.tiers.map(t => {
          const pct = t.max > 0 ? Math.abs(t.score) / t.max * 50 : 0;
          const col = t.score > 0 ? 'var(--green)' : t.score < 0 ? 'var(--red)' : 'var(--text3)';
          return `<div class="fc-row">
            <div class="fc-name" title="${t.name}">${t.name}</div>
            <div class="fc-bar-wrap">
              <div class="fc-midline"></div>
              ${t.score < 0 ? `<div class="fc-bar fc-bar-bear" style="width:${pct.toFixed(1)}%"></div>` : ''}
              ${t.score > 0 ? `<div class="fc-bar fc-bar-bull" style="width:${pct.toFixed(1)}%"></div>` : ''}
            </div>
            <div class="fc-score" style="color:${col}">${t.score >= 0 ? '+' : ''}${t.score}</div>
          </div>`;
        }).join('')}
      </div>
    </div>

    <!-- TIER DETAIL CARDS -->
    <div class="tier-grid">
      ${tierData.tiers.map(t => `
        <div class="tc ${t.score > 0 ? 'bull' : t.score < 0 ? 'bear' : 'neu'}">
          <div class="tc-head">
            <div>
              <div class="tc-tier">${t.tier} · max ±${t.max}</div>
              <div class="tc-name">${t.name}</div>
            </div>
            <div class="tc-badge ${t.score > 0 ? 'bull' : t.score < 0 ? 'bear' : 'neu'}">${t.score >= 0 ? '+' : ''}${t.score}</div>
          </div>
          <div class="tc-val ${t.score > 0 ? 'up' : t.score < 0 ? 'dn' : t.na ? 'na' : 'neu'}">${t.val}</div>
          <div class="tc-read">${t.reading}</div>
          ${t.momentumBonus && t.momentumBonus !== 0 ? `<div style="font-size:9px;color:${t.momentumBonus > 0 ? 'var(--green)' : 'var(--amber)'};margin-top:2px;font-weight:600">Compass mom ${t.momentumBonus > 0 ? '+1 confirms' : '−1 conflicts'}</div>` : ''}
          <div class="tc-src">${t.source}${t.isMonthly ? '<span class="tc-monthly">MONTHLY</span>' : t.badge ? `<span class="tc-monthly">${t.badge}</span>` : ''}</div>
        </div>
      `).join('')}
    </div>

    <!-- DRIVER HIERARCHY -->
    ${(() => {
      const sorted = [...tierData.tiers].sort((a, b) => {
        if (b.max !== a.max) return b.max - a.max;
        return Math.abs(b.score) - Math.abs(a.score);
      });
      const groups = [
        { rank: 'primary',   label: 'Primary Driver',    tiers: sorted.slice(0, 1) },
        { rank: 'secondary', label: 'Secondary Drivers',  tiers: sorted.slice(1, 3) },
        { rank: 'tertiary',  label: 'Tertiary Drivers',   tiers: sorted.slice(3, 5) },
      ];
      return `
      <div class="sec-lbl">Driver Hierarchy <span class="sec-badge">SIGNAL WEIGHT</span></div>
      <div class="driver-grid">
        ${groups.map(g => `<div class="driver-card ${g.rank}">
          <div class="driver-rank">${g.label}</div>
          ${g.tiers.map(t => `
            <div class="driver-tier-name">${t.name}</div>
            <div class="driver-signal">${t.reading}</div>
            <div class="driver-score-badge ${t.score > 0 ? 'bull' : t.score < 0 ? 'bear' : 'neu'}">${t.tier} ${t.score >= 0 ? '+' : ''}${t.score} / ±${t.max}</div>
          `).join('<div style="margin-top:7px;border-top:1px solid var(--border);padding-top:7px"></div>')}
        </div>`).join('')}
      </div>`;
    })()}

    <!-- DOLLAR REGIME + EVENT RISK + SURPRISE INDEX -->
    ${dollarRegime || S.eventRisk || surpriseBadge ? `
    <div class="sec-lbl">
      Market Context
      <span class="sec-badge">INTELLIGENCE</span>
    </div>
    ${usdStrength || dollarRegime ? (() => {
      const usd  = usdStrength;
      const dr   = dollarRegime;
      const col  = (usd?.trend || dr?.trend) === 'strengthening' ? 'var(--red)'
                 : (usd?.trend || dr?.trend) === 'weakening'     ? 'var(--green)'
                 : 'var(--text2)';
      const lbl  = usd?.label || dr?.label || '—';
      const bars = usd?.contributions || [];
      return `
    <div style="padding:9px 12px;background:var(--s2);border:1px solid var(--border);border-radius:7px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:${bars.length ? 6 : 0}px">
        <span style="font-size:15px">💵</span>
        <span style="font-size:11px;font-weight:700;color:${col};flex:1">${lbl}</span>
        ${dr?.dxy ? `<span style="font-size:10px;color:var(--text3);font-family:'DM Mono',monospace">DXY ${dr.dxy} ${dr.change >= 0 ? '+' : ''}${dr.change}%</span>` : ''}
        ${usd?.fredConflict ? `<span style="font-size:9px;color:var(--amber);font-weight:700;padding:1px 5px;background:var(--amber-bg);border:1px solid var(--amber-bd);border-radius:4px">FRED diverges</span>` : ''}
      </div>
      ${bars.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap">
        ${bars.map(c => {
          const cCol = c.z > 0.3 ? 'var(--red)' : c.z < -0.3 ? 'var(--green)' : 'var(--text3)';
          const pair = c.sym.split('/').join('');
          return `<span style="font-size:9px;font-family:'DM Mono',monospace;padding:2px 6px;background:${cCol}18;border:1px solid ${cCol}44;border-radius:4px;color:${cCol}">${pair} z:${c.z >= 0 ? '+' : ''}${c.z.toFixed(2)}</span>`;
        }).join('')}
      </div>
      <div style="font-size:10px;color:var(--text3);margin-top:4px">
        ${S.currentPair?.isGold ? 'Gold: USD strength = headwind for gold' :
          S.currentPair?.isEquity ? 'Equity: USD strength = mild headwind for global risk' :
          S.currentPair?.isUsdBase ? 'USD-base pair: USD strength = bullish' :
          'USD-quote pair: USD strength = bearish'}
        ${usd?.pairsUsed < 4 ? ` · Load more pairs for full ${usd?.pairsUsed}/4 composite` : ''}
      </div>` : '<div style="font-size:10px;color:var(--text3)">Load daily bars for 2+ USD pairs to compute composite</div>'}
    </div>`;
    })() : ''}
    ${eventBadge}
    ${surpriseBadge}
    ` : ''}

    <!-- MACRO COMPASS -->
    <div class="sec-lbl">
      Macro Compass
      <span class="sec-badge purple">YIELD SPREAD vs FX</span>
    </div>
    <div class="compass-card">
      <div id="compassCard"><div class="compass-loading">⏳ Loading…</div></div>
    </div>
    <div id="yieldPulseCard"></div>

    <!-- SIGNAL ENGINE -->
    <div class="sec-lbl">
      Macro Signal
      <span class="sec-badge purple">SPREAD ENGINE</span>
    </div>
    <div id="signalEngineCard"></div>

    <!-- NEAREST LEVEL CHIP + SETUPS MODAL TRIGGER -->
    ${(() => {
      const _cls = enhanced.length > 0 ? sortConfluences([...enhanced], 'proximity')[0] : null;
      const _chip = _cls ? (() => {
        const _ab = quote.price < _cls.price;
        const _dc = _cls.direction === 'long' ? 'var(--green)' : _cls.direction === 'short' ? 'var(--red)' : 'var(--text3)';
        const _st = '★'.repeat(_cls.stars) + '☆'.repeat(Math.max(0, 5 - _cls.stars));
        return `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0">
          <span style="font-size:9.5px;font-weight:700;color:var(--text3);letter-spacing:.07em;flex-shrink:0">NEAREST</span>
          <span style="font-size:13px;font-weight:700;font-family:'DM Mono',monospace">${_cls.price.toFixed(digits)}</span>
          <span style="color:#f59e0b;font-size:11px">${_st}</span>
          <span style="font-size:11px;font-weight:700;color:${_dc}">${_cls.direction === 'long' ? '↑ BUY' : _cls.direction === 'short' ? '↓ SELL' : '◎'}</span>
          <span style="font-size:10.5px;color:var(--text3)">${_ab ? '▲' : '▼'} ${_cls.distance.toFixed(0)}${S.currentPair.isEquity ? 'pts' : 'p'}</span>
          ${_cls.isTight ? '<span style="font-size:9px;color:var(--green);font-weight:700;padding:1px 5px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);border-radius:4px">TIGHT</span>' : ''}
        </div>`;
      })() : `<span style="font-size:11px;color:var(--text3)">No levels — load Asia/Monday data</span>`;
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--s2);border:1px solid var(--border);border-radius:8px;padding:10px 14px;margin-bottom:8px;flex-wrap:wrap">
        ${_chip}
        <button onclick="document.getElementById('setupsModalOverlay').style.display='flex'" style="flex-shrink:0;background:none;border:1px solid var(--blue,#4f7df0);border-radius:6px;color:var(--blue,#4f7df0);font-size:11px;font-weight:600;padding:6px 14px;cursor:pointer;font-family:'DM Sans',sans-serif;white-space:nowrap">🎯 ${enhanced.length} Level${enhanced.length!==1?'s':''} &amp; Setups →</button>
      </div>`;
    })()}
  </div>

  <!-- RIGHT SIDEBAR -->
  <div>
    <!-- HMM ALL-PAIRS REGIME GRID (Option C) -->
    ${(() => {
      const regimes = S.hmmRegimes;
      if (!regimes || !Object.keys(regimes).length) return '';
      const cells = PAIRS.map(p => {
        const r = regimes[p.symbol];
        if (!r) {
          return `<div style="padding:6px 8px;background:var(--s2);border:1px solid var(--border);border-radius:6px;text-align:center">
            <div style="font-size:9px;color:var(--text3);font-weight:600;margin-bottom:3px">${p.name}</div>
            <div style="font-size:9px;color:var(--text3)">—</div>
          </div>`;
        }
        const sw = r.intraday30m;
        const swingLine = sw
          ? (sw.regime === 'TREND'
              ? `<div style="font-size:8px;color:${sw.dir === 'BULL' ? 'var(--green)' : 'var(--red)'};opacity:.85;margin-top:2px">${sw.dir === 'BULL' ? '▲' : '▼'} 30m BOS</div>`
              : `<div style="font-size:8px;color:var(--text3);opacity:.75;margin-top:2px">↕ 30m CHoCH</div>`)
          : '';
        if (r.regime === 'RANGE') {
          const pct = Math.round(r.rangeProb * 100);
          return `<div style="padding:6px 8px;background:rgba(59,130,246,0.07);border:1px solid rgba(59,130,246,0.25);border-radius:6px;text-align:center;cursor:default" title="σ ratio: ${r.sigmaRatio?.toFixed(2) ?? '?'} · 30m: ${sw?.label ?? 'n/a'} · computed ${r.computedAt ? new Date(r.computedAt).toLocaleTimeString() : '?'}">
            <div style="font-size:9px;color:var(--text3);font-weight:600;margin-bottom:3px">${p.name}</div>
            <div style="font-size:10px;color:var(--blue);font-weight:700">🔄 RANGE</div>
            <div style="font-size:9px;color:var(--blue);opacity:.8">${pct}%</div>
            ${swingLine}
          </div>`;
        }
        const icon = r.trendDir === 'BULL' ? '📈' : '📉';
        const col  = r.trendDir === 'BULL' ? 'var(--green)' : 'var(--red)';
        const bg   = r.trendDir === 'BULL' ? 'rgba(34,197,94,0.07)' : 'rgba(239,68,68,0.07)';
        const bd   = r.trendDir === 'BULL' ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)';
        const pct  = Math.round(r.trendProb * 100);
        return `<div style="padding:6px 8px;background:${bg};border:1px solid ${bd};border-radius:6px;text-align:center;cursor:default" title="σ ratio: ${r.sigmaRatio?.toFixed(2) ?? '?'} · 30m: ${sw?.label ?? 'n/a'} · computed ${r.computedAt ? new Date(r.computedAt).toLocaleTimeString() : '?'}">
          <div style="font-size:9px;color:var(--text3);font-weight:600;margin-bottom:3px">${p.name}</div>
          <div style="font-size:10px;color:${col};font-weight:700">${icon} ${r.trendDir}</div>
          <div style="font-size:9px;color:${col};opacity:.8">${pct}%</div>
          ${swingLine}
        </div>`;
      });
      const rangeCount = PAIRS.filter(p => regimes[p.symbol]?.regime === 'RANGE').length;
      const trendCount = PAIRS.filter(p => regimes[p.symbol]?.regime === 'TREND').length;
      return `
      <div class="sec-lbl">HMM Regimes <span class="sec-badge purple">ALL PAIRS</span></div>
      <div style="background:var(--s2);border:1px solid var(--border);border-radius:7px;padding:10px;margin-bottom:16px">
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:7px">
          ${cells.join('')}
        </div>
        <div style="font-size:9px;color:var(--text3);text-align:center">
          🔄 ${rangeCount} ranging · 📈📉 ${trendCount} trending · HMM + 30m swing · updates ~30 min
        </div>
      </div>`;
    })()}

    <!-- ASIA RANGE -->
    <div class="sec-lbl">
      Asia Session
      <span class="sec-badge">00:00-06:00 UK</span>
    </div>
    <div class="card" style="margin-bottom:8px">
      <div class="range-box">
        <div class="rb-item">
          <div class="rb-lbl">High (body)</div>
          <div class="rb-val" style="color:var(--red)">${asia.today ? asia.today.high.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Low (body)</div>
          <div class="rb-val" style="color:var(--green)">${asia.today ? asia.today.low.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Range</div>
          <div class="rb-val">${asia.today ? (asia.today.range / pipSize).toFixed(0) + 'p' : '—'}</div>
        </div>
      </div>
      ${asia.today ? `<div style="font-size:10px;color:var(--text3);margin-top:6px;padding:0 4px">${asia.today.date} · ${asia.today.barCount} bars</div>` : ''}
    </div>
    <div class="card" style="margin-bottom:16px;background:var(--card-dim)">
      <div class="range-box">
        <div class="rb-item">
          <div class="rb-lbl">Prev High</div>
          <div class="rb-val" style="color:var(--text2)">${asia.yesterday ? asia.yesterday.high.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Prev Low</div>
          <div class="rb-val" style="color:var(--text2)">${asia.yesterday ? asia.yesterday.low.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Prev Range</div>
          <div class="rb-val" style="color:var(--text2)">${asia.yesterday ? (asia.yesterday.range / pipSize).toFixed(0) + 'p' : '—'}</div>
        </div>
      </div>
      ${asia.yesterday ? `<div style="font-size:10px;color:var(--text3);margin-top:6px;padding:0 4px">${asia.yesterday.date} · ${asia.yesterday.barCount} bars</div>` : ''}
    </div>

    <!-- MONDAY RANGE -->
    <div class="sec-lbl">
      Monday Range
      <span class="sec-badge purple">WEEKLY</span>
    </div>
    <div class="card" style="margin-bottom:8px">
      <div class="range-box">
        <div class="rb-item">
          <div class="rb-lbl">High (body)</div>
          <div class="rb-val" style="color:var(--red)">${monday.current ? monday.current.high.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Low (body)</div>
          <div class="rb-val" style="color:var(--green)">${monday.current ? monday.current.low.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Range</div>
          <div class="rb-val">${monday.current ? (monday.current.range / pipSize).toFixed(0) + 'p' : '—'}</div>
        </div>
      </div>
      ${monday.current ? `<div style="font-size:10px;color:var(--text3);margin-top:6px;padding:0 4px">${monday.current.date} · ${monday.current.barCount} bars</div>` : ''}
    </div>
    <div class="card" style="margin-bottom:16px;background:var(--card-dim)">
      <div class="range-box">
        <div class="rb-item">
          <div class="rb-lbl">Prev High</div>
          <div class="rb-val" style="color:var(--text2)">${monday.previous ? monday.previous.high.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Prev Low</div>
          <div class="rb-val" style="color:var(--text2)">${monday.previous ? monday.previous.low.toFixed(digits) : '—'}</div>
        </div>
        <div class="rb-item">
          <div class="rb-lbl">Prev Range</div>
          <div class="rb-val" style="color:var(--text2)">${monday.previous ? (monday.previous.range / pipSize).toFixed(0) + 'p' : '—'}</div>
        </div>
      </div>
      ${monday.previous ? `<div style="font-size:10px;color:var(--text3);margin-top:6px;padding:0 4px">${monday.previous.date} · ${monday.previous.barCount} bars</div>` : ''}
    </div>

    <!-- CME OPEN INTEREST -->
    <div class="sec-lbl">CME Open Interest <span class="sec-badge purple">OI</span></div>
    <div style="margin-bottom:16px">${(()=>{ try { return renderOISidebar(); } catch(e) { console.error('OI render error:',e); return '<div class="oi-empty">OI display error — try re-pasting data.</div>'; } })()}</div>

    <!-- DAILY PIVOTS -->
    <div class="sec-lbl">Daily Pivots <span class="sec-badge amber">CONFLUENCE</span></div>
    <div class="card" style="margin-bottom:8px">
      <div class="piv-list">${renderPivots(pivots, quote.price, pipSize, digits)}</div>
    </div>

    <!-- STRUCTURAL LEVELS -->
    <div class="sec-lbl">Structural Levels <span class="sec-badge green">KEY</span></div>
    <div class="card" style="margin-bottom:8px">
      ${(() => {
        const rows = [];
        if (yesterdayLvls.high != null) {
          const dH = Math.abs(quote.price - yesterdayLvls.high) / pipSize;
          const dL = Math.abs(quote.price - yesterdayLvls.low)  / pipSize;
          rows.push(`<div class="piv-row r"><span class="piv-lbl" style="width:80px">Yest H</span><span class="piv-val">${yesterdayLvls.high.toFixed(digits)}</span><span class="piv-dist">${quote.price < yesterdayLvls.high ? '↑' : '↓'}${dH.toFixed(0)}p</span></div>`);
          rows.push(`<div class="piv-row s"><span class="piv-lbl" style="width:80px">Yest L</span><span class="piv-val">${yesterdayLvls.low.toFixed(digits)}</span><span class="piv-dist">${quote.price < yesterdayLvls.low ? '↑' : '↓'}${dL.toFixed(0)}p</span></div>`);
        }
        if (prevWeekLvls.high != null) {
          const dH = Math.abs(quote.price - prevWeekLvls.high) / pipSize;
          const dL = Math.abs(quote.price - prevWeekLvls.low)  / pipSize;
          rows.push(`<div class="piv-row r"><span class="piv-lbl" style="width:80px">PW High</span><span class="piv-val">${prevWeekLvls.high.toFixed(digits)}</span><span class="piv-dist">${quote.price < prevWeekLvls.high ? '↑' : '↓'}${dH.toFixed(0)}p</span></div>`);
          rows.push(`<div class="piv-row s"><span class="piv-lbl" style="width:80px">PW Low</span><span class="piv-val">${prevWeekLvls.low.toFixed(digits)}</span><span class="piv-dist">${quote.price < prevWeekLvls.low ? '↑' : '↓'}${dL.toFixed(0)}p</span></div>`);
        }
        if (roundNums.length) {
          const above = roundNums.filter(r => r > quote.price).slice(0, 2);
          const below = roundNums.filter(r => r < quote.price).slice(-2).reverse();
          [...above, ...below].forEach(r => {
            const d = Math.abs(quote.price - r) / pipSize;
            if (d < 3) return;
            const isAbove = r > quote.price;
            rows.push(`<div class="piv-row" style="color:var(--text2)"><span class="piv-lbl" style="width:80px;font-size:10px">Round</span><span class="piv-val">${r.toFixed(digits)}</span><span class="piv-dist">${isAbove ? '↑' : '↓'}${d.toFixed(0)}p</span></div>`);
          });
        }
        return rows.length
          ? `<div class="piv-list">${rows.join('')}</div>`
          : `<div style="font-size:11px;color:var(--text3);padding:6px 0">No structural level data available</div>`;
      })()}
    </div>

    <!-- YIELD CURVES -->
    <div class="sec-lbl">Yield Curves <span class="sec-badge">2s10s</span></div>
    <div class="card" style="margin-bottom:8px">
      ${curves.map(c => `
        <div class="curve-row">
          <div class="curve-lbl">
            <div class="curve-flag">${c.flag}</div>
            ${c.name} ${c.monthly ? '<span class="tc-monthly">MO</span>' : ''}
          </div>
          <div class="curve-spread" style="color:${c.spread < 0 ? 'var(--red)' : c.spread < 50 ? 'var(--amber)' : 'var(--green)'}">${c.spread >= 0 ? '+' : ''}${c.spread.toFixed(0)}bp</div>
          <div class="curve-status ${c.statusClass}">${c.status}</div>
          ${c.statusClass === 'inverted' ? lessonLinkHTML('curveInverted', 'margin-left:6px') : ''}
        </div>
      `).join('')}
    </div>

    <!-- MACRO SNAPSHOT -->
    <div class="sec-lbl">Macro Snapshot</div>
    <div class="card">
      ${(() => {
        const vix = fred('vix');
        const dxy = fred('dxy');
        const hy = fred('hy');
        const nfci = fred('nfci');
        const tips = fred('tips');
        const bei = fred('bei');
        const us2y = fred('us2y');
        const us10y = fred('us10y');
        const hyBp = hy != null ? hy * 100 : null;
        return `
          <div class="mrow"><span class="mrow-n">VIX</span><span class="mrow-v ${vix == null ? '' : vix > 25 ? 'vd' : vix < 15 ? 'vu' : 'vn'}">${fmt(vix, 1)}</span></div>
          <div class="mrow"><span class="mrow-n">US 10Y</span><span class="mrow-v vp">${fmt(us10y, 2, '%')}</span></div>
          <div class="mrow"><span class="mrow-n">US 2Y</span><span class="mrow-v vp">${fmt(us2y, 2, '%')}</span></div>
          <div class="mrow"><span class="mrow-n">DXY</span><span class="mrow-v vp">${fmt(dxy, 2)}</span></div>
          <div class="mrow"><span class="mrow-n">HY OAS</span><span class="mrow-v ${hyBp == null ? '' : hyBp > 500 ? 'vd' : 'vu'}">${fmt(hyBp, 0, 'bp')}</span></div>
          <div class="mrow"><span class="mrow-n">NFCI</span><span class="mrow-v ${nfci == null ? '' : nfci > 0 ? 'vd' : 'vu'}">${fmt(nfci, 2)}</span></div>
          <div class="mrow"><span class="mrow-n">10Y TIPS</span><span class="mrow-v vp">${fmt(tips, 2, '%')}</span></div>
          <div class="mrow"><span class="mrow-n">Breakeven</span><span class="mrow-v vp">${fmt(bei, 2, '%')}</span></div>
        `;
      })()}
    </div>

    ${S.currentPair.isEquity ? (() => {
      const tips = fred('tips');
      const tipsLabel = tips == null ? '—'
        : tips < 0.5  ? `${tips.toFixed(2)}% — supportive for growth`
        : tips < 1.5  ? `${tips.toFixed(2)}% — neutral`
        : tips < 2.5  ? `${tips.toFixed(2)}% — mild headwind`
        :               `${tips.toFixed(2)}% — strong headwind`;
      const tipsCol = tips == null ? 'var(--text3)'
        : tips < 0.5  ? 'var(--green)'
        : tips < 1.5  ? 'var(--text)'
        : tips < 2.5  ? 'var(--amber)'
        :               'var(--red)';
      const earningsOn = S.nqEarningsWeek === true;
      return `
    <div class="sec-lbl">NQ Equity Context <span class="sec-badge">RATES &amp; CALENDAR</span></div>
    ${earningsOn ? `<div style="background:var(--amber-bg,#2a1f00);border:1px solid var(--amber);border-radius:6px;padding:6px 10px;margin-bottom:6px;font-size:11px;color:var(--amber);font-weight:600">⚡ Earnings Week active — size −40%, avoid chasing gaps</div>` : ''}
    <div class="card" style="margin-bottom:8px">
      <div class="mrow"><span class="mrow-n">TIPS Real Yield</span><span class="mrow-v" style="color:${tipsCol}">${tipsLabel}</span></div>
      <div class="mrow" style="margin-top:6px">
        <span class="mrow-n">Earnings Week</span>
        <button onclick="window.toggleNQEarnings()" style="font-size:10px;padding:2px 8px;border-radius:4px;border:1px solid ${earningsOn ? 'var(--amber)' : 'var(--border)'};background:${earningsOn ? 'var(--amber-bg,#2a1f00)' : 'var(--s2)'};color:${earningsOn ? 'var(--amber)' : 'var(--text3)'};cursor:pointer;font-weight:600">${earningsOn ? '⚡ ON' : 'OFF'}</button>
      </div>
      <div style="margin-top:8px;font-size:11px;color:var(--text3);line-height:1.8">
        <a href="https://www.nasdaq.com/market-activity/earnings" target="_blank" style="color:var(--blue);text-decoration:none">Earnings Cal</a>
        &nbsp;·&nbsp;
        <a href="https://finance.yahoo.com/calendar/earnings" target="_blank" style="color:var(--blue);text-decoration:none">Yahoo Earnings</a>
        &nbsp;·&nbsp;
        <a href="https://fred.stlouisfed.org/graph/?g=1g1J2" target="_blank" style="color:var(--blue);text-decoration:none">Fed Net Liq Chart</a>
        &nbsp;·&nbsp;
        <a href="https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100.html" target="_blank" style="color:var(--blue);text-decoration:none">CME NQ</a>
      </div>
    </div>`;
    })() : ''}

    <!-- COT POSITIONING -->
    <div class="sec-lbl">COT Positioning <span class="sec-badge purple">CFTC</span></div>
    <div class="card" style="margin-bottom:8px">${renderCOTCard(S.currentPair.symbol)}</div>
    <div class="sec-lbl">Cross-Pair COT <span class="sec-badge">SPECS</span></div>
    <div class="card" style="margin-bottom:16px">${renderCOTCrossPair()}</div>

    <!-- AI ANALYSIS -->
    <div class="sec-lbl">AI Analysis <span class="sec-badge purple">CLAUDE</span></div>
    <div id="aiAnalysisSection" style="margin-bottom:8px"></div>

  </div>
</div>
  `;

  document.getElementById('mainContent').innerHTML = html;
  const _setupsEl = document.getElementById('setupsModalContent');
  if (_setupsEl) _setupsEl.innerHTML = setupsHtml;
  document.getElementById('upd').textContent = new Date().toLocaleTimeString();
  aiRenderCardOnUpdate();
  loadAndRenderCompass();
  renderARMAAndTransition(S.compassData[S.currentPair.symbol] || null);
  renderSignalAndEntries(enhanced, pivots, asia, monday, quote, volRegime, otcForecast);
  renderDecisionBanner(volRegime, otcForecast);
}

function sortConfluences(confs, mode) {
  const c = [...confs];
  if (mode === 'price')     return c.sort((a, b) => a.price - b.price);
  if (mode === 'proximity') return c.sort((a, b) => a.distance - b.distance);
  // default: stars desc, then distance asc
  return c.sort((a, b) => b.stars !== a.stars ? b.stars - a.stars : a.distance - b.distance);
}

export function renderConfluences(confluences, currentPrice, pipSize, digits, tierData, approachArrow) {
  return `<div class="conf-list">${confluences.slice(0, 20).map(c => {
    const above = currentPrice < c.price;
    const isClose = c.distance < 30;
    const dirIcon = c.direction === 'long'  ? '↓ BUY @' :
                    c.direction === 'short' ? '↑ SELL @' :
                                              '◎ AT';
    const dirText = c.direction === 'long'  ? 'BUY' :
                    c.direction === 'short' ? 'SELL' :
                                              'AT';
    const dirClass = c.direction || 'neutral';
    const stars = '★'.repeat(c.stars) + '☆'.repeat(Math.max(0, 5 - c.stars));

    // Tier regime agreement for this entry direction
    const regimeRow = (() => {
      if (!tierData || !c.direction) return '';
      const tiers = tierData.tiers;
      const isLong = c.direction === 'long';
      const agree    = tiers.filter(t => !t.na && (isLong ? t.score > 0 : t.score < 0)).length;
      const disagree = tiers.filter(t => !t.na && (isLong ? t.score < 0 : t.score > 0)).length;
      const na       = tiers.filter(t =>  t.na || t.score === 0).length;
      return `<div class="ci-regime-row">
        <span class="ci-regime-agree">${agree} agree</span>
        <span class="ci-regime-sep">·</span>
        <span class="ci-regime-disagree">${disagree} don't</span>
        <span class="ci-regime-sep">·</span>
        <span class="ci-regime-na">${na} N/A</span>
      </div>`;
    })();

    return `
<div class="conf-item ${c.isTight ? 'tight' : 'normal'}${c.isFlipped ? ' flipped' : ''}">
  <div class="ci-row">
    <div class="ci-quality">
      ${c.isTight ? '<div class="ci-tight-label">TIGHT</div>' : ''}
      ${c.isFlipped ? `<div class="ci-flip-label" title="${c.flipReason ?? 'Role reversal — direction flipped based on price action and regime'}">🔄 FLIP</div>` : ''}
      <div class="ci-stars">${stars}</div>
      <div class="ci-q-text">${c.stars}/5</div>
    </div>
    <div class="ci-price-block">
      <div class="ci-price">${c.price.toFixed(digits)}</div>
      <div class="ci-meta">${c.pipDiff.toFixed(2)}p apart · SD ${c.todayFib} / ${c.yesterdayFib}${(c.density||1) >= 2 ? ` · <span class="ci-density">${c.density}× cluster</span>` : ''}</div>
    </div>
    ${approachArrow ? `<div class="ci-approach" title="Recent 5m price direction">${approachArrow}</div>` : ''}
    <div class="ci-dir ${dirClass}">${dirIcon} ${dirText}</div>
    <div class="ci-source ${c.source}">${c.source === 'asia' ? '📍 Asia' : c.source === 'monday' ? '🗓️ Monday' : '🔗 Asia+Mon'}</div>
    <div class="ci-distance ${isClose ? 'close' : ''}">${above ? '↑' : '↓'} ${c.distance.toFixed(0)}p</div>
    ${c.alignStatus === 'aligned'  ? '<div class="ci-aligned" title="Level direction matches macro bias">✓ Aligned</div>'
    : c.alignStatus === 'opposing' ? '<div class="ci-opposing" title="Level direction opposes macro bias — counter-trend setup">⊘ Opposing</div>'
    : c.direction                  ? '<div class="ci-align-neutral" title="Macro is neutral — no directional conviction">◎ Neutral</div>'
    : ''}
    ${c.pivotMatch ? `<div class="ci-pivot">📍 ${c.pivotMatch}</div>` : ''}
    ${c.pdhMatch ? `<div class="ci-pivot" title="Previous-day ${c.pdhMatch === 'PDH' ? 'high' : 'low'} — top institutional reference level">🏛 ${c.pdhMatch}</div>` : ''}
    ${c.pwhMatch ? `<div class="ci-pivot" title="Previous-week ${c.pwhMatch === 'PWH' ? 'high' : 'low'} — weekly extreme level">📆 ${c.pwhMatch}</div>` : ''}
    ${c.dailyFib ? `<div class="ci-dfib dfib-${c.dailyFib.strength}" title="Daily Fib retracement">📊 ${c.dailyFib.label} ${c.dailyFib.direction}</div>` : ''}
    ${c.structuralFib ? `<div class="ci-dfib dfib-${c.structuralFib.strength}" title="Structural fib · ${c.structuralFib.timeLabel}">📐 ${c.structuralFib.label} ${c.structuralFib.direction}${c.structuralFib.count >= 3 ? ` ×${c.structuralFib.count}` : ''}</div>` : ''}
    ${c.retailCluster ? `<div class="ci-dfib dfib-silver" title="Retail positioning cluster (Myfxbook avg price)">👥 ${c.retailCluster.label}</div>` : ''}
    ${(c.divTags ?? []).map(d => `<div class="ci-dfib dfib-div" title="${d.tooltip}">📊 ${d.label}</div>`).join('')}
    <div class="ci-size">${c.size}%</div>
  </div>
  ${c.direction ? `<div class="ci-trade-row">
    <span><strong>Entry:</strong> ${c.price.toFixed(digits)}</span>
    <span><strong>SL:</strong> ${c.sl.toFixed(digits)} (${c.stopPips.toFixed(0)}p)</span>
    <span><strong>TP:</strong> ${c.tp.toFixed(digits)} (${c.tpPips.toFixed(0)}p${c.tpSource ? ' · ' + c.tpSource : ''})</span>
    <span><strong>R:R:</strong> 1:${c.rrRaw || '—'}${c.poorRR ? ' ⚠' : ''}</span>
    ${c.wrBadge ? `<span class="ci-wr${c.wrWarning ? ' ci-wr-warn' : ''}" title="Historical win rate for this setup profile (${c.wrStats?.wins}W / ${c.wrStats?.losses}L)">WR ${c.wrBadge}</span>` : ''}
  </div>
  ${c._wrId ? `<div class="ci-outcome-row">
    <span class="ci-outcome-label">Outcome:</span>
    <button class="ci-outcome-btn win"  onclick="window._wrResolve('${c._wrId}','win')">✓ Win</button>
    <button class="ci-outcome-btn loss" onclick="window._wrResolve('${c._wrId}','loss')">✗ Loss</button>
    <button class="ci-outcome-btn skip" onclick="window._wrResolve('${c._wrId}','skip')">— Skip</button>
  </div>` : ''}
  ${regimeRow}${c.tpFibRisk ? `<div class="ci-tp-risk">⚠ Structural fib ${c.tpFibRisk.label} at ${c.tpFibRisk.price.toFixed(digits)} sits in TP path — may stall here</div>` : ''}` : `<div class="ci-trade-row" style="opacity:.6">
    <span><em>Price sitting on level — wait for break above (BUY zone) or below (SELL zone)</em></span>
  </div>`}
</div>`;
  }).join('')}</div>`;
}

export function renderPivots(pivots, currentPrice, pipSize, digits) {
  const order = [
    { key: 'r3', label: 'R3', cls: 'r' },
    { key: 'r2', label: 'R2', cls: 'r' },
    { key: 'r1', label: 'R1', cls: 'r' },
    { key: 'pp', label: 'PIVOT', cls: 'p' },
    { key: 's1', label: 'S1', cls: 's' },
    { key: 's2', label: 'S2', cls: 's' },
    { key: 's3', label: 'S3', cls: 's' }
  ];
  return order.map(({key, label, cls}) => {
    const val = pivots[key];
    const dist = Math.abs(currentPrice - val) / pipSize;
    const above = currentPrice < val;
    return `<div class="piv-row ${cls}"><span class="piv-lbl">${label}</span><span class="piv-val">${val.toFixed(digits)}</span><span class="piv-dist">${above ? '↑' : '↓'}${dist.toFixed(0)}p</span></div>`;
  }).join('');
}
