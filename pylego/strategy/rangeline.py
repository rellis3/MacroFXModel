"""Range-Line Bot strategy bricks — the ONLY Category-A logic the live bot runs.

Everything else (the fade/follow policy, the universe, the ladder fib grid) is
consumed from the frozen ``range_line_bot_plan`` — never recomputed here. This
module mirrors ``js/rangeLineAnalyser.js`` (``buildRangeLadder`` /
``analyseRangeWindow``) + ``barUtils.bodyRange`` so the live cells match the
backtested cells by construction (RANGE_EXTENSION_GUIDE §13/§15):

  * ``resample_to`` / ``body_range`` — the session-range from M1 bars (open/close
    extremes, wicks ignored — matches ``barUtils.bodyRange``),
  * ``build_ladder``  — the half-integer fib ladder off a range (== buildRangeLadder),
  * ``ladder_side``   — a level's side ('up' above the range mid, 'dn' below),
  * ``neighbours``    — inner (toward mid) / outer (away) ladder level for a touch,
  * ``trade_spec``    — fade/follow → {side, entry, protect_stop, rung} (the
    chandelier trail replaces the fixed TP; the engine trails it),
  * ``chandelier_stop`` — peak ∓ chand_frac·rung, clamped to the protect stop
    (== the ``c``-path of ``_trailExits``),
  * ``cell_key``      — the policy key ``"{label}_{side}|"`` (condition 'none').

Pure, offline, no MT5/network.
"""


def _fmt_fib(level):
    """Format a fib level exactly as JS ``Number→String`` does, so the Python
    label matches the frozen cell key: ``1→"1"``, ``1.5→"1.5"``, ``-0.5→"-0.5"``."""
    f = float(level)
    return str(int(f)) if f.is_integer() else repr(f)


def resample_to(bars, minutes):
    """Group M1-ish bars into ``minutes``-buckets (== ``barUtils.resampleTo``):
    each bucket = {open: first, high: max, low: min, close: last}. ``bars`` are
    {time(epoch sec), open, high, low, close}, oldest-first."""
    if not bars:
        return []
    step = minutes * 60
    out, cur, bucket = [], None, None
    for b in bars:
        t = int(b["time"])
        k = t - (t % step)
        if bucket is None or k != cur:
            if bucket is not None:
                out.append(bucket)
            cur, bucket = k, {"open": b["open"], "high": b["high"], "low": b["low"], "close": b["close"]}
        else:
            bucket["high"] = max(bucket["high"], b["high"])
            bucket["low"] = min(bucket["low"], b["low"])
            bucket["close"] = b["close"]
    if bucket is not None:
        out.append(bucket)
    return out


def body_range(bars, minutes):
    """Open/close body extremes over ``minutes``-resampled bars (wicks ignored) —
    matches ``barUtils.bodyRange``. Returns {low, high, range} or None."""
    rs = resample_to(bars, minutes)
    if not rs:
        return None
    hi = max(max(b["open"], b["close"]) for b in rs)
    lo = min(min(b["open"], b["close"]) for b in rs)
    if not (lo < hi):
        return None
    return {"low": lo, "high": hi, "range": hi - lo}


def build_ladder(low, rng, src_tag, ladder_fibs):
    """The day's fib ladder off a range — ``[{label, fibL, level}]`` sorted by
    price. Identical to ``rangeLineAnalyser.buildRangeLadder``: level = low+range·L,
    label = ``"{src}_{L}"`` (e.g. ``A_-0.5``, ``M_1``)."""
    lad = [{"label": f"{src_tag}_{_fmt_fib(L)}", "fibL": L, "level": low + rng * L}
           for L in ladder_fibs]
    lad.sort(key=lambda x: x["level"])
    return lad


def ladder_side(level, low, high):
    """A level's side: 'up' above the range mid, 'dn' below (== analyseRangeWindow:
    ``L > mid ? 'up' : 'dn'``, mid = (low+high)/2)."""
    return "up" if level > (low + high) / 2.0 else "dn"


