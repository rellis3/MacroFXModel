"""The signal book: what the channel has told us to hold right now.

The book tracks *instructions*, not broker fills. A limit order is `working`
from the moment it is posted until it is cancelled, expires at its
"Cancel at" time, or is closed; whether it actually filled is the executor's
business (the paper executor cannot know). Pure apart from the JSON file it
saves to — feed it events and clock ticks, it returns transitions.

Statuses: working (pending order) · open (market order) · cancelled ·
expired (cancel-at reached) · closed.
"""
import json
import os
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from parser import canonical

UK = ZoneInfo('Europe/London')
LIVE = ('working', 'open')
PRICE_TOL = 0.0005          # 0.05 % — "from 157.69" must match the 157.69 entry


def _uk_time_after(posted_utc, hhmm):
    """The first UK wall-clock `hhmm` after the post time, as UTC."""
    local = posted_utc.astimezone(UK)
    h, m = map(int, hhmm.split(':'))
    t = local.replace(hour=h, minute=m, second=0, microsecond=0)
    if t <= local:
        t += timedelta(days=1)
    return t.astimezone(timezone.utc)


def _iso(dt):
    return dt.astimezone(timezone.utc).isoformat() if dt else None


def _dt(s):
    return datetime.fromisoformat(s) if s else None


