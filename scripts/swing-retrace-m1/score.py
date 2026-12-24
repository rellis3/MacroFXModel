"""Registered scoring for swing-retrace-m1. Gates: forge/SWING_RETRACE_M1_PREREG.md section 4.
  python score.py A   -> pullbacks (Q1-Q3), writes partA.json
  python score.py B   -> clustered levels (Q4-Q5), writes partB.json
  python score.py final -> Holm over the 16 cells, verdicts, results.json"""
import sys, json, pickle, subprocess, datetime
from math import erfc, sqrt
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent)); from lib import *
import psutil
B = 2000
BARS = json.load(open(ROOT/'scripts/swing-retrace-m1/bars.json'))      # the pass bars registered in prereg section 5
CN = {0: 'FX', 1: 'GOLD', 2: 'indices'}
def pv(z): return erfc(abs(z)/sqrt(2))

def cell(q, name, n, est, boot_sd, null, null_sd, bar, ref, halves, extra=None):
    se = max(boot_sd, null_sd); z = (est - null)/se
    c = {'name': name, 'q': q, 'n': int(n), 'est': est, 'lo': est - 1.96*se, 'hi': est + 1.96*se, 'null_mean': null, 'null_sd': null_sd, 'boot_sd': boot_sd, 'mde': 3.8*se, 'bar': bar, 'ref': ref, 'z': z, 'p': pv(z), 'halves': halves}
    c.update(extra or {}); return c

def wboot(mon, rng):
    u, ix = np.unique(mon, return_inverse=True); W = rng.multinomial(len(u), np.ones(len(u))/len(u), B).astype(float)
    def f(a): return W@np.stack([np.bincount(ix, a[:, k], len(u)) for k in range(a.shape[1])], 1)
    return f, len(u)

def turn_cols(m, w=1.5, g0=2.0, g1=5.0):
    g = lambda a: (m >= a).astype(np.float32); cols = []
    for f in FIBS: cols += [g(f - w), g(f - w) - g(f + w), g(f - g1), g(f - g1) - g(f - g0), g(f + g0), g(f + g0) - g(f + g1)]
    return np.column_stack(cols)
def turn_from(S, w=1.5, g0=2.0, g1=5.0):
    S = S.reshape(-1, len(FIBS), 6); O = S[:, :, 1]; X = S[:, :, 0]*(S[:, :, 3]/S[:, :, 2] + S[:, :, 5]/S[:, :, 4])/2*(2*w/(g1 - g0)); return O.sum(1)/X.sum(1), O/X

