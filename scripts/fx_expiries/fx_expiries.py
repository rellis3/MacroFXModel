"""FX OPTION EXPIRIES from DTCC's public swap data (owner 2026-12-10: "Yes" to the daily option-expiry feed).

What it does, once a day on the laptop (Task Scheduler "MacroFX FX expiries", 06:15 London, through scripts/run_hidden.vbs):
  1. Downloads each business day's public CFTC FX file from DTCC (pddata.dtcc.com, free, no key; ~2.5 MB zip a day) it has not read yet,
     back to BACKFILL_DAYS ago, and keeps only the FX option rows (analysis/.cache/dtcc_fx/days/<date>.json.gz, git-ignored).
  2. Rebuilds the book of open vanilla options from every kept day, in order: a new trade (NEWT) opens, a correction or modification
     (CORR, MODI) replaces the trade it names (Original Dissemination Identifier), a termination or error (TERM, EROR) removes it.
  3. Sums the open notional by pair, expiry date and strike, for the next HORIZON weekdays, and POSTs it to KV fx_expiries_v1, which
     the server serves at /api/fx-expiries (js/fxExpiries.js).

What it is and is not:
  - Only trades reported to the US repository under CFTC rules (one side a US person, or traded on a US platform). That is a share of
    the market, not all of it. The big published expiry lists come from the same source.
  - Big trades are capped in the public data (e.g. "150,000,000+"): the cap is counted and the strike is flagged `capped`.
  - The expiry date comes from the trade; the cut (most G10 options expire at 10:00 New York) is not in the public record.
  - Vanilla options only; barriers and non-deliverable options are left out (their strike is not a plain expiry level).
  - Description, not a forecast: whether expiries pin price is a research question (research board card fx-expiry-pin).

Usage: python scripts/fx_expiries/fx_expiries.py [--no-push] [--backfill-days N] [--max-downloads N]
"""
import argparse, csv, gzip, io, json, os, sys, time, urllib.request, urllib.error, zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)      # CLAUDE.md: the broadcast recorder comes first
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'analysis' / '.cache' / 'dtcc_fx'
DAYS = CACHE / 'days'
URL = 'https://pddata.dtcc.com/ppd/api/report/cumulative/cftc/CFTC_CUMULATIVE_FOREX_{d}.zip'
BASE = os.environ.get('MACROFX_BASE', 'https://macrofxmodel-production.up.railway.app')
KV_KEY = 'fx_expiries_v1'
BACKFILL_DAYS = 400          # FX options rarely run past a year, so 400 days of trades holds nearly every open one
HORIZON = 10                 # weekdays of expiries pushed
TOP_STRIKES = 30             # strikes kept per pair per expiry (by notional)
G10 = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'JPY', 'SEK', 'NOK']      # market convention: the earlier one is the base
KEEP = ['Dissemination Identifier', 'Original Dissemination Identifier', 'Action type', 'Event type', 'Event timestamp', 'Execution Timestamp',
        'Expiration Date', 'Notional amount-Leg 1', 'Notional amount-Leg 2', 'Notional currency-Leg 1', 'Notional currency-Leg 2',
        'Strike Price', 'Strike price currency/currency pair', 'UPI FISN', 'Call currency', 'Put currency']


def push_auth(h):
    """X-Auth-Token from KV_WRITE_SECRET, else the git-ignored push_secret.txt (repo root or jarvis_broadcast/), as live_push.py."""
    s = os.environ.get('KV_WRITE_SECRET', '').strip()
    if not s:
        for f in (ROOT / 'push_secret.txt', ROOT / 'jarvis_broadcast' / 'push_secret.txt', Path.home() / 'JarvisBroadcast' / 'push_secret.txt'):
            if f.exists():
                s = f.read_text(encoding='utf-8').strip(); break
    if s: h['X-Auth-Token'] = s
    return h


def weekdays(a, b):
    d = a
    while d <= b:
        if d.weekday() < 5: yield d
        d += timedelta(days=1)


