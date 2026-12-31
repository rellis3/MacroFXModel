// js/ai.js: The Dashboard's AI analysis card (index.html): gathers the pair's macro, vol, ARMA, confluence and signal readings into one snapshot, asks the AI route for a read, caches it in KV and renders the card.
import { S } from './state.js';
import { AI_CACHE_PREFIX, TYPICAL_SPREADS, PAIRS } from './config.js';
import { kvGet, kvSet, getPipSize, getDigits, filterTradingDays, toMyfxbSym } from './utils.js';
import { calculateTierScores, computeDollarRegime, computeUSDStrength, detectCrossConflict } from './macro.js';
import { calculateVolRegime, calcPositionSize, calculateRiskSentiment, getForeignCurves, calculatePivots } from './vol.js';
import { getPairSurpriseScore } from './events.js';
import { computeARMAForecast, computeRegimeTransition } from './arma.js';
import { filterConfluences, enhanceConfluences } from './confluences.js';
import { runSignalEngine, runEntryScanner } from './signal.js';
import { oiFmtStrike, oiFmtOI, oiFmtChg } from './oi.js';
import { cotSnapshotForAI } from './cot.js';

// Last rendered analysis — used by copyAIAnalysis()
let _lastAnalysis = null;

export async function aiLoadCache(sym) {
  const key = AI_CACHE_PREFIX + sym.replace('/', '');
  // No TTL check — analysis persists until user explicitly clicks Analyse
  try {
    const raw = localStorage.getItem('ai_analysis_' + sym.replace('/', ''));
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.analysis) return obj;
    }
  } catch(e) {}
  const kvObj = await kvGet(key);
  if (kvObj && kvObj.data && kvObj.data.analysis) {
    try { localStorage.setItem('ai_analysis_' + sym.replace('/', ''), JSON.stringify({ ts: kvObj.timestamp, ...kvObj.data })); } catch(e) {}
    return { ts: kvObj.timestamp, ...kvObj.data };
  }
  return null;
}

export function aiSaveCache(sym, analysis, generatedAt) {
  const payload = { ts: Date.now(), generatedAt, analysis, pair: sym };
  try { localStorage.setItem('ai_analysis_' + sym.replace('/', ''), JSON.stringify(payload)); } catch(e) {}
  kvSet(AI_CACHE_PREFIX + sym.replace('/', ''), payload);
}

