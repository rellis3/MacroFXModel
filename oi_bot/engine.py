"""OI Gamma bot engine — the PURE execution logic (touch detection + one-shot state).

The strategy itself lives in JS (`js/oiZones.js buildOIZones`) and is shipped,
fully computed, in the `oi_bot_zones` plan artifact — this engine never re-derives
a level, a direction or a stop. It only decides WHEN a planned zone becomes
tradeable as live price moves, and guarantees each zone fires at most once
(the range-line "ship the plan" pattern → no JS/Python drift).

A zone from the plan is ``{mode, side, level, entry, sl, tp1, tp2, sizeFactor,
rationale, regime}`` (see js/oiZones.js). The trigger:

  • fade / break — ``entry`` is a price the market must travel TO. If the plan
    placed it ABOVE the plan spot, fire when price rises to it; if BELOW, fire
    when price falls to it. (Covers all four cases: fade-sell/​buy-break arm
    above, fade-buy/​break-sell arm below.)
  • maxpain — a "fade from wherever we are toward the pin" trade: fire on the
    next live tick, never primed away.

Priming: on plan load the bot calls ``decide(px, dry_run=True)`` once so any
fade/break zone price has ALREADY passed is marked primed (skip — never
retro-enter a wall the market left overnight). maxpain is exempt (it's meant to
enter near current price).

Pure: no network / clock / broker. Offline-testable (oi_bot/engine_test.py).
"""
from __future__ import annotations


def position_mode(comment: str) -> str | None:
    """Which MODE (fade/break/maxpain/react) a live position belongs to, parsed
    from the dedup tag its order comment carries ("OI [fade_sell_4300]", runner
    legs "[…~r]"). The time-based exit keys its per-mode max hold off this —
    the position itself is the only durable record once the plan has rolled.
    None when the comment has no recognisable tag (never guess a mode)."""
    c = str(comment or "")
    i, j = c.find("["), c.find("]")
    if i < 0 or j <= i + 1:
        return None
    mode = c[i + 1:j].split("~")[0].split("_")[0]
    return mode if mode in ("fade", "break", "maxpain", "react", "retest") else None


def zone_id(z: dict) -> str:
    """Stable one-shot key — same across intraday plan re-publishes so a restamped
    plan can't double-enter a zone already taken. The level is formatted compactly
    (``:g`` drops float noise like 2976.9500000000003 → 2976.95) so the id doubles
    as a short MT5 order comment / dedup tag."""
    lvl = z.get("level")
    lvl_s = f"{lvl:g}" if isinstance(lvl, (int, float)) else str(lvl)
    return f"{z.get('mode')}_{z.get('side')}_{lvl_s}"


SAME_LEVEL_FRAC = 0.0005   # 0.05% of price: NQ ~15pt, gold ~2, RUT ~1.4 — under any strike spacing


def _parse_zid(zid: str):
    """(mode, side, level) from a zone_id, or None when the level isn't numeric."""
    parts = str(zid).split("_", 2)
    if len(parts) != 3:
        return None
    try:
        return parts[0], parts[1], float(parts[2])
    except ValueError:
        return None


def already_entered(z: dict, entered) -> bool:
    """Has this zone — or the SAME zone under a re-projected level — already traded?

    The server re-projects every strike onto a fresh futures→spot basis every 5 min
    (server.js _refreshOIBasis), so a zone's level drifts by a fraction of a point and
    its zone_id changes with it. An exact-id one-shot check then reads a stopped-out
    zone as brand new. Fades/breaks are mostly saved by priming (price is past them);
    max pain is exempt from priming, so it re-fired: 2026-09-28 NQ sold 30182, 30231,
    30241 inside an hour, each stopped at the next guard wall, all one zone.
    Max pain: one trade per side per session (the pin is day-static). Others: same
    mode+side within SAME_LEVEL_FRAC of the level."""
    if zone_id(z) in entered:
        return True
    mode, side = z.get("mode"), z.get("side")
    try:
        lvl = float(z.get("level"))
    except (TypeError, ValueError):
        return False
    for zid in entered:
        p = _parse_zid(zid)
        if not p or p[0] != mode or p[1] != side:
            continue
        if mode == "maxpain" or abs(p[2] - lvl) <= SAME_LEVEL_FRAC * abs(lvl):
            return True
    return False