def partA(th):
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    i = THETAS.index(th); N = [r[i] for r in pickle.load(open(OUT/'null_draws.pkl', 'rb'))]; nu = lambda k: np.array([r[k] for r in N])
    rng = np.random.default_rng([SEED, int(th*10)]); Es, Fs, Ds, nt = [], [], [], 0
    for s in INST:
        E, f, D = run(s, th); Es.append(E); Fs.append(f); Ds.append(D); nt += E.attrs['ntot']
    out, (E, fr, D) = summarise(th, Es, Fs, Ds, nt, plant=False, keep=True); del Es, Fs, Ds
    mon = (E.t.dt.year*12 + E.t.dt.month).to_numpy(); ok = E.res.isin([0, 1]).to_numpy(); early = (E.t < SPLIT_H).to_numpy(); cells = []
    res = {'theta': th, 'new_extremes': int(nt), 'pullbacks_10pct_plus': int(ok.sum()), 'dropped_open_at_end': int((E.res == -1).sum()), 'dropped_both_ends_one_minute': int((E.res == 2).sum())}
    # Q1
    m = E.maxd[ok].to_numpy(); C = turn_cols(m); est, per = turn_from(C.sum(0, dtype=float)[None]); assert abs(est[0] - out['turn']) < 1e-6
    f_, nm = wboot(mon[ok], rng); bs, pb = turn_from(f_(C)); h = [float(turn_from(C[k].sum(0, dtype=float)[None])[0][0]) for k in (early[ok], ~early[ok])]
    nl = nu('turn'); cells.append(cell('Q1', f'turn-{th:g}', ok.sum(), float(est[0]), float(bs.std()), float(nl.mean()), float(nl.std(ddof=1)), BARS['turn'][f'{th:g}'], 1.0, h, {'null_pct': float((nl < est[0]).mean()*100)}))
    res['months'] = nm; nf = nu('turn_f'); nb = nu('gap_f'); lvn = nu('lvl_f')
    # all-depth scan: the same statistic at every half point; fibs against centres more than 3 points from any fib
    sm = np.sort(m); at = lambda x: len(sm) - np.searchsorted(sm, x, 'left'); xs = np.arange(20, 93.01, .5)
    sc = np.array([(at(x-1.5) - at(x+1.5))/(at(x-1.5)*(((at(x-5)-at(x-2))/at(x-5)) + ((at(x+2)-at(x+5))/at(x+2)))/2) for x in xs]); far = np.abs(xs[:, None] - FIBS[None]).min(1) > 3
    res['scan'] = {'depth': xs.tolist(), 'ratio': sc.tolist(), 'other_depths_mean': float(sc[far].mean()), 'other_depths_sd': float(sc[far].std(ddof=1)), 'other_depths_range': [float(sc[far].min()), float(sc[far].max())]}
    # Q2
    w = (fr >= 0).astype(np.float32); v0 = np.where(fr < 0, 0, fr).astype(np.float32); iz = [k*5 + 2 for k in range(6)]; fl = [[k*5 + q for q in (0, 1, 3, 4)] for k in range(6)]
    def gap(n, d): r = n/d; return np.stack([r[:, iz[k]] - r[:, fl[k]].mean(1) for k in range(6)], 1)
    f2, _ = wboot(mon, rng); g = gap(v0.sum(0, dtype=float)[None], w.sum(0, dtype=float)[None])[0]; assert abs(g.mean() - out['gap']) < 1e-6
    gb = gap(f2(v0), f2(w)); h = [float(gap(v0[k].sum(0, dtype=float)[None], w[k].sum(0, dtype=float)[None]).mean()) for k in (early, ~early)]
    nl = nu('gap'); cells.append(cell('Q2', f'bounce-{th:g}', w[:, iz].sum(), float(g.mean()), float(gb.mean(1).std()), float(nl.mean()), float(nl.std(ddof=1)), BARS['bounce'], 0.0, h, {'null_pct': float((nl < g.mean()).mean()*100)}))
    lv = (v0.sum(0, dtype=float)/w.sum(0, dtype=float))[iz]
    res['per_fib'] = [{'fib': float(f), 'turn_ratio': float(per[0, k]), 'turn_chance': float(nf[:, k].mean()), 'turn_z': float((per[0, k] - nf[:, k].mean())/max(pb[:, k].std(), nf[:, k].std(ddof=1))), 'bounce': float(lv[k]), 'bounce_chance': float(lvn[:, k].mean()),
                       'gap': float(g[k]), 'gap_z': float((g[k] - nb[:, k].mean())/max(gb[:, k].std(), nb[:, k].std(ddof=1)))} for k, f in enumerate(FIBS)]
    cl = E.inst.map(CLS).to_numpy(); res['by_class'] = []
    for q in (0, 1, 2):
        k = cl == q; gg = gap(v0[k].sum(0, dtype=float)[None], w[k].sum(0, dtype=float)[None]).mean(); O, X = turn_ratio(m[k[ok]]); res['by_class'].append({'class': CN[q], 'n': int(k[ok].sum()), 'turn_ratio': float(O.sum()/X.sum()), 'bounce_gap': float(gg)})
    del C, w, v0
    # Q3
    T, _ = skill(D); tm = (T.t.dt.year*12 + T.t.dt.month).to_numpy(); f3, nm3 = wboot(tm, rng); S = f3(T[['b0', 'b1', 'b2']].to_numpy()); sk = lambda k: 1 - T.b2[k].mean()/T.b1[k].mean()
    a = (T.t < SPLIT_T).to_numpy(); nl = nu('skill'); est = 1 - T.b2.mean()/T.b1.mean(); assert abs(est - out['skill']) < 1e-9
    cells.append(cell('Q3', f'state-{th:g}', len(T), float(est), float((1 - S[:, 2]/S[:, 1]).std()), float(nl.mean()), float(nl.std(ddof=1)), BARS['skill'], 0.0, [float(sk(a)), float(sk(~a))], {'null_pct': float((nl < est).mean()*100)}))
    res['skill_vs_depth_only'] = {'est': float(1 - T.b2.mean()/T.b0.mean()), 'chance': float(nu('skill0').mean()), 'months_scored': nm3}
    # state cells, centred on the coin-toss draws
    Dd, ex, M = state_gaps(D); dm = (Dd.t.dt.year*12 + Dd.t.dt.month).to_numpy(); ea = (Dd.t < SPLIT).to_numpy(); ns = nu('state'); st = []
    f4, _ = wboot(dm, rng)
    for k, (t_, b_) in enumerate(M):
        X = np.column_stack([ex*t_, t_, ex*b_, b_]).astype(float); Q = f4(X); bg = Q[:, 0]/Q[:, 1] - Q[:, 2]/Q[:, 3]; gp = ex[t_].mean() - ex[b_].mean(); c0, s0 = ns[:, k].mean(), ns[:, k].std(ddof=1); se = max(bg.std(), s0); z = (gp - c0)/se
        st.append({'theta': th, 'state': STATE_NAMES[k], 'gap': float(gp), 'chance_gap': float(c0), 'excess': float(gp - c0), 'se': float(se), 'z': float(z), 'p': pv(z), 'early': float(ex[t_ & ea].mean() - ex[b_ & ea].mean() - c0), 'late': float(ex[t_ & ~ea].mean() - ex[b_ & ~ea].mean() - c0)})
    res['states'] = st
    mp, nmap = out['map'], nu('map'); res['map'] = [{'depth': float(x), 'n': int(mp[k, 7]), 'new_extreme': float(mp[k, 0]), 'chance': float(nmap[:, k, 0].mean()), 'chance_sd': float(nmap[:, k, 0].std(ddof=1)), 'geometry': float(mp[k, 8]),
        **{f'reach{r:g}': float(mp[k, 1+q]) for q, r in enumerate(REACH) if r > x}, **{f'reach{r:g}_chance': float(nmap[:, k, 1+q].mean()) for q, r in enumerate(REACH) if r > x}, 'further_median': float(mp[k, 5]), 'hours_median': float(mp[k, 6])} for k, x in enumerate(DEC)]
    return res, cells

