"""Scores the registered gates and writes results.json. Called by study.py run."""
import json, os, datetime as dt
import numpy as np, pandas as pd


def run(PS, T, drop, data, s):
    X = s.table(PS, T); n = s.name; base = f'r{n(s.BASE)}'; half = X['in'] < s.SPLIT
    pl = s.placebo(PS, T)
    # pipeline check: the old fault back in
    PL, TL, _ = s.load(data, us_known='lookahead'); L = s.table(PL, TL); L15 = L[L['in'] >= '2015-01-01']
    check = {k: dict(n=len(v), mean_net=v.rnone.mean() - s.COST, win=float((v.rnone > s.COST).mean())) for k, v in (('all', L), ('from2015', L15))}
    ok = check['from2015']['mean_net'] > 0 and check['from2015']['win'] >= .55
    PF, TF, _ = s.load(data, fo_extra=16); F = s.table(PF, TF)
    cells = {}
    for w in s.WIDTHS:
        c = f'r{n(w)}'; r = X[c] - s.COST; d = s.boot(X, lambda t: t[c] - t[base]) if w != s.BASE else None
        stopped = X[f't{n(w)}'] < X.tnone; eq = r.groupby(X['out']).sum().cumsum()
        gain, loss = r[r > 0].sum(), -r[r < 0].sum()
        cells[n(w)] = dict(width=w, abs=s.boot(X, lambda t: t[c] - s.COST), dif=d, stopped=stopped.mean(), win=(r > 0).mean(), pf=gain / loss, sd=r.std(),
            avg_win=r[r > 0].mean(), avg_loss=r[r <= 0].mean(), worst=r.min(), total=r.sum(), maxdd=(eq - np.maximum(0, eq.cummax())).min(),
            mean_R=None if w is None else (r / (w * X.sigma)).mean(),
            halves=[dict(n=int(m.sum()), abs=r[m].mean(), dif=(X[c] - X[base])[m].mean()) for m in (half, ~half)],
            placebo_pct=(pl[f'abs{n(w)}'] < r.mean()).mean() * 100, placebo_dif_pct=(pl[f'dif{n(w)}'] < (X[c] - X[base]).mean()).mean() * 100, placebo_mean=pl[f'abs{n(w)}'].mean(),
            sens=dict(cost2x_abs=X[c].mean() - 2 * s.COST, slowforeign_abs=F[c].mean() - s.COST, slowforeign_dif=(F[c] - F[base]).mean(), slowforeign_n=len(F)),
            pairs={p: dict(n=len(g), abs=g[c].mean() - s.COST, dif=(g[c] - g[base]).mean()) for p, g in X.groupby('pair')},
            years={int(y): round(g[c].sum() - s.COST * len(g), 2) for y, g in X.groupby(X['in'].dt.year)})
    # financing: short-rate differential over the days held, less 0.7% a year broker markup
    ff = s.monthly(data, 'DFF').resample('MS').mean(); fo = {p: s.monthly(data, q) for p, (q, _) in s.PAIRS.items()}
    m = X['in'].dt.to_period('M').dt.to_timestamp()
    carry = np.array([(ff.asof(a) - fo[p].asof(a)) * (1 if s.PAIRS[p][1] else -1) * d - .7 for a, p, d in zip(m, X.pair, X.dir)]) / 365
    t0 = X['in'].astype('datetime64[s]').astype('int64') + 14 * 3600
    for w in s.WIDTHS: cells[n(w)]['sens']['with_financing_abs'] = (X[f'r{n(w)}'] - s.COST + carry * (X[f't{n(w)}'] - t0) / 86400).mean()
    # mirror: same stops, reversed directions
    M = s.table(PS, {p: [(i, j, -d, z, y) for i, j, d, z, y in v] for p, v in T.items()})
    for w in s.WIDTHS: cells[n(w)]['mirror_abs'] = M[f'r{n(w)}'].mean() - s.COST
    # Holm + gates
    sc = [n(w) for w in s.SCORED]; order = sorted(sc, key=lambda k: cells[k]['dif']['p']); run_ = 0
    for i, k in enumerate(order): run_ = max(run_, min(1, cells[k]['dif']['p'] * (len(sc) - i))); cells[k]['holm_p'] = run_
    mde = lambda k: 3.34 * pl[f'dif{k}'].std()
    out = []
    for k in sc:
        c = cells[k]; sgn = lambda *v: all(x > 0 for x in v)
        g = dict(diff=c['dif']['est'] > 0 and c['holm_p'] < .05, positive=c['abs']['lo'] > 0, halves=sgn(*(h['dif'] for h in c['halves'])), placebo=c['placebo_pct'] >= 95,
                 sensitivity=sgn(c['dif']['est'], c['sens']['slowforeign_dif'], c['sens']['cost2x_abs'], c['sens']['slowforeign_abs']))
        g = {a: bool(b) for a, b in g.items()}
        v = 'validated' if all(g.values()) else 'null' if c['dif']['hi'] < .10 else 'underpowered'
        out.append(dict(name=f'{k} sigma minus 0.6 sigma, net % a trade', n=len(X), est=c['dif']['est'], lo=c['dif']['lo'], hi=c['dif']['hi'], p=c['dif']['p'], holm_p=c['holm_p'], mde=mde(k), bar=.10, gates=g, verdict=v))
    vs = {x['verdict'] for x in out}; verdict = 'validated' if 'validated' in vs else 'null' if vs == {'null'} else 'underpowered'
    if not ok: verdict = 'context'
    sha = os.popen('git log --diff-filter=A --format=%h -- forge/YIELD_SPREAD_STOP_WIDTH_PREREG.md').read().strip()
    res = dict(id='yield-spread-stop-width', verdict=verdict, ranAt=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'), seed=s.SEED, B=s.B, shifts=s.SHIFTS,
        prereg='forge/YIELD_SPREAD_STOP_WIDTH_PREREG.md', preregCommit=sha, branch='claude/eager-rubin-u9sbo5', window=[s.START, s.END], n=len(X), months=int(X['in'].dt.to_period('M').nunique()), openAtCut=drop,
        dropped=sum(map(len, T.values())) - len(X), pipelineCheck=dict(ok=bool(ok), **check), cells=out, detail=cells)
    clean = lambda o: {k: clean(v) for k, v in o.items()} if isinstance(o, dict) else [clean(v) for v in o] if isinstance(o, list) else bool(o) if isinstance(o, np.bool_) else round(float(o), 5) if isinstance(o, (float, np.floating)) else int(o) if isinstance(o, np.integer) else o
    os.makedirs(s.OUT, exist_ok=True); json.dump(clean(res), open(f'{s.OUT}/results.json', 'w'), indent=1)
    Y = X.copy(); Y['in'] = Y['in'].dt.date; Y['out'] = Y['out'].dt.date; Y.round(4).to_csv(f'{s.OUT}/trades.csv', index=False)
    print('pipeline check', clean(check), ok); print(verdict, 'n', len(X), 'months', res['months'])
    for k, c in cells.items():
        d = c['dif'] or dict(est=0, lo=0, hi=0); a = c['abs']
        print(f"{k:>4} net {a['est']:+.3f} [{a['lo']:+.3f},{a['hi']:+.3f}] dif {d['est']:+.3f} [{d['lo']:+.3f},{d['hi']:+.3f}] holm {c.get('holm_p', float('nan')):.2f} stop {c['stopped']:.0%} win {c['win']:.0%} PF {c['pf']:.2f} dd {c['maxdd']:.1f} worst {c['worst']:.2f} R {c['mean_R'] or 0:+.3f} halves {[round(h['dif'], 3) for h in c['halves']]} abs {[round(h['abs'], 3) for h in c['halves']]} plac {c['placebo_pct']:.0f} mirror {c['mirror_abs']:+.3f} fin {c['sens']['with_financing_abs']:+.3f} slow {c['sens']['slowforeign_abs']:+.3f}/{c['sens']['slowforeign_dif']:+.3f}")
    for x in out: print(x['name'], x['verdict'], x['gates'])