export function aiCollectSnapshot() {
  const s = {};
  const sym = S.currentPair?.symbol;
  // Read the quote keyed by the pair being analysed — never the shared
  // window._latestQuote reference. That reference is only re-pinned when a live
  // SSE tick lands; after a pair switch whose loadAll() errored (e.g. an OANDA
  // OHLC fetch failed), it still points at the previously-viewed pair, which
  // leaks a wrong-pair price into the snapshot (e.g. EUR/USD's ~1.14 reported
  // as AUD/USD). Per-symbol map → price always matches `sym`, or is omitted.
  const quote = (sym && window._latestQuotes?.[sym]) || null;
  const pipSize = sym ? getPipSize(sym) : 0.0001;
  const digits = sym ? getDigits(sym) : 5;

  if (S.fredData && sym) {
    const tierData = calculateTierScores();
    s.macroScore    = tierData.totalScore;
    s.macroBias     = tierData.totalScore > 4 ? 'LONG' : tierData.totalScore < -4 ? 'SHORT' : 'NEUTRAL';
    s.agreeCount    = tierData.agreeCount;
    s.coherenceBonus= tierData.coherenceBonus;
    s.tiers = tierData.tiers.map(t => ({
      name: t.name, score: t.score, val: t.val, reading: t.reading
    }));
    const vol = calculateVolRegime();
    s.volRegime     = vol.regime;
    s.atrPct        = vol.percentile;
    s.atr           = vol.atr ? (vol.atr / pipSize).toFixed(1) + ' pips' : 'N/A';
    s.positionSize  = calcPositionSize(tierData.totalScore, vol);
  }

  if (quote) s.price = quote.price.toFixed(digits);

  const asia = S.asiaRangeData[sym];
  if (asia?.today) {
    s.asiaHigh      = asia.today.high.toFixed(digits);
    s.asiaLow       = asia.today.low.toFixed(digits);
    s.asiaRangePips = (asia.today.range / pipSize).toFixed(0);
    if (quote) {
      const p = quote.price;
      const pct = ((p - asia.today.low) / asia.today.range * 100).toFixed(1);
      s.priceVsAsia  = p > asia.today.high ? `ABOVE range (+${((p - asia.today.high)/pipSize).toFixed(1)}p)` :
                       p < asia.today.low  ? `BELOW range (${((p - asia.today.low)/pipSize).toFixed(1)}p)` :
                       `Inside range at ${pct}%`;
    }
  }
  if (asia?.yesterday) {
    s.asiaYestHigh = asia.yesterday.high.toFixed(digits);
    s.asiaYestLow  = asia.yesterday.low.toFixed(digits);
  }

  const monday = S.mondayRangeData[sym];
  if (monday?.current) {
    s.mondayHigh      = monday.current.high.toFixed(digits);
    s.mondayLow       = monday.current.low.toFixed(digits);
    s.mondayRangePips = (monday.current.range / pipSize).toFixed(0);
    if (quote) {
      const p = quote.price;
      const pct = ((p - monday.current.low) / monday.current.range * 100).toFixed(1);
      s.priceVsMonday = p > monday.current.high ? `ABOVE Monday range (+${((p - monday.current.high)/pipSize).toFixed(1)}p)` :
                        p < monday.current.low  ? `BELOW Monday range (${((p - monday.current.low)/pipSize).toFixed(1)}p)` :
                        `Inside Monday range at ${pct}%`;
    }
  }

  const piv = calculatePivots();
  s.pp = piv.pp?.toFixed(digits); s.r1 = piv.r1?.toFixed(digits); s.r2 = piv.r2?.toFixed(digits); s.r3 = piv.r3?.toFixed(digits);
  s.s1 = piv.s1?.toFixed(digits); s.s2 = piv.s2?.toFixed(digits); s.s3 = piv.s3?.toFixed(digits);

  if (quote && S.asiaRangeData[sym] && S.fredData) {
    const tierData = calculateTierScores();
    const vol = calculateVolRegime();
    const bias = tierData.totalScore > 4 ? 'LONG' : tierData.totalScore < -4 ? 'SHORT' : 'NEUTRAL';
    const all = [
      ...(asia?.confluences||[]).map(c=>({...c,source:'asia'})),
      ...(monday?.confluences||[]).map(c=>({...c,source:'monday'}))
    ];
    const enhanced = enhanceConfluences(all, quote.price, bias, piv, vol, tierData.totalScore);
    s.confluenceCount = enhanced.length;
    s.confluences = enhanced.slice(0, 10).map(c => ({
      price:     c.price.toFixed(digits),
      stars:     c.stars,
      tight:     c.isTight,
      density:   c.density || 1,
      distPips:  c.distance.toFixed(1),
      sources:   `${c.source === 'asia' ? 'Asia' : 'Monday'} SD${c.todayFib}/${c.yesterdayFib}`,
      direction: c.direction,
      aligned:   c.aligned,
      pivotMatch:c.pivotMatch
    }));
  }

  // GEX AND P/C ARE REPORTED AS THE EVIDENCE SUPPORTS, NOT AS FOLKLORE.
  //
  // Both of these used to ship a confident sentence into a paid prompt. Corrected
  // 2026-10-02 against `gex-range` in js/deskEvidence.js (793 NQ days, pre-registered
  // in 0663f29, event-day confound closed in 0afafbb). Three things the old wording
  // got wrong, all of them now settled by that study:
  //
  //   1. It asserted DIRECTION ("mean-reversion bias", "breakout risk"). The finding
  //      has NO directional content. G3's wall-magnet direction was separately
  //      falsified at 48.8% out-of-sample.
  //   2. It had the asymmetry BACKWARDS. Short-gamma days sit at DR ~1.02 -- the
  //      usual amount of movement. Long-gamma days sit at ~0.85. The reliable state
  //      is "long gamma is quiet", not "short gamma is wild".
  //   3. It was said about EVERY instrument. The result is NQ's; it explicitly does
  //      not generalise to FX, and the board is mostly FX.
  //
  // So the read is scoped by instrument and never promoted to a direction.
  const NQ_SYMS = new Set(['NAS100', 'NQ', 'USTEC', 'US100', 'NDX']);
  const FX_RE   = /^[A-Z]{3}(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD)$/;

  function gexRead(gex, sym) {
    const state = gex > 0
      ? 'Positive GEX (dealers long gamma). Where this has been measured, these days are QUIETER than a volatility-matched baseline'
      : 'Negative GEX (dealers short gamma). Where this has been measured, these days run at ABOUT the normal amount of movement — not wilder';
    const scope = NQ_SYMS.has(sym)
      ? 'Validated on this instrument: 793 days, +0.315 vol-matched, 4/4 specifications, 6/6 years, unchanged on event days.'
      : FX_RE.test(sym)
        ? 'NOT VALIDATED HERE: the effect was tested on FX and does not generalise. Treat as decoration on this instrument.'
        : 'UNTESTED on this instrument — validated only on the Nasdaq. Do not lean on it.';
    return `${state}. RANGE ONLY — this carries no directional information. ${scope}`;
  }

  // P/C is an interpretation, not a reading, and the data cannot settle it. Open
  // interest counts a contract once and does not record who opened it, so put-heavy
  // is equally consistent with puts BOUGHT as hedges and puts SOLD for income; the
  // commonest institutional options strategy of all -- covered-call overwriting --
  // lands in totalCallOI from a seller whose upside is capped, not a bull. The 1.3 /
  // 0.77 cut has no recorded provenance and no entry in the evidence ledger, so the
  // number is reported and the inference is left to the reader.
  function pcBias(pc) {
    if (!Number.isFinite(pc)) return 'n/a';
    const tilt = pc > 1.3 ? 'put-heavy' : pc < 0.77 ? 'call-heavy' : 'balanced';
    return `${tilt} — positioning tilt only. Open interest does not record who opened the contract, so this does NOT establish a direction (a sold put is bullish, a sold call is not). Untested on this desk.`;
  }

  try {
    const store = JSON.parse(localStorage.getItem('oi_store') || '{}');
    const inst = store[sym] || null;
    if (inst) {
      let gammaFlip = null;
      if (inst.gexProfile && inst.gexProfile.length > 1) {
        for (let i = 1; i < inst.gexProfile.length; i++) {
          if (Math.sign(inst.gexProfile[i].netGex) !== Math.sign(inst.gexProfile[i-1].netGex)) {
            gammaFlip = inst.gexProfile[i].strike;
            break;
          }
        }
      }
      const gex = inst.exposures?.gex ?? 0;
      s.oi = {
        maxPain:     oiFmtStrike(inst.maxPain, sym),
        callWall:    oiFmtStrike(inst.callWall, sym),
        callWallOI:  oiFmtOI(inst.callWallOI),
        putWall:     oiFmtStrike(inst.putWall, sym),
        putWallOI:   oiFmtOI(inst.putWallOI),
        pcRatio:     inst.pcRatio?.toFixed(2),
        pcBias:      pcBias(inst.pcRatio),
        totalCallOI: oiFmtOI(inst.totalCallOI),
        totalPutOI:  oiFmtOI(inst.totalPutOI),
        totalCallChg:oiFmtChg(inst.totalCallChg),
        totalPutChg: oiFmtChg(inst.totalPutChg),
        gex:         (gex/1e9).toFixed(2) + 'Bn',
        dex:         inst.exposures?.dex ? inst.exposures.dex.toFixed(0) : 'N/A',
        gexRead:     gexRead(gex, sym),
        gammaFlip:   gammaFlip ? oiFmtStrike(gammaFlip, sym) : 'None detected',
        callWalls:   (inst.callWalls||[]).slice(0, 6).map(w => `${oiFmtStrike(w.strike, sym)} (${oiFmtOI(w.oi)})`),
        putWalls:    (inst.putWalls||[]).slice(0, 6).map(w => `${oiFmtStrike(w.strike, sym)} (${oiFmtOI(w.oi)})`),
        topLevels:   (inst.topLevels||[]).slice(0, 6).map(l => ({
          strike:  oiFmtStrike(l.strike, sym),
          callOI:  oiFmtOI(l.callOI),
          putOI:   oiFmtOI(l.putOI)
        }))
      };
      if (quote) s.oi.price = quote.price.toFixed(digits);
    }
  } catch(e) {}

  if (S.fredData) {
    s.vix     = S.fredData.vix?.value?.toFixed(1);
    s.vixPrev = S.fredData.vix?.prev?.toFixed(1);
    s.dxy     = S.fredData.dxy?.value?.toFixed(2);
    s.dxyPrev = S.fredData.dxy?.prev?.toFixed(2);
    s.nfci    = S.fredData.nfci?.value?.toFixed(2);
    s.tips    = S.fredData.tips?.value?.toFixed(2);
    s.bei     = S.fredData.bei?.value?.toFixed(2);
    const hyRaw = S.fredData.hy?.value;
    const hyPrevRaw = S.fredData.hy?.prev;
    s.hy      = hyRaw ? (hyRaw * 100).toFixed(0) : null;
    s.hyPrev  = hyPrevRaw ? (hyPrevRaw * 100).toFixed(0) : null;
    const us2y  = S.fredData.us2y?.value;
    const us10y = S.fredData.us10y?.value;
    if (us2y && us10y) {
      s.us2s10s   = ((us10y - us2y) * 100).toFixed(1);
      s.curveShape = parseFloat(s.us2s10s) < 0 ? 'INVERTED — recession signal, rate cut expectations dominant' :
                     parseFloat(s.us2s10s) < 50 ? 'FLAT — transition, weak growth expectations' :
                     'NORMAL (steep) — growth expectations, carry trades favoured';
    }
    const aud = S.fredData.aud_usd?.value, audP = S.fredData.aud_usd?.prev;
    const jpy = S.fredData.usd_jpy?.value, jpyP = S.fredData.usd_jpy?.prev;
    if (aud && jpy) s.audjpy = (aud * jpy).toFixed(2);
    if (audP && jpyP) s.audjpyPrev = (audP * jpyP).toFixed(2);

    const curves = getForeignCurves();
    s.foreignCurves = curves.map(c => `${c.name} ${c.spread >= 0 ? '+' : ''}${c.spread.toFixed(0)}bp (${c.status})`).join(' | ');
  }

  if (S.fredData) {
    const sent = calculateRiskSentiment();
    s.riskSentiment = `${sent.status} — AUD/JPY ${sent.audjpy.text}, HY ${sent.hy.text}, composite: ${sent.composite.toUpperCase()}`;
  }

  try {
    const vol = calculateVolRegime();
    if (vol.garch) {
      s.garch = {
        forecast:   vol.garch.pips.toFixed(0) + ' pips',
        ci68:       vol.garch.ci68Pips.toFixed(0) + ' pips',
        ci95:       vol.garch.ci95Pips.toFixed(0) + ' pips',
        cluster:    vol.garch.cluster,
        clusterMsg: vol.garch.clusterMsg,
        sigmaAnn:   vol.garch.sigmaAnnual.toFixed(1) + '%',
        usedToday:  vol.usedRangePips.toFixed(0) + ' pips (' + vol.usedPct + '% of 68% CI)',
        remaining:  vol.remainingPips.toFixed(0) + ' pips remaining today',
      };
    }
    const bars = filterTradingDays(S.ohlcData[sym]?.values);
    if (bars && bars.length >= 30) {
      const barsChron = [...bars].reverse();
      const trs = [];
      for (let i = 1; i < barsChron.length; i++) {
        const h = parseFloat(barsChron[i].high), l = parseFloat(barsChron[i].low), pc = parseFloat(barsChron[i-1].close);
        trs.push(Math.max(h-l, Math.abs(h-pc), Math.abs(l-pc)));
      }
      const rt = computeRegimeTransition(trs.reverse());
      if (rt) {
        s.regimeTransition = {
          risk:             rt.transitionRisk,
          score:            rt.riskScore,
          consecutiveDays:  rt.consecutiveDays,
          regime:           rt.currentRegime,
          compressing:      rt.compressing,
          expanding:        rt.expanding,
          summary:          rt.riskText,
          detail:           rt.riskDetail,
        };
      }
    }
  } catch(e) {}

  try {
    const cData = S.compassData[sym];
    if (cData) {
      const arma = computeARMAForecast(cData);
      if (arma) {
        s.armaForecast = {
          direction:   arma.direction,
          confidence:  arma.confidence,
          skill:       arma.avgSkill + '% vs random walk',
          f1d:         arma.f10_1d != null ? (arma.f10_1d >= 0 ? '+' : '') + (arma.f10_1d * 100).toFixed(1) + 'bp (1-day)' : null,
          f5d:         arma.f10_5d != null ? (arma.f10_5d >= 0 ? '+' : '') + (arma.f10_5d * 100).toFixed(1) + 'bp (5-day)' : null,
          pairBias:    arma.direction === 'MIXED' ? 'Conflicting — no directional edge from spread forecast' :
                       arma.direction === 'BULLISH' ? `Spread forecast bullish for ${sym.split('/')[0]} over 5 days` :
                       `Spread forecast bearish for ${sym.split('/')[0]} over 5 days`,
          phi:         arma.arma10?.phi,
          theta:       arma.arma10?.theta,
        };
      }
    }
  } catch(e) {}

  try {
    if (quote && S.fredData) {
      const tierData = calculateTierScores();
      const vol = calculateVolRegime();
      const piv = calculatePivots();
      const as  = S.asiaRangeData[sym] || { today:null, yesterday:null, confluences:[] };
      const mo  = S.mondayRangeData[sym] || { current:null, previous:null, confluences:[] };
      const bias = tierData.totalScore > 4 ? 'LONG' : tierData.totalScore < -4 ? 'SHORT' : 'NEUTRAL';
      const all  = [...(as.confluences||[]).map(c=>({...c,source:'asia'})), ...(mo.confluences||[]).map(c=>({...c,source:'monday'}))];
      const filt = filterConfluences(all);
      const enh  = enhanceConfluences(filt, quote.price, bias, piv, vol, tierData.totalScore);
      const signal = runSignalEngine(S.compassData, vol);
      const entries = runEntryScanner(signal, enh, piv, as, mo, quote, vol);
      s.topEntries = entries.slice(0, 3).map(e => ({
        price:     e.price.toFixed(digits),
        direction: e.direction,
        stars:     e.totalStars,
        tags:      e.tags.map(t => t.label).join(', '),
        sl:        e.sl?.toFixed(digits),
        tp:        e.tp?.toFixed(digits),
        slPips:    e.slPips?.toFixed(0),
        tpPips:    e.tpPips?.toFixed(0),
        rr:        e.rrRatio,
        size:      e.size,
        tpNote:    e.tpNote,
        tpCapped:  e.tpCapped,
      }));
      s.spreadSignal = {
        bias:        signal.bias,
        type:        signal.type,
        score:       signal.score + '/' + signal.maxScore,
        fvPips:      signal.fvPips?.toFixed(0),
        fvBull:      signal.fvBull,
        lagDetected: signal.lagDetected,
      };
    }
  } catch(e) {}

  try {
    const cot = cotSnapshotForAI(sym);
    if (cot) s.cot = cot;
  } catch(e) {}

  // Session Intelligence
  if (S.sessionData) {
    s.session = {
      name:       S.sessionData.name,
      londonTime: S.sessionData.londonTime,
      confidence: S.sessionData.confidence,
      desc:       S.sessionData.desc,
    };
  }

  // Vol Impulse
  try {
    const vol = calculateVolRegime();
    if (vol.volImpulse) {
      s.volImpulse = {
        bias: vol.volBias,
        pct:  vol.volImpulsePct,
      };
    }
  } catch(e) {}

  // USD Strength Composite (cross-pair)
  const _usd = S.usdStrength || computeUSDStrength();
  if (_usd) {
    s.usdStrength = {
      score:      _usd.score?.toFixed(2),
      trend:      _usd.trend,
      strength:   _usd.strength,
      pairsUsed:  _usd.pairsUsed,
      label:      _usd.label,
      fredConflict: _usd.fredConflict,
      perPair:    (_usd.contributions || []).map(c => `${c.sym.replace('/','')} z:${c.z >= 0 ? '+' : ''}${c.z.toFixed(2)}`).join(' | '),
    };
    // Cross-pair conflict against current signal bias
    try {
      const _signal = runSignalEngine(S.compassData, calculateVolRegime());
      const _conflict = detectCrossConflict(_usd, _signal.bias, S.currentPair);
      if (_conflict) s.crossConflict = _conflict;
    } catch(e) {}
  }

  // Dollar Regime
  if (S.dollarRegime) {
    s.dollarRegime = S.dollarRegime;
  } else {
    try { s.dollarRegime = computeDollarRegime(); } catch(e) {}
  }

  // Economic Event Risk
  if (S.eventRisk && !S.eventRisk.unavailable) {
    s.eventRisk = {
      level:        S.eventRisk.level,
      sizeMult:     S.eventRisk.sizeMult,
      currencyRisk: S.eventRisk.currencyRisk,
      inNext4h:     (S.eventRisk.inNext4h || []).map(e => ({
        time:    e.time,
        country: e.country,
        event:   e.event,
        impact:  e.impact,
      })),
    };
  }

  // Macro Surprise Index
  if (S.surpriseIndex && Object.keys(S.surpriseIndex).length > 0) {
    s.surpriseIndex = Object.fromEntries(Object.entries(S.surpriseIndex).filter(([k, v]) => typeof v === 'number'));
    try {
      const ps = getPairSurpriseScore();
      if (ps) s.pairSurprise = ps.net;
    } catch(e) {}
  }

  // Macro Quadrant Regime
  if (S.macroQuadrant) {
    const mq = S.macroQuadrant;
    s.macroRegime = {
      regime:           mq.regime,
      growthBull:       mq.growthBull,
      inflationBull:    mq.inflationBull,
      strategyType:     mq.strategyType,
      strategyDetail:   mq.strategyDetail,
      confidence:       mq.confidence,
      growthFactors:    mq.growthFactors.join(', '),
      inflationFactors: mq.inflationFactors.join(', '),
      butterfly:        mq.butterfly?.toFixed(3),
      frontSlope:       mq.frontSlope?.toFixed(3),
      us5y:             mq.us5y?.toFixed(2),
      tips5:            mq.tips5?.toFixed(2),
    };
  }

  // O-to-C Forecast
  if (S.otcForecast) {
    const f = S.otcForecast;
    s.otcForecast = {
      median:       f.median.toFixed(2),
      medianPips:   f.medianPips.toFixed(0),
      p25Pips:      f.p25Pips.toFixed(0),
      p75Pips:      f.p75Pips.toFixed(0),
      bullFrac:     (f.bullFrac * 100).toFixed(0) + '%',
      sessionChar:  f.sessionChar,
      coherence:    f.coherence,
      sampleSize:   f.sampleSize,
      regimeMatch:  f.regimeMatched,
    };
  }

  // OANDA live spread
  try {
    const spreadEntry = sym ? S.spreadData[sym] : null;
    if (spreadEntry && !spreadEntry.error) {
      s.spreadPips           = spreadEntry.spreadPips;
      s.spreadClassification = spreadEntry.classification;
      s.typicalSpreadPips    = sym ? (TYPICAL_SPREADS[sym] ?? null) : null;
    }
  } catch(e) {}

  // Myfxbook retail sentiment
  try {
    if (sym) {
      const mfxKey  = toMyfxbSym(sym);
      const mfxSent = S.myfxSentiment[mfxKey];
      if (mfxSent && !mfxSent.error) {
        s.retailLongPct   = mfxSent.longPct;
        s.retailShortPct  = mfxSent.shortPct;
        s.retailSentiment = mfxSent.sentiment;
        s.retailCrowding  = mfxSent.crowding;
        s.avgLongPrice    = mfxSent.avgLongPrice;
        s.avgShortPrice   = mfxSent.avgShortPrice;
        const macroBias   = s.macroBias ?? null;
        s.retailContrarian = (macroBias === 'LONG'  && mfxSent.sentiment === 'SHORT_HEAVY') ||
                             (macroBias === 'SHORT' && mfxSent.sentiment === 'LONG_HEAVY');
      }
    }
  } catch(e) {}

  return s;
}

