"""Which swing size matches the swings the owner drew by eye (swing-pulls.html, Submit; owner_marks.json)? Settles the size setting only: says nothing about prediction.
A match = same kind of point within 15 (or 60) minutes, one to one, between the first and last mark. F = 2 x matched / (owner's points + engine's points).   python owner_fit.py"""
import sys,json; sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]); from lib import *
M={}
for b in json.load(open(OUT/'owner_marks.json')):
    for k,v in b['marks'].items():
        a=k.split()
        if v=='own': M.setdefault(a[1],[]).append((int(a[4]),1 if a[5]=='H' else -1,float(a[6])))
M={k:sorted(v) for k,v in M.items() if len(v)>5}
Z=[.15,.2,.25,.3,.35,.4,.45,.5,.55,.6,.7,.8,1.,1.5,2.,4.]; tot={}
E={}
for sym,q in M.items():
    a=load(sym); sig=daily_state(a)[0]; o,h,l,c=(a[k] for k in 'ohlc')
    wall=pd.to_datetime(a['t'],unit='s',utc=True).tz_convert('Europe/London').tz_localize(None).to_numpy().astype('datetime64[s]').astype(np.int64)
    n=len(h); s0=max(0,int(np.searchsorted(wall,q[0][0]))-0); 
    leg=[]
    for x,y in zip(q,q[1:]):
        if x[1]!=y[1]: i=np.searchsorted(wall,x[0]); leg.append(abs(y[2]-x[2])/(sig[i]*c[i-1]))
    print(sym,len(q),'day move',round(float(sig[s0]*c[s0]),1),'own leg sizes: min/10%/25%/median',np.round(np.quantile(leg,[0,.1,.25,.5]),2),'smallest 6',np.round(sorted(leg)[:6],2))
    for z in Z:
        r=episodes(o,h,l,c,sig,z,LEVS,DEC,101.0,200000,True)
        e=[(int(wall[i]//300*300),int(k),float(p)) for i,p,k in zip(r[4],r[5],r[6]) if q[0][0]-900<=wall[i]<=q[-1][0]+1200]; E[sym,z]=e
        for tol in (900,3600):
            used=set();hit=0;missd=[]
            for m in q:
                b=[(abs(x[0]-m[0]),j) for j,x in enumerate(e) if j not in used and x[1]==m[1] and abs(x[0]-m[0])<=tol]
                if b: used.add(min(b)[1]);hit+=1
                else: missd.append(m)
            t=tot.setdefault((z,tol),{}); t[sym]=(hit,len(q),len(e),missd,[x for j,x in enumerate(e) if j not in used])
for tol in (900,3600):
    print('\ntolerance',tol//60,'min:  size | per market hit/mine engine F1 | pooled')
    for z in Z:
        t=tot[z,tol]; f=lambda x:2*x[0]/(x[1]+x[2]); P=[sum(v[i] for v in t.values()) for i in range(3)]
        print(f'{z:5}',' | '.join(f'{k} {v[0]}/{v[1]} of {v[2]} F{f(v):.2f}' for k,v in t.items()),'|| ',P[0],P[1],P[2],f'F{f(P):.2f}')
