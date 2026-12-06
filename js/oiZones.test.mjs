// Synthetic test for the OI bot strategy (regime-switch planner). No network.
//   node js/oiZones.test.mjs
import { buildOIZones, explainNoZones, wallHoldScore, gexShareAtStrike, oiSizeCalibrationStats } from './oiZones.js';

let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };

// Gold-ish: spot 4200, max pain 4200, call wall 4300 (strong), put wall 4100 (strong).
const base = {
  maxPain: 4200,
  callWall: 4300, putWall: 4100,
  callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }, { strike: 4250, oi: 4000, tier: 'weak', mult: 1.4 }],
  putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3.0 }, { strike: 4050, oi: 4000, tier: 'weak', mult: 1.3 }],
  concentration: { read: 'concentrated', top5Pct: 62 },
};
const cfg = { pip: 1.0, minTier: 'strong', slBufferPips: 5, extendedPips: 30, breakPips: 20 };

console.log('[PIN regime — fade strong walls toward max pain]');
{
  const z = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, cfg);   // +GEX → PIN
  const sell = z.find(x => x.side === 'sell'), buy = z.find(x => x.side === 'buy');
  ok('sell zone at the call wall (fade resistance)', sell && sell.mode === 'fade' && sell.level === 4300 && sell.entry === 4300);
  ok('sell SL structural above the wall', sell.sl === 4305);
  ok('sell TP1 = max pain (below)', sell.tp1 === 4200);
  ok('buy zone at the put wall (fade support)', buy && buy.level === 4100 && buy.tp1 === 4200);
  ok('only STRONG walls (weak 4250/4050 excluded)', !z.some(x => x.level === 4250 || x.level === 4050));
  ok('concentrated → size factor > 1', sell.sizeFactor > 1, `${sell.sizeFactor}`);
  ok('rationale explains it', /PIN.*call wall.*fade.*max pain/.test(sell.rationale), sell.rationale);
}

console.log('[BREAKOUT regime — follow wall breaks (squeeze)]');
{
  const z = buildOIZones({ ...base, exposures: { gex: -5000 } }, 4200, cfg);   // −GEX → BREAKOUT
  const up = z.find(x => x.mode === 'break' && x.side === 'buy');
  const dn = z.find(x => x.mode === 'break' && x.side === 'sell');
  ok('call wall → follow break UP past wall+breakPips', up && up.level === 4300 && up.entry === 4320);
  ok('put wall → follow break DOWN past wall−breakPips', dn && dn.level === 4100 && dn.entry === 4080);
  ok('break SL back inside the wall', up.sl === 4295 && dn.sl === 4105);
  ok('no fade zones in BREAKOUT', !z.some(x => x.mode === 'fade'));
}

console.log('[BREAKOUT — walls price already went through are not break candidates]');
{
  // Spot 4150: the 4100 put wall is below (valid break DOWN); a put wall at 4180 sits ABOVE
  // spot — it used to become a sell armed to fire on a RALLY to 4160 (2026-09-30 gold).
  // Mirror: a call wall at 4120, below spot, used to become a dip-buy at 4140.
  const inst = { ...base, exposures: { gex: -5000 },
    callWalls: [...base.callWalls, { strike: 4120, oi: 9500, tier: 'strong', mult: 3.3 }],
    putWalls: [...base.putWalls, { strike: 4180, oi: 8500, tier: 'strong', mult: 3.1 }] };
  const z = buildOIZones(inst, 4150, cfg).filter(x => x.mode === 'break');
  ok('put wall above spot → no break-sell', !z.some(x => x.side === 'sell' && x.level === 4180));
  ok('call wall below spot → no break-buy', !z.some(x => x.side === 'buy' && x.level === 4120));
  ok('every break sell arms BELOW spot, every break buy ABOVE',
    z.every(x => x.side === 'sell' ? x.entry < 4150 : x.entry > 4150), JSON.stringify(z.map(x => [x.side, x.entry])));
  ok('the valid walls still trade', z.some(x => x.side === 'sell' && x.level === 4100) && z.some(x => x.side === 'buy' && x.level === 4300));
}

console.log('[Breakout OI-flow confirmation — building = backed, unwinding = weak/trim]');
{
  // Break UP through the call wall. If OI is BUILDING at 4300 → confirmed (no trim);
  // if the wall is LIQUIDATING → short-covering read, size trimmed ×0.85.
  const built = { events: [{ type: 'fresh_positioning', kind: 'call', strike: 4300 }] };
  const unwind = { events: [{ type: 'liquidation', kind: 'call', strike: 4300 }] };
  const zB = buildOIZones({ ...base, exposures: { gex: -5000 } }, 4200, { ...cfg, change: built });
  const zU = buildOIZones({ ...base, exposures: { gex: -5000 } }, 4200, { ...cfg, change: unwind });
  const upB = zB.find(x => x.mode === 'break' && x.side === 'buy');
  const upU = zU.find(x => x.mode === 'break' && x.side === 'buy');
  ok('building OI → "new longs (confirmed)" in rationale', /new longs \(confirmed\)/.test(upB.rationale), upB.rationale);
  ok('unwinding OI → "short covering (weak)" in rationale', /short covering \(weak\)/.test(upU.rationale), upU.rationale);
  ok('weak break is size-trimmed vs confirmed', upU.sizeFactor < upB.sizeFactor, `${upU.sizeFactor} < ${upB.sizeFactor}`);
  // No change data → no confirmation note, no trim (unchanged behaviour).
  const upNone = buildOIZones({ ...base, exposures: { gex: -5000 } }, 4200, cfg).find(x => x.mode === 'break' && x.side === 'buy');
  ok('no change data → no confirmation note', !/confirmed|weak\)/.test(upNone.rationale), upNone.rationale);
  ok('no change data → full size (== confirmed size)', upNone.sizeFactor === upB.sizeFactor, `${upNone.sizeFactor} == ${upB.sizeFactor}`);
}

console.log('[Path-blocking wall — a nearer wall between spot and the traded zone]');
{
  // Trade the STRONG call wall at 4300, but a MODERATE call wall sits at 4250 —
  // between spot 4200 and the entry. Price hits 4250 first → flag + trim entry size.
  const inst = { ...base, exposures: { gex: 5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }, { strike: 4250, oi: 5000, tier: 'moderate', mult: 2.0 }],
    putWalls:  [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3.0 }] };
  const z = buildOIZones(inst, 4200, cfg);                    // minTier 'strong' → only 4300 traded
  const sell = z.find(x => x.side === 'sell' && x.level === 4300);
  ok('strong 4300 is still the traded wall (4250 moderate not traded)', sell && !z.some(x => x.level === 4250), z.map(x => x.level).join(','));
  ok('nearer 4250 wall flagged in the path', /moderate call wall 4250 in the path/.test(sell.rationale), sell.rationale);
  ok('blocker object carried on the zone', sell.blocker && sell.blocker.strike === 4250);
  const clear = buildOIZones({ ...inst, callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }] }, 4200, cfg).find(x => x.level === 4300);
  ok('no blocker → no path warning + full size', clear && !/in the path/.test(clear.rationale) && clear.sizeFactor > sell.sizeFactor,
    `${clear?.sizeFactor} > ${sell?.sizeFactor}`);
  // A weak (sub-blockMinTier) wall in the path does NOT trip it — avoids trivia.
  const weakInPath = buildOIZones({ ...inst, callWalls: [{ strike: 4300, oi: 9000, tier: 'strong' }, { strike: 4250, oi: 1000, tier: 'weak' }] }, 4200, cfg).find(x => x.level === 4300);
  ok('a WEAK path wall is ignored (below blockMinTier)', weakInPath && !/in the path/.test(weakInPath.rationale), weakInPath.rationale);
  // pathBlockCheck:false disables it entirely.
  const off = buildOIZones(inst, 4200, { ...cfg, pathBlockCheck: false }).find(x => x.level === 4300);
  ok('pathBlockCheck:false → no flag, no trim', off && !/in the path/.test(off.rationale) && off.sizeFactor === clear.sizeFactor, off.rationale);
}

console.log('[Max-pain reversion — near expiry + extended]');
{
  const inst = { ...base, exposures: { gex: 5000 }, expiries: { OG3: { dte: 1, maxPain: 4200 } } };
  // price 4260 = 60 away from pin 4200 (> extended 30) at 1 DTE → reversion sell.
  const z = buildOIZones(inst, 4260, cfg);
  const mp = z.find(x => x.mode === 'maxpain');
  ok('max-pain reversion fires ≤2 DTE + extended', mp && mp.side === 'sell' && mp.tp1 === 4200, JSON.stringify(mp));
  ok('rationale cites DTE + pin', /max-pain reversion.*1DTE/.test(mp.rationale), mp.rationale);
  // Not extended (price at pin) → no reversion.
  ok('no reversion when price sits at the pin', !buildOIZones(inst, 4205, cfg).some(x => x.mode === 'maxpain'));
}

console.log('[Max-pain reversion — only pulls when the traded book is long gamma (PIN)]');
{
  // The pull toward the pin is the long-gamma mechanism itself (dealers hedge
  // counter-cyclically) -- a BREAKOUT book is short gamma fighting the trade, not just a
  // reason to size it down. 2026-09-01 real case: rut, BREAKOUT, GEX 4.29x the trailing
  // median (the strongest short-gamma reading in that day's plan), price 99 points from
  // the pin -- extended enough to fire under the old regime-agnostic gate.
  const breakout = { ...base, exposures: { gex: -5000 }, dte: 1 };   // −GEX → BREAKOUT
  const drops = [];
  const blocked = buildOIZones(breakout, 4260, { ...cfg, collectDrops: drops }).find(x => x.mode === 'maxpain');
  ok('default (maxpainRequirePin true) — BREAKOUT does NOT fire max-pain', !blocked);
  const drop = drops.find(d => d.mode === 'maxpain');
  ok('the skip is LEGIBLE — collectDrops names the regime and why',
    drop && /BREAKOUT/.test(drop.reason) && /long gamma/.test(drop.reason), JSON.stringify(drop));

  const pin = { ...base, exposures: { gex: 5000 }, dte: 1 };         // +GEX → PIN
  const allowed = buildOIZones(pin, 4260, cfg).find(x => x.mode === 'maxpain');
  ok('PIN still fires max-pain (the mechanism is intact)', allowed && allowed.side === 'sell');

  // Escape hatch: maxpainRequirePin:false restores the old regime-agnostic behaviour —
  // ships disabled by default now, but not removed.
  const optOut = buildOIZones(breakout, 4260, { ...cfg, maxpainRequirePin: false }).find(x => x.mode === 'maxpain');
  ok('maxpainRequirePin:false → BREAKOUT fires again (old behaviour available)', !!optOut);

  // NEUTRAL (inside the conviction band) is not confirmed long gamma either — same gate.
  const neutral = buildOIZones({ ...base, exposures: { gex: 100 }, dte: 1 }, 4260,
    { ...cfg, gexMedianAbs: 100000, gexNeutralBand: 0.25 }).find(x => x.mode === 'maxpain');
  ok('NEUTRAL regime is also blocked (not confirmed long gamma)', !neutral);
}