export async function triggerAIAnalysis() {
  const sym = S.currentPair?.symbol ?? 'Unknown';
  const btn = document.getElementById('aiAnalysisBtn');
  if (btn) { btn.classList.add('loading'); btn.querySelector('span:last-child').textContent = 'Analysing…'; }

  aiRenderCard('loading');

  try {
    const snapshot = aiCollectSnapshot();
    const res = await fetch('/api/analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pair: sym, snapshot })
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(()=>'Unknown error');
      aiRenderCard('error', errTxt.slice(0, 300));
      return;
    }

    const data = await res.json();
    if (!data.ok || !data.analysis) {
      aiRenderCard('error', data.error || 'Empty response from Claude');
      return;
    }

    aiSaveCache(sym, data.analysis, data.generatedAt);
    aiRenderCard('data', data.analysis, data.generatedAt);
    const card = document.getElementById('aiAnalysisCard');
    if (card && !card.classList.contains('open')) card.classList.add('open');

  } catch(e) {
    aiRenderCard('error', e.message);
  } finally {
    if (btn) { btn.classList.remove('loading'); btn.querySelector('span:last-child').textContent = 'Analyse'; }
  }
}

export async function aiRenderCard(state, payload, generatedAt) {
  const el = document.getElementById('aiAnalysisSection');
  if (!el) return;

  if (state === undefined) {
    const cached = S.currentPair ? await aiLoadCache(S.currentPair.symbol) : null;
    if (cached) { state = 'data'; payload = cached.analysis; generatedAt = cached.generatedAt; }
    else { state = 'empty'; }
  }

  const stampStr = generatedAt
    ? new Date(generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  let bodyHtml = '';

  if (state === 'loading') {
    bodyHtml = `<div class="ai-loading"><div class="ai-spinner"></div>Sending all dashboard data to Claude…</div>`;
  }
  else if (state === 'error') {
    bodyHtml = `<div class="ai-error">⚠ Analysis failed: ${payload || 'Unknown error'}<br><br>
      Ensure <strong>ANT_KEY</strong> is set in Railway → Variables, and that your Anthropic account has credits at console.anthropic.com → Plans &amp; Billing.</div>`;
  }
  else if (state === 'empty') {
    bodyHtml = `<div class="ai-empty">
      Click <strong style="color:var(--purple)">🧠 Analyse</strong> in the toolbar to run a full AI analysis.<br><br>
      Reads: macro score, all 7 tiers, ranges, Fib confluences, OI/GEX, pivots, yield curve, vol regime, VIX, HY spreads, DXY, carry &amp; sentiment.
    </div>`;
  }
  else if (state === 'data' && payload) {
    const a = payload;
    _lastAnalysis = { a, pair: S.currentPair?.symbol ?? '', stamp: stampStr };
    const biasClass = a.overallBias === 'LONG' ? 'long' : a.overallBias === 'SHORT' ? 'short' : 'neutral';
    const convClass = (a.conviction || 'MEDIUM').toUpperCase();
    const regimeKey = 'regime-' + (a.regime?.label || 'CHOPPY').replace(/[\s/]+/g, '-').toUpperCase();

    const levelsHtml = (a.keyLevels || []).map(l => {
      const typeKey = 'ltype-' + (l.type || '').replace(/[\s/]+/g, '-').toUpperCase().slice(0, 15);
      return `<tr>
        <td>${l.price}</td>
        <td><span class="ai-level-type ${typeKey}">${l.type}</span></td>
        <td>${l.significance}</td>
      </tr>`;
    }).join('');

    const doList  = (a.goodToDoNow || []).map(x => `<li>${x}</li>`).join('');
    const badList = (a.avoidNow    || []).map(x => `<li>${x}</li>`).join('');
    const warnList= (a.riskWarnings|| []).map(x => `<li>${x}</li>`).join('');

    bodyHtml = `
      <div class="ai-verdict ${biasClass}">
        <div class="ai-verdict-bias">${a.overallBias || '—'}</div>
        <div class="ai-verdict-score"><span>${a.convictionScore != null ? Math.min(10, Math.max(0, Math.round(a.convictionScore))) : '—'}</span>/10</div>
        <div class="ai-verdict-headline">${a.headline || ''}</div>
        <div class="ai-conviction ${convClass}">${convClass}</div>
      </div>

      <div class="ai-sections">
        <div class="ai-section">
          <div class="ai-section-label">Regime</div>
          <div class="ai-regime-pill ${regimeKey}">${a.regime?.label || '—'}</div>
          <div class="ai-section-text">${a.regime?.detail || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">Macro Read</div>
          <div class="ai-section-text">${a.macroRead || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">Yield Curve</div>
          <div class="ai-section-text">${a.yieldCurveRead || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">OI / GEX / Positioning</div>
          <div class="ai-section-text">${a.oiRead || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">Sentiment &amp; Positioning</div>
          <div class="ai-section-text">${a.sentimentPositioning || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">Reflexivity</div>
          <div class="ai-section-text">${a.reflexivity || ''}</div>
        </div>
        ${a.garchRead ? `<div class="ai-section">
          <div class="ai-section-label">⚡ GARCH Vol Read</div>
          <div class="ai-section-text">${a.garchRead}</div>
        </div>` : ''}
        ${a.armaRead ? `<div class="ai-section">
          <div class="ai-section-label">📐 ARMA Spread Read</div>
          <div class="ai-section-text">${a.armaRead}</div>
        </div>` : ''}
        ${a.spreadSignalRead ? `<div class="ai-section">
          <div class="ai-section-label">📡 Spread Signal</div>
          <div class="ai-section-text">${a.spreadSignalRead}</div>
        </div>` : ''}
        ${a.cotRead ? `<div class="ai-section">
          <div class="ai-section-label">📋 COT Positioning</div>
          <div class="ai-section-text">${a.cotRead}</div>
        </div>` : ''}
        ${a.sessionRead ? `<div class="ai-section">
          <div class="ai-section-label">🕐 Session Intelligence</div>
          <div class="ai-section-text">${a.sessionRead}</div>
        </div>` : ''}
        ${a.dollarRegimeRead ? `<div class="ai-section">
          <div class="ai-section-label">💵 Dollar Regime</div>
          <div class="ai-section-text">${a.dollarRegimeRead}</div>
        </div>` : ''}
        ${a.eventRiskRead ? `<div class="ai-section">
          <div class="ai-section-label">📅 Event Risk</div>
          <div class="ai-section-text">${a.eventRiskRead}</div>
        </div>` : ''}
        ${a.surpriseRead ? `<div class="ai-section">
          <div class="ai-section-label">📊 Macro Surprise</div>
          <div class="ai-section-text">${a.surpriseRead}</div>
        </div>` : ''}
        ${a.volConeRead ? `<div class="ai-section">
          <div class="ai-section-label">🌀 Vol Cone</div>
          <div class="ai-section-text">${a.volConeRead}</div>
        </div>` : ''}
        ${a.impliedVolRead ? `<div class="ai-section">
          <div class="ai-section-label">🎚 Implied Vol</div>
          <div class="ai-section-text">${a.impliedVolRead}</div>
        </div>` : ''}
        ${a.riskFlagsRead ? `<div class="ai-section">
          <div class="ai-section-label">🚦 Risk Flags</div>
          <div class="ai-section-text">${a.riskFlagsRead}</div>
        </div>` : ''}
      </div>

      <div class="ai-section full" style="margin-bottom:8px">
        <div class="ai-section-label">Trading Framework</div>
        <div class="ai-section-text">${a.tradingFramework || ''}</div>
      </div>

      ${levelsHtml ? `
      <div class="ai-section full" style="margin-bottom:8px">
        <div class="ai-section-label">Key Levels</div>
        <table class="ai-levels-table">
          <thead><tr><th>Price</th><th>Type</th><th>Why it matters</th></tr></thead>
          <tbody>${levelsHtml}</tbody>
        </table>
      </div>` : ''}

      <div class="ai-sections">
        <div class="ai-section">
          <div class="ai-section-label">Breakout trigger</div>
          <div class="ai-section-text">${a.breakoutTrigger || ''}</div>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">Reversion trigger</div>
          <div class="ai-section-text">${a.reversionTrigger || ''}</div>
        </div>
      </div>

      <div class="ai-section full" style="margin-bottom:8px">
        <div class="ai-break-row">
          <span class="ai-break-label">Clean break potential</span>
          <span class="ai-break-pill bp-${(a.cleanBreakPotential||'MEDIUM').toUpperCase()}">${a.cleanBreakPotential || '—'}</span>
        </div>
        <div class="ai-section-text">${a.cleanBreakRationale || ''}</div>
      </div>

      <div class="ai-sections">
        <div class="ai-section">
          <div class="ai-section-label">✓ Good to do now</div>
          <ul class="ai-list good">${doList}</ul>
        </div>
        <div class="ai-section">
          <div class="ai-section-label">✕ Avoid now</div>
          <ul class="ai-list bad">${badList}</ul>
        </div>
      </div>

      ${warnList ? `
      <div class="ai-section full" style="margin-top:6px">
        <div class="ai-section-label">⚠ Risk warnings / invalidation</div>
        <ul class="ai-list warn">${warnList}</ul>
      </div>` : ''}

      <div style="text-align:right;margin-top:8px">
        <span style="font-size:10px;color:var(--text3)">Cached · persists until refreshed · </span>
        <a href="#" onclick="window.triggerAIAnalysis();return false;" style="font-size:10px;color:var(--purple);text-decoration:none">↻ Refresh</a>
      </div>
    `;
  }

  const isOpen = state === 'data' || state === 'loading';

  // TLDR panel — only shown when analysis data is available
  const tldrHtml = (state === 'data' && payload?.tldr) ? (() => {
    const a = payload;
    const biasClass = (a.overallBias === 'LONG' ? 'long' : a.overallBias === 'SHORT' ? 'short' : 'neutral');
    const convClass = (a.conviction || 'MEDIUM').toUpperCase();
    const score = a.convictionScore != null ? Math.min(10, Math.max(0, Math.round(a.convictionScore))) : '—';
    return `
    <div class="ai-tldr-card ${biasClass}" id="aiTldrCard">
      <div class="ai-tldr-left">
        <div class="ai-tldr-bias">${a.overallBias || '—'}</div>
        <div class="ai-tldr-score"><span>${score}</span>/10</div>
        <div class="ai-conviction ${convClass}" style="margin-top:4px">${convClass}</div>
      </div>
      <div class="ai-tldr-right">
        <div class="ai-tldr-right-header">
          <span class="ai-tldr-label">📋 TLDR</span>
          <button id="aiTldrCopyBtn" onclick="copyAITldr()" class="ai-tldr-copy-btn" title="Copy TLDR to clipboard">Copy</button>
        </div>
        <pre class="ai-tldr-body">${a.tldr.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</pre>
      </div>
    </div>`;
  })() : '';

  el.innerHTML = `
    ${tldrHtml}
    <div class="ai-card ${isOpen ? 'open' : ''} ${state === 'data' ? 'has-data' : ''}" id="aiAnalysisCard">
      <div class="ai-card-header" onclick="document.getElementById('aiAnalysisCard').classList.toggle('open')">
        <span class="ai-card-title">🧠 AI Market Intelligence</span>
        ${stampStr ? `<span class="ai-card-stamp">${stampStr}</span>` : ''}
        ${state === 'data' ? `<button id="aiCopyBtn" onclick="event.stopPropagation();copyAIAnalysis()" style="font-size:10px;padding:2px 8px;border-radius:6px;border:1px solid var(--border2);background:var(--s2);color:var(--text2);cursor:pointer;font-weight:500;margin-left:auto;margin-right:6px;flex-shrink:0" title="Copy full analysis to clipboard">Copy full</button>` : ''}
        <span class="ai-card-chevron">▼</span>
      </div>
      <div class="ai-card-body">${bodyHtml}</div>
    </div>
  `;
}

export function aiRenderCardOnUpdate() {
  const existing = document.getElementById('aiAnalysisCard');
  if (existing && existing.classList.contains('has-data')) return;
  aiRenderCard();
}

export async function copyAIAnalysis() {
  if (!_lastAnalysis) return;
  const { a, pair, stamp } = _lastAnalysis;
  const score = a.convictionScore != null
    ? Math.min(10, Math.max(0, Math.round(a.convictionScore)))
    : '—';

  const section = (label, value) =>
    value ? `\n${label.toUpperCase()}\n${value}\n` : '';

  const list = (items) =>
    (items || []).map(x => `  • ${x}`).join('\n');

  // Plain text — readable in any editor
  const plain = [
    `${pair} — AI Market Analysis  ${stamp ? '(' + stamp + ')' : ''}`,
    '═'.repeat(52),
    `${a.overallBias}  ${score}/10  ${a.conviction} CONVICTION`,
    a.headline,
    '',
    section('Regime', `${a.regime?.label}${a.regime?.detail ? ' — ' + a.regime.detail : ''}`),
    section('Macro Read', a.macroRead),
    section('Yield Curve', a.yieldCurveRead),
    section('OI / GEX', a.oiRead),
    section('Sentiment', a.sentimentPositioning),
    section('Reflexivity', a.reflexivity),
    a.garchRead   ? section('GARCH Vol', a.garchRead)         : '',
    a.armaRead    ? section('ARMA Spread', a.armaRead)        : '',
    a.spreadSignalRead ? section('Spread Signal', a.spreadSignalRead) : '',
    a.cotRead     ? section('COT Positioning', a.cotRead)     : '',
    a.sessionRead ? section('Session', a.sessionRead)         : '',
    a.dollarRegimeRead ? section('Dollar Regime', a.dollarRegimeRead) : '',
    a.eventRiskRead    ? section('Event Risk', a.eventRiskRead)       : '',
    a.surpriseRead     ? section('Macro Surprise', a.surpriseRead)    : '',
    a.volConeRead      ? section('Vol Cone', a.volConeRead)           : '',
    a.impliedVolRead   ? section('Implied Vol', a.impliedVolRead)     : '',
    a.riskFlagsRead    ? section('Risk Flags', a.riskFlagsRead)       : '',
    section('Trading Framework', a.tradingFramework),
    a.keyLevels?.length ? '\nKEY LEVELS\n' + a.keyLevels.map(l =>
      `  ${l.price}  [${l.type}]  ${l.significance}`).join('\n') + '\n' : '',
    section('Breakout Trigger', a.breakoutTrigger),
    section('Reversion Trigger', a.reversionTrigger),
    `\nCLEAN BREAK POTENTIAL: ${a.cleanBreakPotential}`,
    a.cleanBreakRationale ? `${a.cleanBreakRationale}\n` : '',
    a.goodToDoNow?.length ? `\nGOOD TO DO NOW\n${list(a.goodToDoNow)}\n` : '',
    a.avoidNow?.length    ? `\nAVOID NOW\n${list(a.avoidNow)}\n`         : '',
    a.riskWarnings?.length ? `\nRISK WARNINGS\n${list(a.riskWarnings)}\n` : '',
  ].join('');

  // HTML — preserves formatting when pasting into Word, Notion, email etc.
  const biasColor = a.overallBias === 'LONG' ? '#16a34a' : a.overallBias === 'SHORT' ? '#dc2626' : '#d97706';
  const row = (label, value) => value
    ? `<tr><td style="font-weight:600;padding:4px 10px 4px 0;color:#6b7280;white-space:nowrap;vertical-align:top">${label}</td><td style="padding:4px 0">${value}</td></tr>`
    : '';
  const levelRows = (a.keyLevels || []).map(l =>
    `<tr><td style="padding:3px 10px 3px 0;font-family:monospace">${l.price}</td><td style="padding:3px 10px 3px 0;color:#7c3aed;font-weight:600">${l.type}</td><td style="padding:3px 0;color:#6b7280">${l.significance}</td></tr>`
  ).join('');

  const html = `
<div style="font-family:system-ui,sans-serif;font-size:13px;line-height:1.5;max-width:700px;color:#111">
  <div style="background:#f9f9f9;border-left:4px solid ${biasColor};padding:12px 16px;margin-bottom:12px;border-radius:4px">
    <div style="font-size:20px;font-weight:700;color:${biasColor}">${a.overallBias} <span style="font-size:14px">${score}/10 · ${a.conviction}</span></div>
    <div style="margin-top:4px;color:#374151">${a.headline || ''}</div>
    ${stamp ? `<div style="font-size:11px;color:#9ca3af;margin-top:4px">${pair} · ${stamp}</div>` : ''}
  </div>
  <table style="border-collapse:collapse;width:100%;margin-bottom:12px">
    ${row('Regime',         `<strong>${a.regime?.label || ''}</strong>${a.regime?.detail ? ' — ' + a.regime.detail : ''}`)}
    ${row('Macro Read',     a.macroRead)}
    ${row('Yield Curve',    a.yieldCurveRead)}
    ${row('OI / GEX',       a.oiRead)}
    ${row('Sentiment',      a.sentimentPositioning)}
    ${row('Reflexivity',    a.reflexivity)}
    ${a.garchRead        ? row('GARCH Vol',      a.garchRead)        : ''}
    ${a.armaRead         ? row('ARMA Spread',    a.armaRead)         : ''}
    ${a.spreadSignalRead ? row('Spread Signal',  a.spreadSignalRead) : ''}
    ${a.cotRead          ? row('COT',            a.cotRead)          : ''}
    ${a.sessionRead      ? row('Session',        a.sessionRead)      : ''}
    ${a.dollarRegimeRead ? row('Dollar Regime',  a.dollarRegimeRead) : ''}
    ${a.eventRiskRead    ? row('Event Risk',     a.eventRiskRead)    : ''}
    ${a.surpriseRead     ? row('Macro Surprise', a.surpriseRead)     : ''}
    ${a.volConeRead      ? row('Vol Cone',       a.volConeRead)      : ''}
    ${a.impliedVolRead   ? row('Implied Vol',    a.impliedVolRead)   : ''}
    ${a.riskFlagsRead    ? row('Risk Flags',     a.riskFlagsRead)    : ''}
    ${row('Framework',      a.tradingFramework)}
  </table>
  ${levelRows ? `<div style="font-weight:600;margin-bottom:4px;color:#6b7280">KEY LEVELS</div><table style="border-collapse:collapse;margin-bottom:12px">${levelRows}</table>` : ''}
  <table style="border-collapse:collapse;width:100%;margin-bottom:12px">
    ${row('Breakout trigger',  a.breakoutTrigger)}
    ${row('Reversion trigger', a.reversionTrigger)}
    ${row('Clean break',       `<strong>${a.cleanBreakPotential || ''}</strong>${a.cleanBreakRationale ? ' — ' + a.cleanBreakRationale : ''}`)}
  </table>
  ${a.goodToDoNow?.length ? `<div style="font-weight:600;color:#16a34a;margin-bottom:2px">✓ Good to do now</div><ul style="margin:0 0 10px;padding-left:18px">${a.goodToDoNow.map(x=>`<li>${x}</li>`).join('')}</ul>` : ''}
  ${a.avoidNow?.length    ? `<div style="font-weight:600;color:#dc2626;margin-bottom:2px">✕ Avoid now</div><ul style="margin:0 0 10px;padding-left:18px">${a.avoidNow.map(x=>`<li>${x}</li>`).join('')}</ul>` : ''}
  ${a.riskWarnings?.length ? `<div style="font-weight:600;color:#d97706;margin-bottom:2px">⚠ Risk warnings</div><ul style="margin:0 0 10px;padding-left:18px">${a.riskWarnings.map(x=>`<li>${x}</li>`).join('')}</ul>` : ''}
</div>`;

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/plain': new Blob([plain], { type: 'text/plain' }),
        'text/html':  new Blob([html],  { type: 'text/html'  }),
      }),
    ]);
  } catch {
    // Fallback for browsers that don't support ClipboardItem
    await navigator.clipboard.writeText(plain).catch(() => {});
  }

  const btn = document.getElementById('aiCopyBtn');
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = 'Copied ✓';
    btn.style.color      = 'var(--green)';
    btn.style.borderColor= 'var(--green-bd)';
    setTimeout(() => {
      btn.textContent      = orig;
      btn.style.color      = '';
      btn.style.borderColor= '';
    }, 2000);
  }
}

