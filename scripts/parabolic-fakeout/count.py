"""parabolic-fakeout Stage 1: event count only (forge/PARABOLIC_FAKEOUT_PREREG.md sections 3-5).

    python scripts/parabolic-fakeout/count.py   -> analysis/output/parabolic-fakeout/stage1.json, stage1_events.csv

Reads the bars fetch.py wrote. Computes NOTHING after a breakout: no return, no path, no outcome. Every quantity at session t
uses bars <= t only. Thresholds k = 4, 6 (primary), 8. Also counts the mirror (crash, rebound, breakdown) for Stage 2 power.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'analysis/output/parabolic-fakeout'
BARS = OUT / '_bars'
KS = (4, 6, 8)
LOCKBOX_LAST = pd.Timestamp('2026-08-20')
GROUP_OF = {'precious': 'precious', 'copper': 'copper', 'crude': 'crude', 'natgas': 'natgas', 'grains': 'grains',
            'sugar': 'sugar', 'fx': 'fx', 'us_index': 'indices', 'eu_index': 'indices', 'asia_index': 'indices', 'crypto': 'crypto'}
NAMED = [('GOLD', '2025-10-01', '2026-08-20', 'gold 2026'), ('SILVER', '2025-10-01', '2026-08-20', 'silver 2026'),
         ('WTI', '2025-10-01', '2026-08-20', 'oil 2026 (WTI)'), ('BRENT', '2025-10-01', '2026-08-20', 'oil 2026 (Brent)')]


def ema(x, n=None, alpha=None):
    a = alpha if alpha is not None else 2 / (n + 1)
    out = np.empty(len(x))
    out[0] = x[0]
    for i in range(1, len(x)):
        out[i] = a * x[i] + (1 - a) * out[i - 1]
    return out


def clean(d):
    n0 = len(d)
    d = d[(d.close > 0) & (d.low > 0) & (d.high >= d.low) & d.close.notna()]
    d = d[d.index <= LOCKBOX_LAST]
    ok = (d.high > d.low).astype(float).to_numpy()
    start = 0
    roll = pd.Series(ok[::-1]).rolling(250, min_periods=250).mean().to_numpy()[::-1]  # mean of ok[i:i+250]
    idx = np.where(roll >= 0.95)[0]
    if len(idx):
        start = int(idx[0])
    return d.iloc[start:].copy(), n0 - len(d), start


def prepare(d, crypto):
    c, h, l, o = (d[x].to_numpy(float) for x in ('close', 'high', 'low', 'open'))
    rng = 100 * (h - l) / c
    adr = pd.Series(rng).rolling(20, min_periods=20).mean().to_numpy()
    e50, e200 = ema(c, 50), ema(c, 200)
    wk = d.index.to_period('W-SUN' if crypto else 'W-FRI')
    codes, uniq = pd.factorize(wk)
    last = pd.Series(np.arange(len(d))).groupby(codes).max().to_numpy()
    first = pd.Series(np.arange(len(d))).groupby(codes).min().to_numpy()
    wclose = c[last]
    wema = ema(wclose, alpha=0.2)
    sig = np.full(len(d), np.nan)            # signed stretch, only on week-end sessions
    wnum = np.full(len(d), -1)
    wfirst = np.full(len(d), -1)
    for w, (i_last, i_first) in enumerate(zip(last, first)):
        if adr[i_last] > 0:
            sig[i_last] = 100 * (wclose[w] - wema[w]) / wema[w] / adr[i_last]
        wnum[i_last], wfirst[i_last] = w, i_first
    hi20 = pd.Series(h).shift(1).rolling(20, min_periods=20).max().to_numpy()
    lo20 = pd.Series(l).shift(1).rolling(20, min_periods=20).min().to_numpy()
    prev_c = np.r_[np.nan, c[:-1]]
    prev_adr = np.r_[np.nan, adr[:-1]]
    gap = (np.abs(o - prev_c) / prev_c * 100 > 3 * prev_adr) | (np.abs(c / prev_c - 1) * 100 > 6 * prev_adr)
    volpct = pd.Series(adr).rolling(500, min_periods=250).apply(lambda x: (x[:-1] < x[-1]).mean(), raw=True).to_numpy()
    trend = 100 * (c - e200) / e200 / adr
    week_of = np.repeat(np.arange(len(last)), np.diff(np.r_[0, last + 1]))[:len(d)]
    return dict(c=c, h=h, l=l, adr=adr, e50=e50, sig=sig, wnum=wnum, wfirst=wfirst, hi20=hi20, lo20=lo20, gap=gap,
                volpct=volpct, trend=trend, week_of=week_of, first=first, dates=d.index)


def episodes(P, k, side):
    """side +1: parabola up, crack below EMA50, breakout above 20d high. side -1: the mirror. Returns episodes and open mask."""
    c, e50, sig, n = P['c'], P['e50'], P['sig'], len(P['c'])
    eps, state, cur = [], 0, None
    busy = np.zeros(n, bool)
    for t in range(n):
        if state == 0:
            s = sig[t]
            if t >= 250 and P['wnum'][t] >= 26 and not np.isnan(s) and side * s >= k:
                w0 = P['wfirst'][t]
                seg = side * c[w0:t + 1]
                pk = w0 + int(np.argmax(seg))
                cur = dict(open_i=t, week_first=int(w0), peak_i=pk, stretch=float(s), crack_i=None, event_i=None)
                state = 1
            else:
                continue
        busy[t] = True
        if state == 1:
            if t > cur['open_i'] and side * c[t] > side * c[cur['peak_i']]:
                cur['peak_i'] = t
            if side * c[t] < side * e50[t] and t - cur['peak_i'] <= 20:
                cur['crack_i'], state = t, 2
                continue
            if t - cur['peak_i'] > 20:
                cur['end'] = 'no_crack'
                eps.append(cur)
                state = 0
            continue
        if state == 2:
            ci = cur['crack_i']
            lvl = P['hi20'][t] if side > 0 else P['lo20'][t]
            if ci + 10 <= t <= ci + 250 and not np.isnan(lvl) and side * c[t] > side * lvl:
                cur['event_i'], cur['end'] = t, 'event'
                eps.append(cur)
                state = 0
            elif t > ci + 250:
                cur['end'] = 'no_breakout'
                eps.append(cur)
                state = 0
    if state:
        cur['end'] = 'open_at_end'
        eps.append(cur)
    return eps, busy


def controls(P, k, busy):
    c, hi20, sig, n = P['c'], P['hi20'], P['sig'], len(P['c'])
    brk = np.zeros(n, bool)
    ok = ~np.isnan(hi20)
    brk[ok] = c[ok] > hi20[ok]
    para = np.zeros(n, bool)
    para[~np.isnan(sig)] = sig[~np.isnan(sig)] >= k
    para_cum = np.r_[0, np.cumsum(para)]
    brk_cum = np.r_[0, np.cumsum(brk)]
    out, last = [], -10 ** 9
    for t in range(250, n):
        if not brk[t] or busy[t]:
            continue
        if para_cum[t + 1] - para_cum[max(0, t - 250)] > 0:
            continue
        if brk_cum[t] - brk_cum[t - 10] > 0:
            continue
        if t - last < 60:
            continue
        out.append(t)
        last = t
    return out


def chain_clusters(items, days):
    """items: list of (group, date). Chain same-group items within `days` calendar days. Returns cluster count."""
    n = 0
    for g in {x[0] for x in items}:
        ds = sorted(x[1] for x in items if x[0] == g)
        n += 1 + sum(1 for a, b in zip(ds, ds[1:]) if (b - a).days > days)
    return n


def block_clusters(items, days):
    return len({(g, (d - pd.Timestamp('1900-01-01')).days // days) for g, d in items})


def mde(ne, nc):
    return (1.96 + 0.84) * math.sqrt(0.25 * (1 / ne + 1 / nc)) if ne and nc else None


def main():
    meta = json.loads((BARS / 'meta.json').read_text())
    data, dropped = {}, {}
    for key, m in meta.items():
        d, nbad, start = clean(pd.read_parquet(BARS / f'{key}.parquet'))
        dropped[key] = {'bad_rows': int(nbad), 'leading_rows_high_eq_low': int(start), 'first_used': str(d.index[0].date()),
                        'last_used': str(d.index[-1].date()), 'sessions': len(d)}
        data[key] = (d, prepare(d, m['class'] == 'crypto'))
    res = {'id': 'parabolic-fakeout', 'stage': 1, 'seed': 20261227, 'prereg': 'forge/PARABOLIC_FAKEOUT_PREREG.md',
           'note': 'counts only; nothing after any breakout was computed', 'markets': dropped, 'by_k': {}}
    rows = []
    for k in KS:
        allep, ctrl_items, ctrl_feat, mirror = [], [], [], []
        gaps_touch = []
        for key, (d, P) in data.items():
            m = meta[key]
            grp = GROUP_OF[m['group']]
            eps, busy = episodes(P, k, +1)
            for e in eps:
                e.update(market=key, cls=m['class'], group=grp, open_date=P['dates'][e['open_i']],
                         crack_date=P['dates'][e['crack_i']] if e['crack_i'] is not None else None,
                         event_date=P['dates'][e['event_i']] if e['event_i'] is not None else None)
                wk = range(e['week_first'], e['open_i'] + 1)
                flags = []
                if P['gap'][list(wk)].any():
                    flags.append('parabolic_week')
                if e['crack_i'] is not None and P['gap'][e['crack_i']]:
                    flags.append('crack')
                if e['event_i'] is not None and P['gap'][e['event_i']]:
                    flags.append('breakout')
                e['gap_flags'] = flags
                if e['event_i'] is not None:
                    t = e['event_i']
                    e['volpct'], e['trend'] = float(P['volpct'][t]), float(P['trend'][t])
                if flags:
                    gaps_touch.append({'market': key, 'open': str(e['open_date'].date()), 'flags': flags})
                allep.append(e)
            for t in controls(P, k, busy):
                ctrl_items.append((grp, P['dates'][t]))
                ctrl_feat.append((m['class'], float(P['volpct'][t]), float(P['trend'][t]), key))
            meps, _ = episodes(P, k, -1)
            mirror += [dict(market=key, group=grp, open_date=P['dates'][e['open_i']], end=e['end']) for e in meps]
        ev = [e for e in allep if e['end'] == 'event']
        cf = pd.DataFrame(ctrl_feat, columns=['cls', 'volpct', 'trend', 'market'])
        t1, t2 = np.nanquantile(cf.trend, [1 / 3, 2 / 3])
        terc = lambda v, a, b: None if v is None or np.isnan(v) else (0 if v < a else 1 if v < b else 2)
        cf['vt'] = [terc(v, 1 / 3, 2 / 3) for v in cf.volpct]
        cf['tt'] = [terc(v, t1, t2) for v in cf.trend]
        matched = []
        for e in ev:
            vt, tt = terc(e.get('volpct'), 1 / 3, 2 / 3), terc(e.get('trend'), t1, t2)
            e['matched_controls'] = int(((cf.cls == e['cls']) & (cf.vt == vt) & (cf.tt == tt)).sum()) if vt is not None and tt is not None else 0
            matched.append(e['matched_controls'])
        n_ep = len(allep)
        ev_cl = chain_clusters([(e['group'], e['open_date']) for e in ev], 91)
        ep_cl = chain_clusters([(e['group'], e['open_date']) for e in allep], 91)
        c_chain = chain_clusters(ctrl_items, 28)
        c_block = block_clusters(ctrl_items, 28)
        nc = min(c_chain, c_block)
        med = sorted(e['event_date'] for e in ev)[len(ev) // 2] if ev else None
        halves = None
        if ev:
            h1 = [e for e in ev if e['event_date'] < med]
            h2 = [e for e in ev if e['event_date'] >= med]
            n1 = chain_clusters([(e['group'], e['open_date']) for e in h1], 91)
            n2 = chain_clusters([(e['group'], e['open_date']) for e in h2], 91)
            halves = {'split_date': str(med.date()), 'clusters': [n1, n2],
                      'mde_pp': [round(100 * mde(n1, nc / 2), 1) if n1 else None, round(100 * mde(n2, nc / 2), 1) if n2 else None]}
        dec = lambda ts: f'{ts.year // 10 * 10}s'
        need = math.ceil((2.8 * 0.5 / 0.15) ** 2)
        res['by_k'][str(k)] = {
            'primary': k == 6,
            'episodes': n_ep, 'episode_clusters': ep_cl,
            'cracked': sum(e['crack_i'] is not None for e in allep),
            'end_counts': pd.Series([e['end'] for e in allep]).value_counts().to_dict(),
            'events': len(ev), 'event_clusters': ev_cl,
            'events_by_market': pd.Series([e['market'] for e in ev]).value_counts().to_dict() if ev else {},
            'episodes_by_market': pd.Series([e['market'] for e in allep]).value_counts().to_dict() if allep else {},
            'events_by_decade': pd.Series([dec(e['event_date']) for e in ev]).value_counts().sort_index().to_dict() if ev else {},
            'events_by_class': pd.Series([e['cls'] for e in ev]).value_counts().to_dict() if ev else {},
            'controls': len(ctrl_items), 'control_clusters_chain28d': c_chain, 'control_clusters_block28d': c_block,
            'events_with_20plus_matched': int(sum(m >= 20 for m in matched)),
            'matched_controls_median': float(np.median(matched)) if matched else None,
            'mde_pp': round(100 * mde(ev_cl, nc), 1) if ev_cl else None,
            'mde_pp_if_every_event_independent': round(100 * mde(len(ev), nc), 1) if ev else None,
            'clusters_needed_for_15pp': need,
            'halves': halves,
            'gap_flags_touching': gaps_touch,
            'mirror': {'episodes': len(mirror), 'events': sum(x['end'] == 'event' for x in mirror),
                       'event_clusters': chain_clusters([(x['group'], x['open_date']) for x in mirror if x['end'] == 'event'], 91)},
        }
        for e in allep:
            rows.append({'k': k, 'market': e['market'], 'group': e['group'], 'open_week_end': e['open_date'].date(),
                         'stretch': round(e['stretch'], 2), 'crack': e['crack_date'].date() if e['crack_date'] is not None else '',
                         'event': e['event_date'].date() if e['event_date'] is not None else '', 'end': e['end'],
                         'matched_controls': e.get('matched_controls', ''), 'gap_flags': '|'.join(e['gap_flags'])})
    ep6 = [r for r in rows if r['k'] == 6]
    res['named_examples'] = []
    for mk, a, b, label in NAMED:
        hit = [r for r in ep6 if r['market'] == mk and a <= str(r['open_week_end']) <= b]
        res['named_examples'].append({'example': label, 'k6_episodes': [{x: str(r[x]) for x in ('open_week_end', 'crack', 'event', 'end')} for r in hit]})
    res['named_not_in_data'] = ['gold 1980 (no daily OHLC source before 2006 here)', 'Bitcoin 2013 (Yahoo BTC starts 2014-09)',
                                'MSTR 2024, Tesla 2020, SanDisk 2026 (single stocks, outside the 30 markets)']
    gaps = {}
    for key, (d, P) in data.items():
        if meta[key]['class'] in ('metal', 'energy', 'ags'):
            dd = P['dates'][P['gap']]
            gaps[key] = {'flagged_sessions': int(P['gap'].sum()),
                         'by_day_of_month_top5': pd.Series(dd.day).value_counts().head(5).to_dict()}
    res['commodity_gap_check'] = gaps
    pd.DataFrame(rows).to_csv(OUT / 'stage1_episodes.csv', index=False)
    (OUT / 'stage1.json').write_text(json.dumps(res, indent=1, default=str))
    for k in KS:
        r = res['by_k'][str(k)]
        print(k, {x: r[x] for x in ('episodes', 'episode_clusters', 'cracked', 'events', 'event_clusters', 'controls',
                                    'control_clusters_chain28d', 'control_clusters_block28d', 'events_with_20plus_matched',
                                    'mde_pp', 'mde_pp_if_every_event_independent', 'halves', 'mirror')})
        print('   end', r['end_counts'], 'decade', r['events_by_decade'])
        print('   by market', r['events_by_market'])
    print(json.dumps(res['named_examples'], indent=0))


if __name__ == '__main__':
    main()
