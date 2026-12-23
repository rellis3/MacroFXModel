"""swing-retrace-map engine. Everything is measured on the M15 CLOSE path: no highs, lows or wicks are used anywhere.
A leg A->B: zigzag with reversal theta x sigma_d. An episode opens at every running extreme B of a confirmed leg and ends when a
close passes B (resumed) or passes A (full retrace). Depth = share of |B-A| given back. All state is known at the bar used."""
import numpy as np, pandas as pd
from numba import njit
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT/'analysis/output/rates_residual/m15'
INST = {'EURUSD':'EUR_USD','GBPUSD':'GBP_USD','USDJPY':'USD_JPY','AUDUSD':'AUD_USD','USDCAD':'USD_CAD','USDCHF':'USD_CHF',
        'GOLD':'XAU_USD','SILVER':'XAG_USD','NQ':'NAS100_USD','SPX500':'SPX500_USD','DE30':'DE30_EUR'}
CLS = {'GOLD':1,'SILVER':1,'NQ':2,'SPX500':2,'DE30':2}
SEED, SPLIT, CUT = 20261223, pd.Timestamp('2023-01-01'), pd.Timestamp('2026-08-21 21:00')
THETAS = (1.0, 2.0, 4.0)
FIBS = np.array([23.6,38.2,50.,61.8,78.6,88.6]); OFF = np.array([-4.,-3.,0.,3.,4.])
DEC = np.array([20.,30.,40.,50.,60.,70.,80.,90.])
BASE_COLS = ['inst','b','up','size','legbars','maxd','resumed','end']

def load(name):
    c = pd.read_parquet(SRC/f'{INST[name]}.parquet').close
    c = c[c.index <= CUT]                               # lockbox: nothing after 2026-08-21
    ny = c.index.tz_localize('UTC').tz_convert('America/New_York')
    day = (ny + pd.Timedelta(hours=7)).tz_localize(None).normalize()      # 17:00 NY day
    return c, np.asarray(day)

def prep(c, day):
    """sigma_d (log): sd of the last 20 completed NY-day returns; ratio 5d/60d; 20-day trend. All from days BEFORE the bar's day."""
    lp = np.log(np.asarray(c, float))
    s = pd.Series(lp).groupby(day).last(); s = s[s.index.dayofweek < 5]
    r = s.diff()
    f = pd.DataFrame({'sig':r.rolling(20).std(),'vr':r.rolling(5).std()/r.rolling(60).std(),
                      'tr':(s-s.shift(20))/(r.rolling(20).std()*np.sqrt(20))}).shift(1)
    f = f.reindex(pd.DatetimeIndex(np.unique(day)),method='ffill').reindex(day)
    return lp, f.sig.to_numpy(), f.vr.to_numpy(), f.tr.to_numpy()

