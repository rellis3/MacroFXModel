#!/usr/bin/env python3
"""
PRICE QUOTE ONLY for S&P futures-options trade history (Databento, CME GLBX.MDP3). Asks metadata.get_cost(), which is free, and never downloads.

Why: owner 2026-12-29, minute-by-minute option flow. The free laptop capture has no past; this says what the past would cost. Each trade carries the
exchange's own buyer/seller flag. Any download is a separate decision and a separate script.

    python oi_recon/databento_es_options_quote.py                 1 month, 6 months and 1 year of trades
    python oi_recon/databento_es_options_quote.py --schema tbbo   the same with the quote at each trade
Needs DATABENTO_API_KEY (oi_recon/.env, as the other scripts here).
"""
import argparse, sys
from datetime import date, timedelta
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'ibkr-fop-capture'))
from minute_core import parents

ap = argparse.ArgumentParser(); ap.add_argument('--schema', default='trades', choices=['trades', 'tbbo']); a = ap.parse_args()
import databento as db
try:
    from dotenv import load_dotenv; load_dotenv(Path(__file__).with_name('.env'))
except ImportError:
    pass
client, end = db.Historical(), date.today() - timedelta(days=2)
missing = set()
for label, days in (('1 month', 30), ('6 months', 182), ('1 year', 365)):
    total = 0.0
    for p in parents():
        try:
            total += client.metadata.get_cost(dataset='GLBX.MDP3', symbols=[p], stype_in='parent', schema=a.schema, start=str(end - timedelta(days=days)), end=str(end))
        except Exception as e:
            missing.add(f'{p}: {str(e).splitlines()[0][:90]}')
    print(f'{label:9} {a.schema}: ${total:,.2f}')
print('Nothing was downloaded.' + (f' Not priced: {sorted(missing)}' if missing else ''))