console.log('[Max-pain reversion — the DTE gate reads the shape the store ACTUALLY has]');
{
  // REGRESSION: `_nearDTE` only ever read `inst.expiries`, a store shape the analyser
  // stopped writing (it writes perExpiry / dayExpiry, and the producer sets tradeInst.dte
  // to the traded expiry). Live entries carry no `expiries` key at all, so the gate saw
  // null for every instrument and Mode C could never fire — on any pair, in any config.
  // These three cases are the shapes production actually hands the planner.
  const live = { ...base, exposures: { gex: 5000 } };
  const byDte = buildOIZones({ ...live, dte: 1 }, 4260, cfg).find(x => x.mode === 'maxpain');
  ok('inst.dte (what the producer sets from dayExpiry) fires the gate', byDte && byDte.side === 'sell', JSON.stringify(byDte));

  const byPerExpiry = buildOIZones({ ...live, perExpiry: [{ dte: 1, maxPain: 4200 }, { dte: 8, maxPain: 4250 }] }, 4260, cfg)
    .find(x => x.mode === 'maxpain');
  ok('perExpiry[] min DTE fires the gate when .dte is absent', !!byPerExpiry);

  // .dte WINS over perExpiry: the pin being reverted to is the traded expiry's, so a far
  // traded expiry must not be gated in by some other near leg sitting in the book.
  const farTraded = buildOIZones({ ...live, dte: 25, perExpiry: [{ dte: 1 }] }, 4260, cfg)
    .find(x => x.mode === 'maxpain');
  ok('.dte 25 beats a 1-DTE perExpiry leg → no reversion (gate and pin agree)', !farTraded);

  ok('no DTE anywhere → no reversion (unchanged)', !buildOIZones(live, 4260, cfg).some(x => x.mode === 'maxpain'));
}

console.log('[Max-pain reversion — stop bounded by the pin distance, not the far wall]');
{
  // Guard wall far above (4700) while the pin is 60 away: the old stop sat beyond the
  // wall (~445 risk for a 60 target = 0.13R), which minRR 0.8 then DROPPED silently.
  const far = { ...base, exposures: { gex: 5000 }, dte: 1,
    callWalls: [{ strike: 4700, oi: 9000, tier: 'strong', mult: 3.2 }],
    putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3.0 }] };
  const mp = buildOIZones(far, 4260, cfg).find(x => x.mode === 'maxpain');
  ok('zone SURVIVES a far guard wall (was dropped by minRR)', !!mp, JSON.stringify(mp));
  const risk = Math.abs(mp.entry - mp.sl), reward = Math.abs(mp.tp1 - mp.entry);
  ok('stop capped at 1.0× the pin distance → RR ≥ 1', reward / risk >= 1 - 1e-9, `${reward}/${risk} = ${(reward / risk).toFixed(2)}R`);
  ok('rationale names the capped stop', /stop capped 1× pin distance/.test(mp.rationale), mp.rationale);

  // Guard wall CLOSE (4290, +5 buf = 35 < 60 cap) → structural stop still wins.
  const near = { ...far, callWalls: [{ strike: 4290, oi: 9000, tier: 'strong', mult: 3.2 }] };
  const mpN = buildOIZones(near, 4260, cfg).find(x => x.mode === 'maxpain');
  ok('a NEAR guard wall is still the stop (structure beats the cap)', Math.abs(mpN.sl - 4295) < 1e-9, `sl ${mpN.sl}`);
  ok('rationale names the guard wall', /stop guard wall 4290/.test(mpN.rationale), mpN.rationale);

  // maxpainSlFrac 0 → uncapped, i.e. the old pure-guard-wall behaviour.
  const mpOff = buildOIZones(far, 4260, { ...cfg, maxpainSlFrac: 0, minRR: 0 }).find(x => x.mode === 'maxpain');
  ok('maxpainSlFrac 0 → uncapped guard-wall stop (old behaviour available)', Math.abs(mpOff.sl - 4705) < 1e-9, `sl ${mpOff.sl}`);

  // Mode C is the only mode whose stop is derived from SPOT — and spot is the daily OI
  // capture, so `sl` is stale by mid-session (2026-09-01: a spx max-pain BUY whose stop
  // sat 27 points ABOVE the market, rejected 10016 every 60s for hours). The executor
  // re-anchors it to live price from these DAY-STATIC ingredients; if this build ever
  // stops shipping them the bot silently falls back to the stale absolute, so assert
  // them here rather than letting that go quiet.
  ok('ships the stop ingredients for live re-anchoring',
    mpN.slFrac === 1.0 && mpN.slGuardWall === 4290 && mpN.slFloor === 5 && Math.abs(mpN.slDist - 35) < 1e-9,
    JSON.stringify({ slFrac: mpN.slFrac, slGuardWall: mpN.slGuardWall, slFloor: mpN.slFloor, slDist: mpN.slDist }));
  ok('no guard wall → slGuardWall is null, never undefined',
    buildOIZones({ ...far, callWalls: [] }, 4260, cfg).find(x => x.mode === 'maxpain').slGuardWall === null);
  ok('rationale says the stop re-anchors at entry', /re-anchored to live price at entry/.test(mpN.rationale), mpN.rationale);
}

console.log('[Filters — liquidating veto + established requirement]');
{
  const change = { events: [{ type: 'liquidation', kind: 'call', strike: 4300 }] };
  const z = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, { ...cfg, change });
  ok('a liquidating call wall is NOT faded (may break)', !z.some(x => x.side === 'sell' && x.level === 4300));
  // requireEstablished: with no stability data, established walls are required → none qualify.
  const z2 = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, { ...cfg, requireEstablished: true, stability: [] });
  ok('requireEstablished + no history → no fades', !z2.some(x => x.mode === 'fade'));
  const z3 = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200,
    { ...cfg, requireEstablished: true, stability: [{ kind: 'call', strike: 4300, established: true }] });
  ok('established call wall qualifies', z3.some(x => x.side === 'sell' && x.level === 4300));
}

console.log('[Trade the K nearest strong walls per side (PIN) — decoupled from display count]');
{
  // 10 strong call walls above + 10 strong put walls below. OI DECREASES with distance,
  // so here the nearest walls are also the strongest — PIN caps to the K NEAREST strong
  // walls (the active range), which in this synthetic coincides with highest-OI.
  const mk = (base, step, up) => Array.from({ length: 10 }, (_, i) =>
    ({ strike: base + (up ? 1 : -1) * step * (i + 1), oi: 9000 - i * 500, tier: 'strong', mult: 3 + i * 0.1 }));
  const many = { ...base, exposures: { gex: 5000 },
    callWalls: mk(4200, 25, true), putWalls: mk(4200, 25, false) };
  const capped = buildOIZones(many, 4200, { ...cfg, maxZonesPerSide: 3 }).filter(z => z.mode === 'fade');
  ok('caps to 3 fades per side (6 total), not all 20', capped.length === 6, `${capped.length}`);
  ok('keeps the NEAREST strong walls (4225 in, 4450 out)', capped.some(z => z.level === 4225) && !capped.some(z => z.level === 4450),
    capped.map(z => z.level).join(','));
  const uncapped = buildOIZones(many, 4200, { ...cfg, maxZonesPerSide: 0 }).filter(z => z.mode === 'fade');
  ok('maxZonesPerSide 0 → no cap (all 20 fade)', uncapped.length === 20, `${uncapped.length}`);
}

console.log('[Persistence — across-expiry durability boosts rank + size (breakout ranking)]');
{
  // Two strong call walls above price. The FARTHER one has slightly less OI but lives
  // across many expiries; persistenceWeight should lift it above the nearer transient.
  // Exercised in BREAKOUT because that path is strength-ranked (OI×durability); PIN is
  // distance-anchored (nearest wall = primary — see the nearest-primary test below).
  const inst = { ...base, exposures: { gex: -5000 },
    callWalls: [
      { strike: 4250, oi: 9000, tier: 'strong', mult: 3.1, persistence: 1 },   // transient near wall
      { strike: 4300, oi: 8500, tier: 'strong', mult: 3.0, persistence: 8 },   // durable far wall
    ],
    putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3.0, persistence: 6 }] };
  const z = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 1, persistenceWeight: 0.1, persistentDTE: 5 });
  const up = z.find(x => x.mode === 'break' && x.side === 'buy');
  ok('durable far wall outranks the transient near wall', up && up.level === 4300, `${up?.level}`);
  ok('durable wall gets the size bump (×1.15 on the strong 1.5×conc 1.2)', up.sizeFactor > 1.5, `${up.sizeFactor}`);
  ok('rationale flags durability', /durable 8exp/.test(up.rationale), up.rationale);
  const dn = z.find(x => x.mode === 'break' && x.side === 'sell');
  ok('durable put wall also flagged', dn && /durable 6exp/.test(dn.rationale), dn?.rationale);
  // With persistenceWeight 0, the higher-OI near wall wins instead.
  const z0 = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 1, persistenceWeight: 0 });
  ok('persistenceWeight 0 → pure-OI ranking (near wall wins)',
    z0.find(x => x.mode === 'break' && x.side === 'buy')?.level === 4250, `${z0.find(x => x.mode === 'break' && x.side === 'buy')?.level}`);
}

console.log('[gexShareAtStrike — the shared per-strike gamma read]');
{
  const gp = [{ strike: 4250, netGex: 3000 }, { strike: 4300, netGex: -3000 }];
  ok('nearest-strike, strongly positive local netGex -> share = 1 (long gamma, holds)',
    gexShareAtStrike(4250, gp) === 1, `${gexShareAtStrike(4250, gp)}`);
  ok('nearest-strike, strongly negative local netGex -> share = 0 (short gamma, breaks run)',
    gexShareAtStrike(4300, gp) === 0, `${gexShareAtStrike(4300, gp)}`);
  ok('no gexProfile at all -> null, never a guessed neutral 0.5', gexShareAtStrike(4300, null) === null);
  ok('empty gexProfile -> null', gexShareAtStrike(4300, []) === null);
  ok('a strike far outside the profile still resolves to its nearest row',
    gexShareAtStrike(0, gp) === 1, `${gexShareAtStrike(0, gp)}`);   // 0 is nearer 4250 (dist 4250) than 4300 (dist 4300)
}

