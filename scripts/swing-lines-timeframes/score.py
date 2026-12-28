"""python score.py power -> coin-toss files only.   python score.py final -> registered gates (forge/SWING_LINES_TIMEFRAMES_PREREG.md section 4)."""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import pickle, json, datetime, subprocess
from math import erfc, sqrt
BT = 2000; pv = lambda z: erfc(abs(z)/sqrt(2)); CN = {0: 'FX', 1: 'GOLD', 2: 'indices'}; STEM = 'SWING_LINES_TIMEFRAMES'
CLN = np.array([CLS[s] for s in INST])
def loadall(k):      # class x draw x kind x tf x month x group x stat (markets of a class summed as they load: nothing registered needs a single market)
    A = None; med = []; P = 0.
    for s in INST:
        r = pickle.load(open(CACHE/f'{k}_{s}.pkl', 'rb')); S = r['S'].astype(np.float64)
        if A is None: A = np.zeros((3, *S.shape))
        A[CLS[s]] += S; med.append(r['med']); P = P + np.array(r['P'])
    return A, med, P
def nof(q, S): return S[..., 0] if q == 'turn' else S[..., 11] + S[..., 21] if q == 'bounce' else S[..., 31]
def power():
    N_, _, P = loadall('null'); Tt = N_.sum((0, 4, 5)); out = {}
    for i, kd in enumerate(KINDS):
        for j, tf in enumerate(TFN):
            S = Tt[:, i, j]
            for q, f in TESTS.items():
                v = f(S); out[f'{q}-{kd}-{tf}'] = {'n': float(nof(q, S).mean()), 'mean': float(v.mean()), 'sd': float(v.std(ddof=1))}
            p1, p2 = turn(P[:, i, j, 0]).mean(), turn(P[:, i, j, 1]).mean(); out[f'turn-{kd}-{tf}'].update(plant1=float(p1), plant2=float(p2)); g = lambda q: out[f'{q}-{kd}-{tf}']
            print(f"{kd:5s} {tf:3s} turn n {g('turn')['n']:>9,.0f} {g('turn')['mean']:.3f} mde {3.9*g('turn')['sd']:.3f} plant {p1:.3f}/{p2:.3f} | bounce n {g('bounce')['n']:>9,.0f} {100*g('bounce')['mean']:+.2f} mde {390*g('bounce')['sd']:.2f} | flip n {g('flip')['n']:>9,.0f} {100*g('flip')['mean']:+.2f} mde {390*g('flip')['sd']:.2f} | bounce rate per line {np.round(pool(S).mean(0), 3)} flip {np.round(rates(S, 26).mean(0), 3)} touched {np.round((S[:, 41:46]/S[:, 36:41]).mean(0), 2)}")
    json.dump(out, open(OUT/'power.json', 'w'), indent=1)
def boot(X, rng):
    X = X[X[:, 46] > 0]; return rng.multinomial(len(X), np.ones(len(X))/len(X), BT).astype(float)@X, len(X)
def bh(L, q=.10):
    d = sorted(L, key=lambda x: x['p']); km = max([k + 1 for k, x in enumerate(d) if x['p'] <= q*(k + 1)/len(d)], default=0)
    for k, x in enumerate(d): x['survives'] = bool(k < km and x['early']*x['late'] > 0)