def _tp(z: dict):
    """Bracket take-profit: TP1 (primary scale-out) if present, else TP2, else 0
    (SL-only). One broker-enforced TP — the scale-out ladder is a Stage-3 refinement."""
    if z.get("tp1") is not None:
        return float(z["tp1"])
    if z.get("tp2") is not None:
        return float(z["tp2"])
    return 0.0


def arm_above(z: dict, plan_spot: float) -> bool:
    """True when the entry sits at/above the plan spot → the market must RISE to it."""
    return float(z.get("entry", 0)) >= float(plan_spot or 0)


def should_fire(z: dict, px: float, plan_spot: float, tol: float = 0.0) -> bool:
    """Has live price reached this zone's entry from the side the plan placed it?

    maxpain fires on the next tick — but RE-VALIDATED against live price when the
    plan stamped ``minDist`` (the extended-from-pin threshold, price units): the
    build-time "price is extended" check is stale by the time the bot loads the
    plan (or restarts — maxpain is exempt from priming by design), and entering a
    reversion after price already reverted trades an edge that is spent. Fire only
    while price is still ≥ minDist from the pin ON THE PLANNED SIDE. Plans without
    minDist keep the old fire-immediately behaviour."""
    if z.get("mode") == "maxpain":
        try:
            md = float(z["minDist"]) if z.get("minDist") is not None else None
        except (TypeError, ValueError):
            md = None
        if md and md > 0:
            lvl = float(z.get("level", 0))
            if z.get("side") == "sell":
                return px - lvl >= md
            if z.get("side") == "buy":
                return lvl - px >= md
        return True
    entry = float(z.get("entry", 0))
    if arm_above(z, plan_spot):
        return px >= entry - tol
    return px <= entry + tol


def maxpain_stop(z: dict, px: float) -> float | None:
    """Max-pain protective stop RE-ANCHORED to live price — or None when the plan
    didn't ship the ingredients (an older plan shape → caller keeps the stamped ``sl``).

    Mode C is the only mode whose stop the planner derives from SPOT, and that spot is
    the OI capture's (once a day, paired to the futures for the basis). A wall fade's
    ``wall ± buf`` is the same number all session; ``spot ± dist`` is not, and by
    mid-session it can sit the WRONG SIDE of the market — a max-pain buy whose stop is
    above the bid, rejected by the broker on every retry because a rejection keeps the
    zone open. So the plan ships day-static ingredients (``slGuardWall`` is a strike,
    ``slFrac``/``slFloor`` are constants) and the distance is resolved HERE, at ``px``:

        dist = max(slFloor, min(guard-wall distance, slFrac × live distance to the pin))

    mirroring the planner's own resolution. The guard wall only counts while it is still
    on the protective side of ``px`` (price that has already traded through it is past
    its protection — fall back to the pin-fraction cap alone). ``slFrac`` caps the stop
    at a fraction of the run to the target, so reward:risk ≥ 1/slFrac stays true against
    the LIVE pin distance, which is the invariant the plan-time number silently lost."""
    if px is None:
        return None
    try:
        px = float(px)
        level = float(z["level"])
        floor = float(z.get("slFloor") or 0)
        frac = float(z.get("slFrac") or 0)
        # The protective-side LADDER when the plan ships one (slGuardWalls), else the single
        # legacy wall. One wall was not enough: 2026-09-25 NQ fired 0.85pt past its guard,
        # the wall was dropped, and the stop fell to the full pin distance (615pt vs ~120
        # to the next wall). Take the nearest wall still on the protective side of px.
        walls = z.get("slGuardWalls")
        if not walls:
            walls = [z.get("slGuardWall")] if z.get("slGuardWall") is not None else []
        walls = [float(w) for w in walls if w is not None]
    except (KeyError, TypeError, ValueError):
        return None
    up = z.get("side") == "buy"
    cands = []
    protective = [w for w in walls if ((w < px) if up else (w > px))]
    if protective:
        wall = min(protective, key=lambda w: abs(px - w))
        cands.append(abs(px - wall) + floor)
    if frac > 0:
        cands.append(frac * abs(level - px))
    if not cands:                                  # no guard wall and the cap switched off
        try:
            cands.append(float(z["slDist"]))       # the planner's own resolution
        except (KeyError, TypeError, ValueError):
            return None                            # nothing to anchor with → keep the plan's sl
    dist = max(floor, min(cands))
    if dist <= 0:
        return None
    return round(px - dist if up else px + dist, 6)