console.log('[Break-mode selection is now gamma-aware, not OI-only — the review finding, fixed]');
{
  // Wall A has MORE open interest; wall B has LESS. Pure OI x durability (the
  // pre-fix ranking) picks A. But A sits in a strongly LONG-gamma pocket (dealers
  // there hedge counter-cyclically -- a break "may stall", per wallHoldScore's own
  // rationale for break zones) while B sits in a strongly SHORT-gamma pocket
  // (dealers hedge pro-cyclically -- a break there runs). A third, farther wall (C)
  // exists purely so the TP-target lookup has real structure to find.
  const inst = { ...base, exposures: { gex: -5000 },   // -GEX -> BREAKOUT
    callWalls: [
      { strike: 4250, oi: 9000, tier: 'strong', mult: 3.1, persistence: 1 },   // A: more OI, long-gamma pocket
      { strike: 4300, oi: 8000, tier: 'strong', mult: 3.0, persistence: 1 },   // B: less OI, short-gamma pocket
      { strike: 4400, oi: 7000, tier: 'strong', mult: 2.9, persistence: 1 },   // C: TP-target structure only
    ],
    putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3.0, persistence: 1 }],
    gexProfile: [{ strike: 4250, netGex: 3000 }, { strike: 4300, netGex: -3000 }, { strike: 4400, netGex: 0 }] };

  const withFix = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 1 })
    .find(x => x.mode === 'break' && x.side === 'buy');
  ok('the SHORT-gamma wall (less OI) is preferred for the single break-candidate slot',
    withFix && withFix.level === 4300, `${withFix?.level}`);
  // TP1-target search deliberately still reads the PLAIN (non-gamma-weighted) `calls`
  // list, not `breakCalls` — under maxZonesPerSide:1 that plain list is capped down to
  // just wall A (4250, the OI leader), so B's TP1 correctly finds nothing above it and
  // is null; that null IS the proof nothing widened Mode B's target search. Re-run
  // with a cap wide enough for the plain list to include wall C confirms TP1 still
  // finds real structure (4400) when it is actually there to find.
  ok('under a tight cap, TP1 correctly finds nothing beyond wall A in the (also-capped) plain list — proves TP1 was not switched to the gamma-reordered list',
    withFix && withFix.tp1 === null, `${withFix?.tp1}`);
  const wideCap = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 3 })
    .find(x => x.mode === 'break' && x.side === 'buy' && x.level === 4300);
  ok('with room for wall C in the plain list too, B\'s TP1 correctly targets it (4400)',
    wideCap && wideCap.tp1 === 4400, `${wideCap?.tp1}`);
  ok('the local-gamma read is disclosed in the rationale', /local gamma short \(favours the break\)/.test(withFix.rationale), withFix.rationale);

  // breakGexFloor:1 turns the weighting off -- pure OI x durability again, matching
  // the pre-fix behaviour exactly. This is the regression guard: it proves the
  // change above came from the new weighting, not from something else moving.
  const withoutFix = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 1, breakGexFloor: 1 })
    .find(x => x.mode === 'break' && x.side === 'buy');
  ok('breakGexFloor:1 (off) reverts to the higher-OI wall — the documented pre-fix ranking',
    withoutFix && withoutFix.level === 4250, `${withoutFix?.level}`);

  // Symmetric check on the put side (wall D fewer OI / short-gamma should still win
  // over a higher-OI / long-gamma put wall).
  const instP = { ...base, exposures: { gex: -5000 },
    callWalls: [{ strike: 4300, oi: 8000, tier: 'strong', mult: 3.0, persistence: 1 }],
    putWalls: [
      { strike: 4150, oi: 9000, tier: 'strong', mult: 3.1, persistence: 1 },   // more OI, long-gamma pocket
      { strike: 4100, oi: 8000, tier: 'strong', mult: 3.0, persistence: 1 },   // less OI, short-gamma pocket
    ],
    gexProfile: [{ strike: 4150, netGex: 3000 }, { strike: 4100, netGex: -3000 }] };
  const dn = buildOIZones(instP, 4200, { ...cfg, maxZonesPerSide: 1 }).find(x => x.mode === 'break' && x.side === 'sell');
  ok('put side: the short-gamma wall wins the slot too', dn && dn.level === 4100, `${dn?.level}`);
}

console.log('[PIN nearest-primary — the active pin boundary is the NEAREST strong wall]');
{
  // Two strong walls each side; the FAR ones are stronger/durable, the NEAR ones transient.
  // In PIN the bot fades the NEAREST first (primary, full size) and treats the further wall
  // as secondary (trimmed) — even though the far wall is stronger by OI×durability.
  const inst = { ...base, exposures: { gex: 5000 },
    callWalls: [
      { strike: 4250, oi: 7000, tier: 'strong', mult: 3.0, persistence: 1 },
      { strike: 4300, oi: 9000, tier: 'strong', mult: 3.2, persistence: 8 },
    ],
    putWalls: [
      { strike: 4150, oi: 7000, tier: 'strong', mult: 3.0 },
      { strike: 4050, oi: 9000, tier: 'strong', mult: 3.2 },
    ] };
  const z = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 4 });
  const sells = z.filter(x => x.side === 'sell').sort((a, b) => a.level - b.level);
  ok('nearest strong resistance (4250) is the PRIMARY fade', sells[0].level === 4250 && /primary/.test(sells[0].rationale), sells[0]?.rationale);
  ok('further resistance (4300) is SECONDARY + trimmed', sells[1].level === 4300 && /secondary/.test(sells[1].rationale) && sells[1].sizeFactor < sells[0].sizeFactor, `${sells[1]?.sizeFactor} < ${sells[0]?.sizeFactor}`);
  const buys = z.filter(x => x.side === 'buy').sort((a, b) => b.level - a.level);
  ok('nearest strong support (4150) is the PRIMARY fade', buys[0].level === 4150 && /primary/.test(buys[0].rationale), buys[0]?.rationale);
  ok('further support (4050) is SECONDARY + trimmed', buys[1].level === 4050 && /secondary/.test(buys[1].rationale) && buys[1].sizeFactor < buys[0].sizeFactor, `${buys[1]?.sizeFactor} < ${buys[0]?.sizeFactor}`);
  // cap=1 → only the nearest (primary) per side; the strong far wall is NOT armed.
  const z1 = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 1 });
  ok('cap=1 → nearest strong wall only (far strong wall dropped)', z1.some(x => x.level === 4250) && !z1.some(x => x.level === 4300),
    z1.filter(x => x.side === 'sell').map(x => x.level).join(','));
}

console.log('[Reachability — an entry beyond the implied move is flagged + trimmed]');
{
  // PIN with a strong wall inside the implied move (4230) and one well beyond it (4300).
  // expMove up-half = 50 (4200→4250): the 4300 fade sits ~2× that → flag + trim, kept armed.
  const inst = { ...base, exposures: { gex: 5000 },
    callWalls: [{ strike: 4230, oi: 8000, tier: 'strong', mult: 3 }, { strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }],
    putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3 }] };
  const em = { upper: 4250, lower: 4150 };
  const z = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 4, expMove: em, reachMult: 1.0, reachTrim: 0.7 });
  const near = z.find(x => x.level === 4230), far = z.find(x => x.level === 4300);
  ok('near fade (within implied move) is NOT flagged', near && !/unlikely to fill/.test(near.rationale), near?.rationale);
  ok('far fade (beyond implied move) flagged unlikely-to-fill', far && /unlikely to fill by expiry/.test(far.rationale), far?.rationale);
  ok('far fade sized down by reachTrim', far && far.sizeFactor < near.sizeFactor, `${far?.sizeFactor} < ${near?.sizeFactor}`);
  // No expMove + maxReachPips 0 → gate OFF (unchanged when IV wasn't pasted).
  const zoff = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 4 });
  ok('no expMove + maxReachPips 0 → no reach flag', !zoff.some(x => /unlikely to fill/.test(x.rationale)), 'off');
  // Pip fallback flags the far wall when no IV is present.
  const zpip = buildOIZones(inst, 4200, { ...cfg, maxZonesPerSide: 4, maxReachPips: 50 });
  ok('maxReachPips fallback flags the 100pt-away wall', /beyond 50pip reach/.test(zpip.find(x => x.level === 4300)?.rationale || ''), zpip.find(x => x.level === 4300)?.rationale);
}

console.log('[Fallback TP — a wall-less breakout gets a measured-move target]');
{
  // BREAKOUT with a single call wall above and nothing beyond it → break-buy has no
  // next-wall TP. Without fallback it's SL-only; with fallbackTpR it gets a measured move.
  const inst = { ...base, exposures: { gex: -5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3 }],   // outermost — no wall above
    putWalls:  [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3 }] };
  const noTp = buildOIZones(inst, 4200, cfg).find(z => z.mode === 'break' && z.side === 'buy');
  ok('no fallback → breakout past the outermost wall is SL-only', noTp && noTp.tp1 == null, JSON.stringify(noTp));
  const withTp = buildOIZones(inst, 4200, { ...cfg, fallbackTpR: 2 }).find(z => z.mode === 'break' && z.side === 'buy');
  // entry 4320, sl 4295 → risk 25 → 2R above entry = 4370.
  ok('fallbackTpR=2 → TP = entry + 2×stop distance', withTp && Math.abs(withTp.tp1 - 4370) < 1e-6, `${withTp?.tp1}`);
  ok('fallback TP noted in rationale', /2R measured move/.test(withTp.rationale), withTp.rationale);
  // A trade that ALREADY has a wall-based TP is untouched by the fallback.
  const inst2 = { ...base, exposures: { gex: -5000 },
    callWalls: [{ strike: 4250, oi: 9000, tier: 'strong', mult: 3 }, { strike: 4350, oi: 8000, tier: 'strong', mult: 3 }],
    putWalls:  [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3 }] };
  const hasWall = buildOIZones(inst2, 4200, { ...cfg, fallbackTpR: 2 }).find(z => z.mode === 'break' && z.level === 4250);
  ok('wall-based TP kept (fallback does not override it)', hasWall && hasWall.tp1 === 4350, `${hasWall?.tp1}`);
}

console.log('[Gamma-flow wiring — near-flip size haircut + regime-change warning]');
{
  const inst = { ...base, exposures: { gex: 5000 } };
  const baseZone = buildOIZones(inst, 4200, cfg).find(z => z.side === 'sell');
  const hair = buildOIZones(inst, 4200, { ...cfg, nearFlip: true }).find(z => z.side === 'sell');
  ok('nearFlip trims size (×0.85 vs baseline)', hair.sizeFactor < baseZone.sizeFactor, `${hair.sizeFactor} < ${baseZone.sizeFactor}`);
  const warn = buildOIZones(inst, 4200, { ...cfg, regimeWarning: 'flip migrating toward spot — regime change loading' }).find(z => z.side === 'sell');
  ok('regimeWarning appended to rationale', /⚠ flip migrating toward spot/.test(warn.rationale), warn.rationale);
  ok('no warning by default', !/⚠/.test(baseZone.rationale));
}

