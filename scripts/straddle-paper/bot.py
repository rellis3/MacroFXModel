"""
PAPER STRADDLE BOT (options stage 2, forge/STRADDLE_PAPER_PREREG.md, owner go 2026-12-14).

Each run (every 15 min from Task Scheduler, hidden):
  1. Exits outside 07:00-22:45 London on weekdays, or if IB Gateway is closed (exit 2). Refuses to run unless every managed
     account starts with DU (the paper account) and the port is not 4001 / 7496 (live).
  2. Reads the live vol-line engine's checkpoints (GET /api/vol-line-engine). Every new checkpoint opens a pending entry in the
     every-checkpoint book; checkpoints with p >= P_SIGNAL also in the signal book.
  3. Prices pending entries only from a delayed quote taken >= ENTRY_LAG_MIN after the checkpoint (the feed lags 10-15 min,
     so no option price from before the decision is ever used). Entry = ask + ask. The traded book also needs the straddle's
     implied daily vol <= DEAR_MAX x the engine's daily sigma.
  4. Marks open positions at bid + bid; closes on the time stop (first quote >= EXIT_LAG_MIN after the checkpoint), the premium
     stop (<= STOP_FRAC of entry) or the target (>= TARGET_FRAC of entry).
  5. Traded-book entries and exits are also sent to the IBKR paper account as market orders on a two-leg combo; fills logged,
     not scored.
Logs (append-only JSONL) and state in %LOCALAPPDATA%/MacroFX/straddle_paper/. Never touches the signal copier or any live bot.

    python bot.py            normal run
    python bot.py --probe    connect, check the account, quote one straddle per market, change nothing
"""
import asyncio, json, math, os, sys, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

asyncio.set_event_loop(asyncio.new_event_loop())
import logging  # noqa: E402
from ib_insync import IB, ComboLeg, Contract, Future, FuturesOption, MarketOrder  # noqa: E402
logging.getLogger('ib_insync.wrapper').setLevel(logging.CRITICAL)

URL = os.environ.get('MFX_URL', 'https://macrofxmodel-production.up.railway.app') + '/api/vol-line-engine'
PORT = int(os.environ.get('IB_PORT', 4002))
CLIENT_ID = 941                                   # the FOP capture is 931
LDN = ZoneInfo('Europe/London')
P_SIGNAL, DEAR_MAX = 0.30, 1.10
ENTRY_LAG_MIN, EXIT_LAG_MIN = 25, 145
STOP_FRAC, TARGET_FRAC = 0.60, 2.00
MAX_TRIES = 4
ENTRY_MAX_MIN = 75      # an entry not priced by checkpoint + 75 min is dropped as stale (bot or gateway was down)
EXIT_LATE_MIN = 30      # an exit priced over 30 min after its due time is flagged exit_late and left out of the score
ORDERS = os.environ.get('STRADDLE_ORDERS', '1') == '1'
MARKETS = {   # engine market -> IB symbol, future trading class, exchange, future months carrying the options (None = all)
    'GOLD': ('GC', 'GC', 'COMEX', {'G', 'J', 'M', 'Q', 'V', 'Z'}),
    'NQ': ('NQ', 'NQ', 'CME', None),
    'EURUSD': ('EUR', '6E', 'CME', {'H', 'M', 'U', 'Z'}),
}
MONTH_CODE = {1: 'F', 2: 'G', 3: 'H', 4: 'J', 5: 'K', 6: 'M', 7: 'N', 8: 'Q', 9: 'U', 10: 'V', 11: 'X', 12: 'Z'}
DIR = Path(os.environ.get('LOCALAPPDATA', str(Path.home()))) / 'MacroFX' / 'straddle_paper'
DIR.mkdir(parents=True, exist_ok=True)
STATE = DIR / 'state.json'


def log(*a):
    print(datetime.now().strftime('%H:%M:%S'), *a, flush=True)


def append(name, rec):
    with open(DIR / name, 'a', encoding='utf-8') as f:
        f.write(json.dumps(rec) + '\n')


