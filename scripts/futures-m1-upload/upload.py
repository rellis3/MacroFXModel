#!/usr/bin/env python3
"""Upload the laptop's NinjaTrader 1-minute futures bars to R2, one parquet per root per month.

Source: analysis/output/nt8/continuous/<ROOT>_1m_unadj.parquet (NT8 continuous, UNADJUSTED front contract, gitignored,
laptop only). R2 layout (bucket r2-storage):
    fut_m1/<ROOT>/<YYYY-MM>.parquet   columns t (int64 ms UTC, bar OPEN time), o, h, l, c, v (int64), contract (str)
    fut_m1/manifest.json              {root: {months: {YYYY-MM: {rows, first, last, md5}}, contracts: [...]}, built, note}
NT8 stamps a bar at its END; t here is moved back one minute so it is the bar's open, the same convention as
scripts/line-touch-mae-futures/build.py and every OANDA candle the site draws.

Prices are the traded contract's own (no back-adjustment), so they sit in the same terms as the CME strikes in the OI
captures. The series rolls before expiry (e.g. NQ moved to the March contract in early December), so a line from an
expiring book needs the calendar spread: the `contract` column says which contract each bar is.

Skips a month whose bytes R2 already holds (ETag == MD5). R2 is a paid API: the first failure stops the run, no retries.
Needs R2_ACCESS_KEY / R2_SECRET_KEY: run under `railway run` from the linked checkout.

    python scripts/futures-m1-upload/upload.py --dry-run                 # sizes only, no credentials needed
    railway run python scripts/futures-m1-upload/upload.py               # from 2026-08-01 (the OI archive window)
    railway run python scripts/futures-m1-upload/upload.py --from 2025-01-01 --roots NQ,ES
"""
import argparse, hashlib, io, json, os, sys, time
from pathlib import Path

import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # CLAUDE.md: the recorder comes first
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'analysis/output/nt8/continuous'
R2_ENDPOINT = os.environ.get('R2_ENDPOINT') or 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com'
BUCKET = os.environ.get('R2_BUCKET') or 'r2-storage'
PREFIX = 'fut_m1/'


def month_frames(path, since):
    d = pd.read_parquet(path)
    d = d[d['timestamp'] >= pd.Timestamp(since, tz='UTC')]
    if d.empty:
        return
    t = (d['timestamp'] - pd.Timedelta(minutes=1))                      # end stamp -> open stamp
    out = pd.DataFrame({'t': (t.astype('int64') // 1000).astype('int64'),   # datetime64[us] -> ms
                        'o': d['open'].astype('float64'), 'h': d['high'].astype('float64'),
                        'l': d['low'].astype('float64'), 'c': d['close'].astype('float64'),
                        'v': d['volume'].astype('int64'), 'contract': d['contract'].astype(str)})
    out['ym'] = t.dt.strftime('%Y-%m').values
    for ym, g in out.groupby('ym', sort=True):
        g = g.drop(columns='ym').sort_values('t').reset_index(drop=True)
        buf = io.BytesIO()
        g.to_parquet(buf, index=False, compression='snappy')   # hyparquet (the server's reader) decodes snappy natively, not zstd
        yield ym, g, buf.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='since', default='2026-08-01')
    ap.add_argument('--roots', default='', help='comma list, default every <ROOT>_1m_unadj.parquet')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()

    roots = [r.strip().upper() for r in a.roots.split(',') if r.strip()] or \
        sorted(p.name.split('_1m_unadj')[0] for p in SRC.glob('*_1m_unadj.parquet'))
    s3 = None
    if not a.dry_run:
        if not (os.environ.get('R2_ACCESS_KEY') and os.environ.get('R2_SECRET_KEY')):
            sys.exit('R2_ACCESS_KEY / R2_SECRET_KEY not set: run under `railway run`')
        import boto3
        from botocore.config import Config
        s3 = boto3.client('s3', endpoint_url=R2_ENDPOINT, aws_access_key_id=os.environ['R2_ACCESS_KEY'],
                          aws_secret_access_key=os.environ['R2_SECRET_KEY'], region_name='auto',
                          config=Config(retries={'max_attempts': 1}))

    manifest = {}
    if s3:
        try:
            manifest = json.loads(s3.get_object(Bucket=BUCKET, Key=PREFIX + 'manifest.json')['Body'].read()).get('roots', {})
        except Exception:
            manifest = {}
    total, put, skipped = 0, 0, 0
    for root in roots:
        path = SRC / f'{root}_1m_unadj.parquet'
        if not path.exists():
            print(f'{root}: no source file, skipped'); continue
        entry = manifest.setdefault(root, {'months': {}, 'contracts': []})
        for ym, g, blob in month_frames(path, a.since):
            md5 = hashlib.md5(blob).hexdigest()
            total += len(blob)
            info = {'rows': int(len(g)), 'first': int(g['t'].iloc[0]), 'last': int(g['t'].iloc[-1]), 'bytes': len(blob), 'md5': md5}
            key = f'{PREFIX}{root}/{ym}.parquet'
            if a.dry_run:
                print(f'{key}: {len(g):,} rows, {len(blob)/1e6:.2f} MB, {g.contract.iloc[0]}..{g.contract.iloc[-1]}')
                continue
            try:
                h = s3.head_object(Bucket=BUCKET, Key=key)
                if h.get('ETag', '').strip('"') == md5:
                    skipped += 1; entry['months'][ym] = info; continue
            except s3.exceptions.ClientError as e:
                if e.response.get('Error', {}).get('Code') not in ('404', 'NoSuchKey', 'NotFound'):
                    sys.exit(f'STOP: head {key}: {e}')
            try:
                s3.put_object(Bucket=BUCKET, Key=key, Body=blob, ContentType='application/vnd.apache.parquet')
                h = s3.head_object(Bucket=BUCKET, Key=key)
                if h.get('ContentLength') != len(blob) or h.get('ETag', '').strip('"') != md5:
                    sys.exit(f'STOP: {key} did not verify after upload')
            except SystemExit:
                raise
            except Exception as e:
                sys.exit(f'STOP: put {key}: {e}')
            put += 1; entry['months'][ym] = info
            print(f'put {key}: {len(g):,} rows, {len(blob)/1e6:.2f} MB')
        if not a.dry_run:
            entry['contracts'] = sorted({*entry.get('contracts', []), *pd.read_parquet(path, columns=['contract'])
                                         .query('contract == contract')['contract'].astype(str).unique()[-6:]})
    print(f'{"would upload" if a.dry_run else "uploaded"} {total/1e6:.1f} MB; put {put}, unchanged {skipped}')
    if s3:
        body = json.dumps({'built': int(time.time() * 1000), 'roots': manifest,
                           'note': 'NT8 continuous unadjusted 1m; t = bar open (ms UTC); contract = the traded contract of each bar'})
        s3.put_object(Bucket=BUCKET, Key=PREFIX + 'manifest.json', Body=body.encode(), ContentType='application/json')
        print('manifest written')


if __name__ == '__main__':
    main()