export async function copyAITldr() {
  if (!_lastAnalysis?.a?.tldr) return;
  const text = _lastAnalysis.a.tldr;

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // fallback — write to a temp textarea
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  const btn = document.getElementById('aiTldrCopyBtn');
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = 'Copied ✓';
    btn.classList.add('copied');
    setTimeout(() => {
      btn.textContent = orig;
      btn.classList.remove('copied');
    }, 2000);
  }
}

// ── Analyse All Pairs ─────────────────────────────────────────────────────────
// Cycles through every pair in the background, collects a snapshot for each,
// calls /api/analysis, saves the result to cache, and marks the pair tab with a
// coloured dot. The active pair's DOM is never disrupted.

let _analyseAllRunning = false;

export async function analyseAllPairs() {
  if (_analyseAllRunning) return;
  _analyseAllRunning = true;

  const btn = document.getElementById('analyseAllBtn');
  const setBtn = (text, cls) => {
    if (!btn) return;
    btn.querySelector('span:last-child').textContent = text;
    btn.className = 'ai-analyse-btn ' + (cls || '');
  };

  // Reset any previous dots and button state
  const pairCount = PAIRS.length;
  document.querySelectorAll('.ptab-dot').forEach(d => d.remove());
  PAIRS.forEach((p, i) => _setTabDot(i, 'pending'));

  setBtn(`0 / ${pairCount}`, 'loading');

  const savedPair = S.currentPair;
  let doneCount = 0;

  for (let i = 0; i < PAIRS.length; i++) {
    const pair = PAIRS[i];
    const sym  = pair.symbol;

    _setTabDot(i, 'running');

    try {
      // Load data for this pair without switching the visible tab
      await window.loadPairDataForAnalysis(sym);

      // Temporarily swap S.currentPair so all snapshot helpers read the right
      // data. aiCollectSnapshot() now reads the quote from window._latestQuotes
      // keyed by the active symbol, so no _latestQuote juggling is needed.
      S.currentPair = pair;

      const snapshot = aiCollectSnapshot();

      // Restore immediately — we have the snapshot
      S.currentPair = savedPair;

      const res = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair: sym, snapshot }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok || !data.analysis) throw new Error(data.error || 'Empty response');

      aiSaveCache(sym, data.analysis, data.generatedAt);
      _setTabDot(i, 'done');

    } catch(e) {
      S.currentPair = savedPair; // always restore on error
      _setTabDot(i, 'error');
      console.warn(`Analyse All: ${sym} failed —`, e.message);
    }

    doneCount++;
    setBtn(`${doneCount} / ${pairCount}`, 'loading');
  }

  // Restore active pair state fully
  S.currentPair = savedPair;
  _analyseAllRunning = false;

  const allDone   = document.querySelectorAll('.ptab-dot.done').length;
  const hadErrors = document.querySelectorAll('.ptab-dot.error').length > 0;
  setBtn(hadErrors ? `Done (${allDone}✓)` : 'All Done ✓', 'done');

  // Refresh the AI card if the current pair was analysed
  aiRenderCard();
}

function _setTabDot(tabIndex, state) {
  const tab = document.querySelectorAll('.ptab')[tabIndex];
  if (!tab) return;
  let dot = tab.querySelector('.ptab-dot');
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'ptab-dot';
    tab.appendChild(dot);
  }
  dot.className = `ptab-dot ${state}`;
  dot.title = state === 'done' ? 'Analysis ready' : state === 'error' ? 'Analysis failed' : state === 'running' ? 'Analysing…' : 'Queued';
}
