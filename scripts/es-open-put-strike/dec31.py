import json,os,numpy as np,pandas as pd
from scipy.stats import norm
L=os.environ['LOCALAPPDATA'].replace('\\','/')
rows=[json.loads(x) for x in open(L+'/MacroFX/fop_minute/ES/2026-12-31.jsonl')]
base={}
for l in rows:
    for r in l['rows']: base.setdefault(r[0],(r[4],r[5]))
print('unit $bn per 1%, ES options x50. OI=opening open interest x gamma; VOL=volume x gamma; spot is ES')
last=None
for l in rows:
    t=pd.Timestamp(l['t']).tz_convert('America/New_York')-pd.Timedelta(minutes=10)
    m=t.hour*60+t.minute
    if l is not rows[0] and m not in (575,600,612,630,660,672,687,720,761,774,810,840,874,895): continue
    o={};v={}
    for r in l['rows']:
        k=(r[0][-9],int(r[0][-8:])/1000);u=r[7]*50*l['spot']**2*.01/1e9
        o[k]=(r[5] or 0)*u;v[k]=(r[4] or 0)*u
    s=lambda z,c:sum(x for k,x in z.items() if k[0]==c)
    top=lambda z,c:[(k[1],round(x,2)) for k,x in sorted(z.items(),key=lambda a:-a[1]) if k[0]==c][:3]
    ks=[k[1] for k in o]
    print(t.strftime('%H:%M'),l['spot'],'strikes',min(ks),max(ks),'| OI c %.1f p %.1f'%(s(o,'C'),s(o,'P')),top(o,'P'),'| VOL c %.1f p %.1f'%(s(v,'C'),s(v,'P')),top(v,'P'))
for K in (7300,7305,7310,7250,7260):
    q=[(l['t'][11:16],r[4],r[5]) for l in rows for r in l['rows'] if r[0].endswith('P%08d'%(K*1000))]
    print('P',K,q[:1],q[len(q)//2:len(q)//2+1],q[-1:])
