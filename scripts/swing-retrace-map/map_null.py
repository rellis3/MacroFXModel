"""Amendment A1: the depth map beside its proper chance rate (sign-flipped returns), because 1-depth is biased by M15 closes overshooting the exits."""
import sys,json; sys.path.insert(0,__file__.rsplit('/',1)[0]); from score import *
R_=(50,61.8,78.6,100)
def tab(fl):
    o=[]
    for th in THETAS:
        D=allrun(th,fl)[2]
        for x in DEC:
            k=D[D.x==x]; o.append([k.y.mean(),*[(k.maxd>=r).mean() for r in R_],(k.maxd-k.dep).clip(lower=0).median(),k.wait.median()/4,len(k)])
    return o
def null(d): return tab(flips(d))
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: N=np.array(list(ex.map(null,range(40))))
    a=np.array(tab(None)); rows=[]
    for i in range(24):
        th,x=THETAS[i//8],DEC[i%8]; r={'theta':th,'depth':x,'n':int(a[i,7]),'resume':a[i,0],'chance':N[:,i,0].mean(),'chance_sd':N[:,i,0].std(),'further_median':a[i,5],'hours_median':a[i,6]}
        for k,v in enumerate(R_):
            if v>x: r[f'reach{v}']=a[i,1+k]; r[f'reach{v}_chance']=N[:,i,1+k].mean()
        rows.append(r); print(th,x,r['n'],f"resume {100*a[i,0]:.1f} chance {100*r['chance']:.1f} (sd {100*r['chance_sd']:.1f})",' '.join(f"r{v} {100*a[i,1+k]:.0f}/{100*r[f'reach{v}_chance']:.0f}" for k,v in enumerate(R_) if v>x),f"further {a[i,5]:.0f} hrs {a[i,6]:.0f}")
    (OUT/'map_vs_chance.json').write_text(json.dumps(rows,indent=1,default=float))
