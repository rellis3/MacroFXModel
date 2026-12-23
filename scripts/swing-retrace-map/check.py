"""Engine checks on synthetic data: hand case, brute-force agreement, and no-lookahead (future bars changed -> resolved past unchanged)."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
p=np.array([0,1,2,3,4,5,4,3.5,3,4,5.5,5,2,-1.]); s=np.ones(len(p))
ev,fr,dc=episodes(p,s,2.0,FIBS,OFF,DEC)
a=ev[ev[:,0]==5][0]; assert a[1]==1 and a[2]==5 and abs(a[4]-40)<1e-9 and a[5]==1 and a[6]==10, a      # 0->5, back to 3 = 40%, then new high
b=ev[ev[:,0]==10][0]; assert b[2]==2.5 and b[5]==0 and b[4]==100 and b[6]==12, b     # the 2-unit pullback re-anchors A at 3; 5.5 -> 2 = full retrace
rng=np.random.default_rng(1); q=np.cumsum(rng.normal(size=6000)); s=np.full(6000,10.)
ev,fr,dc=episodes(q,s,1.0,FIBS,OFF,DEC)
for e,f in zip(ev,fr):
    t,d,L,lb=int(e[0]),e[1],e[2]*10,int(e[3]); A=q[t-lb]; assert abs((q[t]-A)*d-L)<1e-6 and L>=10*.999
    seg=q[t-lb:t+1]*d; assert seg.argmin()==0 and seg.argmax()==len(seg)-1                               # A and B are the leg's extremes
    dep=(q[t]-q[t+1:])*d/L*100; up=np.where(dep<0)[0]; dn=np.where(dep>100)[0]; u=up[0] if len(up) else 9e9; w=dn[0] if len(dn) else 9e9
    r=-1 if u==w else 1 if u<w else 0; assert r==e[5]
    if r==1: assert abs(dep[:u].max()-e[4])<1e-9
    x=61.8; c=np.where(dep>=x)[0]; k=3*5+2
    if len(c) and c[0]<u:
        z=dep[c[0]+1:]; i=np.where(z<=x-10)[0]; j=np.where(z>=x+10)[0]; i=i[0] if len(i) else 9e9; j=j[0] if len(j) else 9e9
        assert f[k]==(-1 if i==j else 1 if i<j else 0)
    else: assert f[k]==-1
q2=q.copy(); q2[4000:]=np.cumsum(rng.normal(size=2000))+q[3999]; e2=episodes(q2,s,1.0,FIBS,OFF,DEC)[0]
o=lambda e:e[(e[:,0]<3990)&(e[:,6]<4000)&(e[:,5]>=0)]; assert np.array_equal(o(ev),o(e2))
c,day=load('EURUSD'); lp,sig,vr,tr=prep(c,day); u=np.unique(day); i=np.where(day==u[500])[0]
d=pd.Series(lp).groupby(day).last(); d=d[d.index.dayofweek<5]; d=d[d.index<u[500]]; assert np.allclose(sig[i],d.diff().iloc[-20:].std())
print('all engine checks pass;',len(ev),'episodes brute-forced')
if len(sys.argv)>1:          # planted state effect on sign-flipped data, exact Q3 pipeline
    fl=flips(0)
    for th in THETAS:
        D=allrun(th,fl)[2]; q=np.clip(1-D.dep/100,.005,.995); z=np.clip((D.mom-D.mom.mean())/D.mom.std(),-3,3); r=np.random.default_rng(SEED)
        for k in (.2,.4,.6):
            pr=1/(1+np.exp(-(np.log(q/(1-q))-k*z))); T,_=skill(D.assign(y=(r.random(len(D))<pr).astype(float)))
            print(f'theta {th} planted {k} logit per sd (about {25*k:.0f}pp at even odds): skill {1-T.b2.mean()/T.b1.mean():+.4f}')