def neighbours(level, side, ladder_prices):
    """Inner (toward mid) / outer (away) neighbour among the sorted ladder prices —
    matches analyseRangeWindow. up: inner=below, outer=above; dn: inner=above,
    outer=below. Returns ``(None, None)`` for an extreme level with no barrier."""
    below = max((p for p in ladder_prices if p < level - 1e-12), default=None)
    above = min((p for p in ladder_prices if p > level + 1e-12), default=None)
    inner, outer = (below, above) if side == "up" else (above, below)
    if inner is None or outer is None:
        return None, None
    return inner, outer


def cell_key(label, side):
    """Policy cell key (condition 'none' → empty bucket): ``"{label}_{side}|"`` —
    matches ``perLineStrategy.extractTouches`` cell = ``{name}_{side}|{condKey}``."""
    return f"{label}_{side}|"


def trade_spec(level, side, decision, inner, outer):
    """A touched ladder level + policy decision → an order spec for the chandelier-
    trailed held position. There is NO fixed TP — the engine trails the exit.

      follow → protect stop = inner (toward mid);  ride away.
      fade   → protect stop = outer (away);        ride toward mid.
    Direction (== perLineStrategy.pnlFor): BUY when fading a dn-level or following
    an up-level, else SELL. Returns None for a skip/degenerate cell.
    """
    if decision not in ("fade", "follow"):
        return None
    if inner is None or outer is None or inner == outer:
        return None
    protect_stop = inner if decision == "follow" else outer
    is_buy = (decision == "fade" and side == "dn") or (decision == "follow" and side == "up")
    return {
        "side": "buy" if is_buy else "sell",
        "entry": level,
        "protect_stop": protect_stop,
        "rung": abs(outer - level),
    }


def chandelier_stop(dir_up, entry, peak, rung, protect_stop, chand_frac=0.5):
    """The chandelier trailing stop — ``peak ∓ chand_frac·rung``, floored at the
    protect stop, and held AT the protect stop until price makes a new extreme
    beyond entry. Mirrors the ``c``-path of ``rangeLineAnalyser._trailExits``,
    where ``cStop`` starts at ``protectStop`` and only ratchets once a bar prints a
    new high/low past the entry. ``peak`` = best favourable price so far (highest
    high for a long, lowest low for a short; initialised to ``entry``)."""
    trail_w = rung * chand_frac
    if dir_up:
        if peak <= entry:
            return protect_stop                  # no favourable move yet → disaster stop only
        return max(protect_stop, peak - trail_w)
    if peak >= entry:
        return protect_stop
    return min(protect_stop, peak + trail_w)


# ── Structural-confluence entry gate (optional; default off) ──────────────────
# The bot consumes today's confluence LEVEL PRICES from the range_line_confluence
# artifact (shipped by the dashboard from the SAME validated levelSources code —
# no port, no drift). Here it only does the trivial proximity count that grades a
# ladder level by how many DISTINCT structural sources back it. Byte-for-byte the
# same buckets as ``rangeLineAnalyser.confluenceBucketAt``.

_CONF_RANK = {"3·multi": 2, "2·single": 1, "1·none": 0}


# Drawn, never counted (owner, 2026-12-27): mirrors UNCOUNTED_SOURCES in js/rangeLineAnalyser.js.
UNCOUNTED_SOURCES = frozenset({"swing_fib", "fib15"})


def confluence_sources(level, conf_levels, tol):
    """The distinct sources that count within ``tol`` of ``level``."""
    out = {lv.get("source") or lv.get("kind") for lv in conf_levels or []
           if abs(lv["price"] - level) <= tol}
    return out - UNCOUNTED_SOURCES - {None}