console.log('[explainNoZones — why an in-universe instrument produced 0 zones]');
{
  // Flat GEX → neither PIN nor BREAKOUT → the planner emits nothing; explain it.
  ok('flat GEX → "flat GEX" reason', /flat GEX/.test(explainNoZones({ ...base, exposures: { gex: 0 } }, 4200, cfg) || ''),
    explainNoZones({ ...base, exposures: { gex: 0 } }, 4200, cfg));
  // PIN but only WEAK walls (below minTier strong) → "no walls ≥ strong".
  const weak = { ...base, exposures: { gex: 5000 },
    callWalls: [{ strike: 4300, oi: 4000, tier: 'weak' }], putWalls: [{ strike: 4100, oi: 4000, tier: 'weak' }] };
  ok('only weak walls → "no walls ≥ strong"', /no walls ≥ strong/.test(explainNoZones(weak, 4200, cfg) || ''), explainNoZones(weak, 4200, cfg));
  // PIN with strong walls all on the WRONG side (call below price, put above) → no
  // resistance above and no support below → nothing to fade.
  const wrongSide = { ...base, exposures: { gex: 5000 },
    callWalls: [{ strike: 4100, oi: 9000, tier: 'strong' }], putWalls: [{ strike: 4300, oi: 9000, tier: 'strong' }] };
  ok('walls all on the wrong side → "no strong+ wall bracketing price"',
    /bracketing price/.test(explainNoZones(wrongSide, 4200, cfg) || ''), explainNoZones(wrongSide, 4200, cfg));
  // A healthy PIN that DOES produce zones → null (nothing to explain).
  ok('healthy PIN → null (zones exist, no reason needed)',
    explainNoZones({ ...base, exposures: { gex: 5000 } }, 4200, cfg) === null, `${explainNoZones({ ...base, exposures: { gex: 5000 } }, 4200, cfg)}`);
  // Guards: no data / no price.
  ok('no inst → "no OI data"', /no OI data/.test(explainNoZones(null, 4200, cfg) || ''));
  ok('no price → "no live price"', /no live price/.test(explainNoZones(base, 0, cfg) || ''));
  // Consistency: whenever the reason is null, buildOIZones actually returns zones (and vice-versa).
  const mkFade = (gex, cw, pw) => ({ ...base, exposures: { gex }, callWalls: cw, putWalls: pw });
  const cases = [
    mkFade(5000, [{ strike: 4300, oi: 9000, tier: 'strong' }], [{ strike: 4100, oi: 9000, tier: 'strong' }]),  // zones
    mkFade(0, base.callWalls, base.putWalls),                                                                    // flat → none
    weak, wrongSide,
  ];
  const consistent = cases.every(inst => {
    const n = buildOIZones(inst, 4200, cfg).length, reason = explainNoZones(inst, 4200, cfg);
    return n > 0 ? reason === null : typeof reason === 'string';
  });
  ok('reason===null ⇔ buildOIZones produced zones', consistent);
}

console.log('[Level-ladder TP — trade to the next structural level, not always max pain]');
{
  // OFF (default): classic targets — the base PIN fade aims TP1 at max pain 4200.
  const off = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, cfg);
  ok('ladder OFF → PIN fade TP1 is max pain (unchanged)', off.find(x => x.side === 'sell').tp1 === 4200);

  // ON: TP1 becomes the NEAREST node in the profit direction. base nodes below the 4300
  // call wall = {call wall 4250, max pain 4200, put walls 4100/4050} → TP1 4250, TP2 4200.
  const on = buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, { ...cfg, levelLadderTP: true });
  const sell = on.find(x => x.side === 'sell'), buy = on.find(x => x.side === 'buy');
  ok('ladder ON → sell fade TP1 = nearest node below (call wall 4250)', sell.tp1 === 4250 && sell.tp2 === 4200, `${sell.tp1}/${sell.tp2}`);
  ok('sell rationale names the ladder nodes', /→ call wall 4250 then max pain 4200/.test(sell.rationale), sell.rationale);
  ok('ladder ON → buy fade TP1 = nearest node above (max pain 4200)', buy.tp1 === 4200 && buy.tp2 === 4250, `${buy.tp1}/${buy.tp2}`);

  // Flips + volume magnets are ladder nodes too. gamma flip 4180, vanna flip 4260,
  // vol magnet 4270 join walls + max pain.
  const rich = { ...base, exposures: { gex: 5000 }, volumeMagnets: [{ strike: 4270, volume: 5000 }] };
  const z = buildOIZones(rich, 4200, { ...cfg, levelLadderTP: true, gammaFlipLevel: 4180, vannaFlipLevel: 4260 });
  const s = z.find(x => x.side === 'sell'), b = z.find(x => x.side === 'buy');
  ok('sell fade TP1 = nearest below = vol magnet 4270, TP2 = vanna flip 4260', s.tp1 === 4270 && s.tp2 === 4260, `${s.tp1}/${s.tp2}`);
  ok('sell rationale cites the vol magnet + vanna flip', /vol magnet 4270 then vanna flip 4260/.test(s.rationale), s.rationale);
  ok('buy fade TP1 = nearest above = gamma flip 4180', b.tp1 === 4180 && b.tp2 === 4200, `${b.tp1}/${b.tp2}`);

  // Breakout with the ladder: a vol magnet ABOVE the outermost wall becomes the target
  // (classic would leave it TP-less → SL-only). entry 4320; nearest node above = 4400.
  const brk = { ...base, exposures: { gex: -5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3 }], putWalls: [{ strike: 4100, oi: 8000, tier: 'strong', mult: 3 }],
    volumeMagnets: [{ strike: 4400, volume: 4000 }] };
  const upClassic = buildOIZones(brk, 4200, cfg).find(x => x.mode === 'break' && x.side === 'buy');
  const upLadder = buildOIZones(brk, 4200, { ...cfg, levelLadderTP: true }).find(x => x.mode === 'break' && x.side === 'buy');
  ok('classic breakout past outermost wall → no TP', upClassic.tp1 == null);
  ok('ladder breakout → TP1 = vol magnet above (4400)', upLadder.tp1 === 4400, `${upLadder.tp1}`);
}

console.log('[Mode D — react at levels: trade between nodes, treated by regime]');
{
  const inst = { exposures: { gex: 5000 }, maxPain: 4200,   // PIN
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong' }, { strike: 4250, oi: 5000, tier: 'moderate' }],
    putWalls:  [{ strike: 4100, oi: 9000, tier: 'strong' }, { strike: 4150, oi: 5000, tier: 'moderate' }],
    volumeMagnets: [{ strike: 4270, volume: 5000 }] };
  // OFF by default → no react zones.
  ok('reactAtLevels OFF → no react zones', !buildOIZones(inst, 4200, cfg).some(z => z.mode === 'react'));
  // ON (PIN): react-fade at moderate walls + flips + volume magnet; strong walls stay Mode-A (no dup).
  const z = buildOIZones(inst, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, gexFlipLevel: 4190, maxZonesPerSide: 10 });
  const react = z.filter(x => x.mode === 'react');
  ok('react zones are emitted', react.length > 0, `${react.length}`);
  ok('node ABOVE spot → react-fade SELL (resistance)', react.some(x => x.level === 4210 && x.side === 'sell') , react.map(x=>`${x.level}${x.side}`).join(','));
  ok('gamma flip is a react node (labelled)', react.some(x => x.level === 4210 && /gamma flip/.test(x.rationale)));
  ok('gex flip below spot → react-fade BUY (support)', react.some(x => x.level === 4190 && x.side === 'buy' && /gex flip/.test(x.rationale)));
  ok('volume magnet is a react node', react.some(x => x.level === 4270 && /vol magnet/.test(x.rationale)));
  ok('MODERATE wall traded by react (Mode A is strong-only)', react.some(x => x.level === 4250));
  ok('strong wall NOT duplicated (only the Mode-A fade at 4300 sell)', z.filter(x => x.level === 4300 && x.side === 'sell').length === 1);
  // PIN react = NOT regime-trimmed, but each node type carries its own weight:
  // walls (defended inventory) 1.0, flips (transition zones — nothing defends
  // them) 0.8, volume magnets (one day's flow) 0.6.
  ok('PIN react WALL node = full size (walls weight 1.0)', react.find(x => x.level === 4250)?.sizeFactor === 1, `${react.find(x=>x.level===4250)?.sizeFactor}`);
  ok('flip node weighted ×0.8 (transition zone)', react.find(x => x.level === 4210)?.sizeFactor === 0.8, `${react.find(x=>x.level===4210)?.sizeFactor}`);
  ok('vol-magnet node ×0.6 (× the 0.9 path-block trim → 0.54)', react.find(x => x.level === 4270)?.sizeFactor === 0.54, `${react.find(x=>x.level===4270)?.sizeFactor}`);
  ok('weight noted in the rationale', /node weight ×0.8/.test(react.find(x => x.level === 4210)?.rationale || ''), react.find(x=>x.level===4210)?.rationale);
  ok('weight 0 removes a node type as an ENTRY', !buildOIZones(inst, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, reactNodes: { gammaFlip: 0 }, maxZonesPerSide: 10 }).some(x => x.mode === 'react' && x.level === 4210));
  // Volume-magnet quality floor: a magnet with 10% of the top magnet's volume is
  // not a node (volMagnetMinShare 0.25 default).
  const manyMag = { ...inst, volumeMagnets: [{ strike: 4270, volume: 5000 }, { strike: 4260, volume: 500 }] };
  const zm = buildOIZones(manyMag, 4200, { ...cfg, reactAtLevels: true, maxZonesPerSide: 10 });
  ok('a 10%-share magnet is filtered out; the strong one stays', !zm.some(x => x.mode === 'react' && x.level === 4260) && zm.some(x => x.mode === 'react' && x.level === 4270), zm.filter(x=>x.mode==='react').map(x=>x.level).join(','));
  ok('react TP is the next node (level-to-level)', react.find(x => x.level === 4250 && x.side==='sell')?.tp1 != null);

  // BREAKOUT: react-fades are counter-trend → trimmed + annotated.
  const zb = buildOIZones({ ...inst, exposures: { gex: -5000 } }, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, reactBreakoutTrim: 0.6, maxZonesPerSide: 10 });
  const rb = zb.filter(x => x.mode === 'react');
  ok('BREAKOUT react-fade trimmed (<1) + counter-trend note', rb.length && rb.every(x => x.sizeFactor < 1) && rb.every(x => /counter-trend/.test(x.rationale)), rb.map(x=>x.sizeFactor).join(','));

  // Each line type is its own switch (2026-12-06): all off but one → only that type enters.
  const only = buildOIZones(inst, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, gexFlipLevel: 4190, maxZonesPerSide: 10,
    reactNodes: { walls: 0, gammaFlip: 0.8, gexFlip: 0, vannaFlip: 0, volMagnets: 0 } }).filter(x => x.mode === 'react');
  ok('only gamma flip on → the only react entries are at the gamma flip', only.length > 0 && only.every(x => x.level === 4210), only.map(x => x.level).join(','));
  // Flips from the MAIN expiry: react enters at the main book's flips, labelled; the day flips are not entered.
  const zMain = buildOIZones(inst, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, gexFlipLevel: 4190, maxZonesPerSide: 10,
    reactFlipLevels: { gammaFlip: 4230, gexFlip: 4170, dte: 21 } }).filter(x => x.mode === 'react');
  ok('main-expiry gamma flip is the react node (labelled with its DTE)', zMain.some(x => x.level === 4230 && /gamma flip \(main expiry 21DTE\)/.test(x.rationale)), zMain.map(x => x.level).join(','));
  ok('main-expiry gex flip is the react node', zMain.some(x => x.level === 4170 && /gex flip \(main expiry/.test(x.rationale)));
  ok('day-book flips are not react entries when main is chosen', !zMain.some(x => x.level === 4210 || x.level === 4190));
  ok('no reactFlipLevels → day flips, unchanged', buildOIZones(inst, 4200, { ...cfg, reactAtLevels: true, gammaFlipLevel: 4210, maxZonesPerSide: 10 }).some(x => x.mode === 'react' && x.level === 4210 && !/main expiry/.test(x.rationale)));
}

