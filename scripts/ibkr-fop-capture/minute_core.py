"""The arithmetic of the one-minute index options capture (minute.py): no Gateway, no clock, no files. Tested in minute_core_test.py."""
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

NY = ZoneInfo('America/New_York')
STRIKES = 17                       # strikes nearest the price, calls and puts: 34 lines (about 60% of the day's same-day-expiry volume, 28 Dec 2026)
RECENTRE = 3                       # move the strike window only when the price is this many strikes from its middle, so it does not flap
LINES = 95                         # of the account's 100 or so live quotes, across every program
# One recorder (one process) per market: a Nasdaq fault can never cost the S&P record. n = strikes held; step = only strikes on this grid.
# Nasdaq from 2027-01-04 (owner, 2026-12-31): 13 strikes on the 25s cover about 300 points, where its trading gathers; every 5 points would cover 60.
MARKETS = {
    'ES': {'n': STRIKES, 'step': None, 'client': 932, 'lock': 'fop_minute.lock'},
    'NQ': {'n': 13, 'step': 25, 'client': 933, 'lock': 'fop_minute_NQ.lock'},
}
# The 15-minute round while BOTH recorders run: it cannot fit all six markets, so it takes these halves in turn (about equal numbers of contracts), 30 minutes each.
HALVES = (('ES', 'GC', 'RTY'), ('NQ', 'SI', 'EUR'))


def lines_of(root):
    return 2 * MARKETS[root]['n'] + 1


def shared_batch(running):
    """What the 15-minute capture may use while these one-minute recorders run."""
    return LINES - sum(lines_of(r) for r in running)


def roots_due(now, running, roots):
    """The markets of this 15-minute round."""
    if len(running) < len(MARKETS):
        return list(roots)
    half = HALVES[(now.hour * 60 + now.minute) // 15 % 2]
    return [r for r in roots if r in half]


LOCK_FRESH = 150                   # seconds: a heartbeat older than this means no minute capture is running
OPEN_MIN, CLOSE_MIN = 9 * 60 + 25, 16 * 60 + 16   # New York: just before the open to the last delayed quote of the 16:00 expiry


def session(now_utc):
    """The New York trading day ('YYYYMMDD') while the window is open, else None. New York time, so the weeks when UK and US clocks differ are right."""
    n = now_utc.astimezone(NY)
    return n.strftime('%Y%m%d') if n.weekday() < 5 and OPEN_MIN <= n.hour * 60 + n.minute < CLOSE_MIN else None


def pick_class(chains, day, plain='ES'):
    """The option class expiring today. On a quarterly expiry the plain class (ES, NQ) settles in the morning, so an afternoon weekly is preferred."""
    c = [x for x in chains if day in x.expirations]
    return sorted(c, key=lambda x: (x.tradingClass == plain, x.tradingClass))[0] if c else None


def window(strikes, price, current=None, n=STRIKES, slack=RECENTRE):
    """The n strikes nearest the price; keeps `current` while the price is within `slack` strikes of its middle."""
    ks = sorted(strikes)
    if not ks or not price:
        return list(current or [])
    near = min(range(len(ks)), key=lambda i: abs(ks[i] - price))
    if current and current[len(current) // 2] in ks and abs(near - ks.index(current[len(current) // 2])) <= slack:
        return list(current)
    a = max(0, min(near - n // 2, len(ks) - n))
    return ks[a:a + n]


def ok(v):
    return isinstance(v, (int, float)) and v == v and v not in (float('inf'), float('-inf')) and v >= 0


class Flow:
    """One contract. The feed gives the day's CUMULATIVE volume, so each update's increase is what traded since the last one. The side is an ESTIMATE:
    the last price at or above the ask = buyer-led, at or below the bid = seller-led, anything else unknown. The delayed feed bundles trades, so one
    update can hold several; it says who pushed, never whether a dealer was on the other side or a position was opened."""
    def __init__(self):
        self.vol = None; self.buy = self.sell = self.other = 0

    def update(self, vol, last, bid, ask):
        if not ok(vol):
            return
        if self.vol is None or vol < self.vol:      # first sight, or the exchange corrected the count: a starting point, not a trade
            self.vol = vol; return
        d = vol - self.vol; self.vol = vol
        if d <= 0:
            return
        if ok(last) and last > 0 and ok(ask) and ask > 0 and last >= ask:
            self.buy += d
        elif ok(last) and last > 0 and ok(bid) and bid > 0 and last <= bid:
            self.sell += d
        else:
            self.other += d

    def take(self):
        r = (self.buy, self.sell, self.other); self.buy = self.sell = self.other = 0
        return r


def parents():
    """The CME option families listed on the E-mini S&P that expire within a day or so: weekday weeklies, Friday weeklies, month end, quarterly."""
    return [f'E{n}{d}.OPT' for d in 'ABCD' for n in range(1, 6)] + [f'EW{n}.OPT' for n in range(1, 5)] + ['EW.OPT', 'ES.OPT']