def partB():
    import clusters as K
    R = pickle.load(open(DATA/'clusters_real.pkl', 'rb')); rng = np.random.default_rng([SEED, 21]); cells, dis, desc = [], [], {}
    for src in K.SRC:
        v = K.stats(R, src, 'prod', 0, rng, B)
        desc[src] = v
        k2 = np.array(v['sd_turn_ratio_k'])*np.sqrt(1 + 1/K.K); cells.append(cell('Q4', f'cluster-turn-{src}', v['pivots'], v['turn_ratio'][0], v['boot_sd_turn_ratio'][0], 1.0, float(k2[0]), BARS['cturn'], 1.0, [x[0] for x in v['halves_turn_ratio']], {'null_pct': v['turn_pct_of_shifts'][0], 'share_near_level': v['hit'][0], 'share_near_shifted': v['placebo_hit'][0]}))
        k3 = np.array(v['sd_bounce_k'])*np.sqrt(1 + 1/K.K); cells.append(cell('Q5', f'cluster-bounce-{src}', v['touches'], v['bounce_gap'][0], v['boot_sd_bounce_gap'][0], 0.0, float(k3[0]), BARS['cbounce'], 0.0, [x[0] for x in v['halves_bounce_gap']], {'null_pct': v['bounce_pct_of_shifts'][0], 'bounce': v['bounce'][0], 'bounce_shifted': v['placebo_bounce'][0]}))
        for grp in ('c1', 'c2', 'c3to5', 'c6plus'):
            u = K.stats(R, src, grp, 0, rng, B)
            for q, key, ref, hk, bk, sk in (('turn', 'turn_ratio', 1.0, 'halves_turn_ratio', 'boot_sd_turn_ratio', 'sd_turn_ratio_k'), ('bounce', 'bounce_gap', 0.0, 'halves_bounce_gap', 'boot_sd_bounce_gap', 'sd_bounce_k')):
                se = max(u[bk][0], u[sk][0]*np.sqrt(1 + 1/K.K)); z = (u[key][0] - ref)/se; dis.append({'source': src, 'count': grp, 'test': q, 'n': u['pivots'] if q == 'turn' else int(u['touches']), 'est': u[key][0], 'ref': ref, 'se': se, 'z': z, 'p': pv(z), 'early': u[hk][0][0] - ref, 'late': u[hk][1][0] - ref})
        desc[src + '|theta1'] = K.stats(R, src, 'prod', 1, rng, B)
        desc[src + '|class'] = {CN[q]: (lambda x: {'turn_ratio': x['turn_ratio'][0], 'turn_sd': max(x['boot_sd_turn_ratio'][0], x['sd_turn_ratio_k'][0]), 'bounce_gap': x['bounce_gap'][0], 'bounce_sd': max(x['boot_sd_bounce_gap'][0], x['sd_bounce_k'][0]), 'share_near_level': x['hit'][0]})(K.stats(R, src, 'prod', 0, rng, B, syms=[s for s in INST if CLS[s] == q])) for q in (0, 1, 2)}
    return cells, dis, desc