def fetch_day(d):
    """One day's option rows, or None when DTCC has no file (a holiday) and 'later' when it is not out yet."""
    u = URL.format(d=d.strftime('%Y_%m_%d'))
    req = urllib.request.Request(u, headers={'User-Agent': 'macrofx-research/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r: raw = r.read()
    except urllib.error.HTTPError as e:
        return None if e.code in (403, 404) else 'later'
    except Exception:
        return 'later'
    try:
        z = zipfile.ZipFile(io.BytesIO(raw))
    except zipfile.BadZipFile:
        return 'later'
    rows = []
    for name in z.namelist():
        with z.open(name) as f:
            for x in csv.DictReader(io.TextIOWrapper(f, encoding='utf-8', errors='replace')):
                if (x.get('UPI FISN') or '').startswith('NA/O'):
                    rows.append({k: x.get(k, '') for k in KEEP})
    return rows


def num(s):
    s = (s or '').replace(',', '').strip(); capped = s.endswith('+'); s = s.rstrip('+')
    try: return float(s), capped
    except ValueError: return None, False


def pair_of(fisn):
    """'NA/O Van Call EUR USD' -> ('EURUSD', 'EUR', 'USD'), G10 pairs only; None otherwise (and None for barriers, NDOs)."""
    p = fisn.split()
    if len(p) < 5 or p[1] != 'Van': return None      # 'NA/O Van Call EUR USD'
    a, b = p[-2], p[-1]
    if a not in G10 or b not in G10 or a == b: return None
    base, quote = (a, b) if G10.index(a) < G10.index(b) else (b, a)
    return base + quote, base, quote


def trade_of(x):
    pq = pair_of(x['UPI FISN'])
    if not pq: return None
    pair, base, quote = pq
    k = num(x['Strike Price'])[0]
    if not k or k <= 0: return None
    n = None; cap = False
    for leg in ('1', '2'):
        if x[f'Notional currency-Leg {leg}'] == base: n, cap = num(x[f'Notional amount-Leg {leg}'])
    if not n: return None
    return {'pair': pair, 'exp': x['Expiration Date'][:10], 'k': k, 'kq': x['Strike price currency/currency pair'].replace('/', ''), 'n': n, 'cap': cap}


def canon_strikes(book):
    """Strikes quoted the other way round (USD/EUR) are inverted: the one of k and 1/k nearer the pair's median canonical strike wins."""
    by = defaultdict(list)
    for t in book.values():
        if t['kq'] == t['pair']: by[t['pair']].append(t['k'])
    med = {p: sorted(v)[len(v) // 2] for p, v in by.items() if v}
    for t in book.values():
        m = med.get(t['pair'])
        if not m: continue
        if abs(1 / t['k'] - m) < abs(t['k'] - m): t['k'] = 1 / t['k']      # whichever of k and 1/k sits nearer the pair's usual level (labels are not reliable: 'USD/JPY' 0.006 seen)
        t['k'] = round(t['k'], 5 if m < 20 else 3)


def build_book(day_files):
    book = {}
    for f in day_files:
        rows = json.loads(gzip.decompress(f.read_bytes()))
        rows.sort(key=lambda x: (x['Event timestamp'] or x['Execution Timestamp'], x['Dissemination Identifier']))
        for x in rows:
            act, own, orig = x['Action type'], x['Dissemination Identifier'], x['Original Dissemination Identifier'] or x['Dissemination Identifier']
            if act == 'NEWT':
                t = trade_of(x)
                if t: book[own] = t
            elif act in ('CORR', 'MODI'):
                t = trade_of(x)
                if orig in book or t:
                    if t: book[orig] = t
                    else: book.pop(orig, None)
            elif act in ('TERM', 'EROR'):
                book.pop(orig, None)
    return book


def summarise(book, today, horizon=HORIZON):
    ahead = [d.isoformat() for d in list(weekdays(today, today + timedelta(days=horizon * 2)))[:horizon]]
    agg = defaultdict(lambda: {'n': 0.0, 'c': 0, 'cap': False})
    for t in book.values():
        if t['exp'] in ahead:
            a = agg[(t['exp'], t['pair'], t['k'])]; a['n'] += t['n']; a['c'] += 1; a['cap'] = a['cap'] or t['cap']
    days = []
    for d in ahead:
        pairs = defaultdict(list)
        for (e, p, k), a in agg.items():
            if e == d: pairs[p].append({'k': k, 'n': round(a['n']), 'c': a['c'], 'cap': a['cap']})
        out = {}
        for p, v in pairs.items():
            v.sort(key=lambda s: -s['n']); top = sorted(v[:TOP_STRIKES], key=lambda s: s['k'])
            out[p] = {'total': round(sum(s['n'] for s in v)), 'trades': sum(s['c'] for s in v), 'strikes': top}
        days.append({'date': d, 'pairs': out})
    return days


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--no-push', action='store_true')
    ap.add_argument('--backfill-days', type=int, default=BACKFILL_DAYS)
    ap.add_argument('--max-downloads', type=int, default=500)
    a = ap.parse_args()
    DAYS.mkdir(parents=True, exist_ok=True)
    status_f = CACHE / 'status.json'
    status = json.loads(status_f.read_text()) if status_f.exists() else {'none': []}
    today = datetime.now(timezone.utc).date()
    got = 0
    for d in weekdays(today - timedelta(days=a.backfill_days), today - timedelta(days=1)):
        f = DAYS / f'{d.isoformat()}.json.gz'
        if f.exists() or (d.isoformat() in status['none'] and (today - d).days > 4): continue
        if got >= a.max_downloads: break
        rows = fetch_day(d); got += 1; time.sleep(0.5)
        if rows is None:
            if d.isoformat() not in status['none']: status['none'].append(d.isoformat())
            print(f'{d} no file (holiday?)'); continue
        if rows == 'later':
            print(f'{d} not available yet'); continue
        f.write_bytes(gzip.compress(json.dumps(rows, separators=(',', ':')).encode()))
        print(f'{d} {len(rows)} option rows')
    status_f.write_text(json.dumps(status))
    files = sorted(DAYS.glob('*.json.gz'))
    files = [f for f in files if f.name[:10] >= (today - timedelta(days=a.backfill_days)).isoformat()]
    if not files: print('no files'); return 1
    book = build_book(files); canon_strikes(book)
    days = summarise(book, today)
    payload = {'asOf': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'through': files[-1].name[:10], 'from': files[0].name[:10], 'files': len(files),
               'open': len(book), 'source': 'DTCC public swap data (CFTC), FX vanilla options', 'cut': 'not in the public record; most G10 options expire at 10:00 New York',
               'note': 'trades reported to the US repository only: a share of the market. Capped sizes (e.g. 150,000,000+) are counted at the cap and flagged.',
               'days': days}
    out = CACHE / 'latest.json'; out.write_text(json.dumps(payload, indent=1))
    print(f'book: {len(book)} open vanilla options from {len(files)} days ({files[0].name[:10]} to {files[-1].name[:10]}); wrote {out}')
    for dd in days[:2]:
        for p in ('EURUSD', 'USDJPY', 'GBPUSD'):
            v = dd['pairs'].get(p)
            if v: print(dd['date'], p, f"{v['total'] / 1e6:,.0f}M in {v['trades']} trades;", ', '.join(f"{s['k']}: {s['n'] / 1e6:,.0f}M{'+' if s['cap'] else ''}" for s in sorted(v['strikes'], key=lambda s: -s['n'])[:4]))
    if a.no_push: return 0
    body = json.dumps({'key': KV_KEY, 'data': payload, 'timestamp': int(time.time() * 1000)}).encode()
    req = urllib.request.Request(f'{BASE}/api/kv/set', data=body, headers=push_auth({'Content-Type': 'application/json'}), method='POST')
    try:
        with urllib.request.urlopen(req, timeout=60) as r: print(f'POST {KV_KEY} ({len(body) // 1024} KB) -> HTTP {r.getcode()}')
    except urllib.error.HTTPError as e:
        print(f'POST {KV_KEY} failed: HTTP {e.code} {e.read()[:200]!r}'); return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
