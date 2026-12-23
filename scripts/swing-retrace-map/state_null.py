"""Amendment A1 (post-hoc, can only demote): the same state gaps on sign-flipped returns, where no state effect can exist."""
import sys,json; sys.path.insert(0,__file__.rsplit('/',1)[0]); from score import *
def gaps(d):
    fl=flips(d); out=[]
    for th in THETAS:
        D=allrun(th,fl)[2]; D=D[np.isfinite(D[['trend','vr','mom','speed']]).all(axis=1)]; ex=(D.y-(1-D.dep/100)).to_numpy(); ea=(D.t<SPLIT).to_numpy(); g=[]
        for c in STATE.values():
            l,u=D[c][ea].quantile([1/3,2/3]); g.append(ex[D[c]>=u].mean()-ex[D[c]<=l].mean())
        h=D.hour.to_numpy(); s=(h>=7)&(h<21); up=(D.up==1).to_numpy(); out.append(g+[ex[s].mean()-ex[~s].mean(),ex[up].mean()-ex[~up].mean()])
    return out
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: R=np.array(list(ex.map(gaps,range(40))))
    J=json.load(open(OUT/'results.json')); rows=[]
    for i,r in enumerate(J['scales']):
        for k,s in enumerate(r['states']):
            n=R[:,i,k]; z=(s['gap']-n.mean())/max(s['se'],n.std()); rows.append({'theta':s['theta'],'state':s['state'],'gap':s['gap'],'chance_gap':n.mean(),'chance_sd':n.std(),'excess':s['gap']-n.mean(),'z':z,'p':erfc(abs(z)/sqrt(2)),
              'early':s['early']-n.mean(),'late':s['late']-n.mean()})
    o=sorted(rows,key=lambda s:s['p']); km=max([k+1 for k,s in enumerate(o) if s['p']<=.10*(k+1)/len(o)],default=0)
    for k,s in enumerate(o): s['survives']=bool(k<km and s['early']*s['late']>0)
    (OUT/'state_vs_chance.json').write_text(json.dumps(rows,indent=1,default=float))
    for s in rows: print(s['theta'],f"{s['state']:28s} gap {100*s['gap']:+.1f} chance {100*s['chance_gap']:+.1f} (sd {100*s['chance_sd']:.1f}) excess {100*s['excess']:+.1f}pp z {s['z']:+.2f} halves {100*s['early']:+.1f}/{100*s['late']:+.1f} {s['survives']}")