def make_spec(instrument: str, z: dict, px: float | None = None) -> dict:
    """A ready-to-execute order spec from a fired zone (direction, protective stop,
    take-profit, size multiplier + the rationale for the comment/audit). Carries the
    plan's hold-score/conviction stamps through so the executor can log them as the
    trade's features (the hold-calibration inputs).

    With a live ``px``, a max-pain zone's entry and stop are re-anchored to it (see
    ``maxpain_stop``); every other mode is strike-anchored and passes through unchanged.
    ``sl_anchor`` says which happened ('live' / 'plan') — a max-pain spec that reports
    'plan' is running on a stop that could be hours stale, and the executor says so
    rather than letting the fallback go quiet."""
    entry = float(z.get("entry", 0))
    sl = float(z["sl"]) if z.get("sl") is not None else None
    anchor = "plan"
    if z.get("mode") == "maxpain" and px is not None:
        live_sl = maxpain_stop(z, px)
        if live_sl is not None:
            entry, sl, anchor = float(px), live_sl, "live"
    tp, tp2, tp_capped = _tp(z), (float(z["tp2"]) if z.get("tp2") is not None else None), False
    # Implied-move TP cap against the entry actually traded (live px for max pain; the
    # strike for every other mode, where the planner already capped and this is a no-op).
    cap = z.get("tpCapDist")
    if cap:
        cap = float(cap)
        d = 1.0 if z.get("side") == "buy" else -1.0

        def _clamp(t):
            return round(entry + d * cap, 6) if t and (t - entry) * d > cap else t
        tp_new = _clamp(tp)
        tp_capped = tp_new != tp
        tp = tp_new
        tp2 = _clamp(tp2)
        if tp2 is not None and abs(tp2 - tp) < 1e-9:
            tp2 = None
    # Reward:risk re-checked at fire time: the live stop and the capped target can both
    # differ from what the planner's minRR saw. The executor skips a spec that fails.
    rr_skip = None
    min_rr = float(z.get("minRR") or 0)
    if min_rr > 0 and tp and sl is not None and abs(entry - sl) > 0:
        rr = abs(tp - entry) / abs(entry - sl)
        if rr < min_rr:
            rr_skip = round(rr, 3)
    return {
        "instrument": instrument,
        "zone_id": zone_id(z),
        "mode": z.get("mode"),
        "side": z.get("side"),
        "dir_up": z.get("side") == "buy",
        "entry": entry,
        "level": z.get("level"),
        "sl": sl,
        "sl_anchor": anchor,
        "tp": tp,
        "tp2": tp2,                                                     # runner target (scale-out)
        "tp_capped": tp_capped,
        "rr_skip": rr_skip,                                             # None, or the failing R
        "size_factor": float(z.get("sizeFactor", 1.0) or 1.0),
        "regime": z.get("regime"),
        "rationale": z.get("rationale", ""),
        "hold": z.get("hold"),
        "hold_parts": z.get("holdParts"),
        "conviction": z.get("conviction"),
        # The full multiplier chain (vanna/blocker/reach/hold/conviction/localRegime/
        # capped/base/preCap) the planner used to reach size_factor — see
        # js/oiZones.js's sizeBreakdown. Carried through unmodified so the executor can
        # log WHICH multipliers actually fired on a REAL trade, not just an OI plan
        # nobody fired on — the thing a per-trade rationale string can't be aggregated
        # from. None on an older plan shape (no KeyError; a stale plan must not crash
        # the executor over a field it didn't ship).
        "size_breakdown": z.get("sizeBreakdown"),
    }


def stack_conflict(symbols, dir_up: bool, entry: float, open_positions: list,
                   min_dist: float) -> dict | None:
    """Return the first OPEN position that would make a new entry a redundant stack —
    same instrument (any spelling in ``symbols``), same direction, and within
    ``min_dist`` (price units) of ``entry`` — else ``None``.

    Two zones that point the same way at nearly the same price are ONE bet, not two
    (the wall fade + the max-pain reversion + a react-at-levels long all cluster near
    the pin), so opening both silently doubles the open risk on a single directional
    view — exactly what the Effective-Bets panel flags. The executor uses this to
    refuse (defer, not burn) the second one.

    ``symbols`` is a set/collection because the broker book may key by the canonical
    key (paper) or the venue symbol (MT5) — pass both. ``min_dist <= 0`` only blocks
    an exact-price duplicate; a negative ``min_dist`` disables the check entirely."""
    if min_dist is None or min_dist < 0:
        return None
    want = "BUY" if dir_up else "SELL"
    for p in (open_positions or []):
        if p.get("symbol") not in symbols or p.get("direction") != want:
            continue
        op = p.get("open_price")
        if op is None:
            continue
        try:
            if abs(float(op) - float(entry)) <= min_dist:
                return p
        except (TypeError, ValueError):
            continue
    return None


