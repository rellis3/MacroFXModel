"""python score.py power -> reads coin-toss files only.   python score.py final -> registered gates (forge/SWING_RETRACE_TIMEFRAMES_PREREG.md section 4)."""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import pickle, json, datetime, subprocess
from math import erfc, sqrt
B = 2000; pv = lambda z: erfc(abs(z)/sqrt(2)); CN = {0: 'FX', 1: 'GOLD', 2: 'indices'}; GN = ['Asia+late, against trend', 'Asia+late, with trend', 'London+NY, against trend', 'London+NY, with trend']
def loadall(k):
    R = [pickle.load(open(CACHE/f'{k}_{s}.pkl', 'rb')) for s in INST]; return np.stack([np.stack(r['S']) for r in R]).astype(np.float64), R      # market, draw, source, month, group, stat
def shares(S): return S[..., 108:114]/S[..., 114:115]
def power():
    S, R = loadall('null'); P = np.stack([np.array(r['P']) for r in R]).sum(0)      # draw, source, 72
    T = S.sum((0, 3, 4)); out = {}
    for i, s in enumerate(SRC):
        t = turn(T[:, i])[0]; b = bounce(T[:, i])[0]; p1 = turn(P[:, i, :36])[0]; p2 = turn(P[:, i, 36:])[0]
        n = T[:, i, 114].mean(); tch = T[:, i, 36:96].reshape(-1, 6, 10)[:, :, 7].sum(1).mean()
        out[s] = {'n': n, 'touches': tch, 'turn_mean': t.mean(), 'turn_sd': t.std(ddof=1), 'bounce_mean': b.mean(), 'bounce_sd': b.std(ddof=1), 'plant1': float(p1.mean()), 'plant2': float(p2.mean())}
        print(s, f"n {n:,.0f} fib touches {tch:,.0f} | turn {t.mean():.4f} sd {t.std(ddof=1):.4f} mde {3.8*t.std(ddof=1):.3f} plant 1% {p1.mean():.3f} 2% {p2.mean():.3f} | bounce {b.mean()*100:+.3f} sd {b.std(ddof=1)*100:.3f} mde {380*b.std(ddof=1):.2f} pts")
        print('    already gone', shares(T[:, i]).mean(0).round(2), 'reach', reach(T[:, i]).mean(0).round(3), 'per-fib bounce', bounce(T[:, i])[2].mean(0).round(3))
    json.dump(out, open(OUT/'power.json', 'w'), indent=1)
def boot(X, rng):      # months x stats -> B resampled sums (months shared by all markets)
    X = X[X[:, 114] > 0]; W_ = rng.multinomial(len(X), np.ones(len(X))/len(X), B).astype(float); return W_@X, len(X)