def confluence_bucket(level, conf_levels, tol):
    """Distinct confluence sources within ``tol`` (price units) of ``level`` →
    ``"3·multi"`` (>=2) / ``"2·single"`` (1) / ``"1·none"`` (0). ``conf_levels`` =
    ``[{"price":.., "source":..}]``. Returns None when there are no levels / tol<=0
    (mirrors confluenceBucketAt: an ungraded level)."""
    if not conf_levels or tol <= 0:
        return None
    n = len(confluence_sources(level, conf_levels, tol))
    return "3·multi" if n >= 2 else ("2·single" if n == 1 else "1·none")


def confluence_rank(bucket):
    """Ordinal for gating: none=0, single=1, multi=2; unknown/None=-1."""
    return _CONF_RANK.get(bucket, -1)


_TIER_RANK = {"weak": 1, "moderate": 2, "strong": 3}


def _tier_ok(lv, min_rank):
    """A level passes the strength gate if it isn't a wall (max-pain/gamma-flip/HVL/
    volume have no 3× strength) OR its wall `tier` rank meets min_rank."""
    if min_rank <= 0:
        return True
    if lv.get("source") not in ("call_wall", "put_wall"):
        return True
    return _TIER_RANK.get(lv.get("tier"), 0) >= min_rank


def oi_distinct_sources(level, oi_levels, tol, min_tier=None):
    """Distinct OI types (source) within ``tol`` of ``level`` — the OI contribution
    to level strength. ``oi_levels`` = ``[{"price":.., "source":.., "tier":..}]``.
    ``min_tier`` ('weak'/'moderate'/'strong') drops walls WEAKER than it (the 3×
    rule reaching the gate) — a weak wall no longer counts like a strong one."""
    if not oi_levels or tol <= 0:
        return set()
    min_rank = _TIER_RANK.get(min_tier, 0)
    return {lv.get("source") for lv in oi_levels
            if abs(lv["price"] - level) <= tol and _tier_ok(lv, min_rank)}


def oi_bias(level, oi_levels, tol, max_pain=None, px=None, break_dist=0, min_tier=None):
    """OI-implied trade direction at ``level`` — parity with ``oiConfluence.js``
    ``oiBias().dir``. call_wall = resistance → 'sell'; put_wall = support → 'buy';
    max-pain gravity (level above max pain → pulled down → 'sell'; below → 'buy').

    HOLD-vs-BREAK (Lesson 5): a wall is resistance/support ON APPROACH, but a
    decisive break flips dealer hedging into a gamma squeeze — so if ``px`` has
    broken a nearby wall by more than ``break_dist`` the direction FOLLOWS the
    break instead of fading it (call wall broken UP → 'buy'; put wall broken DOWN
    → 'sell'). Pass px + break_dist>0 to enable; omit for the pure hold read.

    Returns 'buy' / 'sell' / None (None on a tie / no OI near)."""
    if not (level > 0) or tol <= 0 or not oi_levels:
        return None
    min_rank = _TIER_RANK.get(min_tier, 0)
    # Break check first: a broken wall is a squeeze, not a barrier. Only walls
    # meeting min_tier can trigger a break/direction (the 3× rule).
    if px is not None and break_dist > 0:
        for lv in oi_levels:
            if abs(lv["price"] - level) > tol or not _tier_ok(lv, min_rank):
                continue
            t, wp = lv.get("source"), lv["price"]
            if t == "call_wall" and px > wp + break_dist:
                return "buy"
            if t == "put_wall" and px < wp - break_dist:
                return "sell"
    buy = sell = 0
    mp = max_pain
    if mp is None:
        for lv in oi_levels:
            if lv.get("source") == "max_pain":
                mp = lv["price"]
                break
    for lv in oi_levels:
        if abs(lv["price"] - level) > tol or not _tier_ok(lv, min_rank):
            continue
        t = lv.get("source")
        if t == "call_wall":
            sell += 1
        elif t == "put_wall":
            buy += 1
    if mp is not None and abs(level - mp) > tol:
        if level > mp:
            sell += 1
        else:
            buy += 1
    if buy > sell:
        return "buy"
    if sell > buy:
        return "sell"
    return None