class Book:
    def __init__(self, path=None, data=None):
        self.path = path
        self.orders = {}          # id -> order dict
        self.seen = {}            # str(msg_id) -> event signature (for edit detection)
        if data is None and path and os.path.exists(path):
            with open(path) as f:
                data = json.load(f)
        if data:
            self.orders = data.get('orders', {})
            self.seen = data.get('seen', {})

    def to_dict(self):
        return {'orders': self.orders, 'seen': self.seen}

    def save(self):
        if not self.path:
            return
        tmp = self.path + '.tmp'
        with open(tmp, 'w') as f:
            json.dump(self.to_dict(), f, indent=1)
        os.replace(tmp, self.path)

    # ── queries ────────────────────────────────────────────────────────
    def live(self):
        return [o for o in self.orders.values() if o['status'] in LIVE]

    def _match(self, ev):
        """Orders a cancel/close event refers to: same symbol and side, and the
        same entry price (his messages quote it); DJI30 and US30 are the same market. A CANCEL only ever means a
        resting limit/stop order; a CLOSE means a market order or a filled limit.
        Expired orders count too: the book can't see fills (a limit that filled
        before its cancel time is still open), and his "Cancel the …" can land
        on the same minute the cancel-at timer already expired it.
        Only when a price is missing on either side does a lone candidate match
        (2026-10-31: the old any-lone-candidate rule let a NAS100 limit cancel
        hit the NAS100 swing short, which then never saw its CLOSE)."""
        pool = self.live() + [o for o in self.orders.values() if o['status'] == 'expired']
        if ev['kind'] == 'cancel':
            pool = [o for o in pool if o.get('order') != 'market']
        cands = [o for o in pool if canonical(o['symbol']) == canonical(ev['symbol']) and o['side'] == ev['side']]
        priced = [o for o in cands if o.get('entry') is not None and ev.get('entry') is not None]
        exact = [o for o in priced if abs(o['entry'] - ev['entry']) <= PRICE_TOL * max(o['entry'], 1e-9)]
        if exact:
            return exact
        unpriced = [o for o in cands if o.get('entry') is None or ev.get('entry') is None]
        return unpriced if len(unpriced) == 1 else []

    # ── mutations ──────────────────────────────────────────────────────
    def apply(self, events, msg_id, posted_utc, hold_on_target=None):
        """Apply one message's events. Returns a list of transitions:
        (action, order, detail) with action in place/cancel/close/warn."""
        out = []
        n_open = 0
        for ev in events:
            k = ev['kind']
            if k == 'open':
                oid = f'{msg_id}:{n_open}'
                n_open += 1
                if oid in self.orders:
                    continue
                out.append(('place', self._add(ev, oid, msg_id, posted_utc), None))
            elif k in ('cancel', 'close'):
                hits = self._match(ev)
                if not hits:
                    out.append(('warn', None, f"{k.upper()} {ev['side']} {ev['symbol']} @ {ev['entry']}: "
                                              f"no matching live order in the book"))
                for o in hits:
                    if k == 'cancel' and o['status'] == 'expired':
                        continue                 # already cancelled by its own cancel-at time
                    reason = ev.get('reason') or ('channel cancel' if k == 'cancel' else 'channel close')
                    if k == 'close' and reason == 'target hit' and hold_on_target and hold_on_target(o):
                        # his "target hit" is for followers on the set-and-forget TP: we hold for his CLOSE
                        out.append(('hold', o, reason))
                        continue
                    self._end(o, 'cancelled' if k == 'cancel' else 'closed', posted_utc, reason)
                    out.append((k, o, reason))
            elif k == 'review':
                out.append(('warn', None, 'Unparsed instruction — check manually:\n' + ev['text']))
        return out

    def _add(self, ev, oid, msg_id, posted_utc):
        o = dict(ev)
        o.update({
            'id': oid, 'msg_id': msg_id, 'posted_at': _iso(posted_utc),
            'status': 'open' if ev['order'] == 'market' else 'working',
            'cancel_at_utc': _iso(_uk_time_after(posted_utc, ev['cancel_at'])) if ev.get('cancel_at') else None,
            'close_at_utc': _iso(_uk_time_after(posted_utc, ev['close_at'])) if ev.get('close_at') else None,
            'ended_at': None, 'end_reason': None,
        })
        o.pop('kind', None)
        self.orders[oid] = o
        return o

    def add_missing_opens(self, events, msg_id, posted_utc):
        """A message re-read after a parser fix: place only the trades it now
        yields that the book doesn't already hold from that message (same symbol,
        side and entry). Its cancels and closes were handled, or flagged, the
        first time and are not replayed."""
        have = [o for o in self.orders.values() if str(o.get('msg_id')) == str(msg_id)]
        out = []
        for i, ev in enumerate(e for e in events if e['kind'] == 'open'):
            if any(o['symbol'] == ev['symbol'] and o['side'] == ev['side'] and o.get('entry') == ev.get('entry')
                   for o in have):
                continue
            oid = f'{msg_id}:{i}' if f'{msg_id}:{i}' not in self.orders else f'{msg_id}:r{i}'
            out.append(('place', self._add(ev, oid, msg_id, posted_utc), None))
        return out

    def tick(self, now_utc):
        """Apply cancel-at / close-at times that have passed."""
        out = []
        for o in self.live():
            ca, cl = _dt(o.get('cancel_at_utc')), _dt(o.get('close_at_utc'))
            if o['status'] == 'working' and ca and now_utc >= ca:
                self._end(o, 'expired', ca, f"cancel-at {o['cancel_at']} UK (if not filled)")
                out.append(('cancel', o, o['end_reason']))
            elif cl and now_utc >= cl:
                self._end(o, 'closed', cl, f"close-at {o['close_at']} UK")
                out.append(('close', o, o['end_reason']))
        return out

    def _end(self, o, status, when, reason):
        o['status'] = status
        o['ended_at'] = _iso(when)
        o['end_reason'] = reason


def describe(o):
    bits = [f"{o['side']} {o['symbol']}",
            'now' if o['order'] == 'market' else o['order'],
            f"@ {o['entry']:g}" if o.get('entry') is not None else '(no price given)']
    if o.get('sl') is not None:
        bits.append(f"SL {o['sl']:g}")
    if o.get('tp') is not None:
        bits.append(f"TP {o['tp']:g}")
    if o.get('cancel_at'):
        bits.append(f"cancel {o['cancel_at']} UK")
    if o.get('close_at'):
        bits.append(f"close {o['close_at']} UK")
    elif o.get('close_rule') == 'manual':
        bits.append('swing (manual close)')
    return ' '.join(bits)