def final():
    N, _ = loadall('null'); A, RR = loadall('real'); A = A[:, 0]; bars = json.load(open(ROOT/'scripts/swing-retrace-timeframes/bars.json')); rng = np.random.default_rng(SEED); cells = []; dis = []; desc = {}; nd = N.shape[1]
    cl = np.array([CLS[s] for s in INST])
    for i, s in enumerate(SRC):
        X = A[:, i].sum((0, 2)); S = X.sum(0); bs, nm = boot(X, rng); nS = N[:, :, i].sum((0, 2, 3)); early, late = X[:SPLIT_M].sum(0), X[SPLIT_M:].sum(0); nE, nL = N[:, :, i, :SPLIT_M].sum((0, 2, 3)), N[:, :, i, SPLIT_M:].sum((0, 2, 3))
        for q, f, ref in (('turn', turn, 1.0), ('bounce', bounce, 0.0)):
            e, bb, nn = float(f(S)[0]), f(bs)[0], f(nS)[0]; se = float(max(bb.std(), nn.std(ddof=1))); z = (e - nn.mean())/se; bar = bars[q][s] if q == 'turn' else bars['bounce']
            cells.append({'name': f'{q}-{s}', 'q': q, 'src': s, 'n': int(S[114]) if q == 'turn' else int(S[36:96].reshape(6, 10)[:, 7].sum()), 'est': e, 'lo': e - 1.96*se, 'hi': e + 1.96*se, 'null_mean': float(nn.mean()), 'null_sd': float(nn.std(ddof=1)), 'boot_sd': float(bb.std()), 'null_pct': float((nn < e).mean()*100),
                          'mde': 3.8*se, 'bar': bar, 'ref': ref, 'z': float(z), 'p': pv(z), 'halves': [float(f(early)[0]), float(f(late)[0])], 'halves_null': [float(f(nE)[0].mean()), float(f(nL)[0].mean())]})
            # decomposition, never a pass: each fib, each class, each session x trend group; all centred on the same cut of the coin-toss copies
            def add(kind, nme, val, bv, nv, ev, lv, en, ln):
                se_ = max(np.nanstd(bv), nv.std(ddof=1)); z_ = (val - nv.mean())/se_; dis.append({'src': s, 'test': q, 'cut': kind, 'name': nme, 'est': float(val), 'chance': float(nv.mean()), 'se': float(se_), 'z': float(z_), 'p': pv(z_), 'early': float(ev - en.mean()), 'late': float(lv - ln.mean())})
            pf, pb, pn = f(S)[1], f(bs)[1], f(nS)[1]; pe, pl, ne, nl = f(early)[1], f(late)[1], f(nE)[1], f(nL)[1]
            for k in range(6): add('fib', f'{FIBS[k]:g}', pf[k], pb[:, k], pn[:, k], pe[k], pl[k], ne[:, k], nl[:, k])
            for kind, names, get, getn in (('class', [CN[c] for c in range(3)], lambda k: A[cl == k][:, i].sum((0, 2)), lambda k: N[cl == k][:, :, i].sum((0, 3))), ('group', GN, lambda k: A[:, i, :, k].sum(0), lambda k: N[:, :, i, :, k].sum(0))):
                for k, nme in enumerate(names):
                    x, y = get(k), getn(k); add(kind, nme, f(x.sum(0))[0], f(boot(x, rng)[0])[0], f(y.sum(1))[0], f(x[:SPLIT_M].sum(0))[0], f(x[SPLIT_M:].sum(0))[0], f(y[:, :SPLIT_M].sum(1))[0], f(y[:, SPLIT_M:].sum(1))[0])
        r, rb, rn = reach(S), reach(bs), reach(nS); b = bounce(S); bn = bounce(nS)[2]; t = turn(S)
        md = np.median([x['med'][0][i] for x in RR], 0)
        desc[s] = {'months': nm, 'legs': int(S[114]), 'new_extreme_share': float(S[115]/S[114]), 'new_extreme_chance': float((nS[:, 115]/nS[:, 114]).mean()), 'median_size_daymoves': float(md[0]), 'median_wait_min': float(md[2]), 'median_dep0': float(md[3]), 'median_life_min': float(md[4]),
                   'drop': {k: int(sum(x['drop'][0][i][k] for x in RR)) for k in RR[0]['drop'][0][i]},
                   'fibs': [{'fib': float(FIBS[k]), 'already_gone': float(shares(S)[k]), 'reach': float(r[k]), 'reach_se': float(max(rb[:, k].std(), rn[:, k].std(ddof=1))), 'reach_chance': float(rn[:, k].mean()), 'turn_ratio': float(t[1][k]), 'bounce': float(b[2][k]), 'bounce_neighbours': float(b[2][k] - b[1][k]), 'bounce_chance': float(bn[:, k].mean())} for k in range(6)]}
    o = sorted(cells, key=lambda c: c['p']); run_ = 0
    for k, c in enumerate(o): run_ = max(run_, min(1, c['p']*(len(o) - k))); c['holm'] = run_
    for c in cells:
        g = c['gates'] = {'holm': c['holm'] < .05, 'above_control': c['est'] > c['null_mean'], 'bar_whole_interval': c['lo'] >= c['bar'], 'halves': all(h > n for h, n in zip(c['halves'], c['halves_null']))}
        c['verdict'] = 'validated' if all(g.values()) else 'null' if c['hi'] < c['bar'] and c['mde'] <= c['bar'] - c['ref'] else 'underpowered'
    d = sorted(dis, key=lambda x: x['p']); km = max([k + 1 for k, x in enumerate(d) if x['p'] <= .10*(k + 1)/len(d)], default=0)
    for k, x in enumerate(d): x['survives'] = bool(k < km and x['early']*x['late'] > 0)
    J = {'id': 'swing-retrace-timeframes', 'ranAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'seed': SEED, 'B': B, 'coinTossDraws': nd, 'prereg': 'forge/SWING_RETRACE_TIMEFRAMES_PREREG.md', 'preregCommit': subprocess.check_output(['git', 'log', '-1', '--diff-filter=A', '--format=%H', '--', 'forge/SWING_RETRACE_TIMEFRAMES_PREREG.md'], cwd=ROOT, text=True).strip(), 'branch': 'main', 'dataEnd': '2026-12-22', 'cells': cells, 'sources': desc, 'decomposition': dis}
    json.dump(J, open(OUT/'results.json', 'w'), indent=1)
    for c in cells: print(f"{c['name']:16s} n {c['n']:>9,} est {c['est']:+.4f} [{c['lo']:+.4f}, {c['hi']:+.4f}] control {c['null_mean']:+.4f} mde {c['mde']:.4f} bar {c['bar']} z {c['z']:+.2f} holm {c['holm']:.3f} halves {np.round(c['halves'], 4).tolist()} {c['gates']} {c['verdict']}")
    print('decomposition cells', len(dis), 'survive', [(x['src'], x['test'], x['name'], round(x['est'], 4), round(x['chance'], 4), round(x['z'], 2)) for x in d if x['survives']])
    for s, x in desc.items(): print(s, {k: v for k, v in x.items() if k != 'fibs'}); print(pd.DataFrame(x['fibs']).round(3).to_string(index=False))
if __name__ == '__main__': psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); {'power': power, 'final': final}[sys.argv[1]]()