def final():
    N_, _, _ = loadall('null'); A, med, _ = loadall('real'); A = A[:, 0]; bars = json.load(open(ROOT/'scripts/swing-lines-timeframes/bars.json')); rng = np.random.default_rng(SEED); cells = []; dis = []; desc = {}
    for i, kd in enumerate(KINDS):
        for j, tf in enumerate(TFN):
            X = A[:, i, j].sum((0, 2)); Y = N_[:, :, i, j].sum((0, 3)); bs, nm = boot(X, rng); hv = lambda Z, ax: (Z.take(range(SPLIT_M), ax).sum(ax), Z.take(range(SPLIT_M, NM), ax).sum(ax))
            def stat(f, x, y, bx=None):
                e = float(f(x.sum(0))); bb = f(bx if bx is not None else boot(x, rng)[0]); nn = f(y.sum(1)); se = float(max(np.nanstd(bb), np.nanstd(nn, ddof=1))); z = (e - np.nanmean(nn))/se
                hx, hy = [float(f(v)) for v in hv(x, 0)], [float(np.nanmean(f(v))) for v in hv(y, 1)]; return e, float(np.nanmean(nn)), se, float(z), hx, hy, nn
            for q, f in TESTS.items():
                e, c, se, z, hx, hy, nn = stat(f, X, Y, bs); bar = bars[q][kd][tf] if q == 'turn' else c + bars[q]      # bounce, flip: 2 points above the coin-toss reading
                cells.append({'name': f'{q}-{kd}-{tf}', 'q': q, 'kind': kd, 'tf': tf, 'n': int(nof(q, X.sum(0))), 'est': e, 'lo': e - 1.96*se, 'hi': e + 1.96*se, 'null_mean': c, 'se': se, 'null_pct': float((nn < e).mean()*100), 'mde': 3.9*se, 'bar': bar, 'ref': c, 'z': z, 'p': pv(z), 'halves': hx, 'halves_null': hy})
                L = [('class', CN[k], A[k, i, j].sum(1), N_[k, :, i, j].sum(2)) for k in range(3)] + [('swings on the line', (GRP if kd == 'sr' else ['2 swings on it', '3', '4 or more'])[k], A[:, i, j, :, 2*k:2*k+2].sum((0, 2)), N_[:, :, i, j, :, 2*k:2*k+2].sum((0, 3))) for k in range(3)] + [('hours', w, A[:, i, j, :, k::2].sum((0, 2)), N_[:, :, i, j, :, k::2].sum((0, 3))) for k, w in enumerate(('Asia+late', 'London+NY'))]
                for cut, nme, x, y in L:
                    e, c, se, z, hx, hy, _ = stat(f, x, y); dis.append({'kind': kd, 'tf': tf, 'test': q, 'cut': cut, 'name': nme, 'n': int(nof(q, x.sum(0))), 'est': e, 'chance': c, 'se': se, 'z': z, 'p': pv(z), 'early': hx[0] - hy[0], 'late': hx[1] - hy[1]})
            for k, nme in ((6, 'touched within a day'), (16, 'touched later')):
                e, c, se, z, hx, hy, _ = stat(lambda S, k=k: gap(rates(S, k)), X, Y, bs); dis.append({'kind': kd, 'tf': tf, 'test': 'bounce', 'cut': 'age', 'name': nme, 'n': int(X.sum(0)[k + 5]), 'est': e, 'chance': c, 'se': se, 'z': z, 'p': pv(z), 'early': hx[0] - hy[0], 'late': hx[1] - hy[1]})
            S, Z = X.sum(0), Y.sum(1); m = np.median([x[0][5*i + j] for x in med], 0)
            desc[f'{kd}-{tf}'] = {'months': nm, 'lines': int(S[46]), 'bounce_rate': pool(S).tolist(), 'bounce_rate_chance': pool(Z).mean(0).tolist(), 'flip_rate': rates(S, 26).tolist(), 'flip_rate_chance': rates(Z, 26).mean(0).tolist(),
                                  'touched': (S[41:46]/S[36:41]).tolist(), 'touched_chance': (Z[:, 41:46]/Z[:, 36:41]).mean(0).tolist(), 'eligible': (S[36:41]/S[46]).tolist(), 'median_minutes_to_touch': float(m[2]), 'share_multi': float(m[1])}
    o = sorted(cells, key=lambda c: c['p']); run_ = 0
    for k, c in enumerate(o): run_ = max(run_, min(1, c['p']*(len(o) - k))); c['holm'] = run_
    for c in cells:
        g = c['gates'] = {'holm': c['holm'] < .05, 'above_control': c['est'] > c['null_mean'], 'bar_whole_interval': c['lo'] >= c['bar'], 'halves': all(h > n for h, n in zip(c['halves'], c['halves_null']))}
        c['verdict'] = 'validated' if all(g.values()) else 'null' if c['hi'] < c['bar'] and c['mde'] <= c['bar'] - c['ref'] else 'underpowered'
    bh(dis); git = lambda *a: subprocess.check_output(['git', *a], cwd=ROOT, text=True).strip()
    J = {'id': 'swing-lines-timeframes', 'ranAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'seed': SEED, 'B': BT, 'coinTossDraws': N_.shape[1], 'prereg': f'forge/{STEM}_PREREG.md', 'preregCommit': git('log', '-1', '--diff-filter=A', '--format=%H', '--', f'forge/{STEM}_PREREG.md'), 'branch': 'main', 'dataEnd': '2026-12-22', 'cells': cells, 'sources': desc, 'decomposition': dis}
    json.dump(J, open(OUT/'results.json', 'w'), indent=1)
    for c in cells: print(f"{c['name']:17s} n {c['n']:>9,} est {c['est']:+.4f} [{c['lo']:+.4f}, {c['hi']:+.4f}] control {c['null_mean']:+.4f} mde {c['mde']:.4f} bar {c['bar']} z {c['z']:+.2f} holm {c['holm']:.3f} halves {np.round(c['halves'], 4).tolist()} vs {np.round(c['halves_null'], 4).tolist()} {[k for k, v in c['gates'].items() if not v]} {c['verdict']}")
    s = [x for x in dis if x['survives']]; print('decomposition', len(dis), 'survive', len(s)); [print('  ', x['kind'], x['tf'], x['test'], x['cut'], x['name'], x['n'], round(x['est'], 4), round(x['chance'], 4), round(x['z'], 2)) for x in sorted(s, key=lambda x: x['p'])[:40]]
    for k, x in desc.items(): print(k, {a: np.round(b, 3).tolist() if isinstance(b, list) else b for a, b in x.items()})
if __name__ == '__main__': psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); {'power': power, 'final': final}[sys.argv[1]]()