def opposing_position(symbols, dir_up: bool, open_positions: list) -> dict | None:
    """The first OPEN position on this instrument (any spelling in ``symbols``) in the
    OPPOSITE direction to a new entry, else ``None``.

    The planner decides whether a wall is support or resistance from the plan's spot,
    and the plan is rebuilt on live price all session — so when price crosses a wall the
    same strike comes back as the other side's zone. 2026-10-05 gold: bought the ~4142
    wall at 13:39 (support), price dipped under it, sold the SAME wall at 13:50
    (resistance) — long and short one level at once; earlier a max-pain buy opened while
    a fade short was live. A bot hedging itself only pays spread twice. The executor
    defers (never burns) the new zone until the opposing position is gone — so a
    role-reversal trade after the first one is STOPPED is still allowed."""
    want_opp = "SELL" if dir_up else "BUY"
    for p in (open_positions or []):
        if p.get("symbol") in symbols and p.get("direction") == want_opp:
            return p
    return None


def retest_spec(instrument: str, z: dict, px: float, dir_up: bool) -> dict | None:
    """Order spec for a flip RETEST that has just confirmed (see OISession.observe): market
    entry at ``px``, stop ``stopDist`` beyond the line, target ``tpR`` x the risk. None when
    the entry is too close to the stop (``minRisk``) -- the same skip the backtest made."""
    try:
        lvl, sd = float(z["level"]), float(z["stopDist"])
        tpr = float(z.get("tpR") or 1.5)
        min_risk = float(z.get("minRisk") or 0)
    except (KeyError, TypeError, ValueError):
        return None
    d = 1.0 if dir_up else -1.0
    sl = lvl - d * sd
    risk = (px - sl) * d
    if risk <= 0 or risk < min_risk:
        return None
    return {
        "instrument": instrument, "zone_id": zone_id(z), "mode": "retest",
        "side": "buy" if dir_up else "sell", "dir_up": bool(dir_up), "entry": float(px), "level": lvl,
        "sl": round(sl, 6), "sl_anchor": "live", "tp": round(px + d * tpr * risk, 6), "tp2": None,
        "tp_capped": False, "rr_skip": None,
        "size_factor": float(z.get("sizeFactor", 1.0) or 1.0), "regime": z.get("regime"),
        "rationale": f"{z.get('rationale', '')} · {'long' if dir_up else 'short'}: closed through, retested, closed back",
        "hold": None, "hold_parts": None, "conviction": z.get("conviction"), "size_breakdown": z.get("sizeBreakdown"),
    }