def num(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v if math.isfinite(v) and v > 0 else None


def load_state():
    if STATE.exists():
        return json.loads(STATE.read_text(encoding='utf-8'))
    return {'seen': {}, 'pending': [], 'open': []}


def save_state(s):
    tmp = STATE.with_suffix('.tmp')
    tmp.write_text(json.dumps(s, indent=1), encoding='utf-8')
    tmp.replace(STATE)


def engine():
    with urllib.request.urlopen(URL, timeout=30) as r:
        return json.loads(r.read().decode('utf-8'))


# ---------------------------------------------------------------- IBKR
def connect():
    if PORT in (4001, 7496):
        log('refusing: live port', PORT)
        sys.exit(3)
    ib = IB()
    try:
        ib.connect('127.0.0.1', PORT, clientId=CLIENT_ID, timeout=20)
    except Exception as e:
        log('gateway closed:', e)
        sys.exit(2)
    acc = ib.managedAccounts()
    if not acc or not all(a.startswith('DU') for a in acc):
        log('refusing: not a paper account', acc)
        ib.disconnect()
        sys.exit(3)
    ib.reqMarketDataType(3)
    return ib, acc[0]


def fut_price(ib, f):
    t = ib.reqMktData(f, '', False, False)
    ib.sleep(4)
    v = next((x for x in [t.last, t.close, (t.bid + t.ask) / 2 if num(t.bid) and num(t.ask) else None] if num(x)), None)
    ib.cancelMktData(f)
    return v


def choose(ib, market):
    """Nearest expiry >= tomorrow, strike nearest the future: returns (call, put, info) qualified, or None."""
    sym, cls, exch, months = MARKETS[market]
    today = datetime.now(timezone.utc).strftime('%Y%m%d')
    det = ib.reqContractDetails(Future(sym, exchange=exch))
    futs = sorted((d.contract for d in det if d.contract.tradingClass == cls and d.contract.lastTradeDateOrContractMonth >= today),
                  key=lambda c: c.lastTradeDateOrContractMonth)
    if months:
        futs = [c for c in futs if MONTH_CODE[int(c.lastTradeDateOrContractMonth[4:6])] in months]
    best = None
    for f in futs[:2]:
        for ch in ib.reqSecDefOptParams(f.symbol, exch, 'FUT', f.conId):
            for e in ch.expirations:
                if e > today and (best is None or e < best[0]):
                    best = (e, f, ch)
    if not best:
        return None
    exp, f, ch = best
    px = fut_price(ib, f)
    if not px:
        return None
    k = min(ch.strikes, key=lambda s: abs(s - px))
    legs = [FuturesOption(f.symbol, exp, k, cp, exchange=exch, tradingClass=ch.tradingClass, multiplier=ch.multiplier,
                          currency='USD') for cp in ('C', 'P')]
    q = ib.qualifyContracts(*legs)
    if len(q) != 2 or not all(c.conId for c in q):
        return None
    return q[0], q[1], {'exp': exp, 'strike': k, 'fut': f.localSymbol, 'fut_px': px, 'mult': float(ch.multiplier),
                        'exch': exch, 'sym': f.symbol, 'call_id': q[0].conId, 'put_id': q[1].conId}


def legs_from(info):
    return [Contract(conId=info['call_id'], exchange=info['exch']), Contract(conId=info['put_id'], exchange=info['exch'])]


def quote(ib, legs):
    """Delayed bid/ask/IV of both legs: {'bid': sum, 'ask': sum, 'iv': mean} or None when a side is missing."""
    q = ib.qualifyContracts(*legs)
    if len(q) != 2:                                   # IBKR no longer knows a leg (expired, or a lookup failure): no quote, never a crash
        return None
    ts = [ib.reqMktData(c, '106', False, False) for c in q]
    ib.sleep(8)
    out = []
    for c, t in zip(q, ts):
        g = t.modelGreeks or t.lastGreeks or t.bidGreeks or t.askGreeks
        out.append((num(t.bid), num(t.ask), num(getattr(t, 'impliedVolatility', None)) or num(g.impliedVol if g else None)))
        ib.cancelMktData(c)
    if any(b is None or a is None for b, a, _ in out):
        return None
    ivs = [v for _, _, v in out if v]
    return {'bid': round(out[0][0] + out[1][0], 6), 'ask': round(out[0][1] + out[1][1], 6),
            'iv': round(sum(ivs) / len(ivs), 5) if ivs else None,
            'legs': [[b, a, v] for b, a, v in out], 'at': datetime.now(timezone.utc).isoformat()}


def paper_order(ib, acct, info, action, ref):
    if not ORDERS:
        return
    try:
        bag = Contract(secType='BAG', symbol=info['sym'], exchange=info['exch'], currency='USD',
                       comboLegs=[ComboLeg(conId=info['call_id'], ratio=1, action='BUY', exchange=info['exch']),
                                  ComboLeg(conId=info['put_id'], ratio=1, action='BUY', exchange=info['exch'])])
        o = MarketOrder(action, 1, account=acct, tif='DAY')
        tr = ib.placeOrder(bag, o)
        ib.sleep(6)
        fills = [{'px': f.execution.price, 'qty': f.execution.shares, 'time': f.execution.time.isoformat()} for f in tr.fills]
        append('orders.jsonl', {'ref': ref, 'action': action, 'status': tr.orderStatus.status, 'order_id': tr.order.orderId,
                                'fills': fills, 'at': datetime.now(timezone.utc).isoformat()})
    except Exception as e:
        append('orders.jsonl', {'ref': ref, 'action': action, 'error': str(e), 'at': datetime.now(timezone.utc).isoformat()})


# ---------------------------------------------------------------- the run
def in_window(now):
    ldn = now.astimezone(LDN)
    m = ldn.hour * 60 + ldn.minute
    return ldn.weekday() < 5 and 7 * 60 <= m <= 22 * 60 + 45


def new_checkpoints(state, E):
    added = 0
    for mk in MARKETS:
        M = (E.get('markets') or {}).get(mk) or {}
        sig = (M.get('state') or {}).get('sig')
        seen = set(state['seen'].get(mk, []))
        for r in M.get('cp') or []:
            t = r.get('time')
            if not t or t in seen or r.get('p') is None:
                continue
            seen.add(t)
            rec = {'market': mk, 'cp_time': t, 'session': E.get('session'), 'p': r['p'], 'p_old': r.get('p_old'), 'sig': sig,
                   'signal': r['p'] >= P_SIGNAL, 'late': bool(r.get('late'))}
            age = (datetime.now(timezone.utc) - datetime.fromisoformat(t.replace('Z', '+00:00'))).total_seconds() / 60
            rec['missed'] = age > 60                      # first seen over an hour late (bot was off): logged, never traded
            append('checkpoints.jsonl', rec)
            if not rec['late'] and not rec['missed']:
                state['pending'].append({**rec, 'id': f"{mk}|{t}", 'tries': 0})
                added += 1
        state['seen'][mk] = sorted(seen)[-200:]
    return added


def price_entries(ib, acct, state, now):
    keep = []
    for e in state['pending']:
        T = datetime.fromisoformat(e['cp_time'].replace('Z', '+00:00'))
        if now < T + timedelta(minutes=ENTRY_LAG_MIN):
            keep.append(e)
            continue
        if now > T + timedelta(minutes=ENTRY_MAX_MIN):
            append('trades.jsonl', {**e, 'status': 'stale', 'dropped_at': now.isoformat()})
            log('stale', e['id'])
            continue
        e['tries'] += 1
        ch = choose(ib, e['market'])
        Q = quote(ib, [ch[0], ch[1]]) if ch else None
        if not Q:
            if e['tries'] < MAX_TRIES:
                keep.append(e)
            else:
                append('trades.jsonl', {**e, 'status': 'no_quote'})
            continue
        info = ch[2]
        imp_daily = Q['iv'] / math.sqrt(252) if Q['iv'] else None
        dear = (imp_daily / e['sig']) if (imp_daily and e['sig']) else None
        pos = {**e, 'info': info, 'entry': Q, 'entry_cost': Q['ask'], 'imp_daily': imp_daily, 'dear_ratio': dear,
               'traded': bool(e['signal'] and dear is not None and dear <= DEAR_MAX), 'marks': []}
        state['open'].append(pos)
        log('enter', e['id'], 'signal' if e['signal'] else 'bench', 'traded' if pos['traded'] else '', info['strike'], info['exp'], Q['ask'])
        if pos['traded']:
            paper_order(ib, acct, info, 'BUY', e['id'])
    state['pending'] = keep


def manage(ib, acct, state, now):
    # Positions still inside their exit window go first, so a backlog of late ones cannot make them late too.
    due = lambda p: datetime.fromisoformat(p['cp_time'].replace('Z', '+00:00')) + timedelta(minutes=EXIT_LAG_MIN + EXIT_LATE_MIN)
    todo, still = sorted(state['open'], key=lambda p: now > due(p)), []
    while todo:
        p = todo.pop(0)
        T = datetime.fromisoformat(p['cp_time'].replace('Z', '+00:00'))
        if p['info']['exp'] < now.strftime('%Y%m%d'):   # expired before any exit quote (bot or gateway was down): recorded, no P&L, never scored
            append('trades.jsonl', {**p, 'status': 'expired_unpriced', 'dropped_at': now.isoformat()})
            log('expired unpriced', p['id'])
            state['open'] = still + todo
            save_state(state)
            continue
        Q = quote(ib, legs_from(p['info']))
        if not Q:
            still.append(p)
            continue
        p['marks'].append([Q['at'], Q['bid']])
        why = None
        if now >= T + timedelta(minutes=EXIT_LAG_MIN):
            why = 'time'
        elif Q['bid'] <= STOP_FRAC * p['entry_cost']:
            why = 'stop'
        elif Q['bid'] >= TARGET_FRAC * p['entry_cost']:
            why = 'target'
        if not why:
            still.append(p)
            continue
        pnl = Q['bid'] - p['entry_cost']
        late = now > T + timedelta(minutes=EXIT_LAG_MIN + EXIT_LATE_MIN)
        rec = {**p, 'status': 'closed', 'exit_late': late, 'exit': Q, 'exit_why': why, 'pnl_pts': round(pnl, 6),
               'pnl_pct': round(pnl / p['entry_cost'] * 100, 3), 'pnl_usd': round(pnl * p['info']['mult'], 2)}
        append('trades.jsonl', rec)
        log('exit', p['id'], why, rec['pnl_pct'])
        state['open'] = still + todo                    # saved per exit: a later failure cannot write the same exit twice
        save_state(state)
        if p['traded']:
            paper_order(ib, acct, p['info'], 'SELL', p['id'])
    state['open'] = still


def probe():
    ib, acct = connect()
    log('account', acct, 'port', PORT)
    for mk in MARKETS:
        ch = choose(ib, mk)
        if not ch:
            log(mk, 'no straddle found')
            continue
        Q = quote(ib, [ch[0], ch[1]])
        log(mk, ch[2]['fut'], ch[2]['fut_px'], 'exp', ch[2]['exp'], 'K', ch[2]['strike'], 'mult', ch[2]['mult'], 'quote', Q and {k: Q[k] for k in ('bid', 'ask', 'iv')})
    ib.disconnect()


def main():
    if '--probe' in sys.argv:
        return probe()
    now = datetime.now(timezone.utc)
    if not in_window(now):
        log('outside window')
        return
    state = load_state()
    try:
        E = engine()
    except Exception as e:
        log('engine unavailable:', e)
        E = None
    if E:
        log('new checkpoints', new_checkpoints(state, E))
    save_state(state)
    if not state['pending'] and not state['open']:
        return
    ib, acct = connect()
    try:
        price_entries(ib, acct, state, now)
        save_state(state)
        manage(ib, acct, state, now)
        save_state(state)
    finally:
        ib.disconnect()


if __name__ == '__main__':
    main()
