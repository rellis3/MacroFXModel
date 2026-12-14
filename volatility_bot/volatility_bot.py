"""Volatility Bot — the per-line fade strategy, live.

Assembled entirely from pylego bricks: it consumes the frozen volatility_bot_plan
(survivor universe + fade/follow policy + per-pair σ/open + band fractions),
tracks each pair's session intraday, and on a forecast-line touch decides
fade/follow via the golden-tested engine, sizes with pylego.sizing, and routes
the order to a Broker (PaperBroker by default; the canonical Mt5Broker when --live).

  python volatility_bot/volatility_bot.py            # paper mode (default)
  python volatility_bot/volatility_bot.py --live      # live MT5 (needs creds in config)

Config/credentials/status flow through the dashboard KV exactly like the other
bots (volatility_bot_config / volatility_bot_credentials / volatility_bot_status).
"""
from __future__ import annotations

import argparse
import logging
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pylego.kv import KvClient                              # noqa: E402
from pylego import instruments as I                          # noqa: E402
from pylego import point_values as PV                        # noqa: E402
from pylego import events as EV                              # noqa: E402
from pylego.sizing import position_size                      # noqa: E402
from pylego.broker.paper import PaperBroker                  # noqa: E402
from pylego.quotes import QuoteFeed                          # noqa: E402
from pylego.costs import entry_slip_pct, realized_fill, expected_fill, max_spread  # noqa: E402
from pylego.risk_guard import RiskGuard, log_block_transition  # noqa: E402
from volatility_bot.engine import SessionTracker, decide, session_open_epoch, ride_trail_stop  # noqa: E402
from pylego.strategy.volatility import line_levels                             # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("volatility_bot")

MAGIC = 20260099
DASHBOARD_URL = os.environ.get("DASHBOARD_URL", "http://localhost:3000")

# A/B variants — two strategies off the SAME frozen plan (volatility_bot_plan), each
# with its own identity (magic + KV keys) so they run as separate paper processes and
# compare side-by-side in the dashboard. 'book' = the incumbent (full 0.01 book, fixed
# triple-barrier exit). 'ride' = the validated candidate (strict-gate entry + no-TP
# chandelier-trailing exit + 22:00 close) — see the exit study's gate sweep + ride rigor.
PLAN_KEY = "volatility_bot_plan"
VARIANTS = {
    "book": {"magic": 20260099, "cfg": "volatility_bot_config",  "status": "volatility_bot_status",
             "creds": "volatility_bot_credentials",  "ride_gate": None, "exit_mode": "barrier", "trail_frac": 0.5},
    "ride": {"magic": 20260098, "cfg": "volatility_ride_config", "status": "volatility_ride_status",
             "creds": "volatility_ride_credentials", "ride_gate": 0.05, "exit_mode": "ride",    "trail_frac": 0.5},
}
SESSION_LEN_SEC = 22 * 3600      # London midnight → 22:00 close (the book's session)

DEFAULT_CFG = {
    "kill_switch": False,          # hard stop — no new entries
    "paper_mode": True,            # flip to live from the config page
    "risk_pct": 0.5,               # % of balance risked per trade (global default)
    "max_lot": 2.0,                # lot cap (global default)
    # RiskGuard (pylego.risk_guard) — daily/monthly DD lockout + per-pair entry
    # cooldown, matching the other bots' conventions. Blocks NEW entries only;
    # exits/trailing/EOD sweeps always run.
    "ddlimit": 3.0,                # max daily drawdown % before lockout
    "monthlydd": 5.0,              # max monthly drawdown % before lockout
    "lockout": 3,                  # hours locked out after a DD breach
    "cooldown": 240,               # seconds between entries on the SAME pair
    # Per-asset-class OVERRIDES ({fx,index,commodity}) so a high-$/point instrument
    # (e.g. gold) can be sized down independently of FX without touching the globals.
    # Blank / 0 / missing class → falls back to the global scalar above. Editable on the
    # config page and re-read every status_secs, so it changes size on the fly.
    "risk_pct_by_class": {},
    "max_lot_by_class": {},
    "max_open": 12,                # cap concurrent positions
    # Three DECOUPLED cadences (see run()): σ/fractions/open only change once per
    # session, so the plan is pulled slowly; config/status on a medium timer; the
    # actual level-watch + touch detection is the tight local loop off live price.
    "plan_secs": 600,              # re-pull the daily plan (trackers reset only on a NEW session)
    "status_secs": 30,            # read config (kill/paper toggle) + push status
    "tick_secs": 3,               # local price watch + touch detection
    "enabled_pairs": [],           # [] = use the plan's survivor universe
    "paper_spread_pips": {},       # paper-fill spread OVERRIDES, {pair: pips/points in the
                                   # pair's OWN pip units} (e.g. {"eurusd": 0.9, "gold": 0.4}).
                                   # Blank → per-asset-class defaults (pylego.costs).
    "broker_symbols": {},          # broker-specific MT5 names for index CFDs
                                   # e.g. {"nq": "USTECH100", "spx": "SP500", "de30": "GER40"}
                                   # blank keys fall back to the built-in defaults below
}