console.log('[Vanna + charm conditioners — treat the greeks as theory says]');
{
  const pin = { exposures: { gex: 5000 }, maxPain: 4200, callWalls: [{ strike: 4300, oi: 9000, tier: 'strong' }], putWalls: [{ strike: 4100, oi: 9000, tier: 'strong' }] };
  const brk = { ...pin, exposures: { gex: -5000 } };
  const fadeBase = buildOIZones(pin, 4200, cfg).find(x => x.mode === 'fade' && x.side === 'sell');
  const fadeTail = buildOIZones(pin, 4200, { ...cfg, vannaState: { state: 'tailwind', firing: true } }).find(x => x.mode === 'fade' && x.side === 'sell');
  const brkBase = buildOIZones(brk, 4200, cfg).find(x => x.mode === 'break' && x.side === 'buy');
  const brkTail = buildOIZones(brk, 4200, { ...cfg, vannaState: { state: 'tailwind', firing: true } }).find(x => x.mode === 'break' && x.side === 'buy');
  ok('vanna tailwind TRIMS a fade (reversion against the amplified move)', fadeTail.sizeFactor < fadeBase.sizeFactor && /vanna tailwind → size down/.test(fadeTail.rationale), `${fadeTail.sizeFactor}<${fadeBase.sizeFactor}`);
  ok('vanna tailwind BOOSTS a follow-break (continuation)', brkTail.sizeFactor > brkBase.sizeFactor && /vanna tailwind → size up/.test(brkTail.rationale), `${brkTail.sizeFactor}>${brkBase.sizeFactor}`);
  const fadeHead = buildOIZones(pin, 4200, { ...cfg, vannaState: { state: 'headwind', firing: true } }).find(x => x.mode === 'fade' && x.side === 'sell');
  ok('vanna headwind mirrors (boosts the fade)', fadeHead.sizeFactor > fadeBase.sizeFactor);
  ok('vanna not firing → no size change', buildOIZones(pin, 4200, { ...cfg, vannaState: { state: 'tailwind', firing: false } }).find(x => x.mode === 'fade').sizeFactor === fadeBase.sizeFactor);
  // Charm: near-expiry max-pain reversion amplified.
  const mpInst = { ...pin, expiries: { OG3: { dte: 1, maxPain: 4200 } } };
  const mp0 = buildOIZones(mpInst, 4260, cfg).find(x => x.mode === 'maxpain');
  const mpC = buildOIZones(mpInst, 4260, { ...cfg, charmActive: true }).find(x => x.mode === 'maxpain');
  ok('charm firing → max-pain reversion size boosted + noted', mpC.sizeFactor > mp0.sizeFactor && /charm firing/.test(mpC.rationale), `${mpC.sizeFactor}>${mp0.sizeFactor}`);
}

console.log('[refMove-scaled distances — pip floor + fraction of the reference move]');
{
  const inst = { ...base, exposures: { gex: 5000 } };
  // refMove 200: buf = max(5×1, 0.10×200) = 20 → fade SL 4320; break = max(20, 0.15×200) = 30.
  const sell = buildOIZones(inst, 4200, { ...cfg, refMove: 200 }).find(x => x.side === 'sell' && x.mode === 'fade');
  ok('SL buffer scales with refMove (max(5p, 0.10×200) = 20)', sell.sl === 4320, `${sell.sl}`);
  const up = buildOIZones({ ...inst, exposures: { gex: -5000 } }, 4200, { ...cfg, refMove: 200 }).find(x => x.mode === 'break' && x.side === 'buy');
  ok('break distance scales (max(20p, 0.15×200) = 30)', up.entry === 4330, `${up.entry}`);
  // Tiny refMove → the pip floor wins (unchanged behaviour).
  const floor = buildOIZones(inst, 4200, { ...cfg, refMove: 10 }).find(x => x.side === 'sell' && x.mode === 'fade');
  ok('pip counts stay as the FLOOR (refMove 10 → buf still 5)', floor.sl === 4305, `${floor.sl}`);
  // No refMove (index straddle rejected etc) → pips only, exactly as before.
  const noRef = buildOIZones(inst, 4200, cfg).find(x => x.side === 'sell' && x.mode === 'fade');
  ok('no refMove → pips only (unchanged)', noRef.sl === 4305, `${noRef.sl}`);
}

console.log('[minRR gate — a target too close to the entry for the stop]');
{
  // Max pain 2 points below a wall with a 5-point stop = 0.4R. With a further
  // TP2 available → promote; with nothing further → drop + record why.
  const noTp2 = { maxPain: 4298, exposures: { gex: 5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3 }], putWalls: [] };
  const drops = [];
  const z = buildOIZones(noTp2, 4200, { ...cfg, collectDrops: drops });
  ok('0.4R fade with no further target is DROPPED', !z.some(x => x.mode === 'fade'), z.map(x=>x.mode).join(','));
  ok('the drop is recorded with the R and the reason', drops.some(d => /minRR/.test(d.reason)), JSON.stringify(drops));
  const withTp2 = { ...noTp2, putWalls: [{ strike: 4100, oi: 9000, tier: 'strong', mult: 3 }] };
  const sell = buildOIZones(withTp2, 4200, cfg).find(x => x.side === 'sell' && x.mode === 'fade');
  ok('with a further level available, TP1 is PROMOTED past the too-near one',
    sell && sell.tp1 === 4100 && /promoted to next level/.test(sell.rationale), sell?.rationale);
  ok('minRR 0 turns the gate off', buildOIZones(noTp2, 4200, { ...cfg, minRR: 0 }).some(x => x.mode === 'fade'));
}

console.log('[GEX neutral band + conviction sizing — sign alone is not a regime]');
{
  // |gex| 500 vs median 5000 = 0.1× < band 0.25 → NEUTRAL (no fade/break zones).
  const weakGex = { ...base, exposures: { gex: 500 } };
  const z = buildOIZones(weakGex, 4200, { ...cfg, gexMedianAbs: 5000 });
  ok('low-conviction +GEX → NEUTRAL, no fade/break', !z.some(x => x.mode === 'fade' || x.mode === 'break'), z.map(x=>x.mode).join(','));
  ok('explainNoZones cites the neutral band', /neutral band/.test(explainNoZones(weakGex, 4200, { ...cfg, gexMedianAbs: 5000 }) || ''),
    explainNoZones(weakGex, 4200, { ...cfg, gexMedianAbs: 5000 }));
  // Above the band, size scales with conviction (clamped 0.5–1.2).
  const half = buildOIZones({ ...base, exposures: { gex: 2500 } }, 4200, { ...cfg, gexMedianAbs: 5000 }).find(x => x.side === 'sell');
  const full = buildOIZones({ ...base, exposures: { gex: 6000 } }, 4200, { ...cfg, gexMedianAbs: 5000 }).find(x => x.side === 'sell');
  ok('0.5× median conviction trades smaller than 1.2×', half.sizeFactor < full.sizeFactor, `${half.sizeFactor} < ${full.sizeFactor}`);
  ok('conviction surfaced in the rationale + on the zone', /GEX 0\.5× median/.test(half.rationale) && half.conviction === 0.5, half.rationale);
  ok('no history (gexMedianAbs null) → unchanged, no conviction note',
    !/GEX .*median/.test(buildOIZones({ ...base, exposures: { gex: 5000 } }, 4200, cfg).find(x => x.side === 'sell').rationale));
}

console.log('[Wall hold-score — will price react here or blow through?]');
{
  const gp = v => [{ strike: 4200, netGex: 1000 }, { strike: 4300, netGex: v }];
  const hi = wallHoldScore({ strike: 4300, oi: 9000, mult: 3 }, 'call', { gexProfile: gp(2000) });
  const lo = wallHoldScore({ strike: 4300, oi: 9000, mult: 3 }, 'call', { gexProfile: gp(-2000) });
  ok('positive per-strike net GEX (dealers absorb) → higher hold than negative', hi.score > lo.score, `${hi.score} > ${lo.score}`);
  ok('components reported for the audit/calibration', hi.parts.gex != null && hi.parts.mult != null, JSON.stringify(hi.parts));
  ok('no data at all → null (never a fake score)', wallHoldScore({ strike: 4300 }, 'call', {}) === null);
  const chg = t => ({ events: [{ type: t, kind: 'call', strike: 4300 }] });
  const b = wallHoldScore({ strike: 4300, mult: 3 }, 'call', { change: chg('fresh_wall'), tol: 1 });
  const u = wallHoldScore({ strike: 4300, mult: 3 }, 'call', { change: chg('liquidation'), tol: 1 });
  ok('OI building at the strike → higher hold than unwinding', b.score > u.score, `${b.score} > ${u.score}`);
  const wOnly = wallHoldScore({ strike: 4300, mult: 4 }, 'call', { gexProfile: gp(-2000), weights: { mult: 1, gex: 0, flow: 0, persistence: 0 } });
  ok('calibrated weights re-blend the components (mult-only ignores GEX)', wOnly.score === 1, `${wOnly.score}`);
  // Zone wiring: fades at weak-hold walls are sized down + annotated; the stamp rides the zone.
  const weakW = buildOIZones({ ...base, exposures: { gex: 5000 }, gexProfile: gp(-2000) }, 4200, cfg).find(x => x.side === 'sell');
  const strongW = buildOIZones({ ...base, exposures: { gex: 5000 }, gexProfile: gp(2000) }, 4200, cfg).find(x => x.side === 'sell');
  ok('fade at a weak-hold wall sized DOWN vs a strong-hold wall', weakW.sizeFactor < strongW.sizeFactor, `${weakW.sizeFactor} < ${strongW.sizeFactor}`);
  ok('hold % in the rationale + stamped on the zone', /hold \d+%/.test(weakW.rationale) && weakW.hold != null && weakW.holdParts != null, weakW.rationale);
  ok('weak wall flagged with blow-through risk', /blow-through risk/.test(weakW.rationale), weakW.rationale);
  ok('holdScore:false → no stamp, no sizing', buildOIZones({ ...base, exposures: { gex: 5000 }, gexProfile: gp(2000) }, 4200, { ...cfg, holdScore: false }).find(x => x.side === 'sell').hold == null);
}

