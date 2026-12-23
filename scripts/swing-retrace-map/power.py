"""Sign-flipped returns only: prints the noise in each registered statistic. Never reads a real-direction outcome."""
import sys,numpy as np,json
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
def one(d):
    fl=flips(d); out=[]
    for th in THETAS:
        E,fr,D=allrun(th,fl); E=E[E.resumed>=0]
        O,X=turn_ratio(E.maxd[E.maxd>0]); g,lv=bounce_gap(fr); T,_=skill(D)
        rng=np.random.default_rng([SEED,d,9]); pl=[]
        for h in (.02,.05):           # planted: extra chance of turning at each fib, smeared by the M15 close
            m=E.maxd.to_numpy().copy(); L=E['size'].to_numpy()
            for f in FIBS:
                w=(m>=f)&(rng.random(len(m))<h); m[w]=f-np.abs(rng.normal(size=w.sum()))*.5*(1/np.sqrt(96))/L[w]*100
            o,x=turn_ratio(m); pl.append(o.sum()/x.sum())
        out.append([len(E),O.sum()/X.sum(),*pl,g.mean(),1-T.b2.mean()/T.b0.mean(),1-T.b2.mean()/T.b1.mean(),(D.y-(1-D.dep/100)).mean(),*(O/X),*g,*lv])
    return out
if __name__=='__main__':
    one(0)
    N=int(sys.argv[1])
    with ProcessPoolExecutor(4) as ex: R=np.array(list(ex.map(one,range(N))))
    np.save(ROOT/'analysis/output/swing-retrace-map/null_draws.npy',R)
    for i,th in enumerate(THETAS):
        a=R[:,i]; print('theta',th,'episodes',a[:,0].mean())
        for k,nm in enumerate(['turn ratio','planted 2%','planted 5%','bounce gap','skill vs geom','skill vs geom+drift','resume-(1-d)'],1): print(f'  {nm:22s} mean {a[:,k].mean():+.4f} sd {a[:,k].std():.4f}')
        print('  per-fib ratio sd',a[:,8:14].std(0).round(3),' gap sd',a[:,14:20].std(0).round(4),'bounce lvl',a[:,20:26].mean(0).round(3))