def bh(L, q=.10):
    o = sorted(L, key=lambda s: s['p']); km = max([k + 1 for k, s in enumerate(o) if s['p'] <= q*(k + 1)/len(o)], default=0)
    for k, s in enumerate(o): s['survives'] = bool(k < km and s['early']*s['late'] > 0)

if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); step = sys.argv[1]; jd = lambda x: x.item() if hasattr(x, 'item') else str(x)
    if step == 'A':
        r = []
        with ProcessPoolExecutor(1, max_tasks_per_child=1) as ex: r = list(ex.map(partA, THETAS))
        json.dump({'scales': [x[0] for x in r], 'cells': [c for x in r for c in x[1]]}, open(OUT/'partA.json', 'w'), indent=1, default=jd)
    elif step == 'B':
        c, d, e = partB(); json.dump({'cells': c, 'counts': d, 'desc': e}, open(OUT/'partB.json', 'w'), indent=1, default=jd)
    else:
        A = json.load(open(OUT/'partA.json')); Bb = json.load(open(OUT/'partB.json')); cells = A['cells'] + Bb['cells']; assert len(cells) == 16
        o = sorted(cells, key=lambda c: c['p']); run_ = 0
        for k, c in enumerate(o): run_ = max(run_, min(1, c['p']*(len(o) - k))); c['holm'] = run_
        for c in cells:
            g = c['gates'] = {'holm': c['holm'] < .05, 'above_control': c['est'] > c['null_mean'] and (c['q'] in ('Q1', 'Q2', 'Q3') or c['null_pct'] > 95), 'bar': c['est'] >= c['bar'], 'halves': all(x > c['null_mean'] for x in c['halves'])}
            c['verdict'] = 'validated' if all(g.values()) else 'null' if c['hi'] < c['bar'] and c['mde'] <= c['bar'] - c['ref'] else 'underpowered'
        st = [s for r in A['scales'] for s in r['states']]; bh(st); bh(Bb['counts'])
        fam = {'swing-retrace-m1-wick': ('Q1', 'Q2'), 'swing-retrace-m1-state': ('Q3',), 'swing-retrace-m1-cluster': ('Q4', 'Q5')}
        led = {k: sorted({c['verdict'] for c in cells if c['q'] in q}) for k, q in fam.items()}
        git = lambda *a: subprocess.check_output(['git', *a], cwd=ROOT, text=True).strip()
        J = {'id': 'swing-retrace-m1', 'ranAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'seed': SEED, 'B': B, 'prereg': 'forge/SWING_RETRACE_M1_PREREG.md', 'preregCommit': json.load(open(OUT/'prereg_commit.json'))['sha'], 'branch': 'main', 'dataEnd': '2026-12-22',
             'ledger': led, 'cells': cells, 'scales': A['scales'], 'cluster_counts': Bb['counts'], 'cluster_desc': Bb['desc']}
        json.dump(J, open(OUT/'results.json', 'w'), indent=1, default=jd)
        for c in cells: print(f"{c['name']:26s} n {c['n']:>9,} est {c['est']:+.4f} [{c['lo']:+.4f}, {c['hi']:+.4f}] control {c['null_mean']:+.4f} pct {c.get('null_pct', 0):.0f} mde {c['mde']:.4f} bar {c['bar']} z {c['z']:+.2f} holm {c['holm']:.3f} halves {np.round(c['halves'], 4).tolist()} {c['gates']} {c['verdict']}")