console.log('[Sub-tier walls — graded in WITH confluence, not gated out]');
{
  const inst = { maxPain: 4200, exposures: { gex: 5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3 }, { strike: 4250, oi: 3000, tier: 'weak', mult: 1.5 }],
    putWalls: [{ strike: 4100, oi: 9000, tier: 'strong', mult: 3 }],
    volumeMagnets: [{ strike: 4251, volume: 5000 }] };
  ok('subTierTrade OFF (default) → weak wall stays untraded', !buildOIZones(inst, 4200, cfg).some(x => x.level === 4250));
  const z = buildOIZones(inst, 4200, { ...cfg, subTierTrade: true });
  const sub = z.find(x => x.level === 4250);
  ok('weak wall + volume-magnet confluence → SMALL fade zone', !!sub && /sub-tier/.test(sub.rationale) && /confluence: volume magnet/.test(sub.rationale), sub?.rationale);
  ok('sized well below the full-tier zone', sub.sizeFactor < z.find(x => x.level === 4300).sizeFactor, `${sub?.sizeFactor}`);
  ok('a weak wall with NO confluence stays untraded (noise, not a level)',
    !buildOIZones({ ...inst, volumeMagnets: [] }, 4200, { ...cfg, subTierTrade: true }).some(x => x.level === 4250));
  ok('multi-expiry persistence also counts as confluence',
    buildOIZones({ ...inst, volumeMagnets: [], callWalls: [inst.callWalls[0], { ...inst.callWalls[1], persistence: 3 }] }, 4200,
      { ...cfg, subTierTrade: true }).some(x => x.level === 4250));
}

console.log('[Zone spacing — two same-side zones on one level are one bet]');
{
  const inst = { maxPain: 4100, exposures: { gex: 5000 },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }, { strike: 4303, oi: 7000, tier: 'strong', mult: 3 }],
    putWalls: [{ strike: 4000, oi: 9000, tier: 'strong', mult: 3 }] };
  const drops = [];
  const sells = buildOIZones(inst, 4200, { ...cfg, refMove: 100, collectDrops: drops }).filter(x => x.side === 'sell' && x.mode === 'fade');
  ok('walls 3 apart collapse to ONE zone (spacing 0.05 × refMove 100 = 5)', sells.length === 1, `${sells.length}`);
  ok('the higher-conviction zone is the one kept', sells[0].level === 4300, `${sells[0]?.level}`);
  ok('the spacing drop is recorded', drops.some(d => /one level, not two/.test(d.reason)), JSON.stringify(drops));
  ok('minZoneSpacing 0 → both kept', buildOIZones(inst, 4200, { ...cfg, refMove: 100, minZoneSpacing: 0 }).filter(x => x.side === 'sell' && x.mode === 'fade').length === 2);
}

console.log('[Local-regime gate — judge a wall by the gamma band AT ITS OWN PRICE]');
{
  // Net GEX +5000 at spot → PIN (fade both walls). But the gamma flip sits at 4250: below it
  // long-gamma (PIN), above it short-gamma (BREAKOUT). So the 4300 call wall lives in a
  // short-gamma band — fading it is the wrong side; the 4100 put wall is in the PIN band.
  const inst = { ...base, exposures: { gex: 5000 }, refMove: { move: 150 },
    gexFlips: [{ price: 4250, dir: 'long->short' }] };
  // maxSizeFactor disabled here: this test isolates the local-regime TRIM, and the
  // fixture's base sizeFactor lands just above the default 2.0 cap, which would
  // otherwise clamp the OFF baseline and break the exact ×0.5 comparison below —
  // that clamping behavior has its own dedicated tests further down.
  const off = buildOIZones(inst, 4200, { ...cfg, maxSizeFactor: 0 });
  const on = buildOIZones(inst, 4200, { ...cfg, maxSizeFactor: 0, localRegime: true });
  const sellOff = off.find(x => x.side === 'sell' && x.level === 4300);
  const sellOn = on.find(x => x.side === 'sell' && x.level === 4300);
  const buyOn = on.find(x => x.side === 'buy' && x.level === 4100);
  ok('flag OFF → gexFlips ignored, size unchanged (zero behaviour change)', sellOff && !/short-gamma|local .* confirmed/.test(sellOff.rationale));
  ok('fade of a wall in a short-gamma band → size trimmed ~0.5×', sellOn && Math.abs(sellOn.sizeFactor - sellOff.sizeFactor * 0.5) < 0.01, `${sellOff.sizeFactor}→${sellOn.sizeFactor}`);
  ok('mismatch is annotated', sellOn && /short-gamma zone \(may break, not hold\)/.test(sellOn.rationale), sellOn?.rationale);
  ok('fade of a wall in the PIN band → confirmed, NOT trimmed', buyOn && /local pin confirmed/.test(buyOn.rationale) && !/size down/.test(buyOn.rationale));

  // REGRESSION: with NO crossings, oiRegimeBands returns a single band at the net-GEX
  // sign, so every wall "resolved" to the regime we already knew and the gate stamped
  // "local pin confirmed" on a check that never ran. The producer nulled gexFlips on the
  // day-expiry path, so this was the ONLY case that ever reached production.
  const noFlips = { ...base, exposures: { gex: 5000 }, refMove: { move: 150 }, gexFlips: [] };
  const nf = buildOIZones(noFlips, 4200, { ...cfg, maxSizeFactor: 0, localRegime: true }).find(x => x.side === 'sell' && x.level === 4300);
  ok('no crossings → NO false "confirmed"', nf && !/local pin confirmed/.test(nf.rationale), nf?.rationale);
  ok('no crossings → says it could not resolve', nf && /local regime unresolved/.test(nf.rationale), nf?.rationale);
  ok('no crossings → size untouched (no phantom trim)', nf && Math.abs(nf.sizeFactor - sellOff.sizeFactor) < 1e-9, `${sellOff.sizeFactor} vs ${nf?.sizeFactor}`);

  // Crossings entirely outside the window are the same situation — one band, no read.
  const farFlip = { ...base, exposures: { gex: 5000 }, refMove: { move: 150 },
    gexFlips: [{ price: 99999, dir: 'long->short' }] };
  const ff = buildOIZones(farFlip, 4200, { ...cfg, localRegime: true }).find(x => x.side === 'sell' && x.level === 4300);
  ok('out-of-range crossing → unresolved, not confirmed', ff && /local regime unresolved/.test(ff.rationale), ff?.rationale);
}

console.log('[Day expiry carries its own gamma crossings]');
{
  // computeExpiryLevels now returns gexFlips/gexFlip for the day set, so the producer can
  // hand the planner the TRADED expiry's crossings instead of nulling them (which killed
  // the gate) or borrowing the far primary's (which would judge a 1-DTE wall by the
  // 25-DTE book). Synthetic chain: heavy puts low, heavy calls high → a sign change.
  const { computeExpiryLevels } = await import('./oi.js');
  const strikes = [], calls = [], puts = [];
  for (let k = 4000; k <= 4400; k += 25) {
    strikes.push(k);
    calls.push(k >= 4200 ? 8000 : 200);
    puts.push(k < 4200 ? 8000 : 200);
  }
  const day = computeExpiryLevels(strikes, calls, puts, 4200, 'XAU/USD', { dte: 1, minOI: 20 });
  ok('day expiry returns a gexFlips array', Array.isArray(day?.gexFlips), JSON.stringify(day?.gexFlips?.slice(0, 3)));
  ok('crossings carry price + dir (the shape oiRegimeBands needs)',
    !day.gexFlips.length || day.gexFlips.every(f => Number.isFinite(f.price) && (f.dir === 'long->short' || f.dir === 'short->long')));
  ok('gexFlip scalar = the crossing nearest spot', !day.gexFlips.length
    || Math.abs(day.gexFlip - day.gexFlips.reduce((m, f) => Math.abs(f.price - 4200) < Math.abs(m.price - 4200) ? f : m).price) < 1e-9);
}

console.log('[minStopAbs — absolute stop floor, price units]');
{
  // Day-scaled refMove correctly shrinks reach/trigger checks (a wall reaches less far
  // on a 1-DTE book than a 30-DTE one) but shares its input with the SL buffer, which
  // does not want the same treatment — a stop needs to clear an instrument's own
  // spread + noise, not just scale with the traded expiry. Measured live: gold's day
  // refMove shrank the SL buffer from ~45 to ~8 price units against a ~$0.30 typical
  // spread. minStopAbs floors the buffer without touching refMove or anything reach-
  // related, so it is opt-in per instrument and changes nothing when unset.
  const pin = { ...base, exposures: { gex: 5000 } };   // PIN → fade zones
  const small = buildOIZones(pin, 4200, { ...cfg, refMove: 82.6, slBufferRefFrac: 0.10, minStopAbs: 0 });
  const floored = buildOIZones(pin, 4200, { ...cfg, refMove: 82.6, slBufferRefFrac: 0.10, minStopAbs: 15 });
  const sSmall = small.find(z => z.side === 'sell'), sFloored = floored.find(z => z.side === 'sell');
  ok('unfloored: buf = 0.10 × 82.6 = 8.26', Math.abs((sSmall.sl - sSmall.level) - 8.26) < 0.01, `${sSmall.sl - sSmall.level}`);
  ok('floored: buf clamped to the floor', Math.abs((sFloored.sl - sFloored.level) - 15) < 0.01, `${sFloored.sl - sFloored.level}`);
  const wide = buildOIZones(pin, 4200, { ...cfg, refMove: 500, slBufferRefFrac: 0.10, minStopAbs: 15 });
  const sWide = wide.find(z => z.side === 'sell');
  ok('floor never SHRINKS an already-wider dynamic buffer (0.10 × 500 = 50)',
    Math.abs((sWide.sl - sWide.level) - 50) < 0.01, `${sWide.sl - sWide.level}`);
  ok('minStopAbs omitted entirely → identical to old behaviour (default 0)',
    JSON.stringify(buildOIZones(pin, 4200, { ...cfg, refMove: 82.6, slBufferRefFrac: 0.10 }))
    === JSON.stringify(small));
}