@njit(cache=True)
def episodes(p, sig, th, fibs, off, dec):
    n=len(p); cap=n
    ev=np.empty((cap,7)); fr=np.full((cap,len(fibs)*len(off)),-1.0); dc=np.full((cap,len(dec),2),-1.0); m=0
    i=0
    while i<n and not np.isfinite(sig[i]): i+=1
    d=0; hi=lo=i; a=i; e=i
    for t in range(i+1,n):
        s=sig[t]
        if d==0:
            if p[t]>p[hi]: hi=t
            if p[t]<p[lo]: lo=t
            if p[t]-p[lo]>=th*s: d=1;a=lo;e=t
            elif p[hi]-p[t]>=th*s: d=-1;a=hi;e=t
        else:
            if (p[t]-p[e])*d>0: e=t
            elif (p[e]-p[t])*d>=th*s:
                a=e;d=-d;e=t
        if d!=0 and e==t and t+1<n and (p[t+1]-p[t])*d<0:
            L=(p[t]-p[a])*d
            if L<th*s*0.999: continue
            mx=0.0; res=-1; k=t
            nf=len(fibs)*len(off); st=np.zeros(nf); lev=np.empty(nf)
            for q in range(nf): lev[q]=fibs[q//len(off)]+off[q%len(off)]
            pend=nf; dep=0.0; j=t+1
            while j<n:
                dep=(p[t]-p[j])*d/L*100
                if res<0:
                    if dep<0: res=1;k=j
                    elif dep>100: res=0;k=j;mx=100.0
                    else:
                        if dep>mx: mx=dep
                        for q in range(len(dec)):
                            if dc[m,q,0]<0 and dep>=dec[q]: dc[m,q,0]=j; dc[m,q,1]=dep
                act=0
                for q in range(nf):
                    if st[q]==0 and dep>=lev[q] and res!=1: st[q]=1
                    elif st[q]==1:
                        if dep<=lev[q]-10: fr[m,q]=1;st[q]=2
                        elif dep>=lev[q]+10: fr[m,q]=0;st[q]=2
                    if st[q]==1 or (st[q]==0 and res<0): act+=1
                if res>=0 and act==0: break
                j+=1
            ev[m,0]=t;ev[m,1]=d;ev[m,2]=L/s;ev[m,3]=t-a;ev[m,4]=mx;ev[m,5]=res;ev[m,6]=k; m+=1
    return ev[:m],fr[:m],dc[:m]

def run(name, th, flip=None):
    """flip: optional Series of +-1 by timestamp (shared by every market) -> the chance benchmark: same volatility, random direction."""
    c, day = load(name)
    if flip is not None:
        r = np.log(c).diff().fillna(0)*flip.reindex(c.index).to_numpy()
        c = pd.Series(np.exp(r.cumsum()+np.log(c.iloc[0])),index=c.index)
    p,sig,vr,tr = prep(c,day)
    ev,fr,dc = episodes(p,sig,th,FIBS,OFF,DEC)
    b=ev[:,0].astype(int)
    E=pd.DataFrame({'inst':name,'t':c.index[b],'b':b,'up':ev[:,1],'size':ev[:,2],'legbars':ev[:,3],'maxd':ev[:,4],'resumed':ev[:,5],'end':ev[:,6]})
    # decision rows: first close at/after each neutral depth, features known at that close
    rows=[]
    for q,x in enumerate(DEC):
        w=np.where((dc[:,q,0]>=0)&(ev[:,5]>=0))[0]; j=dc[w,q,0].astype(int); k0=np.maximum(j-4,0)
        a=b[w]-ev[w,3].astype(int); d=ev[w,1]; sg=sig[j]
        rows.append(pd.DataFrame({'inst':name,'cls':CLS.get(name,0),'t':c.index[j],'x':x,'dep':dc[w,q,1],'y':ev[w,5],'up':d,
          'size':ev[w,2],'speed':ev[w,2]/np.sqrt(ev[w,3]/96),'pbbars':j-b[w],'tratio':np.log((j-b[w])/ev[w,3]),
          'mom':(p[k0]-p[j])*d/sg/np.sqrt(4/96),'pbspeed':(p[b[w]]-p[j])*d/sg/np.sqrt((j-b[w])/96),
          'trend':np.clip(tr[j]*d,-4,4),'vr':np.log(vr[j]),'hour':c.index[j].tz_localize('UTC').tz_convert('Europe/London').hour,
          'wait':ev[w,6]-j,'maxd':ev[w,4],'eid':w}))
    return E,fr,pd.concat(rows,ignore_index=True)

def allrun(th, flip=None):
    Es,Fs,Ds=[],[],[]
    for n in INST:
        E,f,D=run(n,th,flip); Es.append(E);Fs.append(f);Ds.append(D)
    return pd.concat(Es,ignore_index=True),np.vstack(Fs),pd.concat(Ds,ignore_index=True)

def flips(draw):
    idx=None
    for n in INST:
        i=load(n)[0].index; idx=i if idx is None else idx.union(i)
    return pd.Series(np.random.default_rng([SEED,draw]).choice([-1.,1.],len(idx)),index=idx)

def turn_ratio(maxd, fibs=FIBS):
    """Q1: turns within 1.5pp of each fib / turns expected from the hazard in the two flanking 3pp windows. Returns (obs, exp) arrays."""
    s=np.sort(maxd); at=lambda x: len(s)-np.searchsorted(s,x,'left')
    O,X=[],[]
    for f in fibs:
        hz=lambda l,h:(at(l)-at(h))/max(at(l),1)
        O.append(at(f-1.5)-at(f+1.5)); X.append(at(f-1.5)*(hz(f-5,f-2)+hz(f+2,f+5))/2)
    return np.array(O,float),np.array(X,float)

def bounce_gap(fr):
    """Q2: P(back 10pp before 10pp deeper) at the fib minus the mean at -4,-3,+3,+4pp; per fib."""
    v=np.where(fr<0,np.nan,fr).reshape(len(fr),len(FIBS),len(OFF)); m=np.nanmean(v,0)
    return m[:,2]-m[:,[0,1,3,4]].mean(1), m[:,2]

FEATS=['lsize','lspeed','tratio','mom','pbspeed','trend','vr','asia','ny','late']
def design(D, base_only=False):
    q=np.clip(1-D.dep/100,.005,.995); off=np.log(q/(1-q)).to_numpy()
    b=np.column_stack([((D.cls==c)&(D.up==u)).astype(float) for c in (0,1,2) for u in (1,-1)])
    if base_only: return off,b
    F=np.column_stack([np.log(D['size']),np.log(D.speed),D.tratio,np.clip(D.mom,-8,8),np.log(D.pbspeed.clip(.05)),D.trend,D.vr.clip(-2,2),
        (D.hour<7).astype(float),((D.hour>=13)&(D.hour<21)).astype(float),(D.hour>=21).astype(float)])
    z=(D.x.to_numpy()-50)/25                       # let each effect change with depth
    return off,b,F,np.column_stack([F,F*z[:,None],z,z*z])

def fit(off,X,y,l2=1.0,w=None):
    B=np.zeros(X.shape[1]); 
    for _ in range(25):
        p=1/(1+np.exp(-(off+X@B))); g=X.T@(p-y)+l2*B; H=(X*(p*(1-p))[:,None]).T@X+l2*np.eye(len(B)); s=np.linalg.solve(H,g); B-=s
        if abs(s).max()<1e-7: break
    return B

def skill(D):
    """Q3: train on starts AND outcomes before the split, score after it. Returns Brier rows for geometry, geometry+drift, full model."""
    D=D[np.isfinite(D[['trend','vr','mom','speed']]).all(axis=1)]
    done=D.t+pd.to_timedelta(D.wait*15,unit='min')*1.6                    # generous: bars to clock time incl. weekends
    tr=((D.t<SPLIT)&(done<SPLIT)).to_numpy(); te=(D.t>=SPLIT).to_numpy()
    off,b,_,X=design(D); y=D.y.to_numpy(float)
    mu,sd=X[tr].mean(0),X[tr].std(0); Z=np.column_stack([b,(X-mu)/sd])
    B1=fit(off[tr],b[tr],y[tr]); B2=fit(off[tr],Z[tr],y[tr],l2=20)
    pr=lambda e:1/(1+np.exp(-e))
    p0,p1,p2=pr(off[te]),pr(off[te]+b[te]@B1),pr(off[te]+Z[te]@B2); yy=y[te]
    T=D[te].assign(p0=p0,p1=p1,p2=p2,b0=(p0-yy)**2,b1=(p1-yy)**2,b2=(p2-yy)**2)
    return T,B2
