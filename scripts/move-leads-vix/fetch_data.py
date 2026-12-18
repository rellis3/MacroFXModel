#!/usr/bin/env python3
"""move-leads-vix — fetch and cache the two index series.

    python scripts/move-leads-vix/fetch_data.py

MOVE : ICE BofA MOVE, Yahoo ^MOVE daily close (2002-11-12 ->).
VIX  : FRED VIXCLS daily close (1990 ->).

Both are same-session closes, no revisions. Writes
analysis/output/move-leads-vix/series.csv with columns date,move,vix for the
overlap only. Prereg: forge/MOVE_LEADS_VIX_PREREG.md
"""
import csv
import datetime as dt
import io
import json
import os
import urllib.request

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'analysis', 'output', 'move-leads-vix')
UA = {'User-Agent': 'Mozilla/5.0'}


def get(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(req, timeout=90) as r:
        return r.read()


def fetch_move():
    url = ('https://query2.finance.yahoo.com/v8/finance/chart/%5EMOVE'
           '?period1=1000000000&period2=9999999999&interval=1d')
    d = json.loads(get(url, UA))
    r = d['chart']['result'][0]
    out = {}
    for t, c in zip(r['timestamp'], r['indicators']['quote'][0]['close']):
        if c is None:
            continue
        out[dt.datetime.fromtimestamp(t, dt.UTC).strftime('%Y-%m-%d')] = float(c)
    return out


def fetch_vix():
    txt = get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS').decode()
    out = {}
    for row in csv.reader(io.StringIO(txt)):
        if not row or row[0].startswith('observation') or len(row) < 2 or row[1] in ('.', ''):
            continue
        out[row[0]] = float(row[1])
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    move, vix = fetch_move(), fetch_vix()
    # Stop at the lockbox cut. The study scores nothing after it (every cell
    # enforces i + h <= the cut), so rows beyond it are dead weight in the
    # artefact and were what made research_qa read the cache's extent as the
    # scored extent. Keeping the stored dataset equal to the registered window
    # is the honest fix; the full series is one re-fetch away if ever needed.
    LOCKBOX = '2026-08-21'
    dates = [d for d in sorted(set(move) & set(vix)) if d <= LOCKBOX]
    path = os.path.join(OUT, 'series.csv')
    with open(path, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['date', 'move', 'vix'])
        for d in dates:
            w.writerow([d, f'{move[d]:.4f}', f'{vix[d]:.4f}'])
    print(f'wrote {path}: {len(dates)} rows, {dates[0]} -> {dates[-1]}')
    print(f'  MOVE alone {len(move)} ({min(move)} -> {max(move)}), VIX alone {len(vix)}')


if __name__ == '__main__':
    main()