console.log('[Aggregate sizeFactor cap — max_lot must not silently become the sizing model]');
{
  // Stack every favourable multiplier at once: strong+concentrated+durable wall
  // (sizeFactor() itself already caps this trio at 2.0), a high hold-score (positive
  // per-strike GEX → ~1.3× via holdScore), high GEX conviction (~1.2×), and a vanna
  // headwind on a FADE (a boost — see the vanna block above: tail===isFollow gives
  // the boost, and isFollow is false for a fade, so headwind is the boosting state,
  // not tailwind). Pre-cap this compounds to ~2.0×1.15×1.3×1.2 ≈ 3.6× — exactly the
  // live pattern that put 24% of real trades on the max_lot ceiling (2026-09-13).
  const gp = v => [{ strike: 4200, netGex: 1000 }, { strike: 4300, netGex: v }];
  const stacked = { ...base, exposures: { gex: 5000 }, gexProfile: gp(2000),
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2, persistence: 8 }] };
  const uncapped = buildOIZones(stacked, 4200,
    { ...cfg, gexMedianAbs: 4200, vannaState: { state: 'headwind', firing: true }, maxSizeFactor: 0 })
    .find(x => x.side === 'sell');
  ok('uncontrolled, the stack compounds well past a sane single-trade multiple',
    uncapped.sizeFactor > 2.5, `${uncapped.sizeFactor}`);
  const capped = buildOIZones(stacked, 4200,
    { ...cfg, gexMedianAbs: 4200, vannaState: { state: 'headwind', firing: true } })   // default maxSizeFactor 2.0
    .find(x => x.side === 'sell');
  ok('default cap (2.0×) clamps the same stacked zone', capped.sizeFactor === 2, `${capped.sizeFactor}`);
  ok('the clamp is disclosed in the rationale, with the pre-cap value',
    capped.rationale.includes(`sizeFactor capped ${uncapped.sizeFactor}× → 2×`), capped.rationale);
  // sizeBreakdown (2026-09-19) — the structured, queryable form of the same
  // multiplier chain the rationale string already discloses in prose. Cross-checked
  // against THIS fixture specifically because its expected numbers are already
  // pinned by the assertions above, not freshly asserted from scratch.
  ok('sizeBreakdown is attached to every zone', capped.sizeBreakdown && typeof capped.sizeBreakdown === 'object', JSON.stringify(capped.sizeBreakdown));
  ok('uncapped.sizeBreakdown.preCap matches the actual uncapped sizeFactor (same number, two representations)',
    uncapped.sizeBreakdown.preCap === uncapped.sizeFactor, `${uncapped.sizeBreakdown.preCap} === ${uncapped.sizeFactor}`);
  ok('capped.sizeBreakdown.capped is true; uncapped.sizeBreakdown.capped is false',
    capped.sizeBreakdown.capped === true && uncapped.sizeBreakdown.capped === false);
  ok('capped.sizeBreakdown.preCap preserves the PRE-clamp value even though sizeFactor itself was clamped',
    capped.sizeBreakdown.preCap === uncapped.sizeFactor, `${capped.sizeBreakdown.preCap} === ${uncapped.sizeFactor}`);
  ok('the individual multipliers replay to the same pre-cap total the rationale already asserts',
    Math.round(capped.sizeBreakdown.base * capped.sizeBreakdown.vanna * capped.sizeBreakdown.blocker
      * capped.sizeBreakdown.reach * capped.sizeBreakdown.hold * capped.sizeBreakdown.conviction
      * capped.sizeBreakdown.localRegime * 100) === Math.round(uncapped.sizeFactor * 100),
    JSON.stringify(capped.sizeBreakdown));
  ok('vanna headwind (a boost, on this fade) is captured and > 1', capped.sizeBreakdown.vanna > 1, `${capped.sizeBreakdown.vanna}`);
  ok('hold multiplier captured and > 1 (positive local GEX -> strong hold)', capped.sizeBreakdown.hold > 1, `${capped.sizeBreakdown.hold}`);
  // An ordinary (moderate tier, dispersed, unremarkable multiple) zone must be
  // completely unaffected — note even `base`'s plain strong+concentrated wall
  // isn't a fair "ordinary" control here: hold-score's mult-only component (no
  // gexProfile/change/persistence pasted) alone nudges a strong wall just past
  // 2.0, which is itself part of why the cap needs to exist at all.
  const ordinary = { maxPain: 4200, exposures: { gex: 5000 }, concentration: { read: 'dispersed' },
    callWalls: [{ strike: 4300, oi: 5000, tier: 'moderate', mult: 2.0 }],
    putWalls: [{ strike: 4100, oi: 5000, tier: 'moderate', mult: 2.0 }] };
  const plain = buildOIZones(ordinary, 4200, { ...cfg, minTier: 'moderate' }).find(x => x.side === 'sell');
  ok('an ordinary zone under the cap is untouched (no rationale note, no size change)',
    plain.sizeFactor < 2 && !/sizeFactor capped/.test(plain.rationale), `${plain.sizeFactor}`);
  ok('an ordinary zone with nothing firing carries an all-1 breakdown apart from base',
    plain.sizeBreakdown.vanna === 1 && plain.sizeBreakdown.blocker === 1 && plain.sizeBreakdown.reach === 1
      && plain.sizeBreakdown.conviction === 1 && plain.sizeBreakdown.localRegime === 1 && plain.sizeBreakdown.capped === false,
    JSON.stringify(plain.sizeBreakdown));
  // A custom, tighter cap is honoured too.
  const tight = buildOIZones(stacked, 4200,
    { ...cfg, gexMedianAbs: 4200, vannaState: { state: 'headwind', firing: true }, maxSizeFactor: 1.5 })
    .find(x => x.side === 'sell');
  ok('a custom maxSizeFactor is honoured', tight.sizeFactor === 1.5, `${tight.sizeFactor}`);
}

console.log('[Guards]');
ok('no inst / bad price → []', buildOIZones(null, 4200, cfg).length === 0 && buildOIZones(base, 0, cfg).length === 0);
ok('NEUTRAL gex (flat) → no fade/break zones', buildOIZones({ ...base, exposures: { gex: 0 } }, 4200, cfg).every(z => z.mode === 'maxpain'));

console.log('[oiSizeCalibrationStats — outcome tracking for the review-1 sizeBreakdown fields]');
{
  const row = (sb, profit) => ({ profit, features: { sizeBreakdown: sb } });
  const base1 = { base: 1, vanna: 1, blocker: 1, reach: 1, hold: 1, conviction: 1, localRegime: 1, capped: false };

  ok('empty rows -> every component reported, all "too few rows"',
    (() => { const c = oiSizeCalibrationStats([]); return c.hold.n === 0 && c.hold.note === 'too few rows yet' && c.vanna.n === 0 && c.capped.n === 0; })());

  // hold: 12 rows at 1.3 (9 wins), 12 at 0.7 (3 wins) -> median 1.3, hi=1.3-group,
  // lo=0.7-group, winHi 0.75, winLo 0.25, separation +0.50.
  const holdRows = [
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, hold: 1.3 }, i < 9 ? 1 : -1)),
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, hold: 0.7 }, i < 3 ? 1 : -1)),
  ];
  const hc = oiSizeCalibrationStats(holdRows).hold;
  ok('continuous (median split): median resolves to the high group\'s value', hc.median === 1.3, JSON.stringify(hc));
  ok('hi/lo bucket sizes correct (12/12)', hc.hi.n === 12 && hc.lo.n === 12, JSON.stringify(hc));
  ok('win rates correct per bucket (0.75 hi, 0.25 lo)', hc.hi.winRate === 0.75 && hc.lo.winRate === 0.25, JSON.stringify(hc));
  ok('separation = winHi - winLo = 0.50 (enough rows both sides)', hc.separation === 0.5, JSON.stringify(hc));

  // Same shape but only 5 a side -> below the default minBucket(10)*2 threshold entirely.
  const thinRows = [row({ ...base1, hold: 1.3 }, 1), row({ ...base1, hold: 1.3 }, 1),
                    row({ ...base1, hold: 0.7 }, -1), row({ ...base1, hold: 0.7 }, -1), row({ ...base1, hold: 0.7 }, -1)];
  const thin = oiSizeCalibrationStats(thinRows).hold;
  ok('below 2×minBucket total -> "too few rows yet", no split attempted at all', thin.note === 'too few rows yet' && thin.separation === undefined, JSON.stringify(thin));

  // vanna (gated): 12 fired (≠1) with 10 wins, 12 not-fired (==1) with 4 wins.
  const vannaRows = [
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, vanna: 1.15 }, i < 10 ? 1 : -1)),
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, vanna: 1 }, i < 4 ? 1 : -1)),
  ];
  const vc = oiSizeCalibrationStats(vannaRows).vanna;
  ok('gated split: fired vs not-fired bucket sizes (12/12)', vc.fired.n === 12 && vc.notFired.n === 12, JSON.stringify(vc));
  ok('gated win rates (0.83 fired, 0.33 not)', vc.fired.winRate === 0.83 && vc.notFired.winRate === 0.33, JSON.stringify(vc));
  ok('gated separation ≈ 0.50', Math.abs(vc.separation - 0.5) < 0.01, JSON.stringify(vc));

  // reach with only 3 fired trades -> named explicitly, separation withheld.
  const thinFire = [row({ ...base1, reach: 0.7 }, 1), row({ ...base1, reach: 0.7 }, 1), row({ ...base1, reach: 0.7 }, -1),
                     ...Array.from({ length: 12 }, () => row({ ...base1, reach: 1 }, 1))];
  const rc = oiSizeCalibrationStats(thinFire).reach;
  ok('few-fired case names the exact count and withholds separation',
    rc.note === 'only 3 fired trade(s) so far' && rc.separation === null, JSON.stringify(rc));

  // capped: 12 capped with 3 wins (0.25), 12 uncapped with 9 wins (0.75) -> capping
  // correlates with WORSE outcomes here, separation negative — direction matters,
  // not just magnitude, and this proves the sign survives the computation.
  const cappedRows = [
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, capped: true }, i < 3 ? 1 : -1)),
    ...Array.from({ length: 12 }, (_, i) => row({ ...base1, capped: false }, i < 9 ? 1 : -1)),
  ];
  const cc = oiSizeCalibrationStats(cappedRows).capped;
  ok('capped bucket win rate lower than uncapped here (0.25 vs 0.75)', cc.capped.winRate === 0.25 && cc.uncapped.winRate === 0.75, JSON.stringify(cc));
  ok('cap rate reported (12/24 = 0.5)', cc.capRate === 0.5, JSON.stringify(cc));
  ok('separation carries the correct NEGATIVE sign (capping looked worse, not better)', cc.separation === -0.5, JSON.stringify(cc));

  // minBucket override: a clean, EVEN 2-vs-2 split (avoids the median landing inside
  // the larger group on an odd/unbalanced count — sorted [0.7,0.7,1.3,1.3], median
  // is the 1.3 boundary, hi/lo split exactly in half). Below the default floor
  // (2×10=20 needed, only 4 present) -> "too few rows yet"; with minBucket:2
  // (2×2=4 needed, exactly met, and each bucket's 2 rows clears the per-bucket
  // floor too) -> a real split.
  const evenThin = [row({ ...base1, hold: 1.3 }, 1), row({ ...base1, hold: 1.3 }, 1),
                     row({ ...base1, hold: 0.7 }, -1), row({ ...base1, hold: 0.7 }, -1)];
  ok('default floor (needs 20) blocks a 4-row sample entirely',
    oiSizeCalibrationStats(evenThin).hold.note === 'too few rows yet');
  const relaxed = oiSizeCalibrationStats(evenThin, { minBucket: 2 }).hold;
  ok('minBucket is a real parameter, not a hardcoded floor — the same 4 rows split cleanly once lowered',
    relaxed.hi.n === 2 && relaxed.lo.n === 2 && relaxed.separation === 1, JSON.stringify(relaxed));

  // Malformed / partial rows must never crash the computation — they simply do not
  // count toward any bucket (undefined sizeBreakdown, no profit, wrong shape, or the
  // row itself being null/undefined — a real possibility from a sparse trade log).
  const messy = [
    { profit: 1 },                                    // no features at all
    { profit: 1, features: {} },                       // features present, no sizeBreakdown
    { features: { sizeBreakdown: { ...base1 } } },      // sizeBreakdown present, no profit
    { profit: 'not-a-number', features: { sizeBreakdown: { ...base1 } } },
    null, undefined,                                   // the row itself missing — NOT pre-filtered here
  ];
  ok('malformed rows (incl. null/undefined array entries) never throw, and contribute to nothing',
    (() => { try { const c = oiSizeCalibrationStats(messy); return c.hold.n === 0 && c.capped.n === 0; }
      catch { return false; } })());
}