def posthoc(data, s):
    """Amendment A1, after results: descriptive only. Later foreign prints; and prints entering on their publication day."""
    f = f'{s.OUT}/results.json'; res = json.load(open(f)); lag = []
    for e in (0, 3, 5, 8, 12, 16):
        _, T, _ = PT = s.load(data, fo_extra=e); X = s.table(PT[0], T)
        lag.append(dict(extra_days=e, n=len(X), **{k: round(v, 3) for k, v in s.stats(X).items() if k in ('abs0.6', 'abs1', 'abs2', 'dif1', 'dif2')}))
    PS, T, _ = s.load(data, us_known='aspublished'); X = s.table(PS, T); pl = s.placebo(PS, T); b = f'r{s.name(s.BASE)}'; w = {}
    for q in s.WIDTHS:
        c = f'r{s.name(q)}'; r = X[c] - s.COST
        w[s.name(q)] = dict(abs=s.boot(X, lambda t: t[c] - s.COST), dif=s.boot(X, lambda t: t[c] - t[b]), win=(r > 0).mean(), stopped=(X[f't{s.name(q)}'] < X.tnone).mean(), placebo_pct=(pl[f'abs{s.name(q)}'] < r.mean()).mean() * 100)
    T0 = pd.read_csv(f'{s.OUT}/trades.csv'); d = (T0.r1 - T0['r0.6']).sort_values()
    rd = lambda o: {k: rd(v) for k, v in o.items()} if isinstance(o, dict) else round(float(o), 4)
    res['posthoc'] = dict(note='A1, POST-HOC: descriptive, cannot promote', foreignLag=lag, asPublished=dict(n=len(X), months=int(X['in'].dt.to_period('M').nunique()), widths=rd(w)), oneSigmaWithoutTop3=round(float(d[:-3].mean()), 4))
    json.dump(res, open(f, 'w'), indent=1); print(json.dumps(res['posthoc']))