class OISession:
    """Per-instrument execution state: the plan's zones + one-shot bookkeeping.

    ``primed``  — fade/break zones already triggered when the plan loaded (skip).
                  A DICT keyed by zone_id → a record of WHEN and at WHAT PRICE it
                  was primed ({at, price, entry, plan_spot, side, mode, past}), so a
                  "hit but no trade" is legible: you can see whether the zone was
                  marked while price sat on the level or long after it had left, and
                  how far past the entry price already was (``past``).
    ``entered`` — zones a position has been opened for (fire once, ever).
    ``touches`` — how many times price has REACHED each zone's trigger (rising-edge
                  count) — telemetry for the hold-score calibration (a first-touch
                  fade and a fourth-test fade are different trades).
    ``streak``  — consecutive firing ticks per zone; break zones only emit once the
                  streak reaches ``break_confirm`` (the wick filter: a single poke
                  through wall+breakPips on a 3s poll is not a decisive break)."""

    def __init__(self, instrument: str, spot: float, zones: list | None = None):
        self.instrument = instrument
        self.spot = float(spot or 0)
        self.zones = list(zones or [])
        self.primed: dict[str, dict] = {}
        self.entered: set[str] = set()
        self.touches: dict[str, int] = {}
        self.streak: dict[str, int] = {}
        self._firing: dict[str, bool] = {}       # last-tick trigger state (edge detection)
        self.chain = None                        # which OI capture the one-shot state belongs to
        # Flip RETEST tracking (mode 'retest'), keyed by the line's kind ('gamma flip' /
        # 'gex flip') so the 5-min basis re-projection of the level does not reset it.
        # Fed by observe() on EVERY tick, before any entry gate, from 1-minute closes built
        # from ticks: phase start -> broke -> touched -> ready (or done).
        self.retest: dict[str, dict] = {}
        self._min_key = None                     # epoch minute of the bar being built
        self._min_last = None                    # last tick price in that minute (its close)

    def set_chain(self, chain) -> bool:
        """Scope one-shot state to ONE OI capture. Levels drift intraday (the basis
        refresh) so ``entered`` is matched loosely (``already_entered``) — which means it
        must be cleared when a genuinely new chain arrives, or yesterday's max-pain trade
        would block today's. Returns True when state from a previous chain was dropped."""
        if chain == self.chain:
            return False
        dropped = self.chain is not None and bool(self.entered or self.primed)
        if self.chain is not None:
            self.entered.clear()
            self.primed.clear()
            self.retest.clear()
        self.chain = chain
        return dropped

    def set_zones(self, spot, zones) -> None:
        """Adopt a refreshed plan slice WITHOUT losing one-shot state. A re-projected
        plan can carry slightly different levels (new zone_ids); ``already_entered``
        still recognises them. A new OI chain is ``set_chain``'s job, not this."""
        if spot:
            self.spot = float(spot)
        self.zones = list(zones or [])

    def decide(self, px: float, dry_run: bool = False, tol: float = 0.0, now: float | None = None,
               break_confirm: int = 0) -> list:
        """Zones that fire at ``px`` this tick. ``dry_run`` primes (marks fade/break
        zones already past their entry) instead of returning specs — used once on
        load so overnight crossings don't retro-enter. ``now`` (epoch seconds, injected
        so the engine stays clock-free) is stamped onto each new primed record; with
        the price + entry it makes clear whether a zone was primed on the level or
        long after price had left it.

        ``break_confirm`` (live ticks only): a ``break`` zone must satisfy its trigger
        on this many CONSECUTIVE decide() calls before it fires — a wick through the
        trigger on one poll is not a decisive break. 0 = fire on first touch
        (unchanged). Touch counts (rising edges of the trigger) are kept per zone."""
        if px is None:
            return []
        # PRIMING IGNORES THE TOUCH TOLERANCE. `tol` exists so a LIVE touch is
        # forgiving - price within 2 gold points of a level counts as on it. Priming
        # asks a different question: has price ALREADY GONE THROUGH this level, so
        # that entering now would be chasing a move that happened before we were
        # watching? A price that is within tol on the APPROACH side has not gone
        # through anything, and marking it primed locks the zone out just as price
        # arrives at it. Seen live 2026-09-16 on gold: fade_sell_4336.72 primed at
        # 4335.74 (0.98 BELOW the resistance, coming up to it) and fade_buy_4261.72
        # primed at 4262.92 (1.2 ABOVE the support) - two of that day's seven skips
        # were zones price had not reached. Strictly past, or not primed.
        if dry_run:
            tol = 0.0
        out = [] if dry_run else self.retest_ready(px, now)
        for z in self.zones:
            if z.get("mode") == "retest":
                continue                            # state machine: observe() + retest_ready()
            zid = zone_id(z)
            if zid in self.primed or already_entered(z, self.entered):
                continue
            firing = should_fire(z, px, self.spot, tol)
            if not dry_run:
                if firing and not self._firing.get(zid, False):
                    self.touches[zid] = self.touches.get(zid, 0) + 1
                self._firing[zid] = firing
                self.streak[zid] = (self.streak.get(zid, 0) + 1) if firing else 0
            if not firing:
                continue
            if dry_run:
                entry = float(z.get("entry", 0))
                # should_fire is >= / <= so a live touch AT the level counts; for
                # priming, "at the level" is not "through it" - leave it armed.
                if z.get("mode") != "maxpain" and float(px) != entry:   # maxpain enters near current price → never primed away
                    self.primed[zid] = {
                        "at": now, "price": float(px), "entry": entry,
                        "plan_spot": self.spot, "side": z.get("side"), "mode": z.get("mode"),
                        "past": round(abs(float(px) - entry), 6),   # how far price was ALREADY past the entry
                    }
            else:
                if z.get("mode") == "break" and break_confirm > 0 and self.streak.get(zid, 0) < break_confirm:
                    continue                        # dwell not met yet — wick filter
                out.append(make_spec(self.instrument, z, px))
        return out

    def _retest_zones(self):
        return [z for z in self.zones if z.get("mode") == "retest"]

    def observe(self, px: float, now: float | None) -> None:
        """Advance the flip-retest state machines on one tick. Call on EVERY tick, before
        the entry gates, so a break during an event blackout or a gated spell is still
        seen. A minute's close is the last tick inside that clock minute; it is processed
        when the first tick of the next minute arrives (nothing uses an unfinished bar).

        Per line: side0 = the side price starts on. A minute close on the other side is the
        BREAK (dir = that side). Then a tick back at the line is the TOUCH. Then a minute
        close back on the break side makes it READY (decide() emits the entry at the next
        tick's price). A minute close beyond the stop before that cancels it (done)."""
        if px is None or now is None:
            return
        px = float(px)
        zs = self._retest_zones()
        if not zs:
            return
        mk = int(now // 60)
        closed = None
        if self._min_key is not None and mk != self._min_key:
            closed = self._min_last
        self._min_key, self._min_last = mk, px
        for z in zs:
            key = str(z.get("kind") or zone_id(z))
            try:
                lvl, sd = float(z["level"]), float(z["stopDist"])
            except (KeyError, TypeError, ValueError):
                continue
            st = self.retest.setdefault(key, {"phase": "start", "side0": 0, "dir": 0})
            st["level"] = lvl                            # follows the basis re-projection
            if st["phase"] == "done" or already_entered(z, self.entered):
                st["phase"] = "done"
                continue
            if st["side0"] == 0:
                st["side0"] = (px > lvl) - (px < lvl)
                continue
            d = st["dir"]
            if st["phase"] in ("broke", "touched", "ready") and closed is not None:
                if (closed - (lvl - d * sd)) * d < 0:    # a close beyond the stop: the retest failed
                    st["phase"] = "done"
                    st["why"] = "closed beyond the stop before an entry"
                    continue
            # Sequential, not elif: the first tick after the break bar can already be the
            # touch (the backtest looked for it from the very next bar).
            if st["phase"] == "start" and closed is not None:
                side = (closed > lvl) - (closed < lvl)
                if side != 0 and side == -st["side0"]:
                    st["phase"], st["dir"], st["broke_at"] = "broke", side, now
                    d = side
            if st["phase"] == "broke" and (px - lvl) * d <= 0:   # back at (or through) the line
                st["phase"], st["touched_at"], st["touched_min"] = "touched", now, mk
            # the confirming close must be of the touch minute or later, never an earlier bar
            if (st["phase"] == "touched" and closed is not None and mk - 1 >= st.get("touched_min", mk)
                    and (closed - lvl) * d > 0):                 # a minute closed back on the break side
                st["phase"], st["ready_at"] = "ready", now

    RETEST_READY_SECS = 300   # a confirmed retest a gate keeps deferring lapses after 5 min

    def retest_ready(self, px: float, now: float | None = None) -> list:
        """Entry specs for retests in phase 'ready' -- re-emitted each tick so an entry a
        gate defers goes in on the first clear tick, but only for RETEST_READY_SECS (the
        test entered at the next bar's open, not hours later). An entry too close to the
        stop is dropped, not held (the test skipped it)."""
        out = []
        for z in self._retest_zones():
            st = self.retest.get(str(z.get("kind") or zone_id(z)))
            if not st or st["phase"] != "ready" or already_entered(z, self.entered):
                continue
            if now is not None and st.get("ready_at") is not None and now - st["ready_at"] > self.RETEST_READY_SECS:
                st["phase"], st["why"] = "done", "ready but not entered within 5 min (gated)"
                continue
            spec = retest_spec(self.instrument, z, float(px), st["dir"] > 0)
            if spec is None:
                st["phase"], st["why"] = "done", "entry too close to the stop"
                continue
            out.append(spec)
        return out

    def mark_entered(self, zid: str) -> None:
        self.entered.add(zid)