console.log('[Implied-move TP cap + max-pain guard-wall ladder (2026-09-27)]');
{
  // PIN fade at the 4300 call wall, pin 4200 (100 away). refMove 60 → cap 60 → TP 4240.
  const pin = { ...base, exposures: { gex: 5000 } };
  const capped = buildOIZones(pin, 4200, { ...cfg, refMove: 60, slBufferRefFrac: 0 });
  const sell = capped.find(x => x.mode === 'fade' && x.side === 'sell');
  ok('wall fade TP capped at 1× implied move from the entry (4300 − 60)', sell && sell.tp1 === 4240, JSON.stringify(sell?.tp1));
  ok('rationale says it was capped', sell && /capped at 1× implied move/.test(sell.rationale), sell?.rationale);
  ok('cap distance ships for the engine', sell && sell.tpCapDist === 60 && sell.minRR === 0.8);
  const off = buildOIZones(pin, 4200, { ...cfg, refMove: 60, slBufferRefFrac: 0, tpCapRefMult: 0 }).find(x => x.mode === 'fade' && x.side === 'sell');
  ok('tpCapRefMult:0 → old behaviour (TP at max pain)', off && off.tp1 === 4200 && off.tpCapDist === null);
  const wide = buildOIZones(pin, 4200, { ...cfg, refMove: 500, slBufferRefFrac: 0 }).find(x => x.mode === 'fade' && x.side === 'sell');
  ok('a target already inside the implied move is untouched', wide && wide.tp1 === 4200);
  // A cap tight enough to breach minRR drops the zone legibly: stop 5 → 0.8R needs 4; cap 3.
  const drops = [];
  const tight = buildOIZones(pin, 4200, { ...cfg, refMove: 3, slBufferRefFrac: 0, collectDrops: drops });
  ok('cap below minRR → zone dropped, with the reason recorded',
     !tight.some(x => x.mode === 'fade' && x.side === 'sell') && drops.some(d => /minRR/.test(d.reason ?? d.why ?? JSON.stringify(d))), JSON.stringify(drops[0]));

  // Hard reach cap: the 4300 wall is 100 away; refMove 20 → 5×. maxReachMult 3 drops it, recorded; 0 keeps it.
  const rd = [];
  const farCap = buildOIZones(pin, 4200, { ...cfg, refMove: 20, slBufferRefFrac: 0, maxReachMult: 3, collectDrops: rd });
  ok('maxReachMult drops a zone 5× the reference move away', !farCap.some(x => x.mode === 'fade' && x.level === 4300), JSON.stringify(farCap.map(x => x.level)));
  ok('…and records why', rd.some(d => /too far to arm/.test(d.reason)), JSON.stringify(rd[0]));
  const farOff = buildOIZones(pin, 4200, { ...cfg, refMove: 20, slBufferRefFrac: 0, maxReachMult: 0 });
  ok('maxReachMult 0 → old behaviour (zone kept)', farOff.some(x => x.mode === 'fade' && x.level === 4300));

  // selectBy:'reach' — near walls fill the slots instead of being crowded out by far, stronger ones
  const brkInst = { ...base, exposures: { gex: -5000 },
    callWalls: [{ strike: 4900, oi: 9000, tier: 'strong', mult: 4 }, { strike: 4800, oi: 8000, tier: 'strong', mult: 4 }, { strike: 4700, oi: 7000, tier: 'strong', mult: 4 },
                { strike: 4600, oi: 6000, tier: 'strong', mult: 4 }, { strike: 4230, oi: 900, tier: 'strong', mult: 3.2 }], putWalls: [] };
  const bs = buildOIZones(brkInst, 4200, { ...cfg, refMove: 60, maxZonesPerSide: 4, maxReachMult: 3, minRR: 0 }).filter(x => x.mode === 'break');
  ok('default selection ranks by strength: the near 4230 wall is crowded out, far ones dropped by the cap', !bs.some(x => x.level === 4230), JSON.stringify(bs.map(x => x.level)));
  const br = buildOIZones(brkInst, 4200, { ...cfg, refMove: 60, maxZonesPerSide: 4, maxReachMult: 3, minRR: 0, selectBy: 'reach' }).filter(x => x.mode === 'break');
  ok("selectBy 'reach' keeps the near wall and drops the unreachable ones", br.some(x => x.level === 4230) && !br.some(x => x.level >= 4600), JSON.stringify(br.map(x => x.level)));

  // Max pain: tp1 stays the pin (engine caps against LIVE price) and the whole guard ladder ships.
  const mpInst = { ...base, exposures: { gex: 5000 }, expiries: { OG3: { dte: 1, maxPain: 4200 } },
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong', mult: 3.2 }, { strike: 4270, oi: 8500, tier: 'strong', mult: 3.1 },
                { strike: 4350, oi: 8000, tier: 'strong', mult: 3.0 }] };
  const mp = buildOIZones(mpInst, 4260, { ...cfg, refMove: 40, slBufferRefFrac: 0 }).find(x => x.mode === 'maxpain');
  ok('max pain tp1 NOT capped at plan time (engine re-caps from the live entry)', mp && mp.tp1 === 4200, JSON.stringify(mp?.tp1));
  ok('max pain ships tpCapDist for the engine', mp && mp.tpCapDist === 40);
  ok('max pain ships the protective-side ladder, nearest first', mp && JSON.stringify(mp.slGuardWalls) === JSON.stringify([4270, 4300, 4350]),
     JSON.stringify(mp?.slGuardWalls));
  ok('legacy single slGuardWall still shipped for older executors', mp && mp.slGuardWall === 4270);
}

console.log('[Flip retest — mode retest ships both-sided flip zones with stop/target ingredients (2026-12-06)]');
{
  const inst = { exposures: { gex: 5000 }, maxPain: 4200,
    callWalls: [{ strike: 4300, oi: 9000, tier: 'strong' }], putWalls: [{ strike: 4100, oi: 9000, tier: 'strong' }] };
  const base = { ...cfg, gammaFlipLevel: 4210, gexFlipLevel: 4190, mainFlipLevels: { gammaFlip: 4240, gexFlip: 4160, dte: 18 }, retestMove: 40 };
  ok('off by default → no retest zones', !buildOIZones(inst, 4200, base).some(z => z.mode === 'retest'));
  const r = buildOIZones(inst, 4200, { ...base, flipRetest: true }).filter(z => z.mode === 'retest');
  ok('main book (default) → retest zones at the MAIN flips', r.length === 2 && r.some(z => z.level === 4240 && z.kind === 'gamma flip') && r.some(z => z.level === 4160 && z.kind === 'gex flip'), r.map(z => z.level).join(','));
  ok('side both, no fixed entry stop/target', r.every(z => z.side === 'both' && z.sl == null && z.tp1 == null));
  ok('stop = 0.15 x 1-day move, min risk 0.05x, 1.5R', r.every(z => z.stopDist === 6 && z.minRisk === 2 && z.tpR === 1.5), JSON.stringify(r.map(z => [z.stopDist, z.minRisk, z.tpR])));
  ok('rationale names the book', /main expiry 18DTE/.test(r[0].rationale), r[0].rationale);
  const d = buildOIZones(inst, 4200, { ...base, flipRetest: true, retestFlipBook: 'day' }).filter(z => z.mode === 'retest');
  ok('day book → the day flips', d.some(z => z.level === 4210) && d.some(z => z.level === 4190));
  const g = buildOIZones(inst, 4200, { ...base, flipRetest: true, retestGexFlip: false }).filter(z => z.mode === 'retest');
  ok('GEX flip switched off → gamma flip only', g.length === 1 && g[0].kind === 'gamma flip');
  const close = buildOIZones(inst, 4200, { ...base, flipRetest: true, mainFlipLevels: { gammaFlip: 4240, gexFlip: 4241, dte: 18 } }).filter(z => z.mode === 'retest');
  ok('two flips within 0.05 day-move → one line', close.length === 1, close.map(z => z.level).join(','));
  const noMove = buildOIZones(inst, 4200, { ...base, flipRetest: true, retestMove: null, refMove: null }).filter(z => z.mode === 'retest');
  ok('no 1-day move and no refMove → no retest zones (dropped, not guessed)', noMove.length === 0);
  const fallback = buildOIZones(inst, 4200, { ...base, flipRetest: true, retestMove: null, refMove: 80 }).filter(z => z.mode === 'retest');
  ok('falls back to refMove when no IV move', fallback.length === 2 && fallback[0].stopDist === 12, fallback.map(z => z.stopDist).join(','));
  ok('react follows reactFlipBook main via mainFlipLevels', buildOIZones(inst, 4200, { ...base, reactAtLevels: true, reactFlipBook: 'main', maxZonesPerSide: 10 }).some(z => z.mode === 'react' && z.level === 4240));
}

console.log(`\n${failures === 0 ? 'ALL PASSED ✓' : failures + ' FAILED ✗'}`);
process.exit(failures === 0 ? 0 : 1);