# ── broker symbol resolution (instrument identity shared; routing is local) ────
_BROKER_OVERRIDE = {"de30": "GER40", "uk100": "UK100", "us2000": "US2000", "spx": "SP500", "nq": "USTECH100"}


def _broker_sym(pair: str) -> str:
    p = pair.lower()
    if p in _BROKER_OVERRIDE:
        return _BROKER_OVERRIDE[p]
    try:
        return I.mt5_symbol(pair) or pair.upper()
    except Exception:
        return pair.upper()


def _deep_merge(base: dict, over: dict) -> dict:
    out = dict(base)
    for k, v in (over or {}).items():
        out[k] = _deep_merge(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


def make_broker(cfg: dict, magic: int = MAGIC):
    """PaperBroker unless live + MT5 available. Uses the canonical pylego
    `Mt5Broker` brick (shared with the regime bots) for the live path; PaperBroker
    exposes the same surface so the loop is broker-agnostic. `magic` isolates the
    A/B variant's positions on a shared account."""
    if cfg.get("paper_mode", True):
        return PaperBroker(balance=10_000.0), True
    from pylego.broker.mt5 import Mt5Broker
    # Merge user-configured overrides (from the config page) on top of the built-in
    # defaults. User config wins — lets the config page fix broker naming without a
    # code change.
    user_overrides = {k.lower(): v for k, v in (cfg.get("broker_symbols") or {}).items() if v}
    merged = {**_BROKER_OVERRIDE, **user_overrides}
    def _sym(pair: str) -> str:
        p = pair.lower()
        if p in merged:
            return merged[p]
        try:
            return I.mt5_symbol(pair) or pair.upper()
        except Exception:
            return pair.upper()
    broker = Mt5Broker(magic, _sym, I.pip_size, log=log)
    if not broker.available:
        log.warning("live requested but MetaTrader5 missing — falling back to PAPER")
        return PaperBroker(balance=10_000.0), True
    return broker, False


def _apply_paper_spreads(broker, cfg: dict) -> None:
    """Push the config's paper-fill spread overrides ({pair: pips in the pair's
    own pip units}) onto the PaperBroker (no-op live). Called at startup and on
    every config refresh so an edit applies without a restart; pairs it can't
    resolve are logged and skipped, never guessed."""
    if not hasattr(broker, "set_spread"):
        return
    for pair, pips in (cfg.get("paper_spread_pips") or {}).items():
        try:
            broker.set_spread(pair, float(pips) * I.pip_size(pair))
        except Exception as e:
            log.warning(f"paper_spread_pips: ignoring {pair!r}: {e}")


# Per-class spread caps moved to the shared brick: pylego.costs.max_spread
# (same math, one copy — range_line_bot imports it too).


def size_for(pair: str, balance: float, risk_pct: float, sl_dist: float, max_lot: float) -> float:
    try:
        pip = I.pip_size(pair)
        pv = PV.point_value(pair)
    except Exception:
        pip, pv = 0.0001, 10.0
    return position_size(balance, risk_pct, abs(sl_dist), pip=pip, pip_value=pv, max_lot=max_lot)


def size_params(pair: str, cfg: dict):
    """Resolve (risk_pct, max_lot) for a pair, honouring per-asset-class overrides.

    ``risk_pct_by_class`` / ``max_lot_by_class`` are ``{fx,index,commodity}`` maps from
    the config page; a present, non-zero entry for the pair's class WINS, otherwise we
    fall back to the global ``risk_pct`` / ``max_lot`` scalar. This lets gold (commodity)
    be dialled down without shrinking FX — the fix for one instrument carrying a week —
    and, because the config is re-read every ``status_secs``, it takes effect on the fly.
    """
    try:
        ac = I.asset_class(pair)
    except Exception:
        ac = "fx"

    def _override(m):
        if isinstance(m, dict):
            v = m.get(ac)
            try:
                v = float(v)
            except (TypeError, ValueError):
                return None
            return v if v > 0 else None          # blank / 0 → use the global
        return None

    rp = _override(cfg.get("risk_pct_by_class"))
    ml = _override(cfg.get("max_lot_by_class"))
    return (rp if rp is not None else float(cfg.get("risk_pct", 0.5)),
            ml if ml is not None else float(cfg.get("max_lot", 2.0)))


def _record_slip(broker, tid, spec, tracker, is_long: bool):
    """Entry-slip audit for a just-filled order: realized fill vs the modeled
    line level (``spec['entry']``), as a signed % of the session open. SIGN
    CONVENTION: favourable is NEGATIVE, adverse POSITIVE (pylego.costs.
    entry_slip_pct) — the falsifier for the book's flat 0.012% round-trip +
    0.006% follow-slip cost model. Stamped onto the traded line's audit entry,
    which the config card already renders; silently skipped if the fill isn't
    readable yet (never fake a measurement).

    Returns the realized fill (or None) so the caller can seed trail state
    (ride entry/peak) from what was REALLY paid, not the modeled level."""
    fill = realized_fill(broker, tid)
    slip = entry_slip_pct(is_long, fill, spec["entry"], tracker.open)
    if slip is not None:
        a = tracker.audit.setdefault(spec["line"], {})
        a["fill"] = round(fill, 6)
        a["slip_pct"] = slip
    return fill


def _pair_event_ccys(pair: str) -> list[str]:
    """Event-relevant currencies for a plan pair — resolve through the
    instrument registry (OANDA symbol carries the legs, e.g. 'us30' → US30_USD
    → USD) and fall back to parsing the name itself."""
    try:
        sym = I.instrument(pair).get("oanda") or pair
    except Exception:
        sym = pair
    return EV.pair_ccys(sym)


def _plan_is_current(plan, now_epoch: float) -> bool:
    """True when the plan was generated at/after the CURRENT session open.
    A plan from a previous session means the nightly producer run failed (or
    the scheduler misfired) — its open/σ anchor the WRONG day, so entries must
    halt (fail closed) rather than trade lines the book never validated.
    Unparseable/missing generatedAt fails closed too."""
    gen = (plan or {}).get("generatedAt")
    if not gen:
        return False
    try:
        from datetime import datetime
        gen_epoch = datetime.fromisoformat(str(gen).replace("Z", "+00:00")).timestamp()
    except Exception:
        return False
    return gen_epoch >= session_open_epoch(now_epoch)


def _pair_lines(plan, trackers, broker):
    """Per-pair snapshot the config page renders: today's forecast line levels the
    bot pulled (OC static off open, HL dynamic off the running extreme) + the live
    price + which lines have already been acted on this session."""
    out = []
    for pair in (plan or {}).get("universe", []):
        tr = trackers.get(pair)
        pp = (plan.get("pairs") or {}).get(pair)
        if tr is None or pp is None:
            continue
        frac = {k: pp[k] for k in ("hl50", "hl75", "ocMed", "oc75")}
        lv = line_levels(tr.open, tr.run_low, tr.run_high, frac)
        px = None
        try: px = broker.price(pair)
        except Exception: pass
        out.append({
            "pair": pair, "open": round(tr.open, 6), "price": round(px, 6) if px else None,
            "run_low": round(tr.run_low, 6), "run_high": round(tr.run_high, 6),
            "levels": {k: round(v, 6) for k, v in lv.items()},
            "acted": sorted(tr.acted),
            "audit": tr.audit,          # per-line WHY: traded / skip(reason) / primed
        })
    return out


def _manage_ride(broker, ride_state: dict, pair: str, px: float, nowt: float,
                 trail_frac: float, paper: bool) -> None:
    """Ride-variant position management for ONE pair, each tick:
      • trail the no-TP chandelier stop (ratchet-only) toward the favourable extreme,
      • force-close at the 22:00-London session end,
      • drop tickets the broker already closed (the trailed stop fired).
    The trailed SL is the exit itself (check_barriers in paper / native SL live) — we
    don't place a separate close on a trail hit, only the EOD sweep."""
    eod = session_open_epoch(nowt) + SESSION_LEN_SEC
    open_tickets = {p["ticket"] for p in broker.serialize_open_positions()}
    for tid in list(ride_state.keys()):
        st = ride_state[tid]
        if st["pair"] != pair:
            continue
        if tid not in open_tickets:
            ride_state.pop(tid, None)                 # stop already fired → forget it
            continue
        if nowt >= eod:                               # session over → go flat
            try:
                broker.stop(tid, pair, paper, reason="eod")
            except Exception as e:
                log.warning(f"{pair}: EOD close {tid} failed: {e}")
            ride_state.pop(tid, None)
            continue
        st["peak"] = max(st["peak"], px) if st["is_long"] else min(st["peak"], px)
        new_sl = ride_trail_stop(st["is_long"], st["entry"], st["sl0"], st["peak"], st["cur_sl"], trail_frac)
        if new_sl != st["cur_sl"]:
            try:
                broker.modify(tid, pair, sl=new_sl, paper_mode=paper)
                st["cur_sl"] = new_sl
            except Exception as e:
                log.warning(f"{pair}: trail modify {tid} failed: {e}")


def _manage_book_eod(broker, book_state: dict, pair: str, nowt: float, paper: bool) -> None:
    """Book-variant EOD sweep for ONE pair. The book prices unresolved touches at
    the SESSION CLOSE (perLineStrategy: decidedBy 'close' → marked at closePx), so
    live must go flat at 22:00 London too — an overnight hold on GTC TP/SL is an
    exit path the book never priced. Tickets whose barrier already fired are just
    dropped. (Limitation shared with the ride: positions opened before a bot
    restart aren't in book_state and keep only their native TP/SL.)"""
    if nowt < session_open_epoch(nowt) + SESSION_LEN_SEC:
        return
    open_tickets = {p["ticket"] for p in broker.serialize_open_positions()}
    for tid in list(book_state.keys()):
        if book_state[tid] != pair:
            continue
        if tid not in open_tickets:
            book_state.pop(tid, None)                 # TP/SL already fired → forget it
            continue
        try:
            broker.stop(tid, pair, paper, reason="eod")
            book_state.pop(tid, None)
        except Exception as e:
            log.warning(f"{pair}: book EOD close {tid} failed: {e}")


def build_status(cfg: dict, broker, plan, paper: bool, trackers: dict | None = None) -> dict:
    bal = broker.account_balance()
    return {
        "running": True,
        "mode": "paper" if paper else "live",
        "kill_switch": bool(cfg.get("kill_switch")),
        "balance": round(bal, 2) if bal is not None else None,
        "universe": (plan or {}).get("universe", []),
        "mt5_positions": broker.serialize_open_positions(),
        "today_closed_trades": broker.serialize_closed_trades(),
        "lines": _pair_lines(plan, trackers or {}, broker),
    }


def run(base_url: str, force_live: bool, variant: str = "book") -> None:
    kv = KvClient(base_url)
    V = VARIANTS.get(variant) or VARIANTS["book"]
    ride_gate = V["ride_gate"]                 # None → book (trade every kept cell)
    ride_mode = V["exit_mode"] == "ride"       # no-TP trailing exit + EOD close
    trail_frac = V.get("trail_frac", 0.5)
    log.info(f"variant={variant} magic={V['magic']} status={V['status']} "
             f"gate={ride_gate} exit={V['exit_mode']}")
    # KvClient already retries transient blips; if the dashboard is still
    # unreachable at startup, exit with a clear message rather than a traceback.
    try:
        cfg = _deep_merge(DEFAULT_CFG, kv.get_json(V["cfg"]) or {})
    except Exception as e:
        log.error(f"could not reach dashboard at {base_url} to read config: {e} — exiting")
        return
    if force_live:
        cfg["paper_mode"] = False
    broker, paper = make_broker(cfg, V["magic"])
    _apply_paper_spreads(broker, cfg)
    # Paper has no market feed of its own: pull live quotes off the dashboard
    # (/api/quote — the same MT5-less path the regime bots use) and feed the
    # broker each tick. QuoteFeed caches per pair so the 3s loop stays cheap.
    quotes = QuoteFeed(base_url, log=log) if paper else None

    if not paper:
        try:
            creds = kv.get_json(V["creds"]) or {}
        except Exception as e:
            log.error(f"could not reach dashboard at {base_url} to read credentials: {e} — exiting")
            return
        # Credential keys match the config page (_saveCreds): mt5_account/password/server/path.
        # Refuse to start live with no account: MT5's initialize() would otherwise
        # attach to whatever account the terminal is already logged into, silently
        # trading the WRONG account. (connect()'s mismatch guard only fires when an
        # account IS supplied, so the empty case must be caught here.)
        if not creds.get("mt5_account"):
            log.error(f"live mode but no mt5_account in {V['creds']} — refusing to start. "
                      "Save MT5 credentials on the bot config page first and confirm it shows 'Saved ✓' "
                      "with no error.")
            return
        if not broker.connect(creds.get("mt5_account"), creds.get("mt5_password"),
                              creds.get("mt5_server"), creds.get("mt5_path") or None):
            log.error("broker connect failed — exiting")
            return

    # RiskGuard (shared brick): daily/monthly DD lockout + per-pair cooldown.
    # Fed the broker balance each tick (PaperBroker's balance MOVES on closed
    # trades since the paper-measurement fix, so paper rehearses the lockout);
    # gates NEW entries only — trailing/EOD/barrier exits always run.
    guard = RiskGuard(log=log)
    guard.sync_cfg(cfg)
    guard_blocks: dict[str, str | None] = {}   # once-per-state-change block logging

    trackers: dict[str, SessionTracker] = {}
    plan = None
    # ride variant only: per-open-position trail state {ticket: {pair, entry, sl0, is_long, peak, cur_sl}}
    ride_state: dict = {}
    # book variant only: ticket → pair, so the 22:00 EOD sweep can close what the
    # book would have marked at the session close (see _manage_book_eod).
    book_state: dict = {}
    last_plan = last_status = last_minute = 0.0
    event_windows = None                    # KV event_windows_v1 payload (or None)
    event_ccys: dict[str, list[str]] = {}   # pair → event currencies (cached)
    warned_events = warned_stale_plan = False   # log loud, but once per state

    # The trading loop runs at tick_secs off LIVE price. σ/fractions/open and the
    # policy come from the daily plan (pulled slowly, trackers reset only when a
    # NEW session's plan appears) — the OC lines are then static off the open and
    # the HL lines are recomputed LOCALLY each tick from the bot's own running
    # extremes, so a level is watched in real time with no server in the path.
    while True:
        nowt = time.time()

        # (a) Session plan — slow. Reset trackers only on a genuinely new plan.
        if nowt - last_plan >= cfg.get("plan_secs", 600) or plan is None:
            try:
                new_plan = kv.get_json(PLAN_KEY)
            except Exception as e:
                log.warning(f"plan fetch failed: {e} — keeping current plan, retrying next cycle")
                new_plan = None
            if new_plan and new_plan.get("generatedAt") != (plan or {}).get("generatedAt"):
                plan = new_plan
                trackers = {}
                since = session_open_epoch(nowt)
                for p in plan.get("universe", []):
                    tr = SessionTracker(plan["pairs"][p]["open"])
                    # Walk the session so far (open → now) to sync extremes + velocity,
                    # then dry-run prime so lines already crossed aren't retro-traded.
                    try:
                        tr.catch_up(broker.session_bars(p, since))
                        if quotes is not None:
                            q0 = quotes.price(p)
                            if q0 is not None:
                                broker.set_price(p, q0)
                        px0 = broker.price(p)
                        if px0 is not None:
                            tr.on_price(px0)
                            decide(plan["pairs"][p], plan.get("policy", {}), tr, px0, dry_run=True)
                    except Exception as e:
                        log.warning(f"{p}: catch-up failed: {e}")
                    trackers[p] = tr
                if trackers:
                    log.info(f"new session plan: {len(trackers)} pairs synced · {plan.get('generatedAt')}")
                else:
                    log.warning(f"plan has 0 tradeable pairs · {plan.get('generatedAt')} — nothing will trade. "
                                "Re-run the plan refresh (POST /api/volatility-bot/refresh-plan) once OANDA is "
                                "reachable; check the server log for the producer's skip reasons.")
            last_plan = nowt

        # (b) Config + status — medium. Picks up kill-switch / paper↔live promptly.
        if nowt - last_status >= cfg.get("status_secs", 30):
            try:
                cfg = _deep_merge(DEFAULT_CFG, kv.get_json(V["cfg"]) or cfg)
                _apply_paper_spreads(broker, cfg)     # paper spread edits apply live
                guard.sync_cfg(cfg)                   # ddlimit/monthlydd edits apply live
            except Exception as e:
                log.warning(f"config fetch failed: {e} — keeping current config")
            # Event-blackout windows (server publishes hourly; scheduled events are
            # known in advance so this cadence is generous). FAIL-OPEN on missing/
            # stale — it's a suppression gate — but say so loudly, once per outage.
            try:
                event_windows = kv.get_json("event_windows_v1")
            except Exception as e:
                log.warning(f"event windows fetch failed: {e} — keeping current windows")
            sr = EV.stale_reason(event_windows, nowt * 1000)
            if sr and not warned_events:
                log.warning(f"EVENT GATE INACTIVE (fail-open): {sr} — entries will NOT be "
                            "suppressed around high-impact events until this recovers")
                warned_events = True
            elif not sr and warned_events:
                log.info("event gate active again — blackout windows fresh")
                warned_events = False
            try:
                kv.put_status(V["status"], build_status(cfg, broker, plan, paper, trackers))
            except Exception as e:
                log.warning(f"status push failed: {e}")
            last_status = nowt

        # (c) Price watch + touch detection — tight, local, off live price.
        if plan and not cfg.get("kill_switch"):
            # Plan-staleness gate (FAIL CLOSED): a plan generated before the
            # current London session open carries the PREVIOUS day's open/σ —
            # its lines are not the book's lines. Track prices normally (so a
            # fresh plan starts with warm extremes/velocity) but place no
            # entries until a current plan lands. This also covers the first
            # ~5 min of each session (plan refresh fires 00:05 London).
            plan_current = _plan_is_current(plan, nowt)
            if not plan_current and not warned_stale_plan:
                log.warning(f"STALE PLAN (generatedAt {plan.get('generatedAt')}) predates the current "
                            "London session — entries HALTED until a fresh plan is published "
                            "(check the server's 00:05-London plan refresh / POST /api/volatility-bot/refresh-plan)")
                warned_stale_plan = True
            elif plan_current and warned_stale_plan:
                log.info("fresh session plan active — entries resumed")
                warned_stale_plan = False
            ev_payload = None if EV.stale_reason(event_windows, nowt * 1000) else event_windows
            pairs = cfg.get("enabled_pairs") or plan.get("universe", [])
            sample_minute = (nowt - last_minute) >= 60
            # Balance once per tick: feeds the RiskGuard DD tracking and sizing.
            # No readable balance (MT5 blip) → skip the DD update and use a large
            # placeholder so a bogus 0 can't fire a false lockout (mirrors bot/main.py).
            bal = broker.account_balance()
            if bal:
                guard.update_balance(bal)
            guard_bal = bal if bal else 1_000_000.0
            for pair in pairs:
                tr, pp = trackers.get(pair), plan["pairs"].get(pair)
                if tr is None or pp is None:
                    continue
                if quotes is not None:
                    # Paper: feed the broker the live dashboard quote. A stale/
                    # missing quote skips the pair this tick (QuoteFeed logs the
                    # state change once) — never trade off a frozen price.
                    q = quotes.price(pair)
                    if q is None:
                        continue
                    broker.set_price(pair, q)
                px = broker.price(pair)
                if px is None:
                    continue
                tr.on_price(px)                       # updates running extremes → moves the HL lines
                if sample_minute:
                    tr.on_minute(px)                  # feeds the approach-velocity buffer
                # ride variant: trail the no-TP stops + force-close at 22:00 BEFORE the
                # barrier check, so the freshly-trailed SL is what the exit reads.
                if ride_mode and ride_state:
                    _manage_ride(broker, ride_state, pair, px, nowt, trail_frac, paper)
                # book variant: force-close at 22:00 — the book prices unresolved
                # touches at the session close, never overnight.
                if not ride_mode and book_state:
                    _manage_book_eod(broker, book_state, pair, nowt, paper)
                if hasattr(broker, "check_barriers"):
                    broker.check_barriers()           # paper triple-barrier (MT5 does it natively)
                if not plan_current:
                    continue                          # tracking only — no entries off a stale plan
                # BOTH variants: no NEW entries after the 22:00 session close — the
                # book's session ends there (ride force-closes; book marks at close).
                if nowt >= session_open_epoch(nowt) + SESSION_LEN_SEC:
                    continue
                if len(broker.serialize_open_positions()) >= cfg.get("max_open", 12):
                    continue
                # RiskGuard: gate NEW entries only (deferred like a blackout —
                # the line isn't burned; exits/trailing above already ran).
                # Logged once per state change, never per tick.
                guard_why = guard.block_reason(guard_bal, pair)
                log_block_transition(log, guard_blocks, pair, guard_why)
                if guard_why:
                    continue
                bl_reason = None
                if ev_payload:
                    ccys = event_ccys.get(pair)
                    if ccys is None:
                        ccys = event_ccys[pair] = _pair_event_ccys(pair)
                    hit, bl_reason = EV.blackout(ccys, nowt * 1000, ev_payload.get("windows"))
                    bl_reason = bl_reason if hit else None
                for spec in decide(pp, plan.get("policy", {}), tr, px, blackout=bl_reason,
                                   min_expectancy=ride_gate):
                    rp, ml = size_params(pair, cfg)          # per-asset-class risk/lot override
                    # Size off the spread-adjusted EXPECTED fill, not the raw
                    # level: a market order can't be sized after it fills, and
                    # the fill pays half the spread — pricing that into the
                    # stop distance makes the risked % right on average
                    # (pylego.costs.expected_fill).
                    exp_px = expected_fill(spec["entry"], spec["side"] == "buy", pair, broker)
                    lots = size_for(pair, bal or 0.0, rp, exp_px - spec["sl"], ml)
                    direction = "LONG" if spec["side"] == "buy" else "SHORT"
                    # ride: NO take-profit — the trailing stop is the only profit exit.
                    tp = 0 if ride_mode else spec["tp"]
                    tid = broker.enter(pair, direction, spec["sl"], tp, lots,
                                       max_spread(pair, cfg), paper,
                                       comment=f"Vol {spec['line']} {spec['decision'][0]}")
                    fill = None
                    if tid:
                        fill = _record_slip(broker, tid, spec, tr, direction == "LONG")
                        guard.record_trade(pair)      # arms the per-pair cooldown
                    if tid and ride_mode:
                        # Seed the chandelier state from the REALIZED fill (what
                        # was actually paid), falling back to the modeled level
                        # only if the broker can't show the fill yet.
                        seed = fill if fill is not None else spec["entry"]
                        ride_state[tid] = {"pair": pair, "entry": seed, "sl0": spec["sl"],
                                           "is_long": direction == "LONG", "peak": seed,
                                           "cur_sl": spec["sl"]}
                    elif tid:
                        book_state[tid] = pair        # for the 22:00 book EOD sweep
                    log.info(f"{'[PAPER] ' if paper else ''}{pair} {spec['decision'].upper()} "
                             f"{spec['line']} {spec['bucket']} → ticket {tid} lots {lots}")
            if sample_minute:
                last_minute = nowt

        time.sleep(max(cfg.get("tick_secs", 3), 1))


def main():
    ap = argparse.ArgumentParser(description="MacroFX Volatility Bot")
    ap.add_argument("--live", action="store_true", help="trade live on MT5 (default: paper)")
    ap.add_argument("--url", default=DASHBOARD_URL, help="dashboard base URL")
    ap.add_argument("--variant", default="book", choices=sorted(VARIANTS),
                    help="'book' = full 0.01 book + fixed exit (default); 'ride' = strict-gate "
                         "entry + no-TP trailing exit + 22:00 close (the A/B candidate). Runs as a "
                         "separate identity (own magic/KV keys) off the SAME plan — run both to A/B.")
    args = ap.parse_args()
    # Graceful Ctrl-C: KeyboardInterrupt is a BaseException, so the loop's
    # `except Exception` guards don't catch it — without this it dumps a raw
    # traceback (usually mid status-push when the server is slow/502). Open MT5
    # positions are GTC and stay on the broker; this just stops the process cleanly.
    try:
        run(args.url, args.live, args.variant)
    except KeyboardInterrupt:
        logging.getLogger("volatility_bot").info(
            "shutdown requested (Ctrl-C) — stopping cleanly (open positions stay on the broker)")


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # repo root, for pylego
    from pylego.venv import ensure_mt5_python; ensure_mt5_python()  # bare `python` has no MetaTrader5: re-run under .venv, not PAPER
    main()
